import { Injectable } from '@nestjs/common';
import { html, type Mailable } from '@nestjs/mail';

import { Role } from '../user/user.entity.js';

export type InvitationMailData = {
  organizationName: string;
  role: Role;
  acceptUrl: string;
};

const roleLabels: Record<Role, string> = {
  administrator: 'Administrador',
  operator: 'Operador',
  inspector: 'Inspetor',
};

// The text part is derived from the HTML by the mailer.
@Injectable()
export class InvitationMail implements Mailable<InvitationMailData> {
  render({ organizationName, role, acceptUrl }: InvitationMailData) {
    return {
      subject: `Convite para ${organizationName}`,
      // Prettier would reflow the markup inside the html tag, and the copy with it.
      // prettier-ignore
      html: html`<p>Você foi convidado para a organização ${organizationName} como ${roleLabels[role]}.</p>
<p>Para aceitar, acesse <a href="${acceptUrl}">${acceptUrl}</a></p>`,
    };
  }
}
