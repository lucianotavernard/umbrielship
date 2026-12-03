import {
  Body,
  Controller,
  Get,
  HttpCode,
  NotFoundException,
  Post,
  UnauthorizedException,
  UsePipes,
} from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { z } from 'zod';

import { NotFoundDomainException } from '@/package/shared/lib/exception/not-found-domain.exception.js';
import { ZodValidationPipe } from '@/package/shared/lib/http/zod-validation.pipe.js';
import type { UserPayload } from '@/package/shared/module/auth/user-payload.js';

import { SwitchOrganizationUseCase } from './switch-organization.use-case.js';
import { AuthenticateUserUseCase } from './authenticate-user.use-case.js';
import { GetProfileUseCase } from './get-profile.use-case.js';
import { RecordOnboardingUseCase } from './record-onboarding.use-case.js';
import { WrongCredentialsException } from './wrong-credentials.exception.js';

const authenticateUserBodySchema = z.object({
  email: z.email(),
  password: z.string(),
});

type AuthenticateUserBodySchema = z.infer<typeof authenticateUserBodySchema>;

const switchOrganizationBodySchema = z.object({
  organizationId: z.uuid(),
});

type SwitchOrganizationBodySchema = z.infer<
  typeof switchOrganizationBodySchema
>;

// Strict: any body but `{ outcome }` with one of the two values is refused (plan AC 5).
const recordOnboardingBodySchema = z.strictObject({
  outcome: z.enum(['completed', 'skipped']),
});

type RecordOnboardingBodySchema = z.infer<typeof recordOnboardingBodySchema>;

@Controller()
export class AuthenticationController {
  constructor(
    private authenticateUser: AuthenticateUserUseCase,
    private getProfile: GetProfileUseCase,
    private switchOrganization: SwitchOrganizationUseCase,
    private recordOnboarding: RecordOnboardingUseCase,
  ) {}

  @Public()
  @Post('/sessions')
  @UsePipes(new ZodValidationPipe(authenticateUserBodySchema))
  async create(@Body() body: AuthenticateUserBodySchema) {
    try {
      const { email, password } = body;

      const result = await this.authenticateUser.handle({ email, password });

      return {
        access_token: result.accessToken,
      };
    } catch (error) {
      if (error instanceof WrongCredentialsException) {
        throw new UnauthorizedException(error.message);
      }

      throw error;
    }
  }

  @Can.Anyone()
  @Get('/me')
  async getMe(@CurrentUser() currentUser: UserPayload) {
    try {
      const { user } = await this.getProfile.handle(currentUser.sub);

      return { user };
    } catch (error) {
      if (error instanceof NotFoundDomainException) {
        throw new NotFoundException(error.message);
      }

      throw error;
    }
  }

  // Every Role, on the session's User only; a User already recorded keeps the first outcome.
  @Can.Anyone()
  @Post('/me/onboarding')
  @HttpCode(204)
  async onboarding(
    @CurrentUser() currentUser: UserPayload,
    @Body(new ZodValidationPipe(recordOnboardingBodySchema))
    body: RecordOnboardingBodySchema,
  ) {
    await this.recordOnboarding.handle({
      userId: currentUser.sub,
      outcome: body.outcome,
    });
  }

  @Can.Anyone()
  @Post('/organizations/switch')
  @HttpCode(204)
  async switch(
    @CurrentUser() currentUser: UserPayload,
    @Body(new ZodValidationPipe(switchOrganizationBodySchema))
    body: SwitchOrganizationBodySchema,
  ) {
    try {
      await this.switchOrganization.handle({
        userId: currentUser.sub,
        organizationId: body.organizationId,
      });
    } catch (error) {
      if (error instanceof NotFoundDomainException) {
        throw new NotFoundException(error.message);
      }

      throw error;
    }
  }
}
