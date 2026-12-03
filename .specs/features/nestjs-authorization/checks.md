# Authorization on @nestjs/authorization checks

Build: `cd api && npm run lint`; `cd api && npm run build`
Run api: `cd api && npx vitest run --reporter=verbose`
Plan: `.specs/features/nestjs-authorization/plan.md`

26 checks in 3 slices · 4 one-way doors · 0 open, of which 0 block

## Checks

### S1 - Every Role gets today's status from every route, through the policies

**C1** - An `inspector` gets 403 with body exactly `{"message":"Forbidden","statusCode":403}` on each of the 14 write handlers of Customer, Vessel, WorkOrder, WorkOrderService and WorkOrderServiceImage, and no use case is called (AC 1)
Proof: run api | ✓ authorization.http.spec.ts > authorization C1 answers 403 Forbidden to an inspector on each of the 14 write handlers and calls no use case

**C2** - An `administrator` and an `operator` each reach the use case of each of those 14 write handlers (status not 403, the handler's use case called once per call) (AC 2)
Proof: run api | ✓ authorization.http.spec.ts > authorization C2 lets an administrator and an operator through each of the 14 write handlers

**C3** - An `inspector` gets 403, not 400, on `POST /customers` with `email: "not an email"`, and 403 on `POST /work-orders/:workOrderId/services/:serviceId/images` with an image file, with `uploads/work-order-service-images/` unchanged (AC 3)
Proof: run api | ✓ authorization.http.spec.ts > authorization C3 answers 403 to an inspector before validation and writes no uploaded file

**C4** - An `operator` and an `inspector` get 403 with no use case called on each of the 5 write handlers of InspectionTemplate and InspectionAssignment, even with an empty body; an `administrator` reaches each one's use case (AC 4)
Proof: run api | ✓ authorization.http.spec.ts > authorization C4 answers 403 to an operator and an inspector on the 5 InspectionTemplate and InspectionAssignment writes and lets an administrator through

**C5** - An `administrator` and an `operator` get 403 with no use case called on `POST .../inspections` and `POST .../inspections/:id/discard`; an `inspector` reaches each one's use case (AC 5)
Proof: run api | ✓ authorization.http.spec.ts > authorization C5 answers 403 to an administrator and an operator on the 2 Inspection writes and lets an inspector through

**C6** - An `operator` and an `inspector` get 403 with no use case called on each of the 6 write handlers of `/staff` and `/teams`; an `administrator` reaches each one's use case (AC 6)
Proof: run api | ✓ authorization.http.spec.ts > authorization C6 answers 403 to an operator and an inspector on the 6 Staff and Team writes and lets an administrator through

**C7** - Each of `administrator`, `operator` and `inspector` reaches the use case of each of the 19 read handlers the plan lists, `GET /me` and `POST /organizations/switch` included, never 403 (AC 7)
Proof: run api | ✓ authorization.http.spec.ts > authorization C7 lets every Role through each of the 20 read handlers

**C8** - On each of the 11 internal administration handlers, an `administrator` of an external Organization, an internal `operator` and an internal `inspector` get 403 with no use case called, and an internal `administrator` reaches the use case (AC 8)
Proof: run api | ✓ authorization.http.spec.ts > authorization C8 answers 403 on the 11 internal administration handlers to all but an internal administrator

**C9** - Without a token, each of the 57 handlers that are not `@Public()` answers 401, never 403, and an image upload without a token writes no file (AC 9)
Proof: run api | ✓ authorization.http.spec.ts > authorization C9 answers 401 without a token on every handler that is not Public and writes no uploaded file

**C10** - Without a token, `POST /sessions` with correct credentials answers 201 and `POST /invitations/accept` reaches its use case (AC 10)
Proof: run api | ✓ authorization.http.spec.ts > authorization C10 runs the 2 Public handlers without a token

**C11** - An `administrator` of Organization A gets 404, not 403, on `PUT /customers/:id`, `GET /work-orders/:id` and `DELETE /staff/:id` with the id of Organization B's record, and 200 / 200 / 204 with Organization A's (AC 11)
Proof: run api | ✓ authorization-tenancy.http.spec.ts > authorization C11 answers 404, not 403, to an administrator for another Organization's Customer, WorkOrder and Staff

### S2 - Only an administrator names a Responsável, through WorkOrderPolicy

**C12** - `POST /work-orders` from an `operator` with a service carrying `staffId` answers 403 `{"message":"Forbidden","statusCode":403}` and stores no WorkOrder; from an `operator` with services without a Responsável answers 201; from an `administrator` with `teamId` answers 201 and stores the Assignment (AC 12)
Proof: run api | ✓ work-order.http.spec.ts > authorization C12 answers 403 Forbidden to a non-administrator naming a Responsável on POST /work-orders and stores nothing

**C13** - `PUT /work-orders/:id` from an `operator` with `services: [{ id, teamId }]` answers 403 and leaves the status and the Assignments unchanged; with `services: []` answers 403; without `services` answers 200; from an `administrator` with `services` answers 200 (AC 13)
Proof: run api | ✓ work-order.http.spec.ts > authorization C13 answers 403 to a non-administrator sending services on PUT /work-orders/:id and changes nothing

**C14** - `POST /work-orders/:workOrderId/services` from an `operator` with `staffId` answers 403 and stores no WorkOrderService; from an `operator` without a Responsável answers 201; from an `administrator` with `teamId` answers 201 (AC 14)
Proof: run api | ✓ work-order-service.http.spec.ts > authorization C14 answers 403 Forbidden to a non-administrator naming a Responsável on POST services and stores nothing

**C15** - The `@Can()` resolvers never throw on a body they cannot read: from an `operator`, `POST /work-orders` with `services: "x"`, with `services: [null]` and with a JSON array body, `PUT /work-orders/:id` with a JSON array body, and `POST /work-orders/:workOrderId/services` with a JSON array body and with `staffId: ""` each answer 400, never 500 (AC 15)
Proof: run api | ✓ work-order.http.spec.ts > authorization C15 answers 400, never 500, when a work order body cannot be read by the guard
Proof: run api | ✓ work-order-service.http.spec.ts > authorization C15 answers 400, never 500, when a service body cannot be read by the guard

**C16** - No `*.controller.ts` under `api/src` reads `user.role` or `user.internal`, names `ForbiddenException`, `UseGuards` or `AuthorizationService` (AC 16)
Proof: run api | ✓ layout.spec.ts > authorization C16 keeps every Role check out of the controllers

**C26** - A non-administrator whose body names a Responsável and is invalid gets 403, not 400, and nothing is stored: an `operator`'s `POST /work-orders` with `services: [{ name, description, teamId: "not-a-uuid" }]`, an `operator`'s `POST /work-orders/:workOrderId/services` with only `{ staffId }`, and an `operator`'s `PUT /work-orders/:id` with `services: null` each answer 403 `{"message":"Forbidden","statusCode":403}`; the same bodies from an `administrator` answer 400 (Surface "now before validation", AD-127; appended after Verifier finding 2)
Proof: run api | ✓ work-order.http.spec.ts > authorization C26 answers 403 before validation to a non-administrator naming a Responsável in an invalid work order body
Proof: run api | ✓ work-order-service.http.spec.ts > authorization C26 answers 403 before validation to a non-administrator naming a Responsável in an invalid service body

### S3 - The package owns the guard, and the old guards leave

**C17** - `api/package.json` declares `"@nestjs/authorization": "0.1.4"` exactly; `AuthModule` imports `AuthenticationModule` then `AuthorizationModule.forRoot({ globalGuard: false })` (whose providers hold no `APP_GUARD`) and its providers' `APP_GUARD` entries are exactly `[{ provide: APP_GUARD, useExisting: AuthenticationGuard }, { provide: APP_GUARD, useExisting: AuthorizationGuard }]`; `auth.module.ts` is the only source file naming `APP_GUARD`; with the two entries swapped, the app refuses to start with an error naming `AuthenticationGuard` (AC 17)
Proof: run api | ✓ layout.spec.ts > authorization C17 pins @nestjs/authorization 0.1.4 and registers AuthenticationGuard then AuthorizationGuard in AuthModule only
Proof: run api | ✓ authorization.http.spec.ts > authorization C17 refuses to start when AuthenticationGuard is registered after AuthorizationGuard

**C18** - Each of the 59 handlers carries `@Can()` (on itself or its class), `@Can.Anyone()` or `@Public()` in its metadata, with exactly the 19 read handlers of C7 on `@Can.Anyone()` and exactly `POST /sessions` and `POST /invitations/accept` on `@Public()`; booting all 16 controllers logs no `AuthorizationGuard denies every call to`; a probe handler with no declaration answers 403 to a User; the built API started by `npm run start:prod` logs no `denies every call` (AC 18)
Proof: run api | ✓ layout.spec.ts > authorization C18 declares a check on each of the 60 handlers, 20 open to any Role and 2 Public
Proof: run api | ✓ authorization.http.spec.ts > authorization C18 boots the 60 handlers without logging one that declares no check and denies a handler that declares none
Proof: `bash api/test/smoke/boot-smoke.sh`

**C19** - `CustomerPolicy` (`customer/customer.policy.ts`), `WorkOrderPolicy` (`work-order/work-order.policy.ts`), `WorkforcePolicy` (`workforce/workforce.policy.ts`) and `IdentityPolicy` (`identity/identity.policy.ts`) are `@Policy()` classes, each in its context module's `providers` and in no module's `exports`, and `test/http.ts` registers the four (AC 19)
Proof: run api | ✓ layout.spec.ts > authorization C19 registers one policy per context in its module, unexported, and in test/http.ts

**C20** - Each ability, called without Nest, returns the literal `true` only for: `CustomerPolicy.write` and `WorkOrderPolicy.write` - `administrator`, `operator`; `WorkOrderPolicy.manageInspections` and `WorkforcePolicy.write` - `administrator`; `WorkOrderPolicy.inspect` - `inspector`; `WorkOrderPolicy.nameResponsavel` - any Role when the body names no Responsável, `administrator` only when it does; `IdentityPolicy.administerPlatform` - an internal `administrator`; and `false` for `null` in every case (AC 20)
Proof: run api | ✓ customer.policy.spec.ts > authorization C20 CustomerPolicy write allows an administrator and an operator only
Proof: run api | ✓ work-order.policy.spec.ts > authorization C20 WorkOrderPolicy abilities allow only their Roles
Proof: run api | ✓ workforce.policy.spec.ts > authorization C20 WorkforcePolicy write allows an administrator only
Proof: run api | ✓ identity.policy.spec.ts > authorization C20 IdentityPolicy administerPlatform allows an internal administrator only

**C21** - `shared/module/auth/roles.guard.ts`, `shared/module/auth/roles.ts` and `identity/organization/internal-administrator.guard.ts` do not exist, and no file under `api/src` or `api/test` names `RolesGuard`, `@Roles(`, `WRITERS`, `ROLES_KEY` or `InternalAdministratorGuard` (AC 21)
Proof: run api | ✓ layout.spec.ts > authorization C21 has no RolesGuard, Roles, WRITERS, ROLES_KEY or InternalAdministratorGuard

**C22** - No `*.use-case.ts` or `*.entity.ts` under `api/src` imports `@nestjs/authorization` (AC 22)
Proof: run api | ✓ layout.spec.ts > authorization C22 keeps @nestjs/authorization out of use cases and entities

**C23** - The write handlers' `@Can()` metadata names: `CustomerPolicy` `write` on 6, `WorkOrderPolicy` `write` on 8, `manageInspections` on 5, `inspect` on 2, `nameResponsavel` on 3 (`POST /work-orders`, `PUT /work-orders/:id`, `POST /work-orders/:workOrderId/services`), `WorkforcePolicy` `write` on 6 and `IdentityPolicy` `administerPlatform` on 11; `authentication C8` lists `AuthorizationGuard` after `AuthenticationGuard` (AC 23)
Proof: run api | ✓ layout.spec.ts > authorization C23 declares each write handler's policy ability
Proof: run api | ✓ layout.spec.ts > authentication C8 registers the authentication guard before AuthorizationGuard in the one AuthModule that AppModule and test/http.ts import

**C24** - `AGENTS.md`, `.cursor/skills/modular-architecture/SKILL.md` and `ROADMAP.md` item 1 name `@nestjs/authorization`, `AuthorizationGuard`, `@Can()` and `@Can.Anyone()`, and none of them names `@Roles`, `RolesGuard` or `InternalAdministratorGuard` (AC 24)
Proof: run api | ✓ docs.spec.ts > authorization C24 AGENTS.md, the modular-architecture skill and ROADMAP.md name @nestjs/authorization and its policies

**C25** - `npm run lint`, `npm run test` and `npm run build` exit 0 in `api/`, and `api-smoke.sh` and `boot-smoke.sh` pass against PostgreSQL, Redis and Mailpit in Docker, with an anonymous `POST /customers` 401, an operator naming a Responsável 403, an external administrator on `GET /organizations` 403 and the internal administrator 200 (AC 25)
Proof: `cd api && npm run test`
Proof: `bash api/test/smoke/api-smoke.sh`
Proof: `bash api/test/smoke/boot-smoke.sh`

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| handler groups by declaration, 59 handlers in all (7) | 14 writer writes C1, C2 · 5 inspection administrator writes C4 · 2 inspector writes C5 · 6 workforce writes C6 · 19 reads C7 · 11 internal C8 · 2 public C10 | - |
| handlers without a token, not `@Public()` (57) | C9, table-driven over all 57 | - |
| handlers' declarations in metadata (59) | C18, table-driven over all 59 | - |
| callers (7) | external administrator C1, C2, C4, C5, C6, C7, C8 · external operator C1, C2, C4, C5, C6, C7 · external inspector C1, C3, C4, C5, C6, C7 · internal administrator C8 · internal operator C8 · internal inspector C8 · anonymous C9, C10 | - |
| `POST /work-orders` statuses (4) | 201 C12 · 400 C15, C26 · 403 C12, C26 · 401 C9 | - |
| `PUT /work-orders/:id` statuses (4) | 200 C13 · 400 C15, C26 · 403 C13, C26 · 401 C9 | - |
| `POST /work-orders/:workOrderId/services` statuses (4) | 201 C14 · 400 C15, C26 · 403 C14, C26 · 401 C9 | - |
| Landing doors (4) | 1 dependency C17 · 2 guard registration C17, C23 · 3 policy pattern C18, C19, C20, C23 · 4 raw-body route check C12, C13, C14, C15, C26 | - |
| AC 1 examples (2) | inspector `POST /customers` C1 · inspector `DELETE /vessels/:id` C1 | - |
| AC 2 examples (2) | operator `POST /customers` C2 · administrator `PUT /work-orders/:id` C2 | - |
| AC 3 examples (2) | invalid email C3 · image upload C3 | - |
| AC 4 examples (2) | operator `POST /inspection-templates` C4 · administrator C4 | - |
| AC 5 examples (2) | administrator `POST .../inspections` C5 · inspector C5 | - |
| AC 6 examples (3) | operator `POST /staff` C6 · inspector `DELETE /teams/:id` C6 · administrator `POST /teams` C6 | - |
| AC 7 examples (3) | inspector `GET /work-orders` C7 · operator `GET /staff` C7 · inspector `GET /me` C7 | - |
| AC 8 examples (4) | external administrator C8 · internal operator C8 · internal inspector C8 · internal administrator C8 | - |
| AC 9 examples (3) | `POST /customers` C9 · `GET /organizations` C9 · image upload C9 | - |
| AC 11 examples (2) | B's record 404 C11 · A's record C11 | - |
| AC 12 examples (3) | operator with `staffId` C12 · operator without C12 · administrator with `teamId` C12 | - |
| AC 13 examples (4) | operator `[{ id, teamId }]` C13 · operator `[]` C13 · operator without C13 · administrator C13 | - |
| AC 14 examples (3) | operator with `staffId` C14 · operator without C14 · administrator with `teamId` C14 | - |
| 403 before validation, AD-127 (4) | invalid `teamId` on `POST /work-orders` C26 · only `staffId` on `POST .../services` C26 · `services: null` on `PUT /work-orders/:id` C26 · administrator gets 400 for the same bodies C26 | - |
| AC 15 examples (6) | `services: "x"` C15 · `services: [null]` C15 · array body on `POST /work-orders` C15 · array body on `PUT /work-orders/:id` C15 · array body on `POST .../services` C15 · `staffId: ""` C15 | - |
| AC 17 examples (1) | swapped guards refuse to start C17 | - |
| AC 18 examples (2) | probe handler 403 C18 · startup log C18 | - |
| abilities (7) | `CustomerPolicy.write` C20 · `WorkOrderPolicy.write` C20 · `manageInspections` C20 · `inspect` C20 · `nameResponsavel` C20 · `WorkforcePolicy.write` C20 · `administerPlatform` C20 | - |
| startup config: policies and guard order, one `AuthModule` (2) | `AppModule` through `npm run start:prod` C18, C25 · test harness `test/http.ts` C1-C10, C19 | - |
| removed files (3) | `roles.guard.ts` C21 · `roles.ts` C21 · `internal-administrator.guard.ts` C21 | - |
| readers in `Changes underneath` (9) | `layout.spec.ts` C17, C23 · `docs.spec.ts` C24 · `roles.guard.spec.ts` (moved) C1-C10 · `internal-administrator.guard.spec.ts` (moved) C20 · 12 HTTP specs C25 · `api-smoke.sh` C25 · `AGENTS.md` C24 · modular-architecture skill C24 · `ROADMAP.md` C24 | - |

## Swept

- validation: C3, C4, C26 (403 before validation), C15 (bodies the guard cannot read reach validation)
- failure modes: C15 - a resolver that throws would answer 500; it never throws
- idempotency: n/a - authorization stores nothing and decides from the request alone
- authorization: C1-C11, C12-C14, C18
- concurrency: n/a - the policies are stateless singletons that read only `request.user` and the request body; no shared state is written
- data lifecycle: n/a - no stored data changes
- dependency failure: n/a - the policies call no service; `request.user` comes from `AuthenticationGuard`, whose failures are 401 (AC 9)
- state transitions: n/a - nothing in this change moves through states
- observability: C18 - the startup log names no handler denied by default; denial logging through `AuthorizationEvents` is out of scope in the plan

## Handoff

- **Settled mid-build:** none
- **Dispatched:** Verifier at `4ca4af1` (no screens sub-agent: no criterion cites a capture) - returned FAIL, 2 findings: C16's test looser than its claim, and no check on the AD-127 403-before-validation change (C26 appended); both closed in `b88deb6`; resumed at `b88deb6` to judge C16's new test and C26 - round 2 returned: C26 holds, finding 3 (C16 still passed a keyed `@CurrentUser('role')`, a bracket read and a destructured session), closed in `8439269`. Round 2 is the last; no third Verifier
- **Boundary:** C1-C25 built at `4ca4af1`; `proofs.md` 37 pass, 0 fail there; C16's test tightened and C26 appended at `b88deb6`; C16 tightened again at `8439269`
- **Abandoned:** none
- **Notes (build):** `roles.guard.spec.ts` became `shared/module/auth/__test__/authorization.http.spec.ts` (git rename) and boots all 16 controllers; its earlier tests keep their names, since earlier features' proofs cite them. `internal-administrator.guard.spec.ts` became `identity/__test__/identity.policy.spec.ts`, its `[C50]` and `inspector C13` tests now call `administerPlatform`. The probe controller of `authentication.http.spec.ts` (`authentication C3`, `C4`) declares `@Can.Anyone()`, since `AuthorizationGuard` denies a handler that declares nothing; its claims are unchanged. `authentication C8` and C17 read "the only source file that names `APP_GUARD`" as the application's source: they skip `*.spec.ts`, because C17's own swap test builds a module with the two `APP_GUARD` entries reversed. The `workforce C36` docs test now expects `` `WorkforcePolicy.write` (`administrator`) `` in `AGENTS.md` where it expected `@Roles('administrator')`. Mutations run before the first commit: `CustomerPolicy.write` returning `user !== null` fails C1, C3, C20 and the earlier inspector tests; `assigneeInServices` returning `[false]` fails C12 and C15
- **Notes:** commits follow the identity and trailer of the previous feature (`luciano tavernard <lucianotavernard@gmail.com>` passed per commit with `git -c`, `Co-Authored-By: Claude Opus 5.5`), since git has no identity configured in this worktree. AC 15 reads "or `services` is not an array" for `POST /work-orders`; on `PUT /work-orders/:id` any `services` key names a Responsável (AC 13 and the plan's assumption), so C15 holds `PUT` only to a body that is not an object
- **Later changes:** the onboarding feature added `POST /me/onboarding` on `@Can.Anyone()` (AD-129, AD-130), so the API has 60 handlers, 20 of them open to any Role and 58 not `@Public()`; C7, C9 and C18's tests count it in their lists and lengths, and the three proof lines above follow the renamed tests. The criteria, `proofs.md` and `verification.md` stay as this feature proved them, at 59, 19 and 57
