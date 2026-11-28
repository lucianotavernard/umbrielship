# nestjs-authentication proofs

**HEAD**: d38ed01
**Tree**: clean
**Shell**: /bin/sh
**Result**: 35 pass, 0 fail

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
| C8 | `run api / ✓ layout.spec.ts > authentication C8 registers the authentication guard before RolesGuard in the one` | pass |
| C8 | `bash api/test/smoke/api-smoke.sh` | pass |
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
| C18 | `run api / ✓ layout.spec.ts > authentication C18 opts out by route metadata only POST /sessions and POST /invit` | pass |
| C19 | `! grep -nE 'Passport/passport/JwtAuthGuard/JwtStrategy' AGENTS.md ROADMAP.md .cursor/skills/modular-architectu` | pass |
| C20 | `run api / ✓ authentication.http.spec.ts > authentication C3 resolves the session from the token sub on every r` | pass |
| C20 | `bash api/test/smoke/api-smoke.sh` | pass |
| C20 | `bash api/test/smoke/boot-smoke.sh` | pass |
| C21 | `cd api && npm run lint && npm run test && npm run build` | pass |
| C22 | `run api / ✓ authentication.http.spec.ts > authentication C22 answers 400 to POST /sessions with an invalid ema` | pass |
| C23 | `run api / ✓ shared-config.spec.ts > authentication C23 refuses a JWT_EXPIRATION_IN under one second or over 10` | pass |
| Build | `cd api && npm run lint` | pass |
| Build | `cd api && npm run build` | pass |

## Output

`Run api` - exit 0

```
 ✓ src/package/work-order/__test__/work-order.facade.spec.ts > WorkOrderFacade > organization-list C9 has records for a WorkOrder or an inspection template of the Organization 1ms
 ✓ src/package/work-order/work-order-service/__test__/fetch-work-order-services.use-case.spec.ts > FetchWorkOrderServicesUseCase > [C24] throws NotFoundDomainException for an unknown work order 5ms
 ✓ src/package/work-order/work-order-service/__test__/fetch-work-order-services.use-case.spec.ts > FetchWorkOrderServicesUseCase > [C24] returns only the services of that work order 1ms
 ✓ src/package/workforce/staff/__test__/fetch-staff.use-case.spec.ts > FetchStaffUseCase > workforce C3 returns the staff of the organization by name 3ms
 ✓ src/package/workforce/assignment/__test__/fetch-assignments.use-case.spec.ts > FetchAssignmentsUseCase > workforce C19 returns every assignment of the organization 3ms
 ✓ src/package/workforce/__test__/workforce.facade.spec.ts > WorkforceFacade > organization-list C9 has no records for an Organization with no Staff and no Team 3ms
 ✓ src/package/workforce/__test__/workforce.facade.spec.ts > WorkforceFacade > organization-list C9 has records for a Staff or a Team of the Organization 0ms

 Test Files  104 passed (104)
      Tests  424 passed (424)
   Start at  14:24:41
   Duration  5.14s (transform 17.92s, setup 0ms, import 65.97s, tests 5.64s, environment 19ms)

[Nest] 1902815  - 28/11/2026, 14:24:44   ERROR [identity] {"operation":"invitation_enqueue_failed","organizationId":"dest","invitationId":"4780122d-ab49-41e0-a661-666328173502","message":"redis down"}
[Nest] 1903068  - 28/11/2026, 14:24:45   ERROR [identity] {"operation":"invitation_enqueue_failed","organizationId":"organization","invitationId":"75c5f545-267b-4529-81dc-bb0cae4f2a53","message":"redis down"}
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

`bash api/test/smoke/boot-smoke.sh` - exit 0

```
  ok   prod: /me without token (401)
  ok   prod: sign in (201)
  ok   prod: customer (201)
  ok   prod: vessel (201)
  ok   prod: work order (201)
  ok   prod: service (201)
  ok   prod: upload image (201)
  ok   prod: GET /uploads/work-order-service-images/4ff8888e-60e8-4ddd-8dbd-92f1e7e5a2bc.png (200)
  ok   prod: served bytes (PNG-S3)
npm run start:dev
  ok   dev: /me without token (401)
  ok   dev: GET /uploads/work-order-service-images/4ff8888e-60e8-4ddd-8dbd-92f1e7e5a2bc.png (200)
  ok   dev: served bytes (PNG-S3)

boot-smoke: all checks passed
```

`! grep -nE 'Passport/passport/JwtAuthGuard/JwtStrategy' AGENTS.md ROADMAP.md .cursor/skills/modular-architectu` - exit 0

```
(no output)
```

`cd api && npm run lint && npm run test && npm run build` - exit 0

```

 RUN  v4.1.12 /home/luciano/workspace/development/apps/umbrielship/.claude/worktrees/auth-nestjs-authentication-plan-bb9789/api


 Test Files  104 passed (104)
      Tests  424 passed (424)
   Start at  14:25:30
   Duration  5.11s (transform 18.19s, setup 0ms, import 64.86s, tests 5.74s, environment 14ms)


> api@0.0.1 build
> nest build

[Nest] 1907549  - 28/11/2026, 14:25:33   ERROR [identity] {"operation":"invitation_enqueue_failed","organizationId":"dest","invitationId":"8b4d69bb-eb99-43bd-bb2f-0a0a56fa4712","message":"redis down"}
[Nest] 1907823  - 28/11/2026, 14:25:34   ERROR [identity] {"operation":"invitation_enqueue_failed","organizationId":"organization","invitationId":"2e3af549-e008-4526-a467-13e2b86f9347","message":"redis down"}
```
