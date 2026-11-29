import { Injectable } from '@nestjs/common';
import {
  MailConnectionError,
  MailError,
  Mailer,
  MailMessageError,
  MailSmtpError,
  MailTimeoutError,
} from '@nestjs/mail';

import {
  InvitationDelivery,
  InvitationDeliveryInput,
  InvitationDeliveryOptions,
  InvitationDeliveryRejected,
} from './contracts/invitation-delivery.contract.js';
import { InvitationMail } from './invitation.mail.js';

@Injectable()
export class EmailInvitationDelivery implements InvitationDelivery {
  constructor(private mailer: Mailer) {}

  async deliver(
    { email, organizationName, role, acceptUrl }: InvitationDeliveryInput,
    { signal }: InvitationDeliveryOptions,
  ): Promise<void> {
    try {
      await this.mailer.send(InvitationMail, {
        to: email,
        data: { organizationName, role, acceptUrl },
        signal,
      });
    } catch (error) {
      // The caller's own abort reason goes back as it is.
      if (signal.aborted && error === signal.reason) throw error;

      throw deliveryError(error, email);
    }
  }
}

// The use case logs the message. A refused recipient or an invalid message names the address in
// its own message, so those are described by their codes. A connection or timeout failure keeps
// its message for whoever fixes the settings, without any address: a malformed reply line is
// quoted into it, and the server may name the recipient there.
function deliveryError(error: unknown, recipient: string): Error {
  if (!(error instanceof MailError)) {
    const kind = error instanceof Error ? error.name : typeof error;
    return new Error(`Mail delivery failed: ${kind}`, { cause: error });
  }

  const reason = [error.name, ...details(error, recipient)]
    .filter((part) => part !== undefined && part !== '')
    .join(' ');

  return error.permanent
    ? new InvitationDeliveryRejected(reason, { cause: error })
    : new Error(reason, { cause: error });
}

function details(
  error: MailError,
  recipient: string,
): (string | number | undefined)[] {
  if (error instanceof MailSmtpError) {
    return [error.code, error.enhancedCode, error.command];
  }
  if (error instanceof MailMessageError) return [error.field];
  if (
    error instanceof MailConnectionError ||
    error instanceof MailTimeoutError
  ) {
    return [withoutAddresses(error.message, recipient)];
  }
  return [error.code];
}

const ADDRESS = /[^\s<>"'()\\]+@[^\s<>"'()\\]+/g;

function withoutAddresses(message: string, recipient: string): string {
  const escaped = recipient.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return message
    .replace(new RegExp(escaped, 'gi'), '<address>')
    .replace(ADDRESS, '<address>');
}
