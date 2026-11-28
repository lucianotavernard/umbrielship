import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

import type { DynamicModule, Provider } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import {
  Authenticate,
  AuthenticationGuard,
  AuthenticationModule,
  Public,
} from '@nestjs/authentication';
import { describe, expect, it } from 'vitest';

import { AppModule } from '@/app.module.js';
import { AuthModule } from '@/package/shared/module/auth/auth.module.js';
import { RolesGuard } from '@/package/shared/module/auth/roles.guard.js';

const srcRoot = join(import.meta.dirname, '..', 'src');

// What @Public() and @Authenticate() wrote on a controller class or handler. The key is the
// package's `@internal` AUTHENTICATION_METADATA (0.1.8), so the C18 probes below prove it still is.
const routeOf = (target: object) =>
  Reflect.getMetadata('authentication:route', target) as
    | { public?: boolean; optional?: boolean }
    | undefined;

@Public()
class OpenProbe {}

class OptionalProbe {
  @Authenticate({ optional: true })
  handler() {}
}

const isGuard = (provider: Provider) =>
  typeof provider === 'object' &&
  'provide' in provider &&
  provider.provide === APP_GUARD;
const packageRoot = join(srcRoot, 'package');

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    if (name === 'generated' || name === 'node_modules') return [];
    const path = join(dir, name);
    return statSync(path).isDirectory() ? [path, ...walk(path)] : [path];
  });

const all = walk(packageRoot);
const sources = (dir: string) =>
  walk(dir).filter((path) => path.endsWith('.ts') && statSync(path).isFile());
const files = all.filter((path) => statSync(path).isFile());
const dirs = all.filter((path) => statSync(path).isDirectory());
const rel = (path: string) => relative(srcRoot, path);

const aggregates = [
  'customer/customer',
  'customer/vessel',
  'work-order/work-order',
  'work-order/work-order-service',
  'work-order/work-order-service-image',
  'work-order/inspection-template',
  'work-order/inspection-assignment',
  'work-order/inspection',
  'identity/auth',
  'identity/user',
  'identity/organization',
  'identity/invitation',
  'workforce/staff',
  'workforce/team',
  'workforce/assignment',
];

const read = (path: string) => readFileSync(path, 'utf8');

describe('acme layout', () => {
  it('[C30] has every aggregate folder with a __test__ folder and a contracts folder where it has a repository', () => {
    for (const aggregate of aggregates) {
      const dir = join(packageRoot, aggregate);
      expect(existsSync(dir), `${aggregate} exists`).toBe(true);
      expect(existsSync(join(dir, '__test__')), `${aggregate}/__test__`).toBe(
        true,
      );

      const hasRepository = readdirSync(dir).some((name) =>
        name.endsWith('.repository.ts'),
      );
      if (hasRepository) {
        expect(
          existsSync(join(dir, 'contracts')),
          `${aggregate}/contracts`,
        ).toBe(true);
      }
    }
    expect(existsSync(join(packageRoot, 'shared'))).toBe(true);
  });

  it('[C30] has no core, http or persistence folder and one class per use case file', () => {
    const forbidden = dirs.filter((dir) =>
      ['core', 'http', 'persistence'].includes(dir.split('/').pop()!),
    );
    const outsideShared = forbidden.filter(
      (dir) => !dir.includes('/shared/lib/http'),
    );
    expect(outsideShared.map(rel)).toEqual([]);

    for (const file of files.filter((path) => path.endsWith('.use-case.ts'))) {
      const classes = read(file).match(/^export class \w+/gm) ?? [];
      expect(classes, rel(file)).toHaveLength(1);
    }
  });

  it('[C31] has no Entity suffix and one I<Plural>Repository per repository contract', () => {
    for (const file of files.filter(
      (path) => path.endsWith('.ts') && !path.includes('/__test__/'),
    )) {
      expect(read(file), rel(file)).not.toMatch(
        /export (?:abstract )?class \w+Entity\b/,
      );
    }

    const expected = [
      'ICustomersRepository',
      'IVesselsRepository',
      'IWorkOrdersRepository',
      'IWorkOrderServicesRepository',
      'IWorkOrderServiceImagesRepository',
      'IInspectionTemplatesRepository',
      'IInspectionAssignmentsRepository',
      'IInspectionsRepository',
      'IUsersRepository',
      'IOrganizationsRepository',
      'IInvitationsRepository',
      'IStaffRepository',
      'ITeamsRepository',
      'IAssignmentsRepository',
    ];
    const contracts = files.filter((path) =>
      path.endsWith('-repository.contract.ts'),
    );
    const declared = contracts.flatMap((file) =>
      [...read(file).matchAll(/export abstract class (\w+)/g)].map(
        (match) => match[1],
      ),
    );

    expect(declared.sort()).toEqual([...expected].sort());
    expect(dirs.filter((dir) => dir.endsWith('/core/interface'))).toEqual([]);
  });

  it('[C32] exposes the routes of today, /me and the identity routes, one controller class per file', () => {
    const controllers = files.filter((path) => path.endsWith('.controller.ts'));
    const routes: string[] = [];

    for (const file of controllers) {
      const source = read(file);
      expect(source.match(/@Controller\(/g) ?? [], rel(file)).toHaveLength(1);

      // The path may sit on its own line when it is long.
      const prefix =
        source.match(/@Controller\(\s*(?:'([^']*)')?,?\s*\)/)![1] ?? '';
      for (const match of source.matchAll(
        /@(Get|Post|Put|Delete|Patch)\((?:'([^']*)')?\)/g,
      )) {
        const path = [prefix, match[2] ?? '']
          .map((part) => part.replace(/^\/|\/$/g, ''))
          .filter(Boolean)
          .join('/');
        routes.push(`${match[1].toUpperCase()} /${path}`);
      }
    }

    expect(routes.sort()).toEqual(
      [
        'GET /customers',
        'GET /customers/:id',
        'POST /customers',
        'PUT /customers/:id',
        'DELETE /customers/:id',
        'GET /vessels',
        'GET /vessels/:id',
        'POST /vessels',
        'PUT /customers/:customerId/vessels/:id',
        'DELETE /vessels/:id',
        'GET /work-orders',
        'GET /work-orders/:id',
        'POST /work-orders',
        'PUT /work-orders/:id',
        'DELETE /work-orders/:id',
        'GET /work-orders/:workOrderId/services',
        'GET /work-orders/:workOrderId/services/:id',
        'POST /work-orders/:workOrderId/services',
        'PUT /work-orders/:workOrderId/services/:id',
        'DELETE /work-orders/:workOrderId/services/:id',
        'GET /work-orders/:workOrderId/services/:serviceId/images',
        'POST /work-orders/:workOrderId/services/:serviceId/images',
        'DELETE /work-orders/:workOrderId/services/:serviceId/images/:id',
        'GET /inspection-templates',
        'GET /inspection-templates/:id',
        'POST /inspection-templates',
        'PUT /inspection-templates/:id',
        'DELETE /inspection-templates/:id',
        'GET /inspection-assignments',
        'GET /work-orders/:workOrderId/inspection-assignments',
        'POST /work-orders/:workOrderId/inspection-assignments',
        'DELETE /work-orders/:workOrderId/inspection-assignments/:id',
        'POST /work-orders/:workOrderId/inspection-assignments/:assignmentId/inspections',
        'POST /work-orders/:workOrderId/inspection-assignments/:assignmentId/inspections/:id/discard',
        'POST /sessions',
        'GET /me',
        'POST /organizations/switch',
        'GET /organizations',
        'POST /organizations',
        'GET /organizations/:id',
        'DELETE /organizations/:id',
        'GET /organizations/:id/users',
        'GET /organizations/:id/roles',
        'GET /organizations/:id/invitations',
        'GET /users',
        'POST /users',
        'POST /invitations',
        'POST /invitations/:id/resend',
        'POST /invitations/accept',
        'GET /staff',
        'GET /staff/:id',
        'POST /staff',
        'PUT /staff/:id',
        'DELETE /staff/:id',
        'GET /teams',
        'POST /teams',
        'PUT /teams/:id',
        'DELETE /teams/:id',
        'GET /assignments',
      ].sort((a, b) => a.localeCompare(b)),
    );

    const names = controllers.map((file) => file.split('/').pop());
    expect(
      [...names].sort((a, b) => String(a).localeCompare(String(b))),
    ).toEqual(
      [
        'customer.controller.ts',
        'vessel.controller.ts',
        'work-order.controller.ts',
        'work-order-service.controller.ts',
        'work-order-service-image.controller.ts',
        'inspection-template.controller.ts',
        'inspection-assignment.controller.ts',
        'inspection.controller.ts',
        'authentication.controller.ts',
        'organization.controller.ts',
        'user.controller.ts',
        'invitation.controller.ts',
        'staff.controller.ts',
        'team.controller.ts',
        'assignment.controller.ts',
      ].sort((a, b) => a.localeCompare(b)),
    );
  });

  it('[C34] ends every controller catch with a rethrow and maps no error to 400 or 500 by hand', () => {
    for (const file of files.filter((path) =>
      path.endsWith('.controller.ts'),
    )) {
      const source = read(file);

      expect(source, rel(file)).not.toContain('BadRequestException(error');
      expect(source, rel(file)).not.toContain('InternalServerErrorException');

      for (const block of source.split('} catch (error) {').slice(1)) {
        const body = block.split(/\n {4}\}\n/)[0];
        expect(
          body.trimEnd().endsWith('throw error;'),
          `${rel(file)} catch ends with throw error`,
        ).toBe(true);
      }
    }
  });

  it('[C41] keeps work-order away from customer internals; CustomerModule exports only CustomerFacade', () => {
    const allowed = ['customer.module.js', 'customer.facade.js'];

    for (const file of files.filter(
      (path) =>
        path.includes('/package/work-order/') &&
        path.endsWith('.ts') &&
        !path.includes('/__test__/'),
    )) {
      for (const match of read(file).matchAll(
        /from '([^']*package\/customer[^']*|\.\.\/customer[^']*)'/g,
      )) {
        expect(
          allowed.some((name) => match[1].endsWith(name)),
          `${rel(file)} imports ${match[1]}`,
        ).toBe(true);
      }
    }

    expect(read(join(packageRoot, 'customer/customer.module.ts'))).toMatch(
      /exports: \[CustomerFacade\]/,
    );
  });

  it('[C32] opts only POST /sessions and POST /invitations/accept out of the global guard', () => {
    const publics: string[] = [];

    for (const file of files.filter((path) =>
      path.endsWith('.controller.ts'),
    )) {
      for (const match of read(file).matchAll(
        /@Public\(\)\s+@(Get|Post|Put|Delete)\((?:'([^']*)')?\)/g,
      )) {
        publics.push(`${match[1].toUpperCase()} ${match[2] ?? ''}`);
      }
    }

    expect(publics.sort((a, b) => a.localeCompare(b))).toEqual([
      'POST /accept',
      'POST /sessions',
    ]);
  });

  it('authentication C10 keeps @nestjs/authentication out of use cases and entities and reads no AuthenticationContext', () => {
    const domain = files.filter(
      (path) => path.endsWith('.use-case.ts') || path.endsWith('.entity.ts'),
    );
    expect(domain.length).toBeGreaterThan(0);
    for (const file of domain) {
      expect(read(file), rel(file)).not.toContain('@nestjs/authentication');
    }

    for (const file of sources(srcRoot)) {
      expect(read(file), rel(file)).not.toContain('AuthenticationContext');
    }
  });

  it('authentication C15 binds Hasher to BcryptHasher and never names PasswordHasher', () => {
    expect(
      read(
        join(packageRoot, 'shared/module/cryptography/cryptography.module.ts'),
      ),
    ).toMatch(/\{\s*provide:\s*Hasher,\s*useClass:\s*BcryptHasher\s*\}/);

    for (const file of sources(srcRoot)) {
      expect(read(file), rel(file)).not.toContain('PasswordHasher');
    }
  });

  it('authentication C8 registers the authentication guard before RolesGuard in the one AuthModule that AppModule and test/http.ts import', () => {
    // The package registers no global guard of its own, so AuthModule's providers fix the order.
    const [authentication] = Reflect.getMetadata(
      'imports',
      AuthModule,
    ) as DynamicModule[];
    expect(authentication.module).toBe(AuthenticationModule);
    expect((authentication.providers ?? []).some(isGuard)).toBe(false);

    const ordered = (
      Reflect.getMetadata('providers', AuthModule) as Provider[]
    ).filter(isGuard);
    expect(ordered).toEqual([
      { provide: APP_GUARD, useExisting: AuthenticationGuard },
      { provide: APP_GUARD, useClass: RolesGuard },
    ]);

    expect(Reflect.getMetadata('imports', AppModule)).toContain(AuthModule);
    expect(read(join(srcRoot, '..', 'test', 'http.ts'))).toContain(
      'imports: [ConfigModule, AuthModule]',
    );

    // No other module registers a global guard that could run before authentication.
    const guards = sources(srcRoot).filter((file) =>
      read(file).includes('APP_GUARD'),
    );
    expect(guards.map(rel)).toEqual([
      'package/shared/module/auth/auth.module.ts',
    ]);
  });

  it('authentication C18 opts out by route metadata only POST /sessions and POST /invitations/accept, and lets no route in optionally', async () => {
    const opened: string[] = [];
    const optional: string[] = [];
    let handlers = 0;

    for (const file of files.filter((path) =>
      path.endsWith('.controller.ts'),
    )) {
      const exported = (await import(file)) as Record<string, unknown>;
      for (const controller of Object.values(exported)) {
        if (
          typeof controller !== 'function' ||
          Reflect.getMetadata('path', controller) === undefined
        ) {
          continue;
        }

        const targets: [string, object][] = [[controller.name, controller]];
        for (const name of Object.getOwnPropertyNames(controller.prototype)) {
          if (name === 'constructor') continue;
          handlers += 1;
          targets.push([
            `${controller.name}.${name}`,
            controller.prototype[name] as object,
          ]);
        }

        for (const [label, target] of targets) {
          const route = routeOf(target);
          if (route?.public) opened.push(label);
          if (route?.optional) optional.push(label);
        }
      }
    }

    expect(routeOf(OpenProbe)?.public).toBe(true);
    expect(
      routeOf(
        Object.getOwnPropertyDescriptor(OptionalProbe.prototype, 'handler')
          ?.value as object,
      )?.optional,
    ).toBe(true);

    expect(handlers).toBeGreaterThan(50);
    expect(opened.sort((a, b) => a.localeCompare(b))).toEqual([
      'AuthenticationController.create',
      'InvitationController.accept',
    ]);
    expect(optional).toEqual([]);
  });

  it('authentication C17 has no JwtStrategy, JwtAuthGuard, own Public or own CurrentUser, and controllers import both from @nestjs/authentication', () => {
    const names = sources(srcRoot).map((file) => file.split('/').pop());
    for (const gone of [
      'jwt.strategy.ts',
      'jwt-auth.guard.ts',
      'public.ts',
      'current-user.decorator.ts',
    ]) {
      expect(names, gone).not.toContain(gone);
    }

    for (const file of sources(srcRoot)) {
      expect(read(file), rel(file)).not.toMatch(
        /class (JwtStrategy|JwtAuthGuard)\b/,
      );
    }

    let decorated = 0;
    for (const file of files.filter((path) =>
      path.endsWith('.controller.ts'),
    )) {
      const code = read(file);
      for (const name of ['Public', 'CurrentUser']) {
        if (!code.includes(`@${name}(`)) continue;
        decorated += 1;
        const imported = [
          ...code.matchAll(/import \{([^}]*)\} from '([^']+)'/g),
        ].find(([, names]) =>
          names.split(',').some((item) => item.trim() === name),
        );
        expect(imported?.[2], `${rel(file)} imports ${name}`).toBe(
          '@nestjs/authentication',
        );
      }
    }
    expect(decorated).toBeGreaterThanOrEqual(13);
  });

  it('template C12 every POST, PUT and DELETE handler under customer and work-order declares its Roles', () => {
    // An administrator writes InspectionTemplates and InspectionAssignments, an inspector writes
    // Inspections, and the rest are written by administrator or operator.
    const rolesOf = (file: string) =>
      /work-order\/inspection\//.test(rel(file))
        ? "@Roles('inspector')"
        : /work-order\/inspection-(template|assignment)\//.test(rel(file))
          ? "@Roles('administrator')"
          : '@Roles(...WRITERS)';
    const writers: string[] = [];

    for (const file of files.filter(
      (path) =>
        path.endsWith('.controller.ts') &&
        /package\/(customer|work-order)\//.test(path),
    )) {
      const roles = rolesOf(file);

      // Each chunk ends with the decorators of the next handler.
      for (const chunk of read(file).split('\n  async ').slice(0, -1)) {
        const decorators = chunk.split('\n  }\n').pop()!;
        const method = decorators.match(/@(Post|Put|Delete)\(/);
        if (!method) continue;

        writers.push(`${rel(file)} ${method[1]} ${roles}`);
        expect(decorators, `${rel(file)} ${method[1]}`).toContain(roles);
      }
    }

    expect(
      writers.filter((line) => line.endsWith('(...WRITERS)')),
    ).toHaveLength(14);
    expect(
      writers.filter((line) => line.endsWith("('administrator')")),
    ).toHaveLength(5);
    expect(
      writers.filter((line) => line.endsWith("('inspector')")),
    ).toHaveLength(2);
  });

  it('workforce C8 every write handler of workforce declares the administrator role', () => {
    const writers: string[] = [];

    for (const file of files.filter(
      (path) =>
        path.endsWith('.controller.ts') && path.includes('/package/workforce/'),
    )) {
      for (const chunk of read(file).split('\n  async ').slice(0, -1)) {
        const decorators = chunk.split('\n  }\n').pop()!;
        const method = decorators.match(/@(Post|Put|Delete)\(/);
        if (!method) continue;

        writers.push(`${rel(file)} ${method[1]}`);
        expect(decorators, `${rel(file)} ${method[1]}`).toContain(
          "@Roles('administrator')",
        );
      }
    }

    expect(writers.sort()).toEqual(
      [
        'package/workforce/staff/staff.controller.ts Post',
        'package/workforce/staff/staff.controller.ts Put',
        'package/workforce/staff/staff.controller.ts Delete',
        'package/workforce/team/team.controller.ts Post',
        'package/workforce/team/team.controller.ts Put',
        'package/workforce/team/team.controller.ts Delete',
      ].sort(),
    );
  });

  it('organization-list C11 lets identity read other contexts only through their modules and facades', () => {
    const allowed = ['.module.js', '.facade.js'];
    let reached = 0;

    for (const file of files.filter(
      (path) =>
        path.includes('/package/identity/') &&
        path.endsWith('.ts') &&
        !path.includes('/__test__/'),
    )) {
      for (const match of read(file).matchAll(
        /from '([^']*package\/(?:customer|work-order|workforce)\/[^']*)'/g,
      )) {
        reached += 1;
        expect(
          allowed.some((suffix) => match[1].endsWith(suffix)),
          `${rel(file)} imports ${match[1]}`,
        ).toBe(true);
      }
    }
    expect(reached).toBeGreaterThan(0);

    expect(read(join(packageRoot, 'work-order/work-order.module.ts'))).toMatch(
      /exports: \[WorkOrderFacade\]/,
    );
  });

  it('workforce C39 keeps workforce free of other contexts and work-order away from its internals', () => {
    const contexts = ['identity', 'customer', 'work-order'];

    for (const file of files.filter(
      (path) => path.includes('/package/workforce/') && path.endsWith('.ts'),
    )) {
      for (const match of read(file).matchAll(/from '([^']*)'/g)) {
        for (const context of contexts) {
          expect(
            match[1].includes(`package/${context}/`) ||
              match[1].includes(`../${context}/`),
            `${rel(file)} imports ${match[1]}`,
          ).toBe(false);
        }
      }
    }

    const allowed = ['workforce.module.js', 'workforce.facade.js'];
    let reached = 0;
    for (const file of files.filter(
      (path) =>
        path.includes('/package/work-order/') &&
        path.endsWith('.ts') &&
        !path.includes('/__test__/'),
    )) {
      for (const match of read(file).matchAll(
        /from '([^']*package\/workforce[^']*|\.\.\/workforce[^']*)'/g,
      )) {
        reached += 1;
        expect(
          allowed.some((name) => match[1].endsWith(name)),
          `${rel(file)} imports ${match[1]}`,
        ).toBe(true);
      }
    }
    expect(reached).toBeGreaterThan(0);

    expect(read(join(packageRoot, 'workforce/workforce.module.ts'))).toMatch(
      /exports: \[WorkforceFacade\]/,
    );
    expect(read(join(packageRoot, 'work-order/work-order.module.ts'))).toMatch(
      /imports: \[[^\]]*WorkforceModule[^\]]*\]/,
    );
    expect(read(join(srcRoot, 'app.module.ts'))).toMatch(/WorkforceModule,/);
  });
});
