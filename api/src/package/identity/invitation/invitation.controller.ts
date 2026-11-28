import {
  Body,
  ConflictException,
  Controller,
  HttpCode,
  NotFoundException,
  Param,
  Post,
  UsePipes,
} from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { z } from 'zod';

import { IdentityPolicy } from '@/package/identity/identity.policy.js';
import { ConflictDomainException } from '@/package/shared/lib/exception/conflict-domain.exception.js';
import { NotFoundDomainException } from '@/package/shared/lib/exception/not-found-domain.exception.js';
import { ZodValidationPipe } from '@/package/shared/lib/http/zod-validation.pipe.js';
import { ROLES } from '@/package/shared/module/auth/user-payload.js';

import { AcceptInvitationUseCase } from './accept-invitation.use-case.js';
import { ResendInvitationUseCase } from './resend-invitation.use-case.js';
import { SendInvitationUseCase } from './send-invitation.use-case.js';

const sendInvitationBodySchema = z.object({
  userId: z.uuid(),
  organizationId: z.uuid(),
  role: z.enum(ROLES),
});

type SendInvitationBodySchema = z.infer<typeof sendInvitationBodySchema>;

const acceptInvitationBodySchema = z.object({
  secret: z.string().min(1),
});

type AcceptInvitationBodySchema = z.infer<typeof acceptInvitationBodySchema>;

@Controller('/invitations')
export class InvitationController {
  constructor(
    private sendInvitation: SendInvitationUseCase,
    private acceptInvitation: AcceptInvitationUseCase,
    private resendInvitation: ResendInvitationUseCase,
  ) {}

  @Post()
  @Can(IdentityPolicy, 'administerPlatform')
  @UsePipes(new ZodValidationPipe(sendInvitationBodySchema))
  async create(@Body() body: SendInvitationBodySchema) {
    try {
      const { userId, organizationId, role } = body;

      const { invitation } = await this.sendInvitation.handle({
        userId,
        organizationId,
        role,
      });

      return invitation;
    } catch (error) {
      if (error instanceof NotFoundDomainException) {
        throw new NotFoundException(error.message);
      }

      if (error instanceof ConflictDomainException) {
        throw new ConflictException(error.message);
      }

      throw error;
    }
  }

  @Post(':id/resend')
  @HttpCode(200)
  @Can(IdentityPolicy, 'administerPlatform')
  async resend(@Param('id') id: string) {
    try {
      const { invitation } = await this.resendInvitation.handle({
        invitationId: id,
      });

      return invitation;
    } catch (error) {
      if (error instanceof NotFoundDomainException) {
        throw new NotFoundException(error.message);
      }

      if (error instanceof ConflictDomainException) {
        throw new ConflictException(error.message);
      }

      throw error;
    }
  }

  @Public()
  @Post('/accept')
  @HttpCode(200)
  @UsePipes(new ZodValidationPipe(acceptInvitationBodySchema))
  async accept(@Body() body: AcceptInvitationBodySchema) {
    try {
      const { secret } = body;

      return await this.acceptInvitation.handle({ secret });
    } catch (error) {
      if (error instanceof NotFoundDomainException) {
        throw new NotFoundException(error.message);
      }

      if (error instanceof ConflictDomainException) {
        throw new ConflictException(error.message);
      }

      throw error;
    }
  }
}
