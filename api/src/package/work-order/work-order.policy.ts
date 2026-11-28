import type { ExecutionContext } from '@nestjs/common';
import { Policy } from '@nestjs/authorization';

import type { UserPayload } from '@/package/shared/module/auth/user-payload.js';

// What each Role may do with WorkOrders, their services and images, and inspections. Reads are
// open to every Role (`@Can.Anyone()`), and the repositories keep another Organization's records
// out (404).
@Policy()
export class WorkOrderPolicy {
  // An administrator and an operator write WorkOrders, services and images.
  write(user: UserPayload | null): boolean {
    return user?.role === 'administrator' || user?.role === 'operator';
  }

  // Only an administrator writes InspectionTemplates and assigns or removes InspectionAssignments.
  manageInspections(user: UserPayload | null): boolean {
    return user?.role === 'administrator';
  }

  // Only an inspector records or discards an Inspection; an administrator does not.
  inspect(user: UserPayload | null): boolean {
    return user?.role === 'inspector';
  }

  // Only an administrator names a Responsável (AD-079); `names` says whether the body names one.
  nameResponsavel(user: UserPayload | null, names: boolean): boolean {
    return user !== null && (!names || user.role === 'administrator');
  }
}

// The resolvers below read the request body for `nameResponsavel` in the guard, before any pipe,
// so the body is as the client sent it. A body they cannot read names nothing, and validation
// answers it with 400.

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const bodyOf = (context: ExecutionContext): unknown =>
  context.switchToHttp().getRequest<{ body?: unknown }>().body;

const namesAssignee = (item: unknown) =>
  isRecord(item) && Boolean(item.staffId || item.teamId);

// `POST /work-orders`: a service that carries a Staff or a Team.
export const assigneeInServices = (context: ExecutionContext) => {
  const body = bodyOf(context);
  const services = isRecord(body) ? body.services : undefined;
  return [Array.isArray(services) && services.some(namesAssignee)] as const;
};

// `PUT /work-orders/:id`: any `services`, since editing them is where Responsáveis change.
export const servicesInBody = (context: ExecutionContext) => {
  const body = bodyOf(context);
  return [isRecord(body) && Object.hasOwn(body, 'services')] as const;
};

// `POST /work-orders/:workOrderId/services`: the service carries a Staff or a Team.
export const assigneeInBody = (context: ExecutionContext) =>
  [namesAssignee(bodyOf(context))] as const;
