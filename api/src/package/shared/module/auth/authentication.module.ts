import { AuthenticationModule, type Duration } from '@nestjs/authentication';

import { AuthModule } from '@/package/shared/module/auth/auth.module.js';
import type { UserPayload } from '@/package/shared/module/auth/user-payload.js';
import { ConfigModule } from '@/package/shared/module/config/config.module.js';
import { ConfigService } from '@/package/shared/module/config/config.service.js';

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: UserPayload;
    refreshTokens: false;
  }
}

// Bearer access tokens only (AD-124): no refresh token and no session cookie, so the module needs
// no store, in production either. Import it before AuthModule: global guards run in import order,
// and RolesGuard reads the user this module's guard sets.
export const AuthenticationRootModule = AuthenticationModule.forRootAsync({
  imports: [ConfigModule],
  inject: [ConfigService],
  useFactory: (configService: ConfigService) => ({
    accessToken: {
      key: configService.get('jwt.secret'),
      ttl: configService.get('jwt.expirationIn') as Duration,
    },
    refreshToken: false,
  }),
});

// The guards in the order they run: authentication, then RolesGuard. AppModule and test/http.ts
// both spread this list, so the order the specs prove is the order the API boots with.
export const AUTH_MODULES = [AuthenticationRootModule, AuthModule];
