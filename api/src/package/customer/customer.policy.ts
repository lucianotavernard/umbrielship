import { Policy } from '@nestjs/authorization';

import type { UserPayload } from '@/package/shared/module/auth/user-payload.js';

// What each Role may do with Customers and Vessels. Reads are open to every Role
// (`@Can.Anyone()`), and the repositories keep another Organization's records out (404).
@Policy()
export class CustomerPolicy {
  // An administrator and an operator write Customers and Vessels; an inspector only reads them.
  write(user: UserPayload | null): boolean {
    return user?.role === 'administrator' || user?.role === 'operator';
  }
}
