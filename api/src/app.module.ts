import { Module } from '@nestjs/common';

import { CustomerModule } from './package/customer/customer.module.js';
import { IdentityModule } from './package/identity/identity.module.js';
import { AUTH_MODULES } from './package/shared/module/auth/authentication.module.js';
import { ConfigModule } from './package/shared/module/config/config.module.js';
import { WorkOrderModule } from './package/work-order/work-order.module.js';
import { WorkforceModule } from './package/workforce/workforce.module.js';

@Module({
  imports: [
    ConfigModule,
    // Global guards run in import order: authentication, then RolesGuard.
    ...AUTH_MODULES,
    IdentityModule,
    CustomerModule,
    WorkOrderModule,
    WorkforceModule,
  ],
})
export class AppModule {}
