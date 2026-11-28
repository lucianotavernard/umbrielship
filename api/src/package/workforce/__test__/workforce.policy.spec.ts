import { describe, expect, it } from 'vitest';

import type {
  Role,
  UserPayload,
} from '@/package/shared/module/auth/user-payload.js';

import { WorkforcePolicy } from '../workforce.policy.js';

const userOf = (role: Role, internal: boolean): UserPayload => ({
  sub: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  name: 'User',
  organizationId: '11111111-1111-4111-8111-111111111111',
  role,
  internal,
});

describe('WorkforcePolicy', () => {
  const sut = new WorkforcePolicy();

  it('authorization C20 WorkforcePolicy write allows an administrator only', () => {
    for (const internal of [true, false]) {
      expect(sut.write(userOf('administrator', internal))).toBe(true);
      expect(sut.write(userOf('operator', internal))).toBe(false);
      expect(sut.write(userOf('inspector', internal))).toBe(false);
    }

    expect(sut.write(null)).toBe(false);
  });
});
