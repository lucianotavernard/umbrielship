import { Injectable } from '@nestjs/common';
import { MailError, Mailer } from '@nestjs/mail';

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

// The use case logs the message, so it is built from the error's kind and codes: a mail error's
// own message may name the recipient (a refused RCPT TO lists the address).
function deliveryError(error: unknown): Error {
  if (!(error instanceof MailError)) {
    const kind = error instanceof Error ? error.name : typeof error;
    return new Error(`Mail delivery failed: ${kind}`, { cause: error });
  }

  const { command, enhancedCode, phase } = error as MailError & {
    command?: unknown;
    enhancedCode?: unknown;
    phase?: unknown;
  };
  const reason = [
    error.name,
    error.code,
    enhancedCode,
    typeof command === 'string' ? command : undefined,
    typeof phase === 'string' ? phase : undefined,
  ]
    .filter((part) => part !== undefined && part !== '')
    .join(' ');

  return error.permanent
    ? new InvitationDeliveryRejected(reason, { cause: error })
    : new Error(reason, { cause: error });
}
