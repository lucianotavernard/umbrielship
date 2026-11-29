import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import {
  InMemoryMailTransport,
  type MailMessage,
  type MailTransportResult,
} from '@nestjs/mail';
import type { TestingModule } from '@nestjs/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { InvitationDeliveryRejected } from '@/package/identity/invitation/contracts/invitation-delivery.contract.js';
import type { InvitationDeliveryInput } from '@/package/identity/invitation/contracts/invitation-delivery.contract.js';

import { bootMail } from '@test/mail/boot-mail.js';
import { FakeSmtpServer } from '@test/mail/fake-smtp-server.js';

const input: InvitationDeliveryInput = {
  organizationId: 'organization-1',
  invitationId: 'invitation-1',
  userId: 'user-1',
  email: 'ana@acme.com',
  organizationName: 'Costa Branca',
  role: 'operator',
  acceptUrl: 'http://localhost:4200/invitations/accept?secret=ab12',
};

const open = () => ({ signal: new AbortController().signal });

const plainCredentials = (commands: string[]) =>
  commands
    .filter((command) => /^AUTH PLAIN /i.test(command))
    .map((command) =>
      Buffer.from(command.split(' ')[2], 'base64').toString('utf8'),
    );

// Takes 200 ms to accept each mail, as a slow SMTP server does.
class SlowTransport extends InMemoryMailTransport {
  override async send(message: MailMessage): Promise<MailTransportResult> {
    await new Promise((resolve) => setTimeout(resolve, 200));
    return super.send(message);
  }
}

let server: FakeSmtpServer;
let port: number;
let modules: TestingModule[];

async function boot(env: Record<string, string>) {
  const booted = await bootMail({ env });
  modules.push(booted.moduleRef);
  return booted.delivery;
}

describe('MailModule', () => {
  beforeEach(async () => {
    server = new FakeSmtpServer();
    port = await server.start();
    modules = [];
  });

  afterEach(async () => {
    for (const moduleRef of modules) await moduleRef.close();
    await server.stop();
  });

  it('mail C6 refuses to start when MAIL_FROM is not exactly one address', async () => {
    await expect(
      bootMail({ env: { MAIL_FROM: 'a@x.test, b@x.test' } }),
    ).rejects.toThrow('MailModule: Invalid mail: from');

    for (const from of [
      'maréOS <no-reply@mareos.local>',
      'no-reply@mareos.local',
    ]) {
      const delivery = await boot({
        MAIL_HOST: '127.0.0.1',
        MAIL_PORT: String(port),
        MAIL_FROM: from,
      });
      await delivery.deliver(input, open());
    }
    expect(server.sessions.flatMap(({ messages }) => messages)).toHaveLength(2);
  });

  it("mail C14 takes the package's TLS defaults, plaintext only on a loopback host", async () => {
    const source = readFileSync(
      fileURLToPath(new URL('../mail.module.ts', import.meta.url)),
      'utf8',
    );
    expect(source).toContain('new SmtpTransport(');
    expect(source).not.toMatch(/\b(startTls|secure|tls|pool)\s*:/);

    // 127.0.0.1 is loopback: STARTTLS when offered, plaintext otherwise, as with the local Mailpit.
    const loopback = await boot({
      MAIL_HOST: '127.0.0.1',
      MAIL_PORT: String(port),
    });
    await loopback.deliver(input, open());
    await loopback.deliver(input, open());
    expect(server.sessions).toHaveLength(2);
    for (const session of server.sessions) {
      expect(session.messages).toHaveLength(1);
      expect(session.commands.some((c) => c.startsWith('MAIL FROM'))).toBe(
        true,
      );
    }

    // localhost, the MAIL_HOST of api/.env.example, is loopback too.
    const named = await boot({
      MAIL_HOST: 'localhost',
      MAIL_PORT: String(port),
    });
    await named.deliver(input, open());
    expect(server.sessions).toHaveLength(3);
    expect(server.sessions[2].messages).toHaveLength(1);

    // 127.1 reaches the same server but is no loopback name: STARTTLS is required, so nothing is sent.
    const remote = await boot({ MAIL_HOST: '127.1', MAIL_PORT: String(port) });
    const error = await remote.deliver(input, open()).catch((e) => e);
    expect(error).toBeInstanceOf(InvitationDeliveryRejected);
    expect(server.sessions).toHaveLength(4);
    const refused = server.sessions[3];
    expect(refused.commands.some((c) => /^EHLO /i.test(c))).toBe(true);
    expect(refused.commands.some((c) => c.startsWith('MAIL FROM'))).toBe(false);
    expect(refused.messages).toHaveLength(0);
  });

  it('mail C15 authenticates only when MAIL_USER and MAIL_PASS are both set', async () => {
    const both = await boot({
      MAIL_HOST: '127.0.0.1',
      MAIL_PORT: String(port),
      MAIL_USER: 'mailer',
      MAIL_PASS: 'mailer-password',
    });
    await both.deliver(input, open());
    expect(plainCredentials(server.sessions[0].commands)).toEqual([
      '\0mailer\0mailer-password',
    ]);

    const onlyUser = await boot({
      MAIL_HOST: '127.0.0.1',
      MAIL_PORT: String(port),
      MAIL_USER: 'mailer',
      MAIL_PASS: '',
    });
    await onlyUser.deliver(input, open());

    const neither = await boot({
      MAIL_HOST: '127.0.0.1',
      MAIL_PORT: String(port),
    });
    await neither.deliver(input, open());

    expect(server.sessions).toHaveLength(3);
    for (const session of server.sessions.slice(1)) {
      expect(session.commands.some((c) => /^AUTH/i.test(c))).toBe(false);
      expect(session.messages).toHaveLength(1);
    }
  });
  it('mail C24 lets a send in flight finish before the mail module closes', async () => {
    const slow = new SlowTransport();
    const { moduleRef, delivery } = await bootMail({ transport: slow });
    let delivered = false;

    const sending = delivery.deliver(input, open()).then(() => {
      delivered = true;
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(slow.mails).toHaveLength(0);

    // What SIGTERM runs once main.ts enables the shutdown hooks.
    await moduleRef.close();
    expect(slow.mails).toHaveLength(1);
    expect(delivered).toBe(true);
    await sending;
  });
});
