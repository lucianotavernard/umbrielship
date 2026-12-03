import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { makeUser } from '@test/factory.js';
import { InMemoryUsersRepository } from '@test/repositories/in-memory-users-repository.js';
import { RecordOnboardingUseCase } from '../record-onboarding.use-case.js';

let users: InMemoryUsersRepository;
let sut: RecordOnboardingUseCase;

const FIRST = new Date('2026-12-03T10:00:00.000Z');
const LATER = new Date('2026-12-04T15:30:00.000Z');

describe('RecordOnboardingUseCase', () => {
  beforeEach(() => {
    users = new InMemoryUsersRepository();
    sut = new RecordOnboardingUseCase(users);
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('onboarding C3 records the outcome at the time of the call', async () => {
    users.items.push(makeUser({ id: 'user-1' }));
    vi.setSystemTime(FIRST);

    await sut.handle({ userId: 'user-1', outcome: 'completed' });

    expect(users.items[0].onboarding).toEqual({
      outcome: 'completed',
      endedAt: FIRST,
    });
  });

  it('onboarding C4 keeps completed and its time when skipped follows', async () => {
    users.items.push(makeUser({ id: 'user-1' }));
    vi.setSystemTime(FIRST);
    await sut.handle({ userId: 'user-1', outcome: 'completed' });

    vi.setSystemTime(LATER);
    await sut.handle({ userId: 'user-1', outcome: 'skipped' });

    expect(users.items[0].onboarding).toEqual({
      outcome: 'completed',
      endedAt: FIRST,
    });
  });

  it('onboarding C4 keeps the first skipped and its time when skipped follows', async () => {
    users.items.push(makeUser({ id: 'user-1' }));
    vi.setSystemTime(FIRST);
    await sut.handle({ userId: 'user-1', outcome: 'skipped' });

    vi.setSystemTime(LATER);
    await sut.handle({ userId: 'user-1', outcome: 'skipped' });

    expect(users.items[0].onboarding).toEqual({
      outcome: 'skipped',
      endedAt: FIRST,
    });
  });

  it('onboarding C8 changes only the user it is given', async () => {
    users.items.push(
      makeUser({ id: 'user-a', email: 'a@mareos.test' }),
      // Same Organization as User A.
      makeUser({ id: 'user-b', email: 'b@mareos.test' }),
      // Another Organization.
      makeUser({
        id: 'user-c',
        email: 'c@mareos.test',
        activeOrganizationId: 'org-2',
        memberships: [{ organizationId: 'org-2', role: 'administrator' }],
      }),
    );
    vi.setSystemTime(FIRST);

    await sut.handle({ userId: 'user-a', outcome: 'skipped' });

    expect(users.items.map((user) => [user.id, user.onboarding])).toEqual([
      ['user-a', { outcome: 'skipped', endedAt: FIRST }],
      ['user-b', null],
      ['user-c', null],
    ]);
  });
});
