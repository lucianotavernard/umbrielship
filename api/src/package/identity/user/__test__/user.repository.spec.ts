import { describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '@/package/shared/module/prisma/prisma.service.js';

import { PrismaUsersRepository } from '../user.repository.js';

describe('PrismaUsersRepository', () => {
  it('onboarding C7 records the outcome with one update guarded by a null outcome', async () => {
    const updateMany = vi.fn(async (_args: unknown) => ({ count: 1 }));
    const update = vi.fn();
    const sut = new PrismaUsersRepository({
      user: { updateMany, update },
    } as unknown as PrismaService);
    const endedAt = new Date('2026-12-03T10:00:00.000Z');

    await sut.recordOnboarding('user-1', 'skipped', endedAt);

    expect(updateMany).toHaveBeenCalledTimes(1);
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: 'user-1', onboardingOutcome: null },
      data: { onboardingOutcome: 'skipped', onboardingEndedAt: endedAt },
    });
    expect(update).not.toHaveBeenCalled();
  });
});
