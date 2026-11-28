import { Role } from '../../user/user.entity.js';

export type InvitationDeliveryInput = {
  organizationId: string;
  invitationId: string;
  userId: string;
  email: string;
  organizationName: string;
  role: Role;
  acceptUrl: string;
};

export type InvitationDeliveryOptions = {
  // Aborted when the attempt runs out of time: the delivery stops sending.
  signal: AbortSignal;
};

// Sending the same Invitation again cannot succeed, such as an address the server refuses: the
// delivery fails at once instead of waiting for the next attempt.
export class InvitationDeliveryRejected extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'InvitationDeliveryRejected';
  }
}

export abstract class InvitationDelivery {
  abstract deliver(
    input: InvitationDeliveryInput,
    options: InvitationDeliveryOptions,
  ): Promise<void>;
}
