import { beforeEach, describe, expect, it } from 'vitest';

import { NotFoundDomainException } from '@/package/shared/lib/exception/not-found-domain.exception.js';

import { makeOrganization, makeUser } from '@test/factory.js';
import { InMemoryOrganizationsRepository } from '@test/repositories/in-memory-organizations-repository.js';
import { InMemoryUsersRepository } from '@test/repositories/in-memory-users-repository.js';
import { GetProfileUseCase } from '../get-profile.use-case.js';

let users: InMemoryUsersRepository;
let organizations: InMemoryOrganizationsRepository;
let sut: GetProfileUseCase;

describe('GetProfileUseCase', () => {
  beforeEach(() => {
    users = new InMemoryUsersRepository();
    organizations = new InMemoryOrganizationsRepository();
    sut = new GetProfileUseCase(users, organizations);
    organizations.items.push(
      makeOrganization(
        { name: 'maréOS', email: 'i@x.test', isInternal: true },
        'org-1',
      ),
      makeOrganization({ name: 'Atlantic', email: 'a@x.test' }, 'org-2'),
    );
  });

  it('[C16] returns the active Organization, the Role there and every Membership, never the password', async () => {
    users.items.push(
      makeUser({
        activeOrganizationId: 'org-2',
        memberships: [
          { organizationId: 'org-1', role: 'administrator' },
          { organizationId: 'org-2', role: 'operator' },
        ],
      }),
    );

    const { user } = await sut.handle('user-1');

    expect(user).toEqual({
      id: 'user-1',
      name: 'Maria Souza',
      email: 'maria@mareos.test',
      role: 'operator',
      organization: { id: 'org-2', name: 'Atlantic', isInternal: false },
      organizations: [
        { id: 'org-2', name: 'Atlantic', isInternal: false, role: 'operator' },
        {
          id: 'org-1',
          name: 'maréOS',
          isInternal: true,
          role: 'administrator',
        },
      ],
      onboarding: null,
    });
    expect(user).not.toHaveProperty('password');
  });

  it('onboarding C1 answers onboarding null for a user with nothing recorded', async () => {
    users.items.push(makeUser());

    const { user } = await sut.handle('user-1');

    expect(user.onboarding).toBeNull();
  });

  it('onboarding C2 answers the recorded outcome and when it ended', async () => {
    const endedAt = new Date('2026-12-03T10:00:00.000Z');
    users.items.push(makeUser({ onboarding: { outcome: 'skipped', endedAt } }));

    const { user } = await sut.handle('user-1');

    expect(user.onboarding).toEqual({ outcome: 'skipped', endedAt });
  });

  it('onboarding C9 answers the same outcome in every organization of the user', async () => {
    const endedAt = new Date('2026-12-03T10:00:00.000Z');
    users.items.push(
      makeUser({
        activeOrganizationId: 'org-1',
        memberships: [
          { organizationId: 'org-1', role: 'administrator' },
          { organizationId: 'org-2', role: 'inspector' },
        ],
        onboarding: { outcome: 'completed', endedAt },
      }),
    );

    const inFirst = await sut.handle('user-1');
    users.items[0].activeOrganizationId = 'org-2';
    const inSecond = await sut.handle('user-1');

    expect(inFirst.user.organization.id).toBe('org-1');
    expect(inSecond.user.organization.id).toBe('org-2');
    expect(inFirst.user.onboarding).toEqual({ outcome: 'completed', endedAt });
    expect(inSecond.user.onboarding).toEqual({ outcome: 'completed', endedAt });
  });

  it('[C16] throws NotFoundDomainException for an unknown user', async () => {
    await expect(sut.handle('missing')).rejects.toBeInstanceOf(
      NotFoundDomainException,
    );
    await expect(sut.handle('missing')).rejects.toThrow('User not found');
  });

  it('[C16] throws NotFoundDomainException when the active Organization has no Membership', async () => {
    users.items.push(makeUser({ activeOrganizationId: 'org-2' }));

    const promise = sut.handle('user-1');

    await expect(promise).rejects.toBeInstanceOf(NotFoundDomainException);
    await expect(promise).rejects.toThrow('Organization not found');
  });

  it('inspector C5 returns role inspector for the active Organization and its Membership', async () => {
    users.items.push(
      makeUser({
        activeOrganizationId: 'org-2',
        memberships: [{ organizationId: 'org-2', role: 'inspector' }],
      }),
    );

    const { user } = await sut.handle('user-1');

    expect(user.role).toBe('inspector');
    expect(user.organizations).toEqual([
      { id: 'org-2', name: 'Atlantic', isInternal: false, role: 'inspector' },
    ]);
  });
});
