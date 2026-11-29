import type { INestApplication, Provider, Type } from '@nestjs/common';
import { TokenService } from '@nestjs/authentication';
import { Test } from '@nestjs/testing';

import { CustomerPolicy } from '@/package/customer/customer.policy.js';
import { JwtAuth } from '@/package/identity/auth/jwt-auth.provider.js';
import { ResolveSessionUseCase } from '@/package/identity/auth/resolve-session.use-case.js';
import { IdentityPolicy } from '@/package/identity/identity.policy.js';
import { AuthModule } from '@/package/shared/module/auth/auth.module.js';
import type { UserPayload } from '@/package/shared/module/auth/user-payload.js';
import { ConfigModule } from '@/package/shared/module/config/config.module.js';
import { WorkOrderPolicy } from '@/package/work-order/work-order.policy.js';
import { WorkforcePolicy } from '@/package/workforce/workforce.policy.js';

import { TEST_ENV, TEST_JWT_SECRET } from './env.js';

export const HTTP_JWT_SECRET = TEST_JWT_SECRET;

// Boots controllers behind the real AuthenticationGuard and AuthorizationGuard and the four context
// policies, with no database.
// With `users`, the session resolves from that map by the token's `sub`, and `sign` returns a
// token issued for each of its keys; without it, the spec provides ResolveSessionUseCase itself.
// Every use case is a provider the spec passes. `env` overrides the test environment.
export async function bootHttp({
  controllers,
  providers,
  users,
  env = {},
}: {
  controllers: Type[];
  providers: Provider[];
  users?: Record<string, UserPayload>;
  env?: Record<string, string>;
}): Promise<{
  app: INestApplication;
  sign: (sub: string) => string;
  issue: (sub: string) => Promise<string>;
}> {
  Object.assign(process.env, TEST_ENV, env);

  const moduleRef = await Test.createTestingModule({
    imports: [ConfigModule, AuthModule],
    controllers,
    providers: [
      JwtAuth,
      CustomerPolicy,
      WorkOrderPolicy,
      WorkforcePolicy,
      IdentityPolicy,
      ...(users
        ? [
            {
              provide: ResolveSessionUseCase,
              useValue: {
                handle: async ({ userId }: { userId: string }) => users[userId],
              },
            },
          ]
        : []),
      ...providers,
    ],
  }).compile();

  const app = moduleRef.createNestApplication();
  await app.init();

  const tokenService = app.get(TokenService);
  const issue = async (sub: string) =>
    (await tokenService.issue(sub)).accessToken;

  const tokens = new Map<string, string>();
  for (const sub of Object.keys(users ?? {})) {
    tokens.set(sub, await issue(sub));
  }

  return {
    app,
    issue,
    sign: (sub) => {
      const token = tokens.get(sub);
      if (!token) throw new Error(`bootHttp: no user ${sub} to sign for`);
      return token;
    },
  };
}
