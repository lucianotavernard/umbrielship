# nestjs-authentication proofs

**HEAD**: 55266aa
**Tree**: clean
**Shell**: /bin/sh
**Result**: 31 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `run api / ✓ authentication.http.spec.ts > authentication C1 answers 201 with only access_token, an HS256 JWT o` | pass |
| C2 | `run api / ✓ authentication.http.spec.ts > authentication C2 answers 401 Wrong credentials for an unknown email` | pass |
| C3 | `run api / ✓ authentication.http.spec.ts > authentication C3 resolves the session from the token sub on every r` | pass |
| C3 | `run api / ✓ authentication.http.spec.ts > authentication C3 hands the handler the resolved UserPayload through` | pass |
| C4 | `run api / ✓ authentication.http.spec.ts > authentication C4 answers 401 missing_credentials with WWW-Authentic` | pass |
| C5 | `run api / ✓ authentication.http.spec.ts > authentication C5 answers 401 invalid_token for a malformed, an expi` | pass |
| C6 | `run api / ✓ authentication.http.spec.ts > authentication C6 answers 401 when the session does not resolve or s` | pass |
| C7 | `run api / ✓ authentication.http.spec.ts > authentication C7 runs a Public handler without reading the Authoriz` | pass |
| C8 | `run api / ✓ roles.guard.spec.ts > authentication C8 answers 401 to an anonymous POST /customers, 403 to an ins` | pass |
| C9 | `run api / ✓ roles.guard.spec.ts > authentication C9 answers GET /organizations with 401 anonymous, 403 to an o` | pass |
| C10 | `run api / ✓ layout.spec.ts > authentication C10 keeps @nestjs/authentication out of use cases and entities and` | pass |
| C11 | `run api / ✓ authentication.http.spec.ts > authentication C11 boots with NODE_ENV production and no authenticat` | pass |
| C11 | `bash api/test/smoke/boot-smoke.sh` | pass |
| C12 | `run api / ✓ shared-config.spec.ts > authentication C12 refuses a JWT_SECRET under 32 bytes in UTF-8 naming jwt` | pass |
| C13 | `run api / ✓ shared-config.spec.ts > authentication C13 refuses a JWT_EXPIRATION_IN the module cannot read nami` | pass |
| C14 | `run api / ✓ authentication.http.spec.ts > authentication C14 accepts a token signed by @nestjs/jwt before the ` | pass |
| C15 | `run api / ✓ bcrypt-hasher.spec.ts > authentication C15 verifies a bcryptjs hash of cost 10 through BcryptHashe` | pass |
| C15 | `run api / ✓ layout.spec.ts > authentication C15 binds Hasher to BcryptHasher and never names PasswordHasher` | pass |
| C15 | `bash api/test/smoke/api-smoke.sh` | pass |
| C16 | `run api / ✓ platform.spec.ts > authentication C16 declares @nestjs/authentication 0.1.8 exactly and no Passpor` | pass |
| C16 | `run api / ✓ platform.spec.ts > [C66] is an ES module on NestJS 12 and TypeScript 6, without tsc-alias or ts-lo` | pass |
| C17 | `run api / ✓ layout.spec.ts > authentication C17 has no JwtStrategy, JwtAuthGuard, own Public or own CurrentUse` | pass |
| C18 | `run api / ✓ layout.spec.ts > [C32] opts only POST /sessions and POST /invitations/accept out of the global gua` | pass |
| C19 | `! grep -nE 'Passport/passport/JwtAuthGuard/JwtStrategy' AGENTS.md ROADMAP.md .cursor/skills/modular-architectu` | pass |
| C20 | `run api / ✓ authentication.http.spec.ts > authentication C3 resolves the session from the token sub on every r` | pass |
| C20 | `bash api/test/smoke/api-smoke.sh` | pass |
| C20 | `bash api/test/smoke/boot-smoke.sh` | pass |
| C21 | `cd api && npm run lint && npm run test && npm run build` | pass |
| C22 | `run api / ✓ authentication.http.spec.ts > authentication C22 answers 400 to POST /sessions with an invalid ema` | pass |
| Build | `cd api && npm run lint` | pass |
| Build | `cd api && npm run build` | pass |

## Output

`Run api` - exit 0

```
 ✓ src/package/workforce/__test__/workforce.facade.spec.ts > WorkforceFacade > organization-list C9 has no records for an Organization with no Staff and no Team 5ms
 ✓ src/package/workforce/__test__/workforce.facade.spec.ts > WorkforceFacade > organization-list C9 has records for a Staff or a Team of the Organization 1ms
 ✓ src/package/workforce/assignment/__test__/fetch-assignments.use-case.spec.ts > FetchAssignmentsUseCase > workforce C19 returns every assignment of the organization 3ms
 ✓ src/package/work-order/__test__/work-order.facade.spec.ts > WorkOrderFacade > organization-list C9 has no records for an Organization with no WorkOrder and no template 4ms
 ✓ src/package/work-order/__test__/work-order.facade.spec.ts > WorkOrderFacade > organization-list C9 has records for a WorkOrder or an inspection template of the Organization 1ms
 ✓ src/package/identity/user/__test__/fetch-users.use-case.spec.ts > FetchUsersUseCase > [C61] returns only the Users with no Membership in the Organization, paged, with the total 2ms
 ✓ src/package/workforce/assignment/__test__/assignment.repository.spec.ts > PrismaAssignmentsRepository > workforce C19 writes one assignment per service 3ms

 Test Files  104 passed (104)
      Tests  421 passed (421)
   Start at  13:46:03
   Duration  4.61s (transform 15.18s, setup 0ms, import 56.22s, tests 5.12s, environment 13ms)

[Nest] 1816263  - 28/11/2026, 13:46:05   ERROR [identity] {"operation":"invitation_enqueue_failed","organizationId":"dest","invitationId":"3a374913-5d1e-4a01-af51-8cd0bcf7da40","message":"redis down"}
[Nest] 1816510  - 28/11/2026, 13:46:06   ERROR [identity] {"operation":"invitation_enqueue_failed","organizationId":"organization","invitationId":"8692ca7e-5819-425f-a1c5-59f80628ee35","message":"redis down"}
```

`bash api/test/smoke/boot-smoke.sh` - exit 0

```
  ok   prod: /me without token (401)
  ok   prod: sign in (201)
  ok   prod: customer (201)
  ok   prod: vessel (201)
  ok   prod: work order (201)
  ok   prod: service (201)
  ok   prod: upload image (201)
  ok   prod: GET /uploads/work-order-service-images/13043902-205f-40c9-9627-c3c7e6367004.png (200)
  ok   prod: served bytes (PNG-S3)
npm run start:dev
  ok   dev: /me without token (401)
  ok   dev: GET /uploads/work-order-service-images/13043902-205f-40c9-9627-c3c7e6367004.png (200)
  ok   dev: served bytes (PNG-S3)

boot-smoke: all checks passed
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

`! grep -nE 'Passport/passport/JwtAuthGuard/JwtStrategy' AGENTS.md ROADMAP.md .cursor/skills/modular-architectu` - exit 0

```
(no output)
```

`cd api && npm run lint && npm run test && npm run build` - exit 0

```

 RUN  v4.1.12 /home/luciano/workspace/development/apps/umbrielship/.claude/worktrees/auth-nestjs-authentication-plan-bb9789/api


 Test Files  104 passed (104)
      Tests  421 passed (421)
   Start at  13:46:49
   Duration  4.40s (transform 12.90s, setup 0ms, import 52.97s, tests 4.91s, environment 13ms)


> api@0.0.1 build
> nest build

[Nest] 1820885  - 28/11/2026, 13:46:51   ERROR [identity] {"operation":"invitation_enqueue_failed","organizationId":"organization","invitationId":"b08db965-acbf-4bb2-9577-be75d36c44f5","message":"redis down"}
[Nest] 1820914  - 28/11/2026, 13:46:51   ERROR [identity] {"operation":"invitation_enqueue_failed","organizationId":"dest","invitationId":"6216272d-ccfd-4ace-98bc-cf1a64245517","message":"redis down"}
```
