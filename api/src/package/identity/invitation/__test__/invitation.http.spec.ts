import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { UserPayload } from '@/package/shared/module/auth/user-payload.js';

import { makeOrganization, makeUser } from '@test/factory.js';
import { bootHttp } from '@test/http.js';
import { FakeInvitationDeliveryQueue } from '@test/invitation/fake-invitation-delivery-queue.js';
import { InMemoryInvitationsRepository } from '@test/repositories/in-memory-invitations-repository.js';
import { InMemoryOrganizationsRepository } from '@test/repositories/in-memory-organizations-repository.js';
import { InMemoryUsersRepository } from '@test/repositories/in-memory-users-repository.js';

import { AcceptInvitationUseCase } from '../accept-invitation.use-case.js';
import { Invitation } from '../invitation.entity.js';
import { InvitationController } from '../invitation.controller.js';
import { ResendInvitationUseCase } from '../resend-invitation.use-case.js';
import { SendInvitationUseCase } from '../send-invitation.use-case.js';

const ORGANIZATION = '11111111-1111-4111-8111-111111111111';
const DESTINATION = '22222222-2222-4222-8222-222222222222';
const INVITATION = '33333333-3333-4333-8333-333333333333';
const INVITED = '44444444-4444-4444-8444-444444444444';
const SUB = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

const users: Record<string, UserPayload> = {
  [SUB]: {
    sub: SUB,
    name: 'Internal administrator',
    organizationId: ORGANIZATION,
    role: 'administrator',
    internal: true,
  },
};

describe('POST /invitations/:id/resend', () => {
  let app: INestApplication;
  let token: string;
  let invitations: InMemoryInvitationsRepository;
  let queue: FakeInvitationDeliveryQueue;

  beforeAll(async () => {
    const people = new InMemoryUsersRepository();
    const organizations = new InMemoryOrganizationsRepository();
    invitations = new InMemoryInvitationsRepository(people);
    queue = new FakeInvitationDeliveryQueue();
    people.items.push(makeUser({ email: 'maria@x.test', id: INVITED }));
    organizations.items.push(makeOrganization({ name: 'Dest' }, DESTINATION));
    // Failed after one attempt: the server refused the address for good.
    invitations.items.push(
      Invitation.create(
        {
          userId: INVITED,
          organizationId: DESTINATION,
          secret: 's'.repeat(64),
          status: 'pending',
          role: 'operator',
          deliveryStatus: 'failed',
          deliveryAttempts: 1,
          lastDeliveryFailureAt: new Date('2026-11-28T10:00:00Z'),
        },
        INVITATION,
      ),
    );

    let sign: (sub: string) => string;
    ({ app, sign } = await bootHttp({
      controllers: [InvitationController],
      providers: [
        { provide: SendInvitationUseCase, useValue: {} },
        { provide: AcceptInvitationUseCase, useValue: {} },
        {
          provide: ResendInvitationUseCase,
          useValue: new ResendInvitationUseCase(
            invitations,
            people,
            organizations,
            queue,
          ),
        },
      ],
      users,
    }));
    token = sign(SUB);
  });

  afterAll(async () => {
    await app.close();
  });

  it('mail C11 answers 200 with deliveryStatus queued when an internal administrator resends a failed invitation', async () => {
    const response = await request(app.getHttpServer())
      .post(`/invitations/${INVITATION}/resend`)
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      id: INVITATION,
      email: 'maria@x.test',
      deliveryStatus: 'queued',
    });
    expect(invitations.items[0]).toMatchObject({
      deliveryStatus: 'queued',
      deliveryAttempts: 0,
      lastDeliveryFailureAt: null,
    });
    expect(queue.enqueued).toEqual([INVITATION]);
  });
});
