import { randomUUID } from 'crypto';

import type { Role } from '@/package/shared/module/auth/user-payload.js';

export type { Role };

export type Membership = {
  organizationId: string;
  role: Role;
};

// How the User's first exit from the onboarding went (AD-130).
export type OnboardingOutcome = 'completed' | 'skipped';

export type Onboarding = {
  outcome: OnboardingOutcome;
  endedAt: Date;
};

export type UserProps = {
  name: string;
  email: string;
  password: string;
  activeOrganizationId: string | null;
  memberships: Membership[];
  // Null until the User leaves the onboarding through its dialog; a new User has none.
  onboarding?: Onboarding | null;
};

export class User {
  id: string;
  name: string;
  email: string;
  password: string;
  activeOrganizationId: string | null;
  memberships: Membership[];
  onboarding: Onboarding | null;

  private constructor(props: UserProps, id?: string) {
    this.id = id ?? randomUUID();
    this.name = props.name;
    this.email = props.email;
    this.password = props.password;
    this.activeOrganizationId = props.activeOrganizationId;
    this.memberships = props.memberships;
    this.onboarding = props.onboarding ?? null;
  }

  static create(props: UserProps, id?: string) {
    return new User(props, id);
  }
}
