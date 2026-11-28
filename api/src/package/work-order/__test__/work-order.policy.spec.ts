import type { ExecutionContext } from '@nestjs/common';
import { describe, expect, it } from 'vitest';

import type {
  Role,
  UserPayload,
} from '@/package/shared/module/auth/user-payload.js';

import {
  assigneeInBody,
  assigneeInServices,
  servicesInBody,
  WorkOrderPolicy,
} from '../work-order.policy.js';

const ROLES: Role[] = ['administrator', 'operator', 'inspector'];

const userOf = (role: Role, internal: boolean): UserPayload => ({
  sub: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  name: 'User',
  organizationId: '11111111-1111-4111-8111-111111111111',
  role,
  internal,
});

const contextOf = (body: unknown) =>
  ({
    switchToHttp: () => ({ getRequest: () => ({ body }) }),
  }) as unknown as ExecutionContext;

// The Roles an ability returns the literal `true` for, internal or not.
const allowedBy = (ability: (user: UserPayload) => boolean) =>
  [true, false].flatMap((internal) =>
    ROLES.filter((role) => {
      const answer = ability(userOf(role, internal));
      expect([true, false], `${role} internal=${internal}`).toContain(answer);
      return answer === true;
    }).map((role) => `${role}${internal ? ' (internal)' : ''}`),
  );

describe('WorkOrderPolicy', () => {
  const sut = new WorkOrderPolicy();

  it('authorization C20 WorkOrderPolicy abilities allow only their Roles', () => {
    expect(allowedBy((user) => sut.write(user))).toEqual([
      'administrator (internal)',
      'operator (internal)',
      'administrator',
      'operator',
    ]);
    expect(allowedBy((user) => sut.manageInspections(user))).toEqual([
      'administrator (internal)',
      'administrator',
    ]);
    expect(allowedBy((user) => sut.inspect(user))).toEqual([
      'inspector (internal)',
      'inspector',
    ]);
    expect(allowedBy((user) => sut.nameResponsavel(user, false))).toEqual([
      'administrator (internal)',
      'operator (internal)',
      'inspector (internal)',
      'administrator',
      'operator',
      'inspector',
    ]);
    expect(allowedBy((user) => sut.nameResponsavel(user, true))).toEqual([
      'administrator (internal)',
      'administrator',
    ]);

    expect(sut.write(null)).toBe(false);
    expect(sut.manageInspections(null)).toBe(false);
    expect(sut.inspect(null)).toBe(false);
    expect(sut.nameResponsavel(null, false)).toBe(false);
    expect(sut.nameResponsavel(null, true)).toBe(false);
  });

  it('authorization C15 reads whether a raw body names a Responsável without throwing', () => {
    const staff = '44444444-4444-4444-8444-444444444444';

    // POST /work-orders: a service with a Staff or a Team.
    expect(
      assigneeInServices(contextOf({ services: [{ staffId: staff }] })),
    ).toEqual([true]);
    expect(
      assigneeInServices(
        contextOf({ services: [{ name: 'a' }, { teamId: staff }] }),
      ),
    ).toEqual([true]);
    for (const body of [
      { services: [{ name: 'a' }] },
      { services: [] },
      {},
      { services: 'x' },
      { services: [null, 1, 'x'] },
      { services: [{ staffId: '' }] },
      [],
      'text',
      null,
      undefined,
    ]) {
      expect(assigneeInServices(contextOf(body)), JSON.stringify(body)).toEqual(
        [false],
      );
    }

    // PUT /work-orders/:id: any `services` key.
    expect(servicesInBody(contextOf({ services: [] }))).toEqual([true]);
    expect(servicesInBody(contextOf({ services: null }))).toEqual([true]);
    for (const body of [
      {},
      { status: 'PENDING' },
      [],
      'text',
      null,
      undefined,
    ]) {
      expect(servicesInBody(contextOf(body)), JSON.stringify(body)).toEqual([
        false,
      ]);
    }

    // POST /work-orders/:workOrderId/services: the service has a Staff or a Team.
    expect(assigneeInBody(contextOf({ staffId: staff }))).toEqual([true]);
    expect(assigneeInBody(contextOf({ teamId: staff }))).toEqual([true]);
    for (const body of [{}, { staffId: '' }, [], [{ staffId: staff }], null]) {
      expect(assigneeInBody(contextOf(body)), JSON.stringify(body)).toEqual([
        false,
      ]);
    }
  });
});
