# nestjs-authorization proofs

**HEAD**: 65cd098
**Tree**: clean
**Shell**: /bin/sh
**Result**: 39 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `run api / ✓ authorization.http.spec.ts > authorization C1 answers 403 Forbidden to an inspector on each of the` | pass |
| C2 | `run api / ✓ authorization.http.spec.ts > authorization C2 lets an administrator and an operator through each o` | pass |
| C3 | `run api / ✓ authorization.http.spec.ts > authorization C3 answers 403 to an inspector before validation and wr` | pass |
| C4 | `run api / ✓ authorization.http.spec.ts > authorization C4 answers 403 to an operator and an inspector on the 5` | pass |
| C5 | `run api / ✓ authorization.http.spec.ts > authorization C5 answers 403 to an administrator and an operator on t` | pass |
| C6 | `run api / ✓ authorization.http.spec.ts > authorization C6 answers 403 to an operator and an inspector on the 6` | pass |
| C7 | `run api / ✓ authorization.http.spec.ts > authorization C7 lets every Role through each of the 19 read handlers` | pass |
| C8 | `run api / ✓ authorization.http.spec.ts > authorization C8 answers 403 on the 11 internal administration handle` | pass |
| C9 | `run api / ✓ authorization.http.spec.ts > authorization C9 answers 401 without a token on every handler that is` | pass |
| C10 | `run api / ✓ authorization.http.spec.ts > authorization C10 runs the 2 Public handlers without a token` | pass |
| C11 | `run api / ✓ authorization-tenancy.http.spec.ts > authorization C11 answers 404, not 403, to an administrator f` | pass |
| C12 | `run api / ✓ work-order.http.spec.ts > authorization C12 answers 403 Forbidden to a non-administrator naming a ` | pass |
| C13 | `run api / ✓ work-order.http.spec.ts > authorization C13 answers 403 to a non-administrator sending services on` | pass |
| C14 | `run api / ✓ work-order-service.http.spec.ts > authorization C14 answers 403 Forbidden to a non-administrator n` | pass |
| C15 | `run api / ✓ work-order.http.spec.ts > authorization C15 answers 400, never 500, when a work order body cannot ` | pass |
| C15 | `run api / ✓ work-order-service.http.spec.ts > authorization C15 answers 400, never 500, when a service body ca` | pass |
| C16 | `run api / ✓ layout.spec.ts > authorization C16 keeps every Role check out of the controllers` | pass |
| C26 | `run api / ✓ work-order.http.spec.ts > authorization C26 answers 403 before validation to a non-administrator n` | pass |
| C26 | `run api / ✓ work-order-service.http.spec.ts > authorization C26 answers 403 before validation to a non-adminis` | pass |
| C17 | `run api / ✓ layout.spec.ts > authorization C17 pins @nestjs/authorization 0.1.4 and registers AuthenticationGu` | pass |
| C17 | `run api / ✓ authorization.http.spec.ts > authorization C17 refuses to start when AuthenticationGuard is regist` | pass |
| C18 | `run api / ✓ layout.spec.ts > authorization C18 declares a check on each of the 59 handlers, 19 open to any Rol` | pass |
| C18 | `run api / ✓ authorization.http.spec.ts > authorization C18 boots the 59 handlers without logging one that decl` | pass |
| C18 | `bash api/test/smoke/boot-smoke.sh` | pass |
| C19 | `run api / ✓ layout.spec.ts > authorization C19 registers one policy per context in its module, unexported, and` | pass |
| C20 | `run api / ✓ customer.policy.spec.ts > authorization C20 CustomerPolicy write allows an administrator and an op` | pass |
| C20 | `run api / ✓ work-order.policy.spec.ts > authorization C20 WorkOrderPolicy abilities allow only their Roles` | pass |
| C20 | `run api / ✓ workforce.policy.spec.ts > authorization C20 WorkforcePolicy write allows an administrator only` | pass |
| C20 | `run api / ✓ identity.policy.spec.ts > authorization C20 IdentityPolicy administerPlatform allows an internal a` | pass |
| C21 | `run api / ✓ layout.spec.ts > authorization C21 has no RolesGuard, Roles, WRITERS, ROLES_KEY or InternalAdminis` | pass |
| C22 | `run api / ✓ layout.spec.ts > authorization C22 keeps @nestjs/authorization out of use cases and entities` | pass |
| C23 | `run api / ✓ layout.spec.ts > authorization C23 declares each write handler's policy ability` | pass |
| C23 | `run api / ✓ layout.spec.ts > authentication C8 registers the authentication guard before AuthorizationGuard in` | pass |
| C24 | `run api / ✓ docs.spec.ts > authorization C24 AGENTS.md, the modular-architecture skill and ROADMAP.md name @ne` | pass |
| C25 | `cd api && npm run test` | pass |
| C25 | `bash api/test/smoke/api-smoke.sh` | pass |
| C25 | `bash api/test/smoke/boot-smoke.sh` | pass |
| Build | `cd api && npm run lint` | pass |
| Build | `cd api && npm run build` | pass |

## Output

`Run api` - exit 0

```
 ✓ src/package/work-order/__test__/work-order.facade.spec.ts > WorkOrderFacade > organization-list C9 has no records for an Organization with no WorkOrder and no template 2ms
 ✓ src/package/work-order/__test__/work-order.facade.spec.ts > WorkOrderFacade > organization-list C9 has records for a WorkOrder or an inspection template of the Organization 0ms
 ✓ src/package/work-order/work-order-service/__test__/work-order-service.repository.spec.ts > PrismaWorkOrderServicesRepository > inspection C35 turns the database refusal into ConflictDomainException 3ms
 ✓ src/package/identity/user/__test__/fetch-users.use-case.spec.ts > FetchUsersUseCase > [C61] returns only the Users with no Membership in the Organization, paged, with the total 2ms
 ✓ src/package/workforce/__test__/workforce.policy.spec.ts > WorkforcePolicy > authorization C20 WorkforcePolicy write allows an administrator only 1ms
 ✓ src/package/workforce/assignment/__test__/assignment.repository.spec.ts > PrismaAssignmentsRepository > workforce C19 writes one assignment per service 2ms
 ✓ src/package/customer/__test__/customer.policy.spec.ts > CustomerPolicy > authorization C20 CustomerPolicy write allows an administrator and an operator only 1ms

 Test Files  108 passed (108)
      Tests  455 passed (455)
   Start at  20:04:35
   Duration  3.28s (transform 7.69s, setup 0ms, import 38.35s, tests 4.54s, environment 11ms)

[Nest] 2411107  - 28/11/2026, 20:04:36   ERROR [identity] {"operation":"invitation_enqueue_failed","organizationId":"dest","invitationId":"00fb7de1-3a8a-41ce-a123-35f4f2f96a1d","message":"redis down"}
[Nest] 2411320  - 28/11/2026, 20:04:37   ERROR [identity] {"operation":"invitation_enqueue_failed","organizationId":"organization","invitationId":"8aa93049-bd91-4313-886e-d07210597586","message":"redis down"}
```

`bash api/test/smoke/boot-smoke.sh` - exit 0

```
  ok   prod: authorization module loaded (1)
  ok   prod: sign in (201)
  ok   prod: customer (201)
  ok   prod: vessel (201)
  ok   prod: work order (201)
  ok   prod: service (201)
  ok   prod: upload image (201)
  ok   prod: GET /uploads/work-order-service-images/3c90b19c-7392-46f8-880e-6310dae372ed.png (200)
  ok   prod: served bytes (PNG-S3)
npm run start:dev
  ok   dev: /me without token (401)
  ok   dev: GET /uploads/work-order-service-images/3c90b19c-7392-46f8-880e-6310dae372ed.png (200)
  ok   dev: served bytes (PNG-S3)

boot-smoke: all checks passed
```

`cd api && npm run test` - exit 0

```
> api@0.0.1 test
> vitest run


 RUN  v4.1.12 /home/luciano/workspace/development/apps/umbrielship/.claude/worktrees/nestjs-authorization-plan-025155/api


 Test Files  108 passed (108)
      Tests  455 passed (455)
   Start at  20:04:52
   Duration  3.34s (transform 7.66s, setup 0ms, import 38.52s, tests 4.96s, environment 10ms)

[Nest] 2413264  - 28/11/2026, 20:04:53   ERROR [identity] {"operation":"invitation_enqueue_failed","organizationId":"dest","invitationId":"36f21898-e080-4146-b899-79f13b14f584","message":"redis down"}
[Nest] 2413411  - 28/11/2026, 20:04:54   ERROR [identity] {"operation":"invitation_enqueue_failed","organizationId":"organization","invitationId":"6f509c44-524c-49c5-9c67-b576136b12e4","message":"redis down"}
```

`bash api/test/smoke/api-smoke.sh` - exit 0

```
  ok   link carries a 64 hex secret (64)
  ok   accept (200)
  ok   accept organization (Org A)
  ok   second accept (409)
  ok   unknown secret (404)
  ok   switch to a member organization (204)
  ok   /me after switch (Org A)
  ok   switch to a stranger organization (404)
redis down, then recovery at boot
  ok   send invitation with Redis down (201)
  ok   recovered invitation email arrived (0)
postgres down
  ok   GET /customers with PostgreSQL down (500)

smoke: all checks passed
```
