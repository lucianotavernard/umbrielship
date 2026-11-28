import { MailTransport } from '@nestjs/mail';
import { Test, type TestingModule } from '@nestjs/testing';

import { EmailInvitationDelivery } from '@/package/identity/invitation/email-invitation-delivery.js';
import { InvitationMail } from '@/package/identity/invitation/invitation.mail.js';
import { MailModule } from '@/package/shared/module/mail/mail.module.js';

// The environment the configuration validates, with the mail settings of the local Mailpit.
export const MAIL_TEST_ENV: Record<string, string> = {
  NODE_ENV: 'test',
  PORT: '3333',
  JWT_SECRET: 'mail-spec-secret-of-32-bytes-min',
  JWT_EXPIRATION_IN: '1h',
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/test',
  REDIS_URL: 'redis://localhost:6379',
  WEB_ORIGIN: 'http://localhost:4200',
  MAIL_HOST: 'localhost',
  MAIL_PORT: '1025',
  MAIL_FROM: 'no-reply@mareos.local',
  // Empty reads as unset, so no credentials leak in from the shell.
  MAIL_USER: '',
  MAIL_PASS: '',
};

// Boots the application's MailModule with the Invitation delivery and its mail. With `transport`,
// the SMTP transport is replaced (InMemoryMailTransport in most specs); without it the real
// SmtpTransport sends to MAIL_HOST:MAIL_PORT. `env` overrides MAIL_TEST_ENV.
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
  Object.assign(process.env, MAIL_TEST_ENV, env);

  let builder = Test.createTestingModule({
    imports: [MailModule],
    providers: [EmailInvitationDelivery, InvitationMail],
  });
  if (transport) {
    builder = builder.overrideProvider(MailTransport).useValue(transport);
  }

  const moduleRef = await builder.compile();
  await moduleRef.init();

  return { moduleRef, delivery: moduleRef.get(EmailInvitationDelivery) };
}
