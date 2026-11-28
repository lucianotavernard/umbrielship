import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

const apiRoot = join(import.meta.dirname, '..');
const read = (path: string) => readFileSync(path, 'utf8');
const pkg = JSON.parse(read(join(apiRoot, 'package.json')));
const tsconfig = JSON.parse(read(join(apiRoot, 'tsconfig.json')));

const sources = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    if (name === 'generated' || name === 'node_modules') return [];
    const path = join(dir, name);
    return statSync(path).isDirectory()
      ? sources(path)
      : path.endsWith('.ts')
        ? [path]
        : [];
  });

const files = [
  ...sources(join(apiRoot, 'src')),
  ...sources(join(apiRoot, 'test')),
];

describe('api platform', () => {
  it('[C66] is an ES module on NestJS 12 and TypeScript 6, without tsc-alias or ts-loader', () => {
    expect(pkg.type).toBe('module');

    const declared = { ...pkg.dependencies, ...pkg.devDependencies };
    for (const name of [
      '@nestjs/common',
      '@nestjs/core',
      '@nestjs/platform-express',
      '@nestjs/bullmq',
      '@nestjs/config',
      '@nestjs/testing',
      '@nestjs/cli',
      '@nestjs/schematics',
    ]) {
      expect(declared[name], name).toMatch(/^\^12\./);
    }
    expect(declared.typescript).toMatch(/^\^6\./);
    expect(declared['tsc-alias']).toBeUndefined();
    expect(declared['ts-loader']).toBeUndefined();

    expect(pkg.scripts.build).toBe('nest build');
    expect(pkg.scripts['start:prod']).toBe('node dist/main');
  });

  it('authentication C16 declares @nestjs/authentication 0.1.8 exactly and no Passport or @nestjs/jwt package or import', () => {
    const declared = { ...pkg.dependencies, ...pkg.devDependencies };
    expect(pkg.dependencies['@nestjs/authentication']).toBe('0.1.8');

    const removed = [
      '@nestjs/passport',
      '@nestjs/jwt',
      'passport-jwt',
      '@types/passport-jwt',
    ];
    for (const name of removed) {
      expect(declared[name], name).toBeUndefined();
    }

    for (const file of files) {
      const code = read(file);
      for (const match of code.matchAll(
        /(?:\bfrom\s+|\bimport\s+|\bimport\s*\(\s*)'([^']+)'/g,
      )) {
        expect(
          removed.includes(match[1]) || match[1].startsWith('passport'),
          `${relative(apiRoot, file)} imports ${match[1]}`,
        ).toBe(false);
      }
    }
  });

  it('mail C19 declares @nestjs/mail 0.0.2 exactly and no nodemailer package or import', () => {
    const declared = { ...pkg.dependencies, ...pkg.devDependencies };
    expect(pkg.dependencies['@nestjs/mail']).toBe('0.0.2');
    expect(declared.nodemailer).toBeUndefined();
    expect(declared['@types/nodemailer']).toBeUndefined();

    const lock = JSON.parse(read(join(apiRoot, 'package-lock.json')));
    expect(lock.packages[''].dependencies['@nestjs/mail']).toBe('0.0.2');
    expect(lock.packages['node_modules/@nestjs/mail'].version).toBe('0.0.2');
    expect(lock.packages['node_modules/nodemailer']).toBeUndefined();
    expect(lock.packages['node_modules/@types/nodemailer']).toBeUndefined();

    for (const file of files) {
      const code = read(file);
      for (const match of code.matchAll(
        /(?:\bfrom\s+|\bimport\s+|\bimport\s*\(\s*)'([^']+)'/g,
      )) {
        expect(
          match[1],
          `${relative(apiRoot, file)} imports ${match[1]}`,
        ).not.toBe('nodemailer');
      }
    }
  });

  it('mail C17 enables shutdown hooks between NestFactory.create and app.listen', () => {
    const main = read(join(apiRoot, 'src', 'main.ts'));
    const create = main.indexOf('NestFactory.create');
    const hooks = main.indexOf('app.enableShutdownHooks()');
    const listen = main.indexOf('app.listen(');

    expect(create).toBeGreaterThan(-1);
    expect(hooks).toBeGreaterThan(create);
    expect(listen).toBeGreaterThan(hooks);
    expect(main.split('app.enableShutdownHooks()')).toHaveLength(2);
  });

  it('[C67] turns TypeScript strict on in every config the build reads, and no strict flag back off, apart from property initialization', () => {
    const buildConfig = JSON.parse(read(join(apiRoot, 'tsconfig.build.json')));

    expect(tsconfig.compilerOptions.strict).toBe(true);
    expect(buildConfig.extends).toBe('./tsconfig.json');

    for (const options of [
      tsconfig.compilerOptions,
      buildConfig.compilerOptions,
    ]) {
      for (const flag of [
        'strict',
        'strictNullChecks',
        'noImplicitAny',
        'strictBindCallApply',
        'strictFunctionTypes',
        'noImplicitThis',
        'alwaysStrict',
        'useUnknownInCatchVariables',
      ]) {
        expect(options[flag], flag).not.toBe(false);
      }
    }
  });

  it('[C68] uses .js specifiers for project files and no CommonJS in src and test', () => {
    // The quoted string after `from`, `import`, `import(` or a vi helper.
    const specifier =
      /(?:\bfrom\s+|\bimport\s*\(\s*|\bimport\s+|\bvi\.(?:mock|doMock|importActual|importMock)\(\s*)['"](\.{1,2}|\.{1,2}\/[^'"]*|@\/[^'"]*|@test\/[^'"]*)['"]/g;

    for (const file of files) {
      const code = read(file);
      const name = relative(apiRoot, file);

      for (const match of code.matchAll(specifier)) {
        expect(match[1], `${name} imports ${match[1]}`).toMatch(/\.(js|json)$/);
      }
      if (name !== 'test/platform.spec.ts') {
        expect(code, name).not.toMatch(
          /\brequire\(|module\.exports|__dirname|__filename/,
        );
      }
    }

    expect(
      read(join(apiRoot, 'src/package/shared/module/prisma/schema.prisma')),
    ).toMatch(/moduleFormat\s*=\s*"esm"/);
    expect(
      read(
        join(
          apiRoot,
          'src/package/shared/module/prisma/generated/prisma/client.ts',
        ),
      ),
    ).not.toMatch(/\brequire\(/);
    expect(tsconfig.compilerOptions.module).toBe('nodenext');
  });
});
