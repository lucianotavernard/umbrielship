import { Logger } from '@nestjs/common';
import {
  InMemoryMailTransport,
  MailConnectionError,
  MailRecipientsRejectedError,
  MailSmtpError,
  MailTransport,
  type MailMessage,
  type MailTransportResult,
  type MailTransportSendOptions,
} from '@nestjs/mail';
import type { TestingModule } from '@nestjs/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { bootMail } from '@test/mail/boot-mail.js';
import { InMemoryInvitationsRepository } from '@test/repositories/in-memory-invitations-repository.js';
import { InMemoryOrganizationsRepository } from '@test/repositories/in-memory-organizations-repository.js';
import { InMemoryUsersRepository } from '@test/repositories/in-memory-users-repository.js';

import { ConfigService } from '@/package/shared/module/config/config.service.js';

import { Organization } from '../../organization/organization.entity.js';
import { Role, User } from '../../user/user.entity.js';
import {
  InvitationDeliveryInput,
  InvitationDeliveryRejected,
} from '../contracts/invitation-delivery.contract.js';
import { DeliverInvitationUseCase } from '../deliver-invitation.use-case.js';
import { Invitation } from '../invitation.entity.js';
import { InvitationMail } from '../invitation.mail.js';

const ACCEPT_URL = 'http://localhost:4200/invitations/accept?secret=ab12';

const input: InvitationDeliveryInput = {
  organizationId: 'organization-1',
  invitationId: 'invitation-1',
  userId: 'user-1',
  email: 'ana@acme.com',
  organizationName: 'Costa Branca',
  role: 'operator',
  acceptUrl: ACCEPT_URL,
};

const open = () => ({ signal: new AbortController().signal });

// Counts every send the mailer hands it, the failed ones included.
class CountingTransport extends InMemoryMailTransport {
  calls = 0;

  override async send(message: MailMessage): Promise<MailTransportResult> {
    this.calls++;
    return super.send(message);
  }
}

// Holds the send until the signal aborts, as an SMTP exchange in progress does.
class WaitingTransport extends MailTransport {
  calls = 0;
  sawAborted = false;

  send(
    _message: MailMessage,
    { signal }: MailTransportSendOptions,
  ): Promise<MailTransportResult> {
    this.calls++;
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

let moduleRef: TestingModule | undefined;

async function boot(transport: MailTransport) {
  const booted = await bootMail({ transport });
  moduleRef = booted.moduleRef;
  return booted.delivery;
}

describe('Email invitation delivery', () => {
  afterEach(async () => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    await moduleRef?.close();
    moduleRef = undefined;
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
    await moduleRef?.close();

    const waiting = new WaitingTransport();
    const waitingDelivery = await boot(waiting);
    const during = new AbortController();
    const reason = new Error('attempt timed out');
    const sending = waitingDelivery.deliver(input, { signal: during.signal });
    setTimeout(() => during.abort(reason), 10);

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
    const organization = Organization.create({
      name: 'Costa Branca',
      email: 'costa@acme.com',
      isInternal: false,
    });
    organizations.items.push(organization);
    const user = User.create({
      name: 'Ana',
      email: 'ana@acme.com',
      password: 'hashed',
      activeOrganizationId: organization.id,
      memberships: [],
    });
    users.items.push(user);
    const add = (secret: string) => {
      const invitation = Invitation.create({
        userId: user.id,
        organizationId: organization.id,
        secret,
        status: 'pending',
        role: 'operator',
      });
      invitations.items.push(invitation);
      return invitation;
    };
    const configService = {
      get: () => 'http://localhost:4200',
    } as unknown as ConfigService;
    const lines: string[] = [];
    for (const level of ['log', 'warn', 'error'] as const) {
      vi.spyOn(Logger.prototype, level).mockImplementation((message) => {
        lines.push(String(message));
      });
    }
    const failures = () =>
      lines.filter((line) =>
        line.includes('invitation_delivery_attempt_failed'),
      );

    const refused = add('secret-never-logged');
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
      configService,
    );

    expect(await sut.handle({ invitationId: refused.id })).toEqual({
      outcome: 'failed',
    });
    expect(failures()).toHaveLength(1);
    const [refusal] = failures();
    expect(refusal).toContain('550');
    expect(refusal).toContain(refused.id);
    expect(refusal).not.toContain('ana@acme.com');
    expect(refusal).not.toContain('secret-never-logged');

    await moduleRef?.close();
    const waitingDelivery = await boot(new WaitingTransport());
    const slow = add('slow-secret-never-logged');
    const timed = new DeliverInvitationUseCase(
      invitations,
      users,
      organizations,
      waitingDelivery,
      configService,
    );
    vi.useFakeTimers();
    const pending = timed.handle({ invitationId: slow.id });
    await vi.advanceTimersByTimeAsync(5_000);
    expect(await pending).toEqual({ outcome: 'retry' });

    expect(failures()).toHaveLength(2);
    const timeout = failures()[1];
    expect(timeout).toContain(slow.id);
    expect(timeout).not.toContain('ana@acme.com');
    expect(timeout).not.toContain('slow-secret-never-logged');
    expect(lines.join('\n')).not.toContain('ana@acme.com');
  });
});
