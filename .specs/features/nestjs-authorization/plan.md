# Authorization on @nestjs/authorization

**Approved**: 2026-11-28 - user: "Aprovo o plano"

> Build this with **tlc-implement**. Every criterion becomes a check with a proof; nothing under
> the open questions is settled while building.

## Problem

The API decides which Role may call a route with three hand-written mechanisms. A global
`RolesGuard` reads `@Roles` on 27 handlers (14 of them through the `WRITERS` list). A
per-route `InternalAdministratorGuard` (`@UseGuards`) closes 11 handlers to everyone but an
internal Administrator. Two controllers check `user.role !== 'administrator'` inline to enforce
AD-079 on 3 handlers. A handler that declares nothing is open to every Role: 19 are open by
design (the reads, `GET /me`, `POST /organizations/switch`), and a write handler whose `@Roles`
is forgotten is open too. The only thing that catches that today is three layout tests that grep
decorator text (`template C12`, `workforce C8`), so the team maintains two guards, a decorator, a
role list and the greps. NestJS now publishes `@nestjs/authorization` (0.1.4, pre-1.0), the
sibling of the `@nestjs/authentication` the API adopted in lucianotavernard/umbrielship#8
(AD-124): its guard denies by default and checks policy classes. The order agreed in the origin
session is authentication (done), then this, then mail. The source gives no other evidence.

When this ships, every User gets the same status from every route as today, for the same Role.
Underneath, every one of the 59 handlers declares its check; a handler added without one answers
403 and is named in the startup log instead of being open; and the Role rules live in four policy
classes that are tested without Nest.

## Shape

This reuses the `AuthenticationGuard` and `request.user` of `@nestjs/authentication` (AD-124), the
guard list `AuthModule` already owns (AD-126) and the repositories' `organizationId` filter, which
keeps answering 404 for another Organization's record; it replaces only `RolesGuard`, `@Roles`,
`WRITERS`, `InternalAdministratorGuard` and the inline AD-079 checks. The rules that change an
outcome (which Role may call which handler, and whether a body names a Responsável) run in the
four policy classes and in the package's guard, both reached by the Vitest specs: the policies are
plain classes with specs of their own, and `test/http.ts` boots the real `AuthModule`, so every
HTTP spec runs the real guard order and the real policies.

1. any request -> `AuthenticationGuard` (exists), first `APP_GUARD` of `AuthModule` (exists) - 401 without a valid token, except on the 2 `@Public()` handlers; otherwise sets `request.user` to the `UserPayload`
2. `AuthorizationGuard` (door 1), second `APP_GUARD` of `AuthModule` (exists, door 2) - reads what the handler declares: `@Public()` or `@Can.Anyone()` lets it through; each `@Can(Policy, ability)` of the class, then of the method, must return `true`, or the request answers 403 `{"message":"Forbidden","statusCode":403}`; a handler that declares nothing answers 403
3. `CustomerPolicy`, `WorkOrderPolicy`, `WorkforcePolicy`, `IdentityPolicy` (door 3), one `@Policy()` per context, registered in that context's module - decide from `user.role` and `user.internal` alone; `WorkOrderPolicy.nameResponsavel` also gets whether the raw body names a Staff or Team, read by the `@Can()` resolver before any pipe (door 4)
4. `FileInterceptor` (exists) and `ZodValidationPipe` (exists) - run only after the guard allowed, so a refused Role validates nothing and stores no file
5. Controller (exists) - calls its use case with `user.organizationId`; it holds no Role check and injects use cases only
6. Repository (exists) - filters by `organizationId`; another Organization's record answers 404, never 403
7. at startup -> `PolicyRegistry` of the package (door 1) - refuses to boot if a `@Can()` names a policy or ability nobody registered, or if `AuthenticationGuard` runs after `AuthorizationGuard`; logs every handler that declares no check (none, once this lands)

```mermaid
sequenceDiagram
    participant W as Client (web)
    participant AM as AuthModule (exists)
    participant AG as AuthenticationGuard (exists)
    participant ZG as AuthorizationGuard (door 1)
    participant P as CustomerPolicy / WorkOrderPolicy / WorkforcePolicy / IdentityPolicy (door 3)
    participant PI as FileInterceptor / ZodValidationPipe (exists)
    participant C as Controller (exists)
    participant R as Repository (exists)
    participant PR as PolicyRegistry (door 1)
    AM->>PR: 2. registers [AuthenticationGuard, AuthorizationGuard]
    PR->>PR: 7. at startup: every @Can resolves, authentication before authorization
    W->>AG: 1. request with Bearer token
    alt no token or bad token
        AG-->>W: 1. 401
    else
        AG->>ZG: 2. request.user
        alt @Public() or @Can.Anyone()
            ZG->>PI: 2. allowed
        else @Can(Policy, ability[, resolver])
            ZG->>P: 3. ability(user, ...args from the raw body)
            P-->>ZG: 3. true / false
            alt not true, or nothing declared
                ZG-->>W: 2. 403 Forbidden
            else
                ZG->>PI: 2. allowed
            end
        end
        PI->>C: 4. validated body, stored file
        C->>R: 5. use case with user.organizationId
        R-->>C: 6. record, or NotFound for another Organization
        C-->>W: 5. response as today, 404 for another Organization
    end
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | `Role` keeps its meaning (`CONTEXT.md` unchanged). `@Roles`, `WRITERS`, `ROLES_KEY`, `RolesGuard` and `InternalAdministratorGuard` go; their readers today are 13 controllers, `identity.module.ts`, `shared/module/auth/index.ts`, `auth.module.ts` and the specs below. `Role`, `ROLES` and `UserPayload` stay in `shared/module/auth/user-payload.ts` |
| stored data | nothing to migrate - authorization reads only `request.user` |
| 403 contract | a Role denial keeps the body `{"message":"Forbidden","statusCode":403}` that `RolesGuard` sent. The 3 AD-079 handlers change: their 403 body was `{"message":"Only an administrator assigns staff or teams","error":"Forbidden","statusCode":403}` and becomes `{"message":"Forbidden","statusCode":403}`, and a non-administrator whose body is invalid *and* names a Responsável gets 403 where it got 400 (AD-127). The web reads only the status (`web/src/package/shared/components/forbidden.ts` is reached by its own route guards) and never sends a Responsável as a non-administrator (AD-079) |
| guard list | `AuthModule`'s `APP_GUARD` list becomes `[AuthenticationGuard, AuthorizationGuard]` (AD-126, AD-127); the package also registers its own `APP_INTERCEPTOR` (`AuthorizationErrorInterceptor`) |
| test harness | `api/test/http.ts` registers the four policies, so the 12 HTTP specs that call `bootHttp` find them; its comment names `AuthorizationGuard` instead of `RolesGuard` |
| readers | `api/test/layout.spec.ts` (`authentication C8` lists the guards; `template C12` and `workforce C8` grep `@Roles`), `api/test/docs.spec.ts` (expects `@Roles('administrator')` in `AGENTS.md`), `src/package/shared/module/auth/__test__/roles.guard.spec.ts`, `src/package/identity/organization/__test__/internal-administrator.guard.spec.ts`, the 12 HTTP specs, the comment of `api/test/smoke/api-smoke.sh` line 81, `AGENTS.md` (Tenancy line), `.cursor/skills/modular-architecture/SKILL.md` rule 3, `ROADMAP.md` item 1 |

Data: none - authorization reads `request.user` and the raw request body; no table, column or
migration is touched.

## Surface

No route is added and no route's path, input or success response changes. Only these routes'
denial changes:

| Route | In | Out | Status | Who |
| --- | --- | --- | --- | --- |
| `POST /work-orders` | `services[].staffId`, `services[].teamId` | `{ workOrder }` | `201`; `403` `{"message":"Forbidden","statusCode":403}` when a service names a Staff or Team and the caller is not an `administrator`, now before validation | `administrator` with or without a Responsável; `operator` without one; `inspector` gets 403 |
| `PUT /work-orders/:id` | `services` | `{ workOrder }` | `200`; `403` `{"message":"Forbidden","statusCode":403}` when the body has a `services` key and the caller is not an `administrator`, now before validation | `administrator`; `operator` without `services`; `inspector` gets 403 |
| `POST /work-orders/:workOrderId/services` | `staffId`, `teamId` | `{ service }` | `201`; `403` `{"message":"Forbidden","statusCode":403}` when the body names a Staff or Team and the caller is not an `administrator`, now before validation | `administrator` with or without a Responsável; `operator` without one; `inspector` gets 403 |

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. New dependency | `"@nestjs/authorization": "0.1.4"` (exact, `npm i --save-exact`) in `api/package.json` dependencies | Range `^0.1.4`: pre-1.0 with five releases since October, so a behaviour change would arrive on an unreviewed `npm install` (user chose exact, as AD-124 did) |
| 2. Guard registration | `AuthModule` imports `AuthenticationModule.forRootAsync({ globalGuard: false, ... })` then `AuthorizationModule.forRoot({ globalGuard: false })`, and its providers are exactly `[{ provide: APP_GUARD, useExisting: AuthenticationGuard }, { provide: APP_GUARD, useExisting: AuthorizationGuard }]` | `AuthorizationModule.forRoot()` with its own global guard: the order would follow module scan order, the clause AD-126 removed after review finding F1 on PR #8 |
| 3. Policy pattern | one `@Policy()` class per context in `api/src/package/<context>/<context>.policy.ts`, beside the facade and the module, listed in that module's `providers` and not exported; every ability typed `(user: UserPayload \| null, ...) => boolean`, no `before()`; a write route declares `@Can(<Context>Policy, '<ability>')`, a read declares `@Can.Anyone()` on the handler, never on the class | One policy per aggregate: about 13 files, five repeating `administrator` or `operator`. One shared `RolePolicy` in `shared/`: the domain rules would live in the cross-cutting folder. `@Can(XPolicy, 'read')` or `@Can.Anyone()` on the class: a write handler added without its `@Can()` would inherit it and open to every Role (user chose one per context and `@Can.Anyone()` per handler) |
| 4. A route check on the raw body | `@Can(WorkOrderPolicy, 'nameResponsavel', <resolver>)` where the resolver returns `[boolean] as const` from `context.switchToHttp().getRequest().body` before any pipe, and returns `[false]` for a body it cannot read, so validation answers it | Keep the inline `if` in the controller: a second Role mechanism outside the policies. Inject `AuthorizationService` in the controller: breaks "a controller injects use cases only" (`AGENTS.md`, modular-architecture rule 3) (user chose the raw-body `@Can()`) |

- Nothing else in this change is hard to reverse: the abilities, the resolver and the specs are
  code behind these four shapes.

## Criteria

### S1: Every Role gets today's status from every route, through the policies (P1)

The 59 handlers answer each Role as `RolesGuard` and `InternalAdministratorGuard` did, with the
checks running in `AuthorizationGuard` and the four policies.

**Acceptance Criteria**

1. WHEN an `inspector` calls any of the 14 write handlers of Customer, Vessel, WorkOrder, WorkOrderService and WorkOrderServiceImage (`POST`, `PUT`, `DELETE` of `/customers`, `/vessels`, `/work-orders`, `/work-orders/:workOrderId/services`; `POST` and `DELETE` of `/work-orders/:workOrderId/services/:serviceId/images`) THEN the API SHALL answer 403 with body `{"message":"Forbidden","statusCode":403}` and call no use case
   - `inspector` on `POST /customers` → 403; `inspector` on `DELETE /vessels/:id` → 403
2. WHEN an `administrator` or an `operator` calls each of those 14 write handlers THEN the API SHALL run the handler and answer its own status, never 403
   - `operator` on `POST /customers` → 201; `administrator` on `PUT /work-orders/:id` without `services` → 200
3. IF an `inspector` sends an invalid body or uploads an image to one of those 14 handlers THEN the API SHALL answer 403, not 400, and write no file under `uploads/work-order-service-images/`
   - `inspector` on `POST /customers` with `email: "not an email"` → 403; `inspector` uploading an image file → 403 and the folder unchanged
4. WHEN an `operator` or an `inspector` calls any of the 5 write handlers of InspectionTemplate and InspectionAssignment (`POST`, `PUT`, `DELETE /inspection-templates`; `POST`, `DELETE /work-orders/:workOrderId/inspection-assignments`) THEN the API SHALL answer 403 before validation, and an `administrator` SHALL get the handler's own status
   - `operator` on `POST /inspection-templates` → 403; `administrator` → 201
5. WHEN an `administrator` or an `operator` calls `POST /work-orders/:workOrderId/inspection-assignments/:assignmentId/inspections` or `POST .../inspections/:id/discard` THEN the API SHALL answer 403, and an `inspector` SHALL get the handler's own status
   - `administrator` on `POST .../inspections` → 403; `inspector` → 201
6. WHEN an `operator` or an `inspector` calls any of the 6 write handlers of `/staff` and `/teams` (`POST`, `PUT`, `DELETE` each) THEN the API SHALL answer 403, and an `administrator` SHALL get the handler's own status
   - `operator` on `POST /staff` → 403; `inspector` on `DELETE /teams/:id` → 403; `administrator` on `POST /teams` → 201
7. WHEN a User of any Role calls any of the 19 read handlers (`GET /customers`, `GET /customers/:id`, `GET /vessels`, `GET /vessels/:id`, `GET /me`, `POST /organizations/switch`, `GET /inspection-assignments`, `GET /work-orders/:workOrderId/inspection-assignments`, `GET /inspection-templates`, `GET /inspection-templates/:id`, `GET /work-orders/:workOrderId/services/:serviceId/images`, `GET /work-orders/:workOrderId/services`, `GET /work-orders/:workOrderId/services/:id`, `GET /work-orders`, `GET /work-orders/:id`, `GET /assignments`, `GET /staff`, `GET /staff/:id`, `GET /teams`) THEN the API SHALL run the handler, never 403
   - `inspector` on `GET /work-orders` → 200; `operator` on `GET /staff` → 200; `inspector` on `GET /me` → 200
8. WHEN a User who is not an `administrator` of the internal Organization calls any of the 11 internal administration handlers (the 7 of `/organizations`: `GET`, `POST`, `GET :id`, `DELETE :id`, `GET :id/users`, `GET :id/roles`, `GET :id/invitations`; `GET` and `POST /users`; `POST /invitations` and `POST /invitations/:id/resend`) THEN the API SHALL answer 403, and an internal `administrator` SHALL get the handler's own status
   - `administrator` of an external Organization on `GET /organizations` → 403; internal `operator` → 403; internal `inspector` → 403; internal `administrator` → 200
9. IF a request without a token reaches any handler that is not `@Public()` THEN the API SHALL answer 401 from `AuthenticationGuard`, before any policy runs, never 403
   - no token on `POST /customers` → 401; no token on `GET /organizations` → 401; no token on `POST /work-orders/:id/services/:serviceId/images` with a file → 401 and no file written
10. WHILE a handler has `@Public()` (`POST /sessions`, `POST /invitations/accept`) the API SHALL run it with no policy check and no `@Can.Anyone()`
    - `POST /sessions` with correct credentials and no token → 201
11. WHEN an `administrator` of Organization A calls `PUT /customers/:id`, `GET /work-orders/:id` or `DELETE /staff/:id` with the id of Organization B's record THEN the API SHALL answer 404, not 403: the policy allows the Role and the repository's `organizationId` filter answers
    - administrator of A, Customer of B → 404; administrator of A, Customer of A → 200

### S2: Only an administrator names a Responsável, through WorkOrderPolicy (P1)

AD-079 keeps its rule; the check moves from the controllers to `@Can(WorkOrderPolicy, 'nameResponsavel', ...)`.

**Acceptance Criteria**

12. IF a non-`administrator` calls `POST /work-orders` with at least one item of `services` carrying a non-empty `staffId` or `teamId` THEN the API SHALL answer 403 with body `{"message":"Forbidden","statusCode":403}` and store no WorkOrder and no Assignment
    - `operator` with `services: [{ name, description, staffId }]` → 403 and no WorkOrder; `operator` with `services: [{ name, description }]` → 201; `administrator` with `teamId` → 201 and the Assignment stored
13. IF a non-`administrator` calls `PUT /work-orders/:id` with a body that has a `services` key THEN the API SHALL answer 403 and change nothing
    - `operator` with `services: [{ id, teamId }]` → 403, status and Assignments unchanged; `operator` with `services: []` → 403; `operator` without `services` → 200; `administrator` with `services` → 200
14. IF a non-`administrator` calls `POST /work-orders/:workOrderId/services` with a non-empty `staffId` or `teamId` THEN the API SHALL answer 403 and store no WorkOrderService
    - `operator` with `staffId` → 403; `operator` with `{}` plus name and period → 201; `administrator` with `teamId` → 201
15. IF the body of one of those 3 handlers is not a JSON object, or `services` is not an array, or an item of it is not an object THEN the `@Can()` resolver SHALL NOT throw: the request SHALL reach `ZodValidationPipe` and answer 400, never 500
    - `operator` on `POST /work-orders` with `services: "x"` → 400; `operator` on `POST /work-orders/:id/services` with body `[]` → 400; `operator` with `services: [null]` → 400; `operator` with `staffId: ""` → 400
16. The API SHALL hold no Role check in a controller: no `*.controller.ts` reads `user.role` or `user.internal`, throws `ForbiddenException`, uses `@UseGuards`, or injects `AuthorizationService`

### S3: The package owns the guard, and the old guards leave (P2)

The repo states, tests and documents one authorization mechanism.

**Acceptance Criteria**

17. The API SHALL declare `"@nestjs/authorization": "0.1.4"` exactly in `api/package.json`; `AuthModule` SHALL import `AuthorizationModule.forRoot({ globalGuard: false })` and register exactly `[{ provide: APP_GUARD, useExisting: AuthenticationGuard }, { provide: APP_GUARD, useExisting: AuthorizationGuard }]` in that order, and `auth.module.ts` SHALL stay the only source file that names `APP_GUARD`
    - the two entries swapped → the app refuses to start with the package's error naming `AuthenticationGuard`
18. WHEN the API boots THEN `AuthorizationModule` SHALL log no handler that declares no check: each of the 59 handlers carries `@Can()` (on itself or its class), `@Can.Anyone()` or `@Public()`, read from their metadata, with exactly 19 `@Can.Anyone()` handlers (the list of criterion 7) and 2 `@Public()` handlers
    - a probe handler with no declaration → 403 for a User; the build's startup log contains no `AuthorizationGuard denies every call to`
19. The API SHALL have one `@Policy()` class per context, `CustomerPolicy` in `customer/customer.policy.ts`, `WorkOrderPolicy` in `work-order/work-order.policy.ts`, `WorkforcePolicy` in `workforce/workforce.policy.ts` and `IdentityPolicy` in `identity/identity.policy.ts`, each listed in its context module's `providers` and none exported; `test/http.ts` registers the four
20. WHEN each ability is called with each Role (`administrator`, `operator`, `inspector`, internal or not) and with `null` THEN it SHALL return the literal `true` only for the Roles of criteria 1-8 and 12-14, and `false` for `null`, in a Vitest spec of each policy in its context's `__test__/` folder that constructs the policy without Nest
    - `CustomerPolicy` `write`: administrator → true, operator → true, inspector → false, `null` → false; `IdentityPolicy` `administerPlatform`: internal administrator → true, external administrator → false, internal operator → false
21. The API SHALL have no `RolesGuard`, `Roles`, `WRITERS`, `ROLES_KEY` or `InternalAdministratorGuard`: `shared/module/auth/roles.guard.ts`, `shared/module/auth/roles.ts` and `identity/organization/internal-administrator.guard.ts` no longer exist, and no file in `api/src` or `api/test` names them
22. The API SHALL keep `@nestjs/authorization` out of every `*.use-case.ts` and `*.entity.ts`
23. `test/layout.spec.ts` SHALL replace `template C12` and `workforce C8` with checks on the `@Can()` metadata: 6 handlers on `CustomerPolicy` `write`, 8 on `WorkOrderPolicy` `write`, 5 on the InspectionTemplate and InspectionAssignment ability, 2 on the Inspection ability, 3 on `nameResponsavel`, 6 on `WorkforcePolicy` `write` and 11 on `IdentityPolicy` `administerPlatform`; `authentication C8` SHALL list `AuthorizationGuard` where it lists `RolesGuard`
24. The documents `AGENTS.md` (Tenancy line), `.cursor/skills/modular-architecture/SKILL.md` rule 3 and `ROADMAP.md` item 1 SHALL name `@nestjs/authorization`, its global `AuthorizationGuard`, `@Can()` with the context policies and `@Can.Anyone()` wherever they name `@Roles`, `RolesGuard` or `InternalAdministratorGuard` today, and `test/docs.spec.ts` SHALL check the new wording
25. WHEN `npm run lint`, `npm run test` and `npm run build` run in `api/` THEN each SHALL exit 0, and `api/test/smoke/api-smoke.sh` and `api/test/smoke/boot-smoke.sh` SHALL pass against PostgreSQL, Redis and Mailpit in Docker
    - `api-smoke.sh`: anonymous `POST /customers` → 401, operator assignee → 403 (workforce C21), external administrator on `GET /organizations` → 403, internal administrator → 200

## Out of scope

| Excluded | Why |
| --- | --- |
| `@nestjs/mail` | its own plan, next in the agreed order |
| Logging denials through `AuthorizationEvents` | a capability the request does not ask for; `RolesGuard` logs nothing today. A plan of its own if wanted |
| Record checks with `AuthorizationService.can()` / `authorize()` in services, and `can*` flags in responses | the rules here depend on the Role only; tenancy stays in the repositories (404) |
| Moving tenancy or the InspectionAssignment / Inspection state rules into policies | a policy denial is 403, and those answer 404 or 409 today |
| A `before()` admin bypass | an `administrator` must not record an Inspection (inspector-only), so no policy lets an administrator through everything |
| Web changes | the web reads only the status, and never sends a Responsável as a non-administrator |
| Rewriting `.design/` and earlier `.specs/features/*` documents that name `RolesGuard` or `InternalAdministratorGuard` | they record what was true when written |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Policy granularity and place | one per context: `CustomerPolicy`, `WorkOrderPolicy`, `WorkforcePolicy`, `IdentityPolicy` in `<context>/<context>.policy.ts`, each registered in its module; `test/http.ts` registers the four | user chose "Uma por contexto (Recomendado)" | y |
| The 19 open handlers | `@Can.Anyone()` on each handler, none on a class | user chose "@Can.Anyone() por handler (Recomendado)" | y |
| AD-079 | `@Can(WorkOrderPolicy, 'nameResponsavel', <resolver over the raw body>)` stacked with the handler's `write` check; 403 before validation, body without the old message | user chose "@Can com corpo bruto (Recomendado)" | y |
| Version | exact `0.1.4` | user chose "Exata 0.1.4 (Recomendado)" | y |
| Ability names | `CustomerPolicy.write`; `WorkOrderPolicy.write`, `manageInspections` (InspectionTemplate and InspectionAssignment), `inspect` (Inspection), `nameResponsavel`; `WorkforcePolicy.write`; `IdentityPolicy.administerPlatform` | domain verbs, inside the conventions; the builder may rename them in the diff, keeping criteria 20 and 23 | n |
| Where `administerPlatform` is declared | on the class of `OrganizationController` and `UserController`, replacing the class `@UseGuards`; on the 2 handlers `create` and `resend` of `InvitationController` | mirrors where `InternalAdministratorGuard` sits; a handler added to those two classes stays closed | n |
| What "names a Responsável" means | `POST /work-orders`: an item of `services` with a truthy `staffId` or `teamId`; `PUT /work-orders/:id`: a `services` key with any value; `POST /work-orders/:workOrderId/services`: a truthy `staffId` or `teamId`; a body the resolver cannot read names nothing | the exact conditions of today's inline checks, read before validation | n |
| `PUT /work-orders/:workOrderId/services/:id` | `WorkOrderPolicy.write` only | its Zod schema has no `staffId` or `teamId` and strips them, as today | n |
| Where the HTTP specs of the guards go | the assertions of `roles.guard.spec.ts` and `internal-administrator.guard.spec.ts` move to an HTTP spec over the real `AuthModule` and to the policy specs; their test names keep the ids they prove (`inspector C7`-`C14`, `authentication C8`, `C9`, `[C50]`, `inspector C13`) | the proofs of earlier features cite those names | n |
| `Role` and `UserPayload` | stay in `shared/module/auth/user-payload.ts`; `shared/module/auth/index.ts` stops exporting the removed files | the policies of four contexts read them; `shared` holds cross-cutting types | n |

**Open questions:** none - all resolved or logged above.

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| "Os códigos de status atuais (401, 403, 404) não podem mudar para o web" | Unchanged for every request the web sends. A non-`administrator` whose body is invalid and names a Responsável gets 403 where it got 400, and the AD-079 403 body loses the message `Only an administrator assigns staff or teams`; the web sends neither | y - AD-127 |

## Sources

- Task from the origin session, 2026-11-28 - binding - replace `RolesGuard`, `@Roles`, `WRITERS`, `InternalAdministratorGuard` and the inline AD-079 checks with policies and `@Can()`; keep 401/403/404 for the web; facts about the package; gray areas to ask
- `nestjs/docs.nestjs.com` `content/security/authorization.md`, fetched 2026-11-28 - reference - "Register the authorization module", "Write a policy for products", "Check a route parameter", "Let admins through with before()", "Tell guests from forbidden users", "Testing", "Production checklist", "Reference"
- `github.com/nestjs/authorization` at tag `0.1.4` (`lib/authorization.module-definition.ts`, `lib/guards/authorization.guard.ts`, `lib/utils/route-checks.util.ts`, `lib/services/policy-registry.service.ts`, `lib/services/policy-evaluator.service.ts`, `lib/utils/transport-error.util.ts`) - reference - `globalGuard: false`, deny by default, the 403 body, the startup order check, `@Public()` read through `Symbol.for('@nestjs/authentication:public')`
- `github.com/nestjs/authentication` at tag `0.1.8` (`lib/authentication.constants.ts`) - reference - writes the `public` and `guard` markers the authorization package reads
- `.specs/features/nestjs-authentication/plan.md` and AD-124, AD-126 - reference - the model this plan follows and the guard list it extends
