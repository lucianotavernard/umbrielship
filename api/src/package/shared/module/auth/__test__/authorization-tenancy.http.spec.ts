import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { CustomerFacade } from '@/package/customer/customer.facade.js';
import { CreateCustomerUseCase } from '@/package/customer/customer/create-customer.use-case.js';
import { CustomerController } from '@/package/customer/customer/customer.controller.js';
import { DeleteCustomerUseCase } from '@/package/customer/customer/delete-customer.use-case.js';
import { EditCustomerUseCase } from '@/package/customer/customer/edit-customer.use-case.js';
import { FetchCustomersUseCase } from '@/package/customer/customer/fetch-customers.use-case.js';
import { GetCustomerByIdUseCase } from '@/package/customer/customer/get-customer-by-id.use-case.js';
import type { UserPayload } from '@/package/shared/module/auth/user-payload.js';
import { CreateWorkOrderUseCase } from '@/package/work-order/work-order/create-work-order.use-case.js';
import { DeleteWorkOrderUseCase } from '@/package/work-order/work-order/delete-work-order.use-case.js';
import { EditWorkOrderUseCase } from '@/package/work-order/work-order/edit-work-order.use-case.js';
import { FetchWorkOrdersUseCase } from '@/package/work-order/work-order/fetch-work-orders.use-case.js';
import { GetWorkOrderByIdUseCase } from '@/package/work-order/work-order/get-work-order-by-id.use-case.js';
import { WorkOrderController } from '@/package/work-order/work-order/work-order.controller.js';
import { CreateStaffUseCase } from '@/package/workforce/staff/create-staff.use-case.js';
import { DeleteStaffUseCase } from '@/package/workforce/staff/delete-staff.use-case.js';
import { FetchStaffUseCase } from '@/package/workforce/staff/fetch-staff.use-case.js';
import { GetStaffByIdUseCase } from '@/package/workforce/staff/get-staff-by-id.use-case.js';
import { StaffController } from '@/package/workforce/staff/staff.controller.js';
import { UpdateStaffUseCase } from '@/package/workforce/staff/update-staff.use-case.js';

import { makeCustomer, makeVessel, makeWorkOrder } from '@test/factory.js';
import { bootHttp } from '@test/http.js';
import { InMemoryCustomersRepository } from '@test/repositories/in-memory-customers-repository.js';
import { InMemoryVesselsRepository } from '@test/repositories/in-memory-vessels-repository.js';
import { InMemoryWorkOrdersRepository } from '@test/repositories/in-memory-work-orders-repository.js';
import { inMemoryWorkforce, makeStaff } from '@test/workforce.js';

const ORGANIZATION_A = '11111111-1111-4111-8111-111111111111';
const ORGANIZATION_B = '22222222-2222-4222-8222-222222222222';
const SUB = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

// One record of each kind per Organization: the `a` ids are A's, the `b` ids are B's.
const ids = {
  customer: {
    a: 'c0000000-0000-4000-8000-00000000000a',
    b: 'c0000000-0000-4000-8000-00000000000b',
  },
  vessel: {
    a: 'd0000000-0000-4000-8000-00000000000a',
    b: 'd0000000-0000-4000-8000-00000000000b',
  },
  workOrder: {
    a: 'e0000000-0000-4000-8000-00000000000a',
    b: 'e0000000-0000-4000-8000-00000000000b',
  },
  staff: {
    a: 'f0000000-0000-4000-8000-00000000000a',
    b: 'f0000000-0000-4000-8000-00000000000b',
  },
};

const users: Record<string, UserPayload> = {
  [SUB]: {
    sub: SUB,
    name: 'Administrator of A',
    organizationId: ORGANIZATION_A,
    role: 'administrator',
    internal: false,
  },
};

const customerBody = {
  name: 'Atlantic',
  email: 'atlantic@example.com',
  phone: '11999999999',
  address: { address: 'Rua 1', state: 'SP', city: 'Santos' },
};

describe('Tenancy behind the policies', () => {
  let app: INestApplication;
  let token: string;

  beforeAll(async () => {
    const customers = new InMemoryCustomersRepository();
    const vessels = new InMemoryVesselsRepository(customers);
    const workOrders = new InMemoryWorkOrdersRepository();
    const workforce = inMemoryWorkforce();

    for (const [side, organizationId] of [
      ['a', ORGANIZATION_A],
      ['b', ORGANIZATION_B],
    ] as const) {
      customers.items.push(
        makeCustomer(
          { organizationId, email: `${side}@example.com` },
          ids.customer[side],
        ),
      );
      vessels.items.push(
        makeVessel(
          { organizationId, customerId: ids.customer[side] },
          ids.vessel[side],
        ),
      );
      workOrders.items.push(
        makeWorkOrder(
          { organizationId, vesselId: ids.vessel[side] },
          ids.workOrder[side],
        ),
      );
      workforce.staff.items.push(
        makeStaff(
          { organizationId, email: `staff-${side}@example.com` },
          ids.staff[side],
        ),
      );
    }

    let sign: (sub: string) => string;
    ({ app, sign } = await bootHttp({
      controllers: [CustomerController, WorkOrderController, StaffController],
      providers: [
        { provide: CreateCustomerUseCase, useValue: {} },
        { provide: DeleteCustomerUseCase, useValue: {} },
        {
          provide: EditCustomerUseCase,
          useValue: new EditCustomerUseCase(customers),
        },
        { provide: FetchCustomersUseCase, useValue: {} },
        { provide: GetCustomerByIdUseCase, useValue: {} },
        { provide: CreateWorkOrderUseCase, useValue: {} },
        { provide: DeleteWorkOrderUseCase, useValue: {} },
        { provide: EditWorkOrderUseCase, useValue: {} },
        { provide: FetchWorkOrdersUseCase, useValue: {} },
        {
          provide: GetWorkOrderByIdUseCase,
          useValue: new GetWorkOrderByIdUseCase(
            workOrders,
            new CustomerFacade(vessels, customers),
          ),
        },
        { provide: CreateStaffUseCase, useValue: {} },
        {
          provide: DeleteStaffUseCase,
          useValue: new DeleteStaffUseCase(
            workforce.staff,
            workforce.assignments,
          ),
        },
        { provide: FetchStaffUseCase, useValue: {} },
        { provide: GetStaffByIdUseCase, useValue: {} },
        { provide: UpdateStaffUseCase, useValue: {} },
      ],
      users,
    }));
    token = sign(SUB);
  });

  afterAll(async () => {
    await app.close();
  });

  const as = (method: 'get' | 'put' | 'delete', path: string) =>
    request(app.getHttpServer())
      [method](path)
      .set('Authorization', `Bearer ${token}`);

  it("authorization C11 answers 404, not 403, to an administrator for another Organization's Customer, WorkOrder and Staff", async () => {
    // Organization B's records: the policy lets the Role through, the repository finds nothing.
    expect(
      (await as('put', `/customers/${ids.customer.b}`).send(customerBody))
        .status,
    ).toBe(404);
    expect((await as('get', `/work-orders/${ids.workOrder.b}`)).status).toBe(
      404,
    );
    expect((await as('delete', `/staff/${ids.staff.b}`)).status).toBe(404);

    // Organization A's records answer as the handlers do.
    expect(
      (await as('put', `/customers/${ids.customer.a}`).send(customerBody))
        .status,
    ).toBe(200);
    expect((await as('get', `/work-orders/${ids.workOrder.a}`)).status).toBe(
      200,
    );
    expect((await as('delete', `/staff/${ids.staff.a}`)).status).toBe(204);
  });
});
