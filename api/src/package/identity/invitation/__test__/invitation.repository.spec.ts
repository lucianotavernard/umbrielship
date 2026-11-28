import { describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '@/package/shared/module/prisma/prisma.service.js';

import { PrismaInvitationsRepository } from '../invitation.repository.js';

describe('PrismaInvitationsRepository', () => {
  it('mail C10 writes the delivery record it is given', async () => {
    const update = vi.fn(async (_args: unknown) => ({}));
    const sut = new PrismaInvitationsRepository({
      invitation: { update },
    } as unknown as PrismaService);
    const failedAt = new Date('2026-11-28T10:00:00Z');

    await sut.recordDelivery('invitation-1', {
      deliveryStatus: 'failed',
      deliveryAttempts: 1,
      lastDeliveryFailureAt: failedAt,
    });

    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith({
      where: { id: 'invitation-1' },
      data: {
        deliveryStatus: 'failed',
        deliveryAttempts: 1,
        lastDeliveryFailureAt: failedAt,
      },
    });
  });

  it('mail C11 requeues a failed or delivered delivery with zero attempts', async () => {
    const updateMany = vi.fn(async (_args: unknown) => ({ count: 1 }));
    const sut = new PrismaInvitationsRepository({
      invitation: { updateMany },
    } as unknown as PrismaService);

    expect(await sut.requeueDelivery('invitation-1')).toBe(true);
    expect(updateMany).toHaveBeenCalledWith({
      where: {
        id: 'invitation-1',
        status: 'pending',
        deliveryStatus: { in: ['delivered', 'failed'] },
      },
      data: {
        deliveryStatus: 'queued',
        deliveryAttempts: 0,
        lastDeliveryFailureAt: null,
      },
    });

    updateMany.mockResolvedValueOnce({ count: 0 });
    expect(await sut.requeueDelivery('invitation-1')).toBe(false);
  });
});
