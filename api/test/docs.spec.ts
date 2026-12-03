import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

const repoRoot = join(import.meta.dirname, '..', '..');
const read = (path: string) => readFileSync(join(repoRoot, path), 'utf8');

const skillDir = '.cursor/skills/modular-architecture';
const skillFiles = [
  `${skillDir}/SKILL.md`,
  ...readdirSync(join(repoRoot, skillDir, 'references')).map(
    (name) => `${skillDir}/references/${name}`,
  ),
];

const expectAll = (text: string, tokens: string[], where: string) => {
  for (const token of tokens) {
    expect(text.includes(token), `${where} names ${token}`).toBe(true);
  }
};

// Case does not matter: `commonjs` and `CommonJS` are the same stale statement.
const expectNone = (text: string, tokens: string[], where: string) => {
  for (const token of tokens) {
    expect(
      text.toLowerCase().includes(token.toLowerCase()),
      `${where} still names ${token}`,
    ).toBe(false);
  }
};

// A glossary entry is a `**Term**:` line plus its paragraph, up to the next blank line.
const glossaryEntry = (context: string, term: string) => {
  const start = context.indexOf(`**${term}**:`);
  expect(start, `CONTEXT.md defines ${term}`).toBeGreaterThanOrEqual(0);
  const end = context.indexOf('\n\n', start);
  return context.slice(start, end === -1 ? undefined : end);
};

const roadmapItem = (roadmap: string, number: number) => {
  const start = roadmap.indexOf(`## ${number}. `);
  expect(start, `ROADMAP.md has item ${number}`).toBeGreaterThanOrEqual(0);
  const end = roadmap.indexOf('\n## ', start + 1);
  return roadmap.slice(start, end === -1 ? undefined : end);
};

describe('documents follow the acme platform', () => {
  it('[C73] AGENTS.md describes the running stack and the acme layout, and drops the old one', () => {
    const agents = read('AGENTS.md');

    expectAll(
      agents,
      [
        'Redis',
        'Mailpit',
        'REDIS_URL',
        'WEB_ORIGIN',
        'MAIL_HOST',
        'MAIL_PORT',
        'MAIL_FROM',
        'MAIL_USER',
        'MAIL_PASS',
        'npx prisma db seed',
        'Vitest',
        'oxlint',
        'ESM',
        'package/<context>/<aggregate>',
        'organizationId',
        'CustomerFacade',
        'GET /me',
        'Context7',
      ],
      'AGENTS.md',
    );
    expectNone(
      agents,
      [
        'core/interface',
        'core/entity',
        'core/use-case',
        'core/exception',
        'http/rest',
        'persistence/',
        'persistence.module',
        'PersistenceModule',
        'CommonJS',
        'tsc-alias',
        'ts-loader',
        'NestJS 11',
        'dist/src/main.js',
        'Jest',
        'whoami',
        'create the first User by hand',
      ],
      'AGENTS.md',
    );
  });

  it('[C74] CONTEXT.md defines the tenancy terms, keeps the old ones and scopes uniqueness by Organization', () => {
    const context = read('CONTEXT.md');

    for (const term of [
      'Organization',
      'Membership',
      'Role',
      'Invitation',
      'User',
      'Customer',
      'Vessel',
      'IMO number',
      'WorkOrder',
      'WorkOrderService',
      'WorkOrderServiceImage',
    ]) {
      glossaryEntry(context, term);
    }

    expectNone(context, ['MANAGER', 'DEVELOPER'], 'CONTEXT.md');
    expect(glossaryEntry(context, 'IMO number')).toContain(
      'within its Organization',
    );
    expect(glossaryEntry(context, 'Customer')).toContain(
      'within its Organization',
    );
  });

  it('[C75] the modular-architecture skill and the roadmap-execution skill describe the flat layout', () => {
    const skill = skillFiles.map(read).join('\n');

    expectAll(
      skill,
      [
        'package/<context>/<aggregate>',
        'contracts/',
        'I<Plural>Repository',
        '__test__',
        'Facade',
        'organizationId',
        '.js',
        'Vitest',
        'oxlint',
      ],
      'the modular-architecture skill',
    );
    expectNone(
      skill,
      [
        'core/entity',
        'core/interface',
        'core/use-case',
        'http/rest/controller',
        'persistence/repository',
        'core/exception',
        'persistence/',
        'persistence.module',
        'PersistenceModule',
        'Jest',
        'CommonJS',
        'tsc-alias',
        'ts-loader',
        'NestJS 11',
      ],
      'the modular-architecture skill',
    );

    expectNone(
      read('.cursor/skills/roadmap-execution/SKILL.md'),
      ['core/', 'persistence/'],
      'the roadmap-execution skill',
    );
  });

  it('[C76] ROADMAP.md marks items 5 and 6 built, keeps item 7 a proposal and drops the old routes', () => {
    const roadmap = read('ROADMAP.md');

    expect(roadmapItem(roadmap, 5)).toMatch(/\*\*Status:\*\* built/);
    expect(roadmapItem(roadmap, 6)).toMatch(/\*\*Status:\*\* built/);
    expect(roadmapItem(roadmap, 7)).not.toMatch(/\*\*Status:\*\*/);
    expect(roadmapItem(roadmap, 7)).toContain('(proposal)');
    expectNone(roadmap, ['whoami', 'by hand'], 'ROADMAP.md');
  });

  it('inspector C16 CONTEXT.md and AGENTS.md name the three Roles', () => {
    const context = read('CONTEXT.md');
    const role = context.split('**Role**:')[1].split('\n\n')[0];
    expect(role).toContain('`administrator`, `operator` or `inspector`');
    expect(role).toMatch(/`inspector` reads every record of its Organization/);

    const agents = read('AGENTS.md');
    expect(agents).toContain(
      'A Role (`administrator`, `operator`, `inspector`) belongs to a Membership.',
    );
  });

  it('template C13 CONTEXT.md has the InspectionTemplate entry', () => {
    const entry = glossaryEntry(read('CONTEXT.md'), 'InspectionTemplate');

    expect(entry).toContain('1 to 100 questions');
    expect(entry).toContain('`administrator`');
    expect(entry).toContain(
      'unique within its Organization, compared without case',
    );
  });

  it('assignment C16 CONTEXT.md has the InspectionAssignment entry', () => {
    const entry = glossaryEntry(read('CONTEXT.md'), 'InspectionAssignment');

    expect(entry).toContain('copy');
    expect(entry).toContain('WorkOrderService');
    expect(entry).toContain('`administrator`');
    expect(entry).toContain(
      'Editing or deleting the InspectionTemplate does not change it',
    );
    expect(entry).toContain(
      'deleted with its WorkOrder or its WorkOrderService',
    );
  });

  it('inspection C6 CONTEXT.md describes the question types and the Inspection', () => {
    const context = read('CONTEXT.md');
    const template = glossaryEntry(context, 'InspectionTemplate');
    for (const type of ['`TEXT`', '`YES_NO`', '`CONFORMITY`', '`SCORE`']) {
      expect(template).toContain(type);
    }

    const inspection = glossaryEntry(context, 'Inspection');
    expect(inspection).toContain('`inspector`');
    expect(inspection).toContain('`APPROVED` or `REPROVED`');
    expect(inspection).toContain('never edited');
    expect(inspection).toContain('discard');
    expect(inspection).toContain('cannot be deleted');
  });

  it('workforce C36 the documents describe the workforce as built', () => {
    const context = read('CONTEXT.md');
    const staff = glossaryEntry(context, 'Staff');
    expect(staff).toContain('not a User');
    expect(staff).toContain('specialty');
    expect(staff).toContain('phone');
    expect(staff).toContain(
      'unique within its Organization, compared without case',
    );
    const team = glossaryEntry(context, 'Team');
    expect(team).toContain('specialty');
    expect(team).toContain('Deleting it leaves its Staff with no Team');
    const assignment = glossaryEntry(context, 'Assignment');
    expect(assignment).toContain('one Staff or one Team');
    expect(assignment).toContain('at most one per WorkOrderService');
    expect(assignment).toContain(
      'deleted with its WorkOrder or its WorkOrderService',
    );
    expect(assignment).toContain('keeps its Staff or Team from being deleted');
    const inspection = glossaryEntry(context, 'Inspection');
    expect(inspection).toContain(
      'An InspectionAssignment holds any number of Inspections',
    );
    expect(inspection).not.toContain('An assignment holds');

    const agents = read('AGENTS.md');
    expectAll(
      agents,
      [
        '| `workforce` | `staff`, `team`, `assignment` |',
        '`WorkforceFacade`',
        '`WorkOrderModule` and `WorkforceModule`',
        'only through `WorkforceFacade`',
        // `identity` reads the others through their facades since AD-110.
        '`customer` and `workforce` import no context',
        '`identity` reads the other contexts only through `CustomerFacade.hasRecords`',
        '`staff`, `teams`, `assignments`',
        '`WorkforcePolicy.write` (`administrator`)',
      ],
      'AGENTS.md',
    );

    const item = roadmapItem(read('ROADMAP.md'), 8);
    expect(item).toContain('Workforce');
    expect(item).toContain('**Status:** built in `workforce`');
  });

  it('authorization C24 AGENTS.md, the modular-architecture skill and ROADMAP.md name @nestjs/authorization and its policies', () => {
    const named = [
      '@nestjs/authorization',
      'AuthorizationGuard',
      '@Can(',
      '@Can.Anyone()',
    ];
    const gone = ['@Roles', 'RolesGuard', 'InternalAdministratorGuard'];
    const roadmap = read('ROADMAP.md');

    for (const [where, text] of [
      ['AGENTS.md', read('AGENTS.md')],
      ['the modular-architecture skill', skillFiles.map(read).join('\n')],
      ['ROADMAP.md item 1', roadmapItem(roadmap, 1)],
    ] as const) {
      expectAll(text, named, where);
      expectNone(text, gone, where);
    }
    expectNone(roadmap, gone, 'ROADMAP.md');
  });
  it('mail C22 documents @nestjs/mail in AGENTS.md and the deploy guide', () => {
    const agents = read('AGENTS.md');
    const stack = agents
      .split('\n')
      .find((line) => line.startsWith('- API: NestJS 12'));
    expect(stack, 'AGENTS.md has the API stack line').toBeDefined();
    expectAll(
      stack!,
      ['@nestjs/mail', '0.0.2', 'SmtpTransport', 'retry: false'],
      'the stack line',
    );
    expectNone(agents, ['Nodemailer'], 'AGENTS.md');
    for (const file of skillFiles) {
      expectNone(read(file), ['Nodemailer'], file);
    }

    const guide = read('docs/deploy-vercel-supabase.md');
    const start = guide.indexOf('## 3. SMTP de produção');
    const end = guide.indexOf('\n## 4. ');
    expect(start).toBeGreaterThanOrEqual(0);
    const smtp = guide.slice(start, end);
    expectAll(
      smtp,
      [
        '`@nestjs/mail`',
        'o STARTTLS é obrigatório',
        'Fora de `localhost`',
        'Na porta 465 o TLS começa no primeiro byte; a 2465 não',
        "from '@nestjs/mail'",
      ],
      'deploy guide section 3',
    );
    expectNone(guide, ['nodemailer'], 'the deploy guide');
  });
});

describe('docs', () => {
  it('onboarding C23 CONTEXT.md has the Onboarding entry', () => {
    const entry = glossaryEntry(read('CONTEXT.md'), 'Onboarding');
    expect(entry).toContain('`completed`');
    expect(entry).toContain('`skipped`');
    expect(entry).toContain('User');
  });

  it('onboarding-replay C10 CONTEXT.md says Ver apresentação reopens the onboarding and records nothing', () => {
    const entry = glossaryEntry(read('CONTEXT.md'), 'Onboarding');
    expect(entry).toContain('"Ver apresentação"');
    expect(entry).toContain('user menu');
    expect(entry).toMatch(/"Ver apresentação"[^.]*records nothing/);
    // "at any time", not once: a sentence that keeps "records nothing" but limits the reopening fails.
    expect(entry).toMatch(/"Ver apresentação" in the user menu opens it[^.]*at any time[^.]*records nothing/);
  });
});
