import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';

import { RolesGuard } from '@/package/shared/module/auth/roles.guard.js';

@Module({
  providers: [
    // Runs after AuthenticationRootModule's guard, imported before this module, so the Role is
    // read from the session that guard resolves.
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],
})
export class AuthModule {}
