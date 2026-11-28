import { Module } from '@nestjs/common';

import { CustomerModule } from './package/customer/customer.module.js';
import { IdentityModule } from './package/identity/identity.module.js';
import { AuthModule } from './package/shared/module/auth/auth.module.js';
import { AuthenticationRootModule } from './package/shared/module/auth/authentication.module.js';
import { ConfigModule } from './package/shared/module/config/config.module.js';
import { WorkOrderModule } from './package/work-order/work-order.module.js';
import { WorkforceModule } from './package/workforce/workforce.module.js';

@Module({
  imports: [
    ConfigModule,
    // Before AuthModule: global guards run in import order, and RolesGuard needs the user.
    AuthenticationRootModule,
    AuthModule,
    IdentityModule,
    CustomerModule,
    WorkOrderModule,
    WorkforceModule,
  ],
})
export class AppModule {}
