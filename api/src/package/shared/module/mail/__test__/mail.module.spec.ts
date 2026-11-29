import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import {
  InMemoryMailTransport,
  type MailMessage,
  type MailTransportResult,
} from '@nestjs/mail';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { InvitationDeliveryRejected } from '@/package/identity/invitation/contracts/invitation-delivery.contract.js';

import {
  bootMail,
  closeMail,
  INVITATION_INPUT as input,
  openAttempt as open,
} from '@test/mail/boot-mail.js';
import { FakeSmtpServer } from '@test/mail/fake-smtp-server.js';

const plainCredentials = (commands: string[]) =>
  commands
    .filter((command) => /^AUTH PLAIN /i.test(command))
    .map((command) =>
      Buffer.from(command.split(' ')[2], 'base64').toString('utf8'),
    );

// Holds each mail until release(), as a slow SMTP server does. `entered` resolves once the mailer
// has handed it the mail.
class HeldTransport extends InMemoryMailTransport {
  readonly entered: Promise<void>;
  private enter: () => void = () => undefined;
  private open: () => void = () => undefined;
  private readonly held = new Promise<void>((resolve) => (this.open = resolve));

  constructor() {
    super();
    this.entered = new Promise((resolve) => (this.enter = resolve));
  }

  release() {
    this.open();
  }

  override async send(message: MailMessage): Promise<MailTransportResult> {
    this.enter();
    await this.held;
    return super.send(message);
  }
}

let server: FakeSmtpServer;
let port: number;

async function boot(env: Record<string, string>) {
  return (await bootMail({ env })).delivery;
}

describe('MailModule', () => {
  beforeEach(async () => {
    server = new FakeSmtpServer();
    port = await server.start();
  });

  afterEach(async () => {
    await closeMail();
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
  it("mail C25 keeps a malformed reply's diagnosis without the recipient's address", async () => {
    const malformed = new FakeSmtpServer({
      rcptReply: '550:5.1.1 <ana@acme.com>: Recipient address rejected',
    });
    const malformedPort = await malformed.start();
    try {
      const delivery = await boot({
        MAIL_HOST: '127.0.0.1',
        MAIL_PORT: String(malformedPort),
      });

      const error = await delivery.deliver(input, open()).catch((e) => e);

      expect(error).toBeInstanceOf(Error);
      expect(error).not.toBeInstanceOf(InvitationDeliveryRejected);
      expect(error.message).toContain('MailConnectionError');
      expect(error.message).toContain('malformed reply line');
      expect(error.message).not.toContain('ana@acme.com');
      expect(malformed.sessions[0].messages).toHaveLength(0);
    } finally {
      await malformed.stop();
    }
  });

  it('mail C24 lets a send in flight finish before the mail module closes', async () => {
    const held = new HeldTransport();
    const { moduleRef, delivery } = await bootMail({ transport: held });
    let delivered = false;
    let closed = false;

    const sending = delivery.deliver(input, open()).then(() => {
      delivered = true;
    });
    await held.entered;

    // What SIGTERM runs once main.ts enables the shutdown hooks.
    const closing = moduleRef.close().then(() => {
      closed = true;
    });
    await new Promise((resolve) => setImmediate(resolve));
    expect(closed).toBe(false);
    expect(held.mails).toHaveLength(0);

    held.release();
    await closing;
    expect(held.mails).toHaveLength(1);
    expect(delivered).toBe(true);
    await sending;
  });
});
