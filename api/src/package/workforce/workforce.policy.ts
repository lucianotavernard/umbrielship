import { Policy } from '@nestjs/authorization';

import type { UserPayload } from '@/package/shared/module/auth/user-payload.js';

// What each Role may do with Staff and Teams. Reads are open to every Role (`@Can.Anyone()`).
@Policy()
export class WorkforcePolicy {
  // Only an administrator creates, edits or deletes Staff and Teams.
  write(user: UserPayload | null): boolean {
    return user?.role === 'administrator';
  }
}
