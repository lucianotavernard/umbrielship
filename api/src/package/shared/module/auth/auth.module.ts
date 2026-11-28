import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import {
  AuthenticationGuard,
  AuthenticationModule,
} from '@nestjs/authentication';

import { RolesGuard } from '@/package/shared/module/auth/roles.guard.js';
import type { UserPayload } from '@/package/shared/module/auth/user-payload.js';
import { ConfigModule } from '@/package/shared/module/config/config.module.js';
import { ConfigService } from '@/package/shared/module/config/config.service.js';

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: UserPayload;
    refreshTokens: false;
  }
}

@Module({
  imports: [
    // Bearer access tokens only (AD-124): no refresh token and no session cookie, so the module
    // needs no store, in production either. Its guard is registered below, not globally by it.
    AuthenticationModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      globalGuard: false,
      useFactory: (configService: ConfigService) => ({
        accessToken: {
          key: configService.get('jwt.secret'),
          ttl: configService.get('jwt.expirationIn'),
        },
        refreshToken: false,
      }),
    }),
  ],
  providers: [
    // Nest runs the global guards of a module in this order: authentication first, so RolesGuard
    // reads the user it sets, and an anonymous request is 401 before any Role is checked.
    { provide: APP_GUARD, useExisting: AuthenticationGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AuthModule {}
