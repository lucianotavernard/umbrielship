import { readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { Controller, Get, Logger, Module } from '@nestjs/common';
import type { INestApplication, Type } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import {
  AuthenticationGuard,
  AuthenticationModule,
} from '@nestjs/authentication';
import { AuthorizationGuard, AuthorizationModule } from '@nestjs/authorization';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { CustomerController } from '@/package/customer/customer/customer.controller.js';
import { CustomerPolicy } from '@/package/customer/customer.policy.js';
import { VesselController } from '@/package/customer/vessel/vessel.controller.js';
import { AuthenticateUserUseCase } from '@/package/identity/auth/authenticate-user.use-case.js';
import { AuthenticationController } from '@/package/identity/auth/authentication.controller.js';
import { JwtAuth } from '@/package/identity/auth/jwt-auth.provider.js';
import { ResolveSessionUseCase } from '@/package/identity/auth/resolve-session.use-case.js';
import { InvitationController } from '@/package/identity/invitation/invitation.controller.js';
import { OrganizationController } from '@/package/identity/organization/organization.controller.js';
import { UserController } from '@/package/identity/user/user.controller.js';
import type {
  Role,
  UserPayload,
} from '@/package/shared/module/auth/user-payload.js';
import { ConflictDomainException } from '@/package/shared/lib/exception/conflict-domain.exception.js';
import { ConfigModule } from '@/package/shared/module/config/config.module.js';
import { InspectionAssignmentController } from '@/package/work-order/inspection-assignment/inspection-assignment.controller.js';
import { InspectionTemplateController } from '@/package/work-order/inspection-template/inspection-template.controller.js';
import { InspectionController } from '@/package/work-order/inspection/inspection.controller.js';
import { DeleteWorkOrderServiceUseCase } from '@/package/work-order/work-order-service/delete-work-order-service.use-case.js';
import { DeleteWorkOrderUseCase } from '@/package/work-order/work-order/delete-work-order.use-case.js';
import { FetchWorkOrdersUseCase } from '@/package/work-order/work-order/fetch-work-orders.use-case.js';
import { WorkOrderServiceImageController } from '@/package/work-order/work-order-service-image/work-order-service-image.controller.js';
import { WorkOrderServiceController } from '@/package/work-order/work-order-service/work-order-service.controller.js';
import { WorkOrderController } from '@/package/work-order/work-order/work-order.controller.js';
import { AssignmentController } from '@/package/workforce/assignment/assignment.controller.js';
import { StaffController } from '@/package/workforce/staff/staff.controller.js';
import { TeamController } from '@/package/workforce/team/team.controller.js';

import { bootHttp, HTTP_JWT_SECRET } from '@test/http.js';

type Controller = abstract new (...args: never[]) => object;

const controllers: Controller[] = [
  CustomerController,
  VesselController,
  WorkOrderController,
  WorkOrderServiceController,
  WorkOrderServiceImageController,
  AuthenticationController,
  OrganizationController,
  UserController,
  InvitationController,
  InspectionTemplateController,
  InspectionAssignmentController,
  InspectionController,
  AssignmentController,
  StaffController,
  TeamController,
];

// Every use case a controller receives, read from the constructor's metadata.
const useCases = [
  ...new Set(
    controllers.flatMap(
      (controller) =>
        (Reflect.getMetadata('design:paramtypes', controller) ?? []) as Type[],
    ),
  ),
];

// The WorkOrder list shapes each item, so its fake answers an empty list.
const fakes = new Map(
  useCases.map((useCase) => [
    useCase,
    {
      handle: vi.fn(async (_input?: unknown) =>
        useCase === FetchWorkOrdersUseCase ? { workOrders: [], total: 0 } : {},
      ),
    },
  ]),
);

const calls = () =>
  [...fakes.values()].reduce(
    (total, fake) => total + fake.handle.mock.calls.length,
    0,
  );

const ORGANIZATION = '11111111-1111-4111-8111-111111111111';
const OTHER_ORGANIZATION = '22222222-2222-4222-8222-222222222222';
const ID = '33333333-3333-4333-8333-333333333333';

const users: Record<string, UserPayload> = {
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa': {
    sub: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    name: 'User',
    organizationId: ORGANIZATION,
    role: 'administrator',
    internal: false,
  },
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb': {
    sub: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    name: 'User',
    organizationId: ORGANIZATION,
    role: 'operator',
    internal: false,
  },
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc': {
    sub: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
    name: 'User',
    organizationId: ORGANIZATION,
    role: 'inspector',
    internal: false,
  },
  'dddddddd-dddd-4ddd-8ddd-dddddddddddd': {
    sub: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
    name: 'User',
    organizationId: ORGANIZATION,
    role: 'administrator',
    internal: true,
  },
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee': {
    sub: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
    name: 'User',
    organizationId: ORGANIZATION,
    role: 'operator',
    internal: true,
  },
  'ffffffff-ffff-4fff-8fff-ffffffffffff': {
    sub: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
    name: 'User',
    organizationId: ORGANIZATION,
    role: 'inspector',
    internal: true,
  },
};

const subOf = (role: Role, internal = false) =>
  Object.values(users).find(
    (user) => user.role === role && user.internal === internal,
  )!.sub;

const customerBody = {
  name: 'Atlantic',
  email: 'atlantic@example.com',
  phone: '11999999999',
  address: { address: 'Rua 1', state: 'SP', city: 'Santos' },
};
const vesselBody = {
  customerId: ID,
  imoNumber: 'IMO1234567',
  name: 'Aurora',
  type: 'CARGO',
  length: 12,
};
const workOrderBody = {
  vesselId: ID,
  startDate: '2026-01-01',
  endDate: '2026-01-02',
  status: 'PENDING',
};
const serviceBody = {
  name: 'Pintura',
  description: 'Casco',
  startDate: '2026-01-01',
  endDate: '2026-01-02',
  status: 'PENDING',
};

type Route = {
  method: 'post' | 'put' | 'delete';
  path: string;
  body?: object;
  file?: boolean;
};

const writeRoutes: Route[] = [
  { method: 'post', path: '/customers', body: customerBody },
  { method: 'put', path: `/customers/${ID}`, body: customerBody },
  { method: 'delete', path: `/customers/${ID}` },
  { method: 'post', path: '/vessels', body: vesselBody },
  {
    method: 'put',
    path: `/customers/${ID}/vessels/${ID}`,
    body: { ...vesselBody, imoNumber: undefined },
  },
  { method: 'delete', path: `/vessels/${ID}` },
  { method: 'post', path: '/work-orders', body: workOrderBody },
  {
    method: 'put',
    path: `/work-orders/${ID}`,
    body: { ...workOrderBody, vesselId: undefined },
  },
  { method: 'delete', path: `/work-orders/${ID}` },
  { method: 'post', path: `/work-orders/${ID}/services`, body: serviceBody },
  {
    method: 'put',
    path: `/work-orders/${ID}/services/${ID}`,
    body: serviceBody,
  },
  { method: 'delete', path: `/work-orders/${ID}/services/${ID}` },
  {
    method: 'post',
    path: `/work-orders/${ID}/services/${ID}/images`,
    file: true,
  },
  { method: 'delete', path: `/work-orders/${ID}/services/${ID}/images/${ID}` },
];

const readRoutes = [
  '/customers',
  `/customers/${ID}`,
  '/vessels',
  `/vessels/${ID}`,
  '/work-orders',
  `/work-orders/${ID}`,
  `/work-orders/${ID}/services`,
  `/work-orders/${ID}/services/${ID}`,
  `/work-orders/${ID}/services/${ID}/images`,
];

const uploads = join(process.cwd(), 'uploads', 'work-order-service-images');
const uploaded = () => {
  try {
    return readdirSync(uploads);
  } catch {
    return [];
  }
};

// Every handler of the API, with what it declares to the authorization guard.
type Rule =
  | 'writer' // @Can(CustomerPolicy | WorkOrderPolicy, 'write')
  | 'inspections' // @Can(WorkOrderPolicy, 'manageInspections')
  | 'inspector' // @Can(WorkOrderPolicy, 'inspect')
  | 'workforce' // @Can(WorkforcePolicy, 'write')
  | 'internal' // @Can(IdentityPolicy, 'administerPlatform')
  | 'anyone' // @Can.Anyone()
  | 'public'; // @Public()

type Handler = {
  method: 'get' | 'post' | 'put' | 'delete';
  path: string;
  body?: object;
  file?: boolean;
  rule: Rule;
};

const templateBody = {
  name: 'Casco',
  items: [{ label: 'Pintura', type: 'TEXT' }],
};
const staffBody = {
  name: 'Ana',
  specialty: 'Pintura',
  email: 'ana@example.com',
  phone: '11999999999',
};
const teamBody = { name: 'Alfa', specialty: 'Pintura' };

const handlers: Handler[] = [
  ...writeRoutes.map((route) => ({ ...route, rule: 'writer' as const })),
  { method: 'get', path: '/customers', rule: 'anyone' },
  { method: 'get', path: `/customers/${ID}`, rule: 'anyone' },
  { method: 'get', path: '/vessels', rule: 'anyone' },
  { method: 'get', path: `/vessels/${ID}`, rule: 'anyone' },
  { method: 'get', path: '/work-orders', rule: 'anyone' },
  { method: 'get', path: `/work-orders/${ID}`, rule: 'anyone' },
  { method: 'get', path: `/work-orders/${ID}/services`, rule: 'anyone' },
  { method: 'get', path: `/work-orders/${ID}/services/${ID}`, rule: 'anyone' },
  {
    method: 'get',
    path: `/work-orders/${ID}/services/${ID}/images`,
    rule: 'anyone',
  },
  {
    method: 'post',
    path: '/sessions',
    body: { email: 'ana@example.com', password: 'password123' },
    rule: 'public',
  },
  { method: 'get', path: '/me', rule: 'anyone' },
  {
    method: 'post',
    path: '/me/onboarding',
    body: { outcome: 'completed' },
    rule: 'anyone',
  },
  {
    method: 'post',
    path: '/organizations/switch',
    body: { organizationId: ORGANIZATION },
    rule: 'anyone',
  },
  {
    method: 'post',
    path: '/invitations',
    body: { userId: ID, organizationId: ORGANIZATION, role: 'operator' },
    rule: 'internal',
  },
  { method: 'post', path: `/invitations/${ID}/resend`, rule: 'internal' },
  {
    method: 'post',
    path: '/invitations/accept',
    body: { secret: 'secret' },
    rule: 'public',
  },
  { method: 'get', path: '/organizations', rule: 'internal' },
  {
    method: 'post',
    path: '/organizations',
    body: { name: 'Org', email: 'org@example.com' },
    rule: 'internal',
  },
  { method: 'get', path: `/organizations/${ID}`, rule: 'internal' },
  { method: 'delete', path: `/organizations/${ID}`, rule: 'internal' },
  { method: 'get', path: `/organizations/${ID}/users`, rule: 'internal' },
  { method: 'get', path: `/organizations/${ID}/roles`, rule: 'internal' },
  { method: 'get', path: `/organizations/${ID}/invitations`, rule: 'internal' },
  {
    method: 'get',
    path: `/users?not_in_organization=${ID}`,
    rule: 'internal',
  },
  {
    method: 'post',
    path: '/users',
    body: {
      name: 'Ana',
      email: 'ana@example.com',
      password: 'password123',
      role: 'operator',
      organizationId: ORGANIZATION,
    },
    rule: 'internal',
  },
  { method: 'get', path: '/inspection-templates', rule: 'anyone' },
  { method: 'get', path: `/inspection-templates/${ID}`, rule: 'anyone' },
  {
    method: 'post',
    path: '/inspection-templates',
    body: templateBody,
    rule: 'inspections',
  },
  {
    method: 'put',
    path: `/inspection-templates/${ID}`,
    body: templateBody,
    rule: 'inspections',
  },
  {
    method: 'delete',
    path: `/inspection-templates/${ID}`,
    rule: 'inspections',
  },
  { method: 'get', path: '/inspection-assignments', rule: 'anyone' },
  {
    method: 'get',
    path: `/work-orders/${ID}/inspection-assignments`,
    rule: 'anyone',
  },
  {
    method: 'post',
    path: `/work-orders/${ID}/inspection-assignments`,
    body: { templateId: ID },
    rule: 'inspections',
  },
  {
    method: 'delete',
    path: `/work-orders/${ID}/inspection-assignments/${ID}`,
    rule: 'inspections',
  },
  {
    method: 'post',
    path: `/work-orders/${ID}/inspection-assignments/${ID}/inspections`,
    body: { result: 'APPROVED', answers: [] },
    rule: 'inspector',
  },
  {
    method: 'post',
    path: `/work-orders/${ID}/inspection-assignments/${ID}/inspections/${ID}/discard`,
    rule: 'inspector',
  },
  { method: 'get', path: '/assignments', rule: 'anyone' },
  { method: 'get', path: '/staff', rule: 'anyone' },
  { method: 'get', path: `/staff/${ID}`, rule: 'anyone' },
  { method: 'post', path: '/staff', body: staffBody, rule: 'workforce' },
  { method: 'put', path: `/staff/${ID}`, body: staffBody, rule: 'workforce' },
  { method: 'delete', path: `/staff/${ID}`, rule: 'workforce' },
  { method: 'get', path: '/teams', rule: 'anyone' },
  { method: 'post', path: '/teams', body: teamBody, rule: 'workforce' },
  { method: 'put', path: `/teams/${ID}`, body: teamBody, rule: 'workforce' },
  { method: 'delete', path: `/teams/${ID}`, rule: 'workforce' },
];

const by = (rule: Rule) => handlers.filter((handler) => handler.rule === rule);
const label = ({ method, path }: Handler) => `${method.toUpperCase()} ${path}`;

const removeNewUploads = (before: string[]) => {
  for (const file of uploaded()) {
    if (!before.includes(file)) rmSync(join(uploads, file));
  }
};

describe('Authorization guard over HTTP', () => {
  let app: INestApplication;
  let tokens: Record<string, string>;

  beforeAll(async () => {
    let sign: (sub: string) => string;
    ({ app, sign } = await bootHttp({
      controllers: controllers as Type[],
      providers: [...fakes].map(([useCase, fake]) => ({
        provide: useCase,
        useValue: fake,
      })),
      users,
    }));

    tokens = Object.fromEntries(
      Object.keys(users).map((sub) => [sub, sign(sub)]),
    );

    // The fake use cases answer {}, so an allowed read that shapes its answer fails with 500;
    // only whether the guard let the call through matters here.
    app.useLogger(false);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    for (const fake of fakes.values()) fake.handle.mockClear();
  });

  const send = (route: Route, sub: string, body = route.body) => {
    const call = request(app.getHttpServer())
      [route.method](route.path)
      .set('Authorization', `Bearer ${tokens[sub]}`);

    if (route.file) {
      return call.attach('file', Buffer.from('image'), 'photo.png');
    }

    return body ? call.send(body) : call;
  };

  it('inspector C7 refuses each of the 14 write routes to an inspector with 403 and calls no use case', async () => {
    expect(writeRoutes).toHaveLength(14);

    for (const route of writeRoutes) {
      const response = await send(route, subOf('inspector'));

      expect(response.status, `${route.method} ${route.path}`).toBe(403);
    }

    expect(calls()).toBe(0);
  });

  it('inspector C8 answers 403 before validation and before any read', async () => {
    const invalid = await send(writeRoutes[0], subOf('inspector'), {
      email: 'not an email',
    });
    expect(invalid.status).toBe(403);

    const operatorInvalid = await send(writeRoutes[0], subOf('operator'), {
      email: 'not an email',
    });
    expect(operatorInvalid.status).toBe(400);

    const otherOrganization = await send(
      { method: 'delete', path: `/customers/${OTHER_ORGANIZATION}` },
      subOf('inspector'),
    );
    expect(otherOrganization.status).toBe(403);

    expect(calls()).toBe(0);
  });

  it('inspector C9 writes no file when an inspector uploads an image', async () => {
    const before = uploaded();

    const response = await send(writeRoutes[12], subOf('inspector'));

    expect(response.status).toBe(403);
    expect(uploaded()).toEqual(before);
  });

  it('inspector C10 lets administrator and operator through each of the 14 write routes', async () => {
    const before = uploaded();

    try {
      for (const role of ['administrator', 'operator'] as const) {
        for (const route of writeRoutes) {
          const handled = calls();
          const response = await send(route, subOf(role));

          expect(
            response.status,
            `${role} ${route.method} ${route.path}`,
          ).not.toBe(403);
          expect(calls(), `${role} ${route.method} ${route.path}`).toBe(
            handled + 1,
          );
        }
      }
    } finally {
      for (const file of uploaded()) {
        if (!before.includes(file)) rmSync(join(uploads, file));
      }
    }
  });

  it('inspector C11 lets an inspector through each of the 9 read routes', async () => {
    expect(readRoutes).toHaveLength(9);

    for (const path of readRoutes) {
      const handled = calls();
      const response = await request(app.getHttpServer())
        .get(path)
        .set('Authorization', `Bearer ${tokens[subOf('inspector')]}`);

      expect(response.status, path).not.toBe(403);
      expect(calls(), path).toBe(handled + 1);
    }
  });

  it('inspector C12 lets an operator create a Customer', async () => {
    const response = await send(writeRoutes[0], subOf('operator'));

    expect(response.status).toBe(201);
    expect(calls()).toBe(1);
  });

  it('inspector C14 answers 403 with statusCode 403 and message Forbidden', async () => {
    const response = await send(writeRoutes[0], subOf('inspector'));

    expect(response.body).toEqual({ statusCode: 403, message: 'Forbidden' });
  });

  it('authentication C8 answers 401 to an anonymous POST /customers, 403 to an inspector and 201 to an operator', async () => {
    const anonymous = await request(app.getHttpServer())
      .post('/customers')
      .send(customerBody);
    expect(anonymous.status).toBe(401);
    expect(anonymous.body.errorCode).toBe('missing_credentials');

    expect((await send(writeRoutes[0], subOf('inspector'))).status).toBe(403);
    expect(calls()).toBe(0);

    expect((await send(writeRoutes[0], subOf('operator'))).status).toBe(201);
    expect(calls()).toBe(1);
  });

  it('authentication C9 answers GET /organizations with 401 anonymous, 403 to an ordinary administrator and 200 to an internal administrator', async () => {
    const get = (sub?: string) => {
      const call = request(app.getHttpServer()).get('/organizations');
      return sub ? call.set('Authorization', `Bearer ${tokens[sub]}`) : call;
    };

    expect((await get()).status).toBe(401);
    expect((await get(subOf('administrator'))).status).toBe(403);
    expect(calls()).toBe(0);
    expect((await get(subOf('administrator', true))).status).toBe(200);
    expect(calls()).toBe(1);
  });

  it('inspector C1 POST /users accepts role inspector and refuses auditor', async () => {
    const body = {
      name: 'Ines',
      email: 'ines@example.com',
      password: 'password123',
      organizationId: ORGANIZATION,
    };

    const created = await request(app.getHttpServer())
      .post('/users')
      .set('Authorization', `Bearer ${tokens[subOf('administrator', true)]}`)
      .send({ ...body, role: 'inspector' });

    expect(created.status).toBe(201);
    const [createUser] = [...fakes.values()].filter(
      (fake) => fake.handle.mock.calls.length > 0,
    );
    expect(createUser.handle.mock.calls[0][0]).toMatchObject({
      role: 'inspector',
    });

    const refused = await request(app.getHttpServer())
      .post('/users')
      .set('Authorization', `Bearer ${tokens[subOf('administrator', true)]}`)
      .send({ ...body, role: 'auditor' });

    expect(refused.status).toBe(400);
  });

  it('inspector C3 POST /invitations accepts role inspector', async () => {
    const response = await request(app.getHttpServer())
      .post('/invitations')
      .set('Authorization', `Bearer ${tokens[subOf('administrator', true)]}`)
      .send({ userId: ID, organizationId: ORGANIZATION, role: 'inspector' });

    expect(response.status).toBe(201);
    const [sendInvitation] = [...fakes.values()].filter(
      (fake) => fake.handle.mock.calls.length > 0,
    );
    expect(sendInvitation.handle.mock.calls[0][0]).toMatchObject({
      role: 'inspector',
    });
  });

  it('inspector C30 keeps the statuses of /me, /invitations and /organizations/:id/roles', async () => {
    const me = await request(app.getHttpServer()).get('/me');
    expect(me.status).toBe(401);

    const invitation = await request(app.getHttpServer())
      .post('/invitations')
      .set('Authorization', `Bearer ${tokens[subOf('administrator', true)]}`)
      .send({ userId: ID, organizationId: ORGANIZATION, role: 'auditor' });
    expect(invitation.status).toBe(400);

    const roles = await request(app.getHttpServer())
      .get(`/organizations/${ORGANIZATION}/roles`)
      .set('Authorization', `Bearer ${tokens[subOf('administrator')]}`);
    expect(roles.status).toBe(403);
  });

  it('inspection C41 answers 409 when an inspected WorkOrder or service is deleted', async () => {
    fakes
      .get(DeleteWorkOrderUseCase)!
      .handle.mockRejectedValueOnce(
        new ConflictDomainException('Work order has inspections'),
      );
    fakes
      .get(DeleteWorkOrderServiceUseCase)!
      .handle.mockRejectedValueOnce(
        new ConflictDomainException('Work order service has inspections'),
      );

    const workOrder = await send(
      { method: 'delete', path: `/work-orders/${ID}` },
      subOf('operator'),
    );
    const service = await send(
      { method: 'delete', path: `/work-orders/${ID}/services/${ID}` },
      subOf('operator'),
    );

    expect([workOrder.status, workOrder.body.message]).toEqual([
      409,
      'Work order has inspections',
    ]);
    expect([service.status, service.body.message]).toEqual([
      409,
      'Work order service has inspections',
    ]);
  });

  // A handler called by `sub` (or with no token), with its own body unless one is given.
  const call = (handler: Handler, sub?: string, body = handler.body) => {
    let pending = request(app.getHttpServer())[handler.method](handler.path);
    if (sub) pending = pending.set('Authorization', `Bearer ${tokens[sub]}`);
    if (handler.file) {
      return pending.attach('file', Buffer.from('image'), 'photo.png');
    }
    return body ? pending.send(body) : pending;
  };

  const expectDenied = async (handler: Handler, sub: string, body?: object) => {
    const handled = calls();
    const response = await call(handler, sub, body ?? handler.body);
    const who = `${users[sub].role} internal=${users[sub].internal} ${label(handler)}`;

    expect(response.status, who).toBe(403);
    expect(response.body, who).toEqual({
      statusCode: 403,
      message: 'Forbidden',
    });
    expect(calls(), who).toBe(handled);
  };

  const expectAllowed = async (handler: Handler, sub: string) => {
    const handled = calls();
    const response = await call(handler, sub);
    const who = `${users[sub].role} internal=${users[sub].internal} ${label(handler)}`;

    expect([401, 403], who).not.toContain(response.status);
    expect(calls(), who).toBe(handled + 1);
  };

  it('authorization C1 answers 403 Forbidden to an inspector on each of the 14 write handlers and calls no use case', async () => {
    expect(by('writer')).toHaveLength(14);

    for (const handler of by('writer')) {
      await expectDenied(handler, subOf('inspector'));
    }

    expect(calls()).toBe(0);
  });

  it('authorization C2 lets an administrator and an operator through each of the 14 write handlers', async () => {
    const before = uploaded();

    try {
      for (const role of ['administrator', 'operator'] as const) {
        for (const handler of by('writer')) {
          await expectAllowed(handler, subOf(role));
        }
      }
    } finally {
      removeNewUploads(before);
    }
  });

  it('authorization C3 answers 403 to an inspector before validation and writes no uploaded file', async () => {
    const [createCustomer] = by('writer');
    const upload = by('writer').find((handler) => handler.file)!;
    const before = uploaded();

    try {
      await expectDenied(createCustomer, subOf('inspector'), {
        ...customerBody,
        email: 'not an email',
      });
      await expectDenied(upload, subOf('inspector'));

      expect(uploaded()).toEqual(before);
    } finally {
      removeNewUploads(before);
    }
  });

  it('authorization C4 answers 403 to an operator and an inspector on the 5 InspectionTemplate and InspectionAssignment writes and lets an administrator through', async () => {
    expect(by('inspections').map(label)).toEqual([
      'POST /inspection-templates',
      `PUT /inspection-templates/${ID}`,
      `DELETE /inspection-templates/${ID}`,
      `POST /work-orders/${ID}/inspection-assignments`,
      `DELETE /work-orders/${ID}/inspection-assignments/${ID}`,
    ]);

    for (const handler of by('inspections')) {
      for (const role of ['operator', 'inspector'] as const) {
        // An empty body would answer 400 if validation ran first.
        await expectDenied(handler, subOf(role), {});
      }
      await expectAllowed(handler, subOf('administrator'));
    }
  });

  it('authorization C5 answers 403 to an administrator and an operator on the 2 Inspection writes and lets an inspector through', async () => {
    expect(by('inspector')).toHaveLength(2);

    for (const handler of by('inspector')) {
      for (const role of ['administrator', 'operator'] as const) {
        await expectDenied(handler, subOf(role));
        await expectDenied(handler, subOf(role, true));
      }
      await expectAllowed(handler, subOf('inspector'));
    }
  });

  it('authorization C6 answers 403 to an operator and an inspector on the 6 Staff and Team writes and lets an administrator through', async () => {
    expect(by('workforce').map(label)).toEqual([
      'POST /staff',
      `PUT /staff/${ID}`,
      `DELETE /staff/${ID}`,
      'POST /teams',
      `PUT /teams/${ID}`,
      `DELETE /teams/${ID}`,
    ]);

    for (const handler of by('workforce')) {
      for (const role of ['operator', 'inspector'] as const) {
        await expectDenied(handler, subOf(role));
      }
      await expectAllowed(handler, subOf('administrator'));
    }
  });

  it('authorization C7 lets every Role through each of the 20 read handlers', async () => {
    expect(by('anyone').map(label).sort()).toEqual(
      [
        'GET /customers',
        `GET /customers/${ID}`,
        'GET /vessels',
        `GET /vessels/${ID}`,
        'GET /me',
        'POST /me/onboarding',
        'POST /organizations/switch',
        'GET /inspection-assignments',
        `GET /work-orders/${ID}/inspection-assignments`,
        'GET /inspection-templates',
        `GET /inspection-templates/${ID}`,
        `GET /work-orders/${ID}/services/${ID}/images`,
        `GET /work-orders/${ID}/services`,
        `GET /work-orders/${ID}/services/${ID}`,
        'GET /work-orders',
        `GET /work-orders/${ID}`,
        'GET /assignments',
        'GET /staff',
        `GET /staff/${ID}`,
        'GET /teams',
      ].sort(),
    );

    for (const handler of by('anyone')) {
      for (const role of ['administrator', 'operator', 'inspector'] as const) {
        await expectAllowed(handler, subOf(role));
      }
    }
  });

  it('authorization C8 answers 403 on the 11 internal administration handlers to all but an internal administrator', async () => {
    expect(by('internal')).toHaveLength(11);

    for (const handler of by('internal')) {
      await expectDenied(handler, subOf('administrator'));
      await expectDenied(handler, subOf('operator', true));
      await expectDenied(handler, subOf('inspector', true));
      await expectAllowed(handler, subOf('administrator', true));
    }
  });

  it('authorization C9 answers 401 without a token on every handler that is not Public and writes no uploaded file', async () => {
    const guarded = handlers.filter((handler) => handler.rule !== 'public');
    expect(guarded).toHaveLength(58);
    const before = uploaded();

    try {
      for (const handler of guarded) {
        const response = await call(handler);

        expect(response.status, label(handler)).toBe(401);
      }

      expect(calls()).toBe(0);
      expect(uploaded()).toEqual(before);
    } finally {
      removeNewUploads(before);
    }
  });

  it('authorization C10 runs the 2 Public handlers without a token', async () => {
    expect(by('public').map(label)).toEqual([
      'POST /sessions',
      'POST /invitations/accept',
    ]);
    fakes
      .get(AuthenticateUserUseCase)!
      .handle.mockResolvedValueOnce({ accessToken: 'token' } as never);

    const signIn = await call(by('public')[0]);
    expect(signIn.status).toBe(201);
    expect(signIn.body).toEqual({ access_token: 'token' });
    expect(calls()).toBe(1);

    const accept = await call(by('public')[1]);
    expect([401, 403]).not.toContain(accept.status);
    expect(calls()).toBe(2);
  });
});

// The guard list of AuthModule, swapped: authorization before authentication.
const sessionUsers = new Map(
  Object.values(users).map((user) => [user.sub, user]),
);

@Module({
  imports: [
    ConfigModule,
    AuthenticationModule.forRoot({
      globalGuard: false,
      accessToken: { key: HTTP_JWT_SECRET, ttl: '1h' },
      refreshToken: false,
    }),
    AuthorizationModule.forRoot({ globalGuard: false }),
  ],
  providers: [
    { provide: APP_GUARD, useExisting: AuthorizationGuard },
    { provide: APP_GUARD, useExisting: AuthenticationGuard },
  ],
})
class SwappedAuthModule {}

describe('AuthModule guard order', () => {
  it('authorization C17 refuses to start when AuthenticationGuard is registered after AuthorizationGuard', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [SwappedAuthModule],
      controllers: [CustomerController],
      providers: [
        JwtAuth,
        CustomerPolicy,
        {
          provide: ResolveSessionUseCase,
          useValue: {
            handle: async ({ userId }: { userId: string }) =>
              sessionUsers.get(userId),
          },
        },
        ...[...fakes.keys()]
          .filter((useCase) =>
            (
              (Reflect.getMetadata('design:paramtypes', CustomerController) ??
                []) as Type[]
            ).includes(useCase),
          )
          .map((useCase) => ({
            provide: useCase,
            useValue: fakes.get(useCase),
          })),
      ],
    }).compile();
    const swapped = moduleRef.createNestApplication({ logger: false });

    await expect(swapped.init()).rejects.toThrow(
      /AuthorizationGuard runs before AuthenticationGuard/,
    );
    await swapped.close().catch(() => undefined);
  });
});

@Controller('/probe')
class ProbeController {
  @Get()
  undeclared() {
    return { ran: true };
  }
}

describe('Handlers that declare no check', () => {
  it('authorization C18 boots the 60 handlers without logging one that declares no check and denies a handler that declares none', async () => {
    const errors = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    let probe: INestApplication | undefined;

    try {
      let sign: (sub: string) => string;
      ({ app: probe, sign } = await bootHttp({
        controllers: [...(controllers as Type[]), ProbeController],
        providers: [...fakes].map(([useCase, fake]) => ({
          provide: useCase,
          useValue: fake,
        })),
        users,
      }));

      // The package logs one line naming every handler it denies by default: only the probe.
      const denied = errors.mock.calls
        .map(([message]) => String(message))
        .filter((message) => message.includes('denies every call to'));
      expect(denied).toHaveLength(1);
      expect(denied[0]).toMatch(
        /^AuthorizationGuard denies every call to ProbeController\.undeclared: it declares no check/,
      );

      const response = await request(probe.getHttpServer())
        .get('/probe')
        .set('Authorization', `Bearer ${sign(subOf('administrator', true))}`);
      expect(response.status).toBe(403);
      expect(response.body).toEqual({ statusCode: 403, message: 'Forbidden' });
    } finally {
      errors.mockRestore();
      await probe?.close();
    }
  });
});
