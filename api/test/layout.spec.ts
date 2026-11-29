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
import {
  AuthorizationGuard,
  AuthorizationModule,
  Can,
} from '@nestjs/authorization';
import { describe, expect, it } from 'vitest';

import { AppModule } from '@/app.module.js';
import { CustomerModule } from '@/package/customer/customer.module.js';
import { CustomerPolicy } from '@/package/customer/customer.policy.js';
import { IdentityModule } from '@/package/identity/identity.module.js';
import { IdentityPolicy } from '@/package/identity/identity.policy.js';
import { AuthModule } from '@/package/shared/module/auth/auth.module.js';
import { WorkOrderModule } from '@/package/work-order/work-order.module.js';
import { WorkOrderPolicy } from '@/package/work-order/work-order.policy.js';
import { WorkforceModule } from '@/package/workforce/workforce.module.js';
import { WorkforcePolicy } from '@/package/workforce/workforce.policy.js';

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

// What @Can() and @Can.Anyone() wrote on a controller class or handler. The keys are the package's
// internal CAN_METADATA and CAN_ANYONE_METADATA (0.1.4), so the probes below prove they still are.
type Requirement = { policy: { name: string }; ability: string };
const requirementsOf = (target: object) =>
  (Reflect.getMetadata('authorization:can', target) ?? []) as Requirement[];
const isOpenToAnyone = (target: object) =>
  Reflect.getMetadata('authorization:can-anyone', target) === true;

class CanProbe {
  @Can(CustomerPolicy, 'write')
  write() {}

  @Can.Anyone()
  read() {}
}

// Every handler of every controller under src/package, with its class.
const handlersOf = async () => {
  const found: { controller: Function; name: string; handler: object }[] = [];
  for (const file of files.filter((path) => path.endsWith('.controller.ts'))) {
    const exported = (await import(file)) as Record<string, unknown>;
    for (const controller of Object.values(exported)) {
      if (
        typeof controller !== 'function' ||
        Reflect.getMetadata('path', controller) === undefined
      ) {
        continue;
      }
      for (const name of Object.getOwnPropertyNames(controller.prototype)) {
        if (name === 'constructor') continue;
        found.push({
          controller,
          name: `${controller.name}.${name}`,
          handler: controller.prototype[name] as object,
        });
      }
    }
  }
  return found;
};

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

  it('authentication C8 registers the authentication guard before AuthorizationGuard in the one AuthModule that AppModule and test/http.ts import', () => {
    // Neither package registers a global guard of its own, so AuthModule's providers fix the order.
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
      { provide: APP_GUARD, useExisting: AuthorizationGuard },
    ]);

    expect(Reflect.getMetadata('imports', AppModule)).toContain(AuthModule);
    expect(read(join(srcRoot, '..', 'test', 'http.ts'))).toContain(
      'imports: [ConfigModule, AuthModule]',
    );

    // No other module registers a global guard that could run before authentication. A spec may
    // build one to prove the order (authorization C17).
    const guards = sources(srcRoot).filter(
      (file) => !file.endsWith('.spec.ts') && read(file).includes('APP_GUARD'),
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

  it('authorization C16 keeps every Role check out of the controllers', () => {
    const controllers = files.filter((path) => path.endsWith('.controller.ts'));
    expect(controllers.length).toBeGreaterThanOrEqual(15);

    // Every way a controller could read the Role or the internal flag of the session.
    const roleReads = (code: string) => {
      const sessions = [...code.matchAll(/@CurrentUser\(\)\s+(\w+)/g)].map(
        ([, name]) => name,
      );
      const rules: [string, RegExp][] = [
        ['a dotted read', /\.(role|internal)\b/],
        ['a bracket read', /\[\s*['"`](role|internal)['"`]\s*\]/],
        [
          'a keyed @CurrentUser()',
          /@CurrentUser\(\s*['"`](role|internal)['"`]/,
        ],
        ['a destructured @CurrentUser()', /@CurrentUser\(\)\s*\{/],
        ['the raw request', /@(Req|Request)\(/],
        ...sessions.map((name): [string, RegExp] => [
          `a destructured ${name}`,
          new RegExp(
            `\\{[^}]*\\b(role|internal)\\b[^}]*\\}\\s*=\\s*${name}\\b`,
          ),
        ]),
      ];
      return rules
        .filter(([, rule]) => rule.test(code))
        .map(([reason]) => reason);
    };

    // The rules catch each form, so an empty list below means none is there.
    const session = '@CurrentUser() user: UserPayload,';
    for (const offending of [
      `${session} if (user.role === 'operator')`,
      `${session} if (user['internal'])`,
      "@CurrentUser('role') role: Role,",
      '@CurrentUser() { role }: UserPayload,',
      '@Req() request: Request,',
      `${session} const { sub, role } = user;`,
    ]) {
      expect(roleReads(offending), offending).not.toEqual([]);
    }
    expect(roleReads(`${session} user.organizationId`)).toEqual([]);

    for (const file of controllers) {
      const code = read(file);
      expect(roleReads(code), rel(file)).toEqual([]);
      for (const name of [
        'ForbiddenException',
        'UseGuards',
        'AuthorizationService',
      ]) {
        expect(code, `${rel(file)} ${name}`).not.toContain(name);
      }
    }
  });

  it('authorization C17 pins @nestjs/authorization 0.1.4 and registers AuthenticationGuard then AuthorizationGuard in AuthModule only', () => {
    const manifest = JSON.parse(read(join(srcRoot, '..', 'package.json'))) as {
      dependencies: Record<string, string>;
    };
    expect(manifest.dependencies['@nestjs/authorization']).toBe('0.1.4');

    const imports = Reflect.getMetadata(
      'imports',
      AuthModule,
    ) as DynamicModule[];
    expect(imports.map((module) => module.module)).toEqual([
      AuthenticationModule,
      AuthorizationModule,
    ]);
    // globalGuard: false - the package's own APP_GUARD would follow module scan order.
    expect((imports[1].providers ?? []).some(isGuard)).toBe(false);

    expect(
      (Reflect.getMetadata('providers', AuthModule) as Provider[]).filter(
        isGuard,
      ),
    ).toEqual([
      { provide: APP_GUARD, useExisting: AuthenticationGuard },
      { provide: APP_GUARD, useExisting: AuthorizationGuard },
    ]);

    // The application's source, not a spec that builds a swapped module to prove the order.
    expect(
      sources(srcRoot)
        .filter(
          (file) =>
            !file.endsWith('.spec.ts') && read(file).includes('APP_GUARD'),
        )
        .map(rel),
    ).toEqual(['package/shared/module/auth/auth.module.ts']);
  });

  it('authorization C18 declares a check on each of the 59 handlers, 19 open to any Role and 2 Public', async () => {
    // The metadata readers above read what the decorators write.
    const probe = (name: 'write' | 'read') =>
      Object.getOwnPropertyDescriptor(CanProbe.prototype, name)
        ?.value as object;
    expect(requirementsOf(probe('write'))).toEqual([
      { policy: CustomerPolicy, ability: 'write' },
    ]);
    expect(isOpenToAnyone(probe('read'))).toBe(true);
    expect(isOpenToAnyone(probe('write'))).toBe(false);

    const checked: string[] = [];
    const anyone: string[] = [];
    const open: string[] = [];
    const handlers = await handlersOf();

    for (const { controller, name, handler } of handlers) {
      expect(isOpenToAnyone(controller), controller.name).toBe(false);

      const kinds = [
        requirementsOf(controller).length + requirementsOf(handler).length > 0,
        isOpenToAnyone(handler),
        routeOf(handler)?.public === true,
      ];
      expect(
        kinds.filter(Boolean),
        `${name} declares exactly one of @Can(), @Can.Anyone(), @Public()`,
      ).toHaveLength(1);

      if (kinds[0]) checked.push(name);
      if (kinds[1]) anyone.push(name);
      if (kinds[2]) open.push(name);
    }

    expect(handlers).toHaveLength(59);
    expect(checked).toHaveLength(38);
    expect(anyone.sort((a, b) => a.localeCompare(b))).toEqual(
      [
        'AssignmentController.get',
        'AuthenticationController.getMe',
        'AuthenticationController.switch',
        'CustomerController.get',
        'CustomerController.getById',
        'InspectionAssignmentController.get',
        'InspectionAssignmentController.getAll',
        'InspectionTemplateController.get',
        'InspectionTemplateController.getById',
        'StaffController.get',
        'StaffController.getById',
        'TeamController.get',
        'VesselController.get',
        'VesselController.getById',
        'WorkOrderController.get',
        'WorkOrderController.getById',
        'WorkOrderServiceController.get',
        'WorkOrderServiceController.getById',
        'WorkOrderServiceImageController.get',
      ].sort((a, b) => a.localeCompare(b)),
    );
    expect(open.sort((a, b) => a.localeCompare(b))).toEqual([
      'AuthenticationController.create',
      'InvitationController.accept',
    ]);
  });

  it('authorization C19 registers one policy per context in its module, unexported, and in test/http.ts', () => {
    const policies = [
      [CustomerPolicy, CustomerModule, 'customer/customer.policy.ts'],
      [WorkOrderPolicy, WorkOrderModule, 'work-order/work-order.policy.ts'],
      [WorkforcePolicy, WorkforceModule, 'workforce/workforce.policy.ts'],
      [IdentityPolicy, IdentityModule, 'identity/identity.policy.ts'],
    ] as const;
    const modules = [
      CustomerModule,
      WorkOrderModule,
      WorkforceModule,
      IdentityModule,
    ];

    for (const [policy, owner, file] of policies) {
      expect(
        Reflect.getMetadata('authorization:policy', policy),
        policy.name,
      ).toBeTruthy();
      expect(read(join(packageRoot, file))).toContain(
        `export class ${policy.name}`,
      );
      for (const module of modules) {
        const providers = (Reflect.getMetadata('providers', module) ??
          []) as unknown[];
        const exported = (Reflect.getMetadata('exports', module) ??
          []) as unknown[];
        expect(
          providers.includes(policy),
          `${module.name} ${policy.name}`,
        ).toBe(module === owner);
        expect(exported, `${module.name} exports ${policy.name}`).not.toContain(
          policy,
        );
      }
    }

    expect(read(join(srcRoot, '..', 'test', 'http.ts'))).toMatch(
      /providers: \[\s*JwtAuth,\s*CustomerPolicy,\s*WorkOrderPolicy,\s*WorkforcePolicy,\s*IdentityPolicy,/,
    );
  });

  it('authorization C21 has no RolesGuard, Roles, WRITERS, ROLES_KEY or InternalAdministratorGuard', () => {
    for (const gone of [
      'shared/module/auth/roles.guard.ts',
      'shared/module/auth/roles.ts',
      'identity/organization/internal-administrator.guard.ts',
    ]) {
      expect(existsSync(join(packageRoot, gone)), gone).toBe(false);
    }

    // This file and docs.spec.ts name them to look for them.
    const self = [
      join(srcRoot, '..', 'test', 'layout.spec.ts'),
      join(srcRoot, '..', 'test', 'docs.spec.ts'),
    ];
    const scanned = [
      ...walk(srcRoot),
      ...walk(join(srcRoot, '..', 'test')),
    ].filter(
      (path) =>
        /\.(ts|sh)$/.test(path) &&
        statSync(path).isFile() &&
        !self.includes(path),
    );
    expect(scanned.length).toBeGreaterThan(100);

    for (const file of scanned) {
      for (const name of [
        'RolesGuard',
        '@Roles(',
        'WRITERS',
        'ROLES_KEY',
        'InternalAdministratorGuard',
      ]) {
        expect(read(file), `${rel(file)} ${name}`).not.toContain(name);
      }
    }
  });

  it('authorization C22 keeps @nestjs/authorization out of use cases and entities', () => {
    const domain = files.filter(
      (path) => path.endsWith('.use-case.ts') || path.endsWith('.entity.ts'),
    );
    expect(domain.length).toBeGreaterThan(50);
    for (const file of domain) {
      expect(read(file), rel(file)).not.toContain('@nestjs/authorization');
    }
  });

  it("authorization C23 declares each write handler's policy ability", async () => {
    const declared: Record<string, string[]> = {};
    for (const { controller, name, handler } of await handlersOf()) {
      const requirements = [
        ...requirementsOf(controller),
        ...requirementsOf(handler),
      ];
      if (requirements.length === 0) continue;
      declared[name] = requirements.map(
        ({ policy, ability }) => `${policy.name}.${ability}`,
      );
    }

    const customer = ['CustomerPolicy.write'];
    const workOrder = ['WorkOrderPolicy.write'];
    const responsavel = [
      'WorkOrderPolicy.write',
      'WorkOrderPolicy.nameResponsavel',
    ];
    const inspections = ['WorkOrderPolicy.manageInspections'];
    const inspect = ['WorkOrderPolicy.inspect'];
    const workforce = ['WorkforcePolicy.write'];
    const platform = ['IdentityPolicy.administerPlatform'];

    expect(declared).toEqual({
      'CustomerController.create': customer,
      'CustomerController.edit': customer,
      'CustomerController.delete': customer,
      'VesselController.create': customer,
      'VesselController.edit': customer,
      'VesselController.delete': customer,
      'WorkOrderController.create': responsavel,
      'WorkOrderController.edit': responsavel,
      'WorkOrderController.delete': workOrder,
      'WorkOrderServiceController.create': responsavel,
      'WorkOrderServiceController.edit': workOrder,
      'WorkOrderServiceController.delete': workOrder,
      'WorkOrderServiceImageController.upload': workOrder,
      'WorkOrderServiceImageController.delete': workOrder,
      'InspectionTemplateController.create': inspections,
      'InspectionTemplateController.edit': inspections,
      'InspectionTemplateController.delete': inspections,
      'InspectionAssignmentController.create': inspections,
      'InspectionAssignmentController.delete': inspections,
      'InspectionController.create': inspect,
      'InspectionController.discard': inspect,
      'StaffController.create': workforce,
      'StaffController.update': workforce,
      'StaffController.delete': workforce,
      'TeamController.create': workforce,
      'TeamController.update': workforce,
      'TeamController.delete': workforce,
      'OrganizationController.get': platform,
      'OrganizationController.create': platform,
      'OrganizationController.getById': platform,
      'OrganizationController.delete': platform,
      'OrganizationController.getUsers': platform,
      'OrganizationController.getRoles': platform,
      'OrganizationController.getInvitations': platform,
      'UserController.get': platform,
      'UserController.create': platform,
      'InvitationController.create': platform,
      'InvitationController.resend': platform,
    });

    const count = (ability: string) =>
      Object.values(declared).filter((list) => list.includes(ability)).length;
    expect(count('CustomerPolicy.write')).toBe(6);
    expect(count('WorkOrderPolicy.write')).toBe(8);
    expect(count('WorkOrderPolicy.manageInspections')).toBe(5);
    expect(count('WorkOrderPolicy.inspect')).toBe(2);
    expect(count('WorkOrderPolicy.nameResponsavel')).toBe(3);
    expect(count('WorkforcePolicy.write')).toBe(6);
    expect(count('IdentityPolicy.administerPlatform')).toBe(11);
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
  it('mail C13 imports @nestjs/mail only from the mail module, the Invitation delivery and its mail', () => {
    const importers = sources(srcRoot).filter((file) =>
      /['"]@nestjs\/mail['"]/.test(read(file)),
    );
    expect(
      importers
        .filter((file) => !file.endsWith('.spec.ts'))
        .map(rel)
        .sort(),
    ).toEqual([
      'package/identity/invitation/email-invitation-delivery.ts',
      'package/identity/invitation/invitation.mail.ts',
      'package/shared/module/mail/mail.module.ts',
    ]);

    for (const name of [
      'deliver-invitation.use-case.ts',
      'contracts/invitation-delivery.contract.ts',
    ]) {
      expect(
        read(join(packageRoot, 'identity/invitation', name)),
        name,
      ).not.toContain('@nestjs/mail');
    }
    const domain = files.filter(
      (path) => path.endsWith('.use-case.ts') || path.endsWith('.entity.ts'),
    );
    expect(domain.length).toBeGreaterThan(50);
    for (const file of domain) {
      expect(read(file), rel(file)).not.toContain('@nestjs/mail');
    }
  });

  it('mail C20 keeps no EmailSender, Nodemailer sender, fake sender or escapeHtml of its own', () => {
    for (const gone of [
      'shared/module/mail/contracts/email-sender.ts',
      'shared/module/mail/nodemailer-email-sender.ts',
      'shared/module/mail/__test__/nodemailer-email-sender.spec.ts',
    ]) {
      expect(existsSync(join(packageRoot, gone)), gone).toBe(false);
    }
    expect(
      existsSync(join(srcRoot, '..', 'test', 'mail', 'fake-email-sender.ts')),
    ).toBe(false);

    // This file names them to look for them.
    const self = join(srcRoot, '..', 'test', 'layout.spec.ts');
    const scanned = [
      ...walk(srcRoot),
      ...walk(join(srcRoot, '..', 'test')),
    ].filter(
      (path) =>
        /\.(ts|sh)$/.test(path) && statSync(path).isFile() && path !== self,
    );
    expect(scanned.length).toBeGreaterThan(100);

    for (const file of scanned) {
      for (const name of [
        'EmailSender',
        'SendEmailParams',
        'NodemailerEmailSender',
        'FakeEmailSender',
        'escapeHtml',
      ]) {
        expect(read(file), `${rel(file)} ${name}`).not.toContain(name);
      }
    }
  });

  it('mail C21 runs the e-mail specs on InMemoryMailTransport with no vi.mock of a mail package', () => {
    const deliverySpec = read(
      join(
        packageRoot,
        'identity/invitation/__test__/email-invitation-delivery.spec.ts',
      ),
    );
    const moduleSpec = read(
      join(packageRoot, 'shared/module/mail/__test__/mail.module.spec.ts'),
    );
    expect(deliverySpec).toContain('new InMemoryMailTransport()');
    expect(deliverySpec).toContain('bootMail(');
    expect(moduleSpec).toContain('new FakeSmtpServer()');
    expect(moduleSpec).toContain('bootMail(');
    for (const id of ['mail C1 ', 'mail C2 ', 'mail C3 ', 'mail C4 ']) {
      expect(deliverySpec, id).toContain(`it('[C58] ${id}`);
    }

    const self = join(srcRoot, '..', 'test', 'layout.spec.ts');
    const specs = [
      ...walk(srcRoot),
      ...walk(join(srcRoot, '..', 'test')),
    ].filter((path) => path.endsWith('.spec.ts') && path !== self);
    expect(specs.length).toBeGreaterThan(100);
    for (const file of specs) {
      expect(read(file), rel(file)).not.toMatch(
        /vi\.mock\(\s*['"](nodemailer|@nestjs\/mail)/,
      );
    }
  });
});
