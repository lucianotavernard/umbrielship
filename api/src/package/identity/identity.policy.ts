import { Policy } from '@nestjs/authorization';

import type { UserPayload } from '@/package/shared/module/auth/user-payload.js';

// The internal administration routes: Organizations, Users and Invitations.
@Policy()
export class IdentityPolicy {
  // Only an administrator of the internal Organization manages the platform.
  administerPlatform(user: UserPayload | null): boolean {
    return user?.internal === true && user.role === 'administrator';
  }
}
