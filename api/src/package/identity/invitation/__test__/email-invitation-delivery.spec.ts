import { Logger } from '@nestjs/common';
import {
  InMemoryMailTransport,
  MailConnectionError,
  MailMessageError,
  MailRecipientsRejectedError,
  MailSmtpError,
  MailTimeoutError,
  MailTransport,
  type MailMessage,
  type MailTransportResult,
  type MailTransportSendOptions,
} from '@nestjs/mail';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { makeOrganization, makeUser } from '@test/factory.js';
import {
  ACCEPT_URL,
  bootMail,
  closeMail,
  INVITATION_INPUT as input,
  openAttempt as open,
} from '@test/mail/boot-mail.js';
import { InMemoryInvitationsRepository } from '@test/repositories/in-memory-invitations-repository.js';
import { InMemoryOrganizationsRepository } from '@test/repositories/in-memory-organizations-repository.js';
import { InMemoryUsersRepository } from '@test/repositories/in-memory-users-repository.js';

import { ConfigService } from '@/package/shared/module/config/config.service.js';

import { Role } from '../../user/user.entity.js';
import { InvitationDeliveryRejected } from '../contracts/invitation-delivery.contract.js';
import { DeliverInvitationUseCase } from '../deliver-invitation.use-case.js';
import { Invitation } from '../invitation.entity.js';
import { InvitationMail } from '../invitation.mail.js';

// Counts every send the mailer hands it, the failed ones included.
class CountingTransport extends InMemoryMailTransport {
  calls = 0;

  override async send(message: MailMessage): Promise<MailTransportResult> {
    this.calls++;
    return super.send(message);
  }
}

// Holds the send until the signal aborts, as an SMTP exchange in progress does. `entered` resolves
// once the mailer has handed it the mail.
class WaitingTransport extends MailTransport {
  calls = 0;
  sawAborted = false;
  readonly entered: Promise<void>;
  private enter: () => void = () => undefined;

  constructor() {
    super();
    this.entered = new Promise((resolve) => (this.enter = resolve));
  }

  send(
    _message: MailMessage,
    { signal }: MailTransportSendOptions,
  ): Promise<MailTransportResult> {
    this.calls++;
    this.enter();
    return new Promise((_, reject) => {
      signal.addEventListener(
        'abort',
        () => {
          this.sawAborted = signal.aborted;
          reject(signal.reason);
        },
        { once: true },
      );
    });
  }
}

async function boot(transport: MailTransport) {
  return (await bootMail({ transport })).delivery;
}

describe('Email invitation delivery', () => {
  afterEach(async () => {
    vi.restoreAllMocks();
    await closeMail();
  });

  it('[C58] mail C1 sends one InvitationMail to the User from MAIL_FROM with the subject Convite para the organization', async () => {
    const mailbox = new InMemoryMailTransport();
    const delivery = await boot(mailbox);

    await delivery.deliver(input, open());

    expect(mailbox.mails).toHaveLength(1);
    const mail = mailbox.assertSent({
      to: 'ana@acme.com',
      mail: InvitationMail,
    });
    expect(mail.mail).toBe(InvitationMail);
    expect(mail.to.map(({ address }) => address)).toEqual(['ana@acme.com']);
    expect(mail.from.address).toBe('no-reply@mareos.local');
    expect(mail.subject).toBe('Convite para Costa Branca');
  });

  it('[C58] mail C2 writes the two paragraphs with the Role label and the acceptance link', async () => {
    const mailbox = new InMemoryMailTransport();
    const delivery = await boot(mailbox);
    const labels: [Role, string][] = [
      ['administrator', 'Administrador'],
      ['operator', 'Operador'],
      ['inspector', 'Inspetor'],
    ];

    for (const [role, label] of labels) {
      mailbox.clear();
      await delivery.deliver({ ...input, role }, open());

      const mail = mailbox.assertSent({ to: 'ana@acme.com' });
      expect(mail.html).toContain(
        `<p>Você foi convidado para a organização Costa Branca como ${label}.</p>`,
      );
      expect(mail.html).toContain(
        `<p>Para aceitar, acesse <a href="${ACCEPT_URL}">${ACCEPT_URL}</a></p>`,
      );
      expect(mail.link('/invitations/accept').searchParams.get('secret')).toBe(
        'ab12',
      );
    }
  });

  it('inspector C18 names the inspector Role Inspetor in the email', async () => {
    const mailbox = new InMemoryMailTransport();
    const delivery = await boot(mailbox);

    await delivery.deliver({ ...input, role: 'inspector' }, open());

    const mail = mailbox.assertSent({ to: 'ana@acme.com' });
    expect(mail.text).toContain('como Inspetor');
    expect(mail.html).toContain('como Inspetor');
  });

  it('[C58] mail C3 derives the text part from the HTML in three lines', async () => {
    const mailbox = new InMemoryMailTransport();
    const delivery = await boot(mailbox);

    await delivery.deliver(input, open());

    const mail = mailbox.assertSent({ to: 'ana@acme.com' });
    expect(mail.text?.split('\n')).toEqual([
      'Você foi convidado para a organização Costa Branca como Operador.',
      '',
      `Para aceitar, acesse ${ACCEPT_URL}`,
    ]);
  });

  it('[C58] mail C4 escapes the organization name in the HTML and keeps it as typed in the text', async () => {
    const mailbox = new InMemoryMailTransport();
    const delivery = await boot(mailbox);

    await delivery.deliver(
      { ...input, organizationName: 'A & <B> "C"' },
      open(),
    );
    const marked = mailbox.assertSent({ to: 'ana@acme.com' });
    expect(marked.html).toContain('A &amp; &lt;B&gt; &quot;C&quot;');
    expect(marked.html).not.toContain('<B>');
    expect(marked.text).toContain('A & <B> "C"');

    mailbox.clear();
    await delivery.deliver({ ...input, organizationName: "D'Ávila" }, open());
    const quoted = mailbox.assertSent({ to: 'ana@acme.com' });
    expect(quoted.html).toContain('D&#39;Ávila');
    expect(quoted.text).toContain("D'Ávila");
  });

  it('mail C7 makes one transport call per attempt', async () => {
    const mailbox = new CountingTransport();
    const delivery = await boot(mailbox);
    mailbox.failNext(
      new MailSmtpError('RCPT TO', {
        code: 451,
        enhancedCode: '4.7.1',
        text: 'Try again later',
      }),
    );

    await expect(delivery.deliver(input, open())).rejects.toThrow();
    expect(mailbox.calls).toBe(1);
    expect(mailbox.mails).toHaveLength(0);

    await delivery.deliver(input, open());
    expect(mailbox.calls).toBe(2);
    expect(mailbox.mails).toHaveLength(1);
  });

  it('mail C9 stops the send when the signal aborts and makes no second call', async () => {
    const mailbox = new CountingTransport();
    const delivery = await boot(mailbox);
    const before = new AbortController();
    before.abort(new Error('attempt timed out'));

    await expect(
      delivery.deliver(input, { signal: before.signal }),
    ).rejects.toBe(before.signal.reason);
    expect(mailbox.calls).toBe(0);
    expect(mailbox.mails).toHaveLength(0);

    const waiting = new WaitingTransport();
    const waitingDelivery = await boot(waiting);
    const during = new AbortController();
    const reason = new Error('attempt timed out');
    const sending = waitingDelivery.deliver(input, { signal: during.signal });
    await waiting.entered;
    during.abort(reason);

    await expect(sending).rejects.toBe(reason);
    expect(waiting.sawAborted).toBe(true);
    expect(waiting.calls).toBe(1);
  });

  it('mail C10 throws InvitationDeliveryRejected for a permanent mail error only', async () => {
    const mailbox = new InMemoryMailTransport();
    const delivery = await boot(mailbox);
    const permanent = [
      new MailSmtpError('RCPT TO', {
        code: 550,
        enhancedCode: '5.1.1',
        text: 'User unknown',
      }),
      new MailSmtpError('AUTH', {
        code: 535,
        enhancedCode: '5.7.8',
        text: 'Authentication failed',
      }),
      new MailConnectionError(
        "The SMTP server doesn't offer STARTTLS, which is required",
        { permanent: true },
      ),
    ];
    const transient = [
      new MailSmtpError('RCPT TO', {
        code: 451,
        enhancedCode: '4.7.1',
        text: 'Try again later',
      }),
      new MailConnectionError('connect ECONNREFUSED', { permanent: false }),
    ];

    for (const failure of permanent) {
      mailbox.failNext(failure);
      const error = await delivery.deliver(input, open()).catch((e) => e);
      expect(error, failure.message).toBeInstanceOf(InvitationDeliveryRejected);
    }
    for (const failure of transient) {
      mailbox.failNext(failure);
      const error = await delivery.deliver(input, open()).catch((e) => e);
      expect(error, failure.message).toBeInstanceOf(Error);
      expect(error, failure.message).not.toBeInstanceOf(
        InvitationDeliveryRejected,
      );
    }
    expect(mailbox.mails).toHaveLength(0);
  });

  it('mail C12 logs a refused recipient by ids without the email or the secret', async () => {
    const mailbox = new InMemoryMailTransport();
    const delivery = await boot(mailbox);
    const users = new InMemoryUsersRepository();
    const invitations = new InMemoryInvitationsRepository(users);
    const organizations = new InMemoryOrganizationsRepository();
    const organization = makeOrganization({ name: 'Costa Branca' });
    const user = makeUser({ email: 'ana@acme.com' });
    organizations.items.push(organization);
    users.items.push(user);
    const invitation = Invitation.create({
      userId: user.id,
      organizationId: organization.id,
      secret: 'secret-never-logged',
      status: 'pending',
      role: 'operator',
    });
    invitations.items.push(invitation);
    const lines: string[] = [];
    for (const level of ['log', 'warn', 'error'] as const) {
      vi.spyOn(Logger.prototype, level).mockImplementation((message) => {
        lines.push(String(message));
      });
    }
    mailbox.failNext(
      new MailRecipientsRejectedError([
        {
          address: 'ana@acme.com',
          code: 550,
          enhancedCode: '5.1.1',
          response: '5.1.1 <ana@acme.com>: Recipient address rejected',
        },
      ]),
    );
    const sut = new DeliverInvitationUseCase(
      invitations,
      users,
      organizations,
      delivery,
      { get: () => 'http://localhost:4200' } as unknown as ConfigService,
    );

    expect(await sut.handle({ invitationId: invitation.id })).toEqual({
      outcome: 'failed',
    });
    const failures = lines.filter((line) =>
      line.includes('invitation_delivery_attempt_failed'),
    );
    expect(failures).toHaveLength(1);
    expect(failures[0]).toContain('550');
    expect(failures[0]).toContain(invitation.id);
    expect(lines.join('\n')).not.toContain('ana@acme.com');
    expect(lines.join('\n')).not.toContain('secret-never-logged');
  });

  it("mail C25 keeps the SMTP server's diagnosis of a connection or timeout failure and no address", async () => {
    const mailbox = new InMemoryMailTransport();
    const delivery = await boot(mailbox);
    const reasonOf = async (failure: Error) => {
      mailbox.failNext(failure);
      return (await delivery.deliver(input, open()).catch((e) => e)).message;
    };

    const refused = await reasonOf(
      new MailConnectionError(
        'SMTP connection to 127.0.0.1:1 failed: ECONNREFUSED',
        { permanent: false },
      ),
    );
    expect(refused).toContain('MailConnectionError');
    expect(refused).toContain('127.0.0.1:1');
    expect(refused).toContain('ECONNREFUSED');

    const plaintext = await reasonOf(
      new MailConnectionError(
        "The SMTP server smtp.resend.com:2587 doesn't offer STARTTLS, which is required.",
        { permanent: true },
      ),
    );
    expect(plaintext).toContain("doesn't offer STARTTLS");

    for (const line of [
      '"550:5.1.1 <ana@acme.com>: Recipient address rejected"',
      '"550 ANA@ACME.COM unknown"',
      '"<other@acme.com>: rejected"',
    ]) {
      const malformed = await reasonOf(
        new MailConnectionError(
          `The SMTP server 127.0.0.1 sent a malformed reply line: ${line}`,
          { permanent: false },
        ),
      );
      expect(malformed, line).toContain('malformed reply line');
      expect(malformed, line).toContain('<address>');
      expect(malformed.toLowerCase(), line).not.toContain('@acme.com');
    }

    const slow = await reasonOf(new MailTimeoutError('greeting', 30_000));
    expect(slow).toContain('MailTimeoutError');
    expect(slow).toContain('greeting');

    const invalid = await reasonOf(
      new MailMessageError('to', 'is not an email address: "ana@acme.com"'),
    );
    expect(invalid).toBe('MailMessageError to');

    const refusedRecipient = await reasonOf(
      new MailRecipientsRejectedError([
        { address: 'ana@acme.com', code: 550, response: 'User unknown' },
      ]),
    );
    expect(refusedRecipient).toBe('MailRecipientsRejectedError 550 RCPT TO');
  });
});
