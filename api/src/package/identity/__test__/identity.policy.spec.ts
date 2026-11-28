import { describe, expect, it } from 'vitest';

import type {
  Role,
  UserPayload,
} from '@/package/shared/module/auth/user-payload.js';

import { IdentityPolicy } from '../identity.policy.js';

const userOf = (role: Role, internal: boolean): UserPayload => ({
  sub: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  name: 'User',
  organizationId: '11111111-1111-4111-8111-111111111111',
  role,
  internal,
});

// A plain class: no Nest, no guard. The guard turns `false` into 403 (authorization C8).
describe('IdentityPolicy', () => {
  const sut = new IdentityPolicy();

  it('authorization C20 IdentityPolicy administerPlatform allows an internal administrator only', () => {
    const allowed: string[] = [];

    for (const internal of [true, false]) {
      for (const role of ['administrator', 'operator', 'inspector'] as const) {
        const answer = sut.administerPlatform(userOf(role, internal));
        expect([true, false], `${role} internal=${internal}`).toContain(answer);
        if (answer === true) allowed.push(`${role} internal=${internal}`);
      }
    }

    expect(allowed).toEqual(['administrator internal=true']);
    expect(sut.administerPlatform(null)).toBe(false);
  });

  it('[C50] administerPlatform lets an internal administrator through', () => {
    expect(sut.administerPlatform(userOf('administrator', true))).toBe(true);
  });

  it('[C50] administerPlatform refuses an administrator of a non-internal Organization', () => {
    expect(sut.administerPlatform(userOf('administrator', false))).toBe(false);
  });

  it('[C50] administerPlatform refuses an internal operator', () => {
    expect(sut.administerPlatform(userOf('operator', true))).toBe(false);
  });

  it('[C50] administerPlatform refuses a request with no user', () => {
    expect(sut.administerPlatform(null)).toBe(false);
  });

  it('inspector C13 administerPlatform refuses an internal inspector', () => {
    expect(sut.administerPlatform(userOf('inspector', true))).toBe(false);
  });
});
