import { MailTransport } from '@nestjs/mail';
import { Test, type TestingModule } from '@nestjs/testing';

import type { InvitationDeliveryInput } from '@/package/identity/invitation/contracts/invitation-delivery.contract.js';
import { EmailInvitationDelivery } from '@/package/identity/invitation/email-invitation-delivery.js';
import { InvitationMail } from '@/package/identity/invitation/invitation.mail.js';
import { MailModule } from '@/package/shared/module/mail/mail.module.js';

import { TEST_ENV } from '../env.js';

export const ACCEPT_URL =
  'http://localhost:4200/invitations/accept?secret=ab12';

// What DeliverInvitationUseCase hands the delivery for Ana's Invitation to Costa Branca.
export const INVITATION_INPUT: InvitationDeliveryInput = {
  organizationId: 'organization-1',
  invitationId: 'invitation-1',
  userId: 'user-1',
  email: 'ana@acme.com',
  organizationName: 'Costa Branca',
  role: 'operator',
  acceptUrl: ACCEPT_URL,
};

// The options of an attempt nobody aborts.
export const openAttempt = () => ({ signal: new AbortController().signal });

const booted: TestingModule[] = [];

// Boots the application's MailModule with the Invitation delivery and its mail. With `transport`,
// the SMTP transport is replaced (InMemoryMailTransport in most specs); without it the real
// SmtpTransport sends to MAIL_HOST:MAIL_PORT. `env` overrides TEST_ENV. closeMail() closes every
// module booted since the last call.
export async function bootMail({
  env = {},
  transport,
}: {
  env?: Record<string, string>;
  transport?: MailTransport;
} = {}): Promise<{
  moduleRef: TestingModule;
  delivery: EmailInvitationDelivery;
}> {
  // Empty reads as unset, so no credentials leak in from the shell.
  Object.assign(process.env, TEST_ENV, { MAIL_USER: '', MAIL_PASS: '' }, env);

  let builder = Test.createTestingModule({
    imports: [MailModule],
    providers: [EmailInvitationDelivery, InvitationMail],
  });
  if (transport) {
    builder = builder.overrideProvider(MailTransport).useValue(transport);
  }

  const moduleRef = await builder.compile();
  booted.push(moduleRef);
  await moduleRef.init();

  return { moduleRef, delivery: moduleRef.get(EmailInvitationDelivery) };
}

export async function closeMail(): Promise<void> {
  for (const moduleRef of booted.splice(0)) await moduleRef.close();
}
