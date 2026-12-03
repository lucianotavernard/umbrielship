import { HttpClient } from '@angular/common/http';
import { computed, inject, Service, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';

import type { Onboarding } from '../onboarding/onboarding.service';
import type { Role } from '../user/user.service';

export type AuthenticateUserRequest = {
  email: string;
  password: string;
};

export type AuthenticateUserResponse = {
  access_token: string;
};

export type MeOrganization = {
  id: string;
  name: string;
  isInternal: boolean;
  role: Role;
};

export type MeResponse = {
  user: {
    id: string;
    name: string;
    email: string;
    role: Role;
    organization: {
      id: string;
      name: string;
      isInternal: boolean;
    };
    organizations: MeOrganization[];
    /**
     * Null while the onboarding opens by itself. Absent from an API that predates it, which opens
     * nothing: the web and the API deploy apart.
     */
    onboarding?: Onboarding | null;
  };
};

const WRITERS: Role[] = ['administrator', 'operator'];

const TOKEN_KEY = '@mareos:access-token';
const ORGANIZATION_SWITCHED_KEY = '@mareos:organization-switched';
const ORGANIZATION_CHANGED_KEY = '@mareos:organization-changed';

@Service()
export class AuthenticationService {
  private readonly http = inject(HttpClient);

  isAuthenticated = signal(localStorage.getItem(TOKEN_KEY) !== null);
  activeOrganizationId = signal<string | null>(null);

  // The Role of the active Membership, set by the layout from GET /me.
  role = signal<Role | null>(null);
  // The signed-in User's name, set by the layout from GET /me with the Role.
  name = signal<string | null>(null);
  // The same allow-list as the API's WRITERS: an inspector, an unknown Role and a session
  // whose Role is not loaded yet see no write control.
  canWrite = computed(() => {
    const role = this.role();
    return role !== null && WRITERS.includes(role);
  });
  // InspectionTemplates are written by an administrator only.
  isAdministrator = computed(() => this.role() === 'administrator');

  me() {
    return this.http.get<MeResponse>('/api/me');
  }

  authenticate(request: AuthenticateUserRequest): Observable<AuthenticateUserResponse> {
    return this.http.post<AuthenticateUserResponse>('/api/sessions', request).pipe(
      tap((response) => {
        this.isAuthenticated.set(true);
        this.activeOrganizationId.set(null);
        localStorage.setItem(TOKEN_KEY, response.access_token);
      }),
    );
  }

  switchOrganization(organizationId: string): Observable<void> {
    return this.http.post<void>('/api/organizations/switch', { organizationId }).pipe(
      tap(() => localStorage.setItem(ORGANIZATION_SWITCHED_KEY, String(Date.now()))),
    );
  }

  isOrganizationSwitch(event: StorageEvent) {
    return event.key === ORGANIZATION_SWITCHED_KEY;
  }

  markOrganizationChanged() {
    sessionStorage.setItem(ORGANIZATION_CHANGED_KEY, 'true');
  }

  takeOrganizationChanged() {
    const changed = sessionStorage.getItem(ORGANIZATION_CHANGED_KEY) !== null;
    sessionStorage.removeItem(ORGANIZATION_CHANGED_KEY);
    return changed;
  }

  logout() {
    localStorage.removeItem(TOKEN_KEY);
    this.isAuthenticated.set(false);
    this.activeOrganizationId.set(null);
    this.role.set(null);
    this.name.set(null);
  }
}
