import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  JwtBearerProvider,
  type JwtClaims,
} from '@nestjs/authentication';
import { z } from 'zod';

import { NotFoundDomainException } from '@/package/shared/lib/exception/not-found-domain.exception.js';
import type { UserPayload } from '@/package/shared/module/auth/user-payload.js';

import { ResolveSessionUseCase } from './resolve-session.use-case.js';

const subSchema = z.uuid();

@Injectable()
export class JwtAuth extends JwtBearerProvider<UserPayload> {
  constructor(
    private resolveSession: ResolveSessionUseCase,
    registry: AuthenticationRegistry,
  ) {
    // Verifies what the module's `accessToken` options sign.
    super({ realm: 'mareos' });
    registry.registerProvider(this);
  }

  // The active Organization is read from the User on every request, so a switch
  // takes effect for every token of that User. `null` answers 401.
  protected async validate({ sub }: JwtClaims): Promise<UserPayload | null> {
    const parsed = subSchema.safeParse(sub);
    if (!parsed.success) return null;

    try {
      return await this.resolveSession.handle({ userId: parsed.data });
    } catch (error) {
      if (error instanceof NotFoundDomainException) return null;

      throw error;
    }
  }
}
