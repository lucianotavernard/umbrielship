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

      throw deliveryError(error);
    }
  }
}

// The use case logs the message. A refused recipient or an invalid message names the address in
// its own message, so those are described by their codes; a connection or timeout failure names
// only the SMTP server, so its message stays for whoever fixes the settings.
function deliveryError(error: unknown): Error {
  if (!(error instanceof MailError)) {
    const kind = error instanceof Error ? error.name : typeof error;
    return new Error(`Mail delivery failed: ${kind}`, { cause: error });
  }

  const reason = [error.name, ...details(error)]
    .filter((part) => part !== undefined && part !== '')
    .join(' ');

  return error.permanent
    ? new InvitationDeliveryRejected(reason, { cause: error })
    : new Error(reason, { cause: error });
}

function details(error: MailError): (string | number | undefined)[] {
  if (error instanceof MailSmtpError) {
    return [error.code, error.enhancedCode, error.command];
  }
  if (error instanceof MailMessageError) return [error.field];
  if (
    error instanceof MailConnectionError ||
    error instanceof MailTimeoutError
  ) {
    return [error.message];
  }
  return [error.code];
}
