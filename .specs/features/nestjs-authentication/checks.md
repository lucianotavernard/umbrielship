# Authentication on @nestjs/authentication checks

Build: `cd api && npm run lint`; `cd api && npm run build`
Run api: `cd api && npx vitest run --reporter=verbose`
Plan: `.specs/features/nestjs-authentication/plan.md`

23 checks in 3 slices · 4 one-way doors · 1 open, of which 0 block (1 blocks go-live)

## Checks

### S1 - Sign-in and every request authenticate through @nestjs/authentication

**C1** - `POST /sessions` with correct credentials answers 201 with `access_token` as its only field, an HS256 JWT whose payload keys are exactly `sub` (the User id), `jti`, `iat` and `exp`, with `exp - iat` = 86400 for `JWT_EXPIRATION_IN=1d` and 900 for `15m`, and no `iss` or `aud` (AC 1)
Proof: run api | ✓ authentication.http.spec.ts > authentication C1 answers 201 with only access_token, an HS256 JWT of sub, jti, iat and exp that lasts JWT_EXPIRATION_IN, without iss or aud

**C2** - `POST /sessions` answers 401 with message `Wrong credentials` for an unknown email and for the right email with a wrong password (AC 2)
Proof: run api | ✓ authentication.http.spec.ts > authentication C2 answers 401 Wrong credentials for an unknown email and for a wrong password

**C3** - A request with the token from `POST /sessions` is resolved by `ResolveSessionUseCase` with the token's `sub`; `@CurrentUser()` hands the handler `{ sub, name, organizationId, role, internal }`; `GET /me` answers 200, and after `POST /organizations/switch` to Organization B the next `GET /me` with the same token reports B as active (AC 3)
Proof: run api | ✓ authentication.http.spec.ts > authentication C3 resolves the session from the token sub on every request, so GET /me follows a switch of Organization
Proof: run api | ✓ authentication.http.spec.ts > authentication C3 hands the handler the resolved UserPayload through CurrentUser

**C4** - A route without `@Public()` answers a request with no `Authorization` header, and one with `Authorization: Basic dXNlcjpwYXNz`, with 401, body exactly `{"message":"Unauthorized","statusCode":401,"errorCode":"missing_credentials"}` and header `WWW-Authenticate: Bearer realm="mareos"` (AC 4)
Proof: run api | ✓ authentication.http.spec.ts > authentication C4 answers 401 missing_credentials with WWW-Authenticate Bearer realm mareos without a bearer token

**C5** - `Bearer abc`, a token whose `exp` passed one second ago, and a token signed with another 32-byte secret each answer 401 with a `WWW-Authenticate` header containing `error="invalid_token"` (AC 5)
Proof: run api | ✓ authentication.http.spec.ts > authentication C5 answers 401 invalid_token for a malformed, an expired and a foreign-signed token

**C6** - A verified token whose session does not resolve (`ResolveSessionUseCase` throws `NotFoundDomainException`) answers 401, and a token with `sub: "abc"` answers 401 without calling `ResolveSessionUseCase` (AC 6)
Proof: run api | ✓ authentication.http.spec.ts > authentication C6 answers 401 when the session does not resolve or sub is not a UUID

**C7** - `POST /sessions` with `Authorization: Bearer garbage` and correct credentials answers 201 (AC 7)
Proof: run api | ✓ authentication.http.spec.ts > authentication C7 runs a Public handler without reading the Authorization header

**C8** - `POST /customers` answers 401 without a token, 403 to an `inspector` and 201 to an `operator` (AC 8)
Proof: run api | ✓ roles.guard.spec.ts > authentication C8 answers 401 to an anonymous POST /customers, 403 to an inspector and 201 to an operator
Proof: run api | ✓ layout.spec.ts > authentication C8 registers the authentication guard before RolesGuard in the one AuthModule that AppModule and test/http.ts import
Proof: `bash api/test/smoke/api-smoke.sh`

**C9** - `GET /organizations` answers 401 without a token, 403 to an `administrator` of an ordinary Organization and 200 to an internal `administrator` (AC 9)
Proof: run api | ✓ roles.guard.spec.ts > authentication C9 answers GET /organizations with 401 anonymous, 403 to an ordinary administrator and 200 to an internal administrator

**C10** - No `*.use-case.ts` or `*.entity.ts` file under `api/src` imports `@nestjs/authentication`, and no file under `api/src` reads `AuthenticationContext` (AC 10)
Proof: run api | ✓ layout.spec.ts > authentication C10 keeps @nestjs/authentication out of use cases and entities and reads no AuthenticationContext

### S2 - The API boots and keeps sessions across the deploy

**C11** - With `NODE_ENV=production` and no authentication store, the API boots and answers `GET /me` without a token with 401, in the test harness and in `npm run start:prod` (AC 11)
Proof: run api | ✓ authentication.http.spec.ts > authentication C11 boots with NODE_ENV production and no authentication store, and answers GET /me with 401
Proof: `bash api/test/smoke/boot-smoke.sh`

**C12** - `sharedConfigFactory` throws a `ConfigException` whose message contains `jwt.secret` for a 31-byte `JWT_SECRET`, and accepts a 16-character secret of `é` (32 bytes) and a 64-character secret (AC 12)
Proof: run api | ✓ shared-config.spec.ts > authentication C12 refuses a JWT_SECRET under 32 bytes in UTF-8 naming jwt.secret

**C13** - `sharedConfigFactory` accepts `JWT_EXPIRATION_IN` `1d` and `15m`, and throws a `ConfigException` whose message contains `jwt.expirationIn` for `86400` and `1 day` (AC 13)
Proof: run api | ✓ shared-config.spec.ts > authentication C13 refuses a JWT_EXPIRATION_IN the module cannot read naming jwt.expirationIn

**C14** - A token in the `@nestjs/jwt` format (header `{"alg":"HS256","typ":"JWT"}`, payload `{ sub, iat, exp }`, signed with the same `JWT_SECRET`) answers 200 on `GET /me`, and the same format with `exp` one second in the past answers 401 (AC 14)
Proof: run api | ✓ authentication.http.spec.ts > authentication C14 accepts a token signed by @nestjs/jwt before the deploy until it expires

**C15** - Sign-in verifies bcrypt hashes: `BcryptHasher.compare` returns true for a cost-10 bcryptjs hash of the right password and false for a wrong one, `CryptographyModule` binds `Hasher` to `BcryptHasher`, no file under `api/src` names `PasswordHasher`, and the seeded Administrator signs in with 201 (AC 15)
Proof: run api | ✓ bcrypt-hasher.spec.ts > authentication C15 verifies a bcryptjs hash of cost 10 through BcryptHasher
Proof: run api | ✓ layout.spec.ts > authentication C15 binds Hasher to BcryptHasher and never names PasswordHasher
Proof: `bash api/test/smoke/api-smoke.sh`

### S3 - Passport and @nestjs/jwt leave the API

**C16** - `api/package.json` declares `"@nestjs/authentication": "0.1.8"` and none of `@nestjs/passport`, `@nestjs/jwt`, `passport-jwt`, `@types/passport-jwt`; no file under `api/src` or `api/test` imports any of the four (AC 16)
Proof: run api | ✓ platform.spec.ts > authentication C16 declares @nestjs/authentication 0.1.8 exactly and no Passport or @nestjs/jwt package or import
Proof: run api | ✓ platform.spec.ts > [C66] is an ES module on NestJS 12 and TypeScript 6, without tsc-alias or ts-loader

**C17** - `jwt.strategy.ts`, `jwt-auth.guard.ts`, `public.ts` and `current-user.decorator.ts` do not exist under `api/src`, no file declares `JwtStrategy` or `JwtAuthGuard`, and every controller that uses `Public` or `CurrentUser` imports it from `@nestjs/authentication` (AC 17)
Proof: run api | ✓ layout.spec.ts > authentication C17 has no JwtStrategy, JwtAuthGuard, own Public or own CurrentUser, and controllers import both from @nestjs/authentication

**C18** - The handlers opted out of the global guard are exactly `POST /accept` and `POST /sessions` (AC 18)
Proof: run api | ✓ layout.spec.ts > [C32] opts only POST /sessions and POST /invitations/accept out of the global guard
Proof: run api | ✓ layout.spec.ts > authentication C18 opts out by route metadata only POST /sessions and POST /invitations/accept, and lets no route in optionally

**C19** - `AGENTS.md`, `ROADMAP.md` and `.cursor/skills/modular-architecture/SKILL.md` name `@nestjs/authentication` and no longer name Passport, `JwtAuthGuard` or `JwtStrategy`, and `api/.env.example` says `JWT_SECRET` needs at least 32 bytes (AC 19)
Proof: `! grep -nE 'Passport|passport|JwtAuthGuard|JwtStrategy' AGENTS.md ROADMAP.md .cursor/skills/modular-architecture/SKILL.md && grep -q '@nestjs/authentication' AGENTS.md && grep -q '@nestjs/authentication' ROADMAP.md && grep -q '@nestjs/authentication' .cursor/skills/modular-architecture/SKILL.md && grep -q 'at least 32 bytes' api/.env.example`

**C20** - `api/test/http.ts`, `api-smoke.sh` and `boot-smoke.sh` set a `JWT_SECRET` of at least 32 bytes, and both smoke scripts pass against PostgreSQL, Redis and Mailpit in Docker (AC 20)
Proof: run api | ✓ authentication.http.spec.ts > authentication C3 resolves the session from the token sub on every request
Proof: `bash api/test/smoke/api-smoke.sh`
Proof: `bash api/test/smoke/boot-smoke.sh`

**C21** - `npm run lint`, `npm run test` and `npm run build` exit 0 in `api/` (AC 21)
Proof: `cd api && npm run lint && npm run test && npm run build`

**C22** - `POST /sessions` with an `email` that is not an email answers 400 (Surface: `POST /sessions` 400)
Proof: run api | ✓ authentication.http.spec.ts > authentication C22 answers 400 to POST /sessions with an invalid email

**C23** - `sharedConfigFactory` accepts `JWT_EXPIRATION_IN` `1s`, `1000ms` and `36525d` (100 years), and throws a `ConfigException` whose message contains `jwt.expirationIn` for `0s`, `999ms`, `5300w` and `36526d`: a lifetime under one second is a token whose `exp` equals its `iat`, and the package refuses one over 100 years at boot with its own `TypeError` (AC 13, Shape step 7, door 4; appended from Verifier finding 2)
Proof: run api | ✓ shared-config.spec.ts > authentication C23 refuses a JWT_EXPIRATION_IN under one second or over 100 years naming jwt.expirationIn

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| every route without `@Public()` statuses (3) | handler response C3 · 401 `missing_credentials` C4 · 401 `invalid_token` C5, C6, C14 | - |
| `POST /sessions` statuses (3) | 201 C1, C7 · 400 C22 · 401 C2 | - |
| Landing doors (4) | 1 dependency C16 · 2 token contract C1, C14 · 3 401 body and challenge C4, C5, C6 · 4 environment contract C12, C13, C23 | - |
| AC 1 examples (2) | `1d` → 86400 C1 · `15m` → 900 C1 | - |
| AC 2 examples (2) | unknown email C2 · wrong password C2 | - |
| AC 3 examples (2) | `GET /me` 200 C3 · switch to B C3 | - |
| AC 4 examples (2) | no header C4 · `Basic` C4 | - |
| AC 5 examples (3) | `Bearer abc` C5 · expired one second ago C5 · other secret C5 | - |
| AC 6 examples (2) | session does not resolve C6 · `sub: "abc"` C6 | - |
| AC 8 examples (3) | inspector 403 C8 · anonymous 401 C8 · operator 201 C8 | - |
| AC 9 examples (3) | ordinary administrator 403 C9 · internal administrator 200 C9 · anonymous 401 C9 | - |
| AC 12 examples (3) | 31 bytes C12 · 32 bytes of `é` C12 · 64 characters C12 | - |
| AC 13 examples (5) | `1d` C13 · `15m` C13 · `86400` C13 · `1 day` C13 · `15min` C13 | - |
| lifetime bounds (7) | `1s` C23 · `1000ms` C23 · `36525d` C23 · `0s` C23 · `999ms` C23 · `5300w` C23 · `36526d` C23 | - |
| ways to open a route (3) | `@Public()` on a handler C18 · `@Public()` on a controller class C18 · `@Authenticate({ optional: true })` C18 | - |
| AC 14 examples (2) | before `exp` C14 · one second after C14 | - |
| startup config: `AuthenticationModule` options and guard order (2 assemblies, one `AuthModule`) | `AppModule` through `npm run start:prod` C8, C11, C20 · test harness `test/http.ts` C1, C8, C11 | - |
| removed files (4) | `jwt.strategy.ts` C17 · `jwt-auth.guard.ts` C17 · `public.ts` C17 · `current-user.decorator.ts` C17 | - |
| removed packages (4) | `@nestjs/passport` C16 · `@nestjs/jwt` C16 · `passport-jwt` C16 · `@types/passport-jwt` C16 | - |
| readers in `Changes underneath` (6) | `platform.spec.ts` C16 · `layout.spec.ts` C18 · `AGENTS.md` C19 · modular-architecture skill C19 · `ROADMAP.md` C19 · web `auth.interceptor.ts`, which reads only the status, C4 | - |
| secrets in assemblies (3) | `test/http.ts` C20 · `api-smoke.sh` C20 · `boot-smoke.sh` C20 | - |

## Swept

- validation: C12, C13, C23 (environment), C6 (a `sub` that is not a UUID), C22 (sign-in body)
- failure modes: C6 - a session that does not resolve answers 401, never 404 or 500
- idempotency: n/a - sign-in writes nothing; each call issues a new stateless token
- authorization: C8, C9
- concurrency: n/a - no authentication state is stored (`refreshToken: false`, no session store), so no two requests race on a row
- data lifecycle: C14 - tokens issued before the deploy live until their `exp`; no stored data changes
- dependency failure: existing - an error other than `NotFoundDomainException` from `ResolveSessionUseCase` (a database outage) still propagates and answers 500, as today
- state transitions: n/a - nothing in this change moves through states
- observability: n/a - the plan sets no logging requirement; the package logs its provider chain at startup

## Handoff

- **Settled mid-build:** user: "Igual ao histórico (Recomendado)" - commits are authored `luciano tavernard <lucianotavernard@gmail.com>`, passed per commit with `git -c`, since git has no identity configured
- **Dispatched:** Verifier at `55266aa` - returned FAIL, 5 findings (no screens sub-agent: no criterion cites a capture); resumed at `b461b46` for C23 and the five fixes - returned PASS. In finding 4's evidence the quoted regex `(Get\|Post\|Put\|Delete)` was reworded without pipes, which the gate reads as cell borders; its meaning is unchanged
- **Boundary:** C1-C22 closed at `55266aa`; the five Verifier findings closed and C23 appended at `b461b46`; `proofs.md` 35 pass, 0 fail at `b461b46`; review fixes F1-F5 at `d38ed01`, `proofs.md` 35 pass, 0 fail there, `validate_verification` 0 errors
- **After review (PR #8, the-judge round 1):** F1 replaced `AuthenticationRootModule` and `AUTH_MODULES` with one `AuthModule` that imports the package with `globalGuard: false` and registers its guard before `RolesGuard` (AD-126); C8's layout proof was renamed with that test, claim unchanged. F2 narrowed `Encrypter.encrypt` to `{ sub: string }`. F3 typed the lifetime refine as a `Duration` predicate. F4 added two probes to C18. F5 gave C1 its own `describe` with try/finally. A swap of the two guards fails both C8 tests
- **Abandoned:** the C12 and C13 proofs first named a new `shared.config.spec.ts`; the module already has `src/package/shared/module/config/__test__/shared-config.spec.ts`, so the tests went there and only the file token of the two selectors changed, claims and values unchanged. That spec's `valid` fixture had `JWT_SECRET: 'secret'` (6 bytes), which the new environment contract (door 4) refuses, so it now holds a 32-byte secret; C63's assertions are unchanged
- **Notes:** `test/http.ts` issues each `users` token through `TokenService` before returning, so `sign` stays synchronous and the 12 HTTP specs keep their calls; `issue` signs any `sub`, for C6. C11's test also boots `AuthenticationModule` with refresh tokens on in the same `NODE_ENV=production` and expects the package's store error, so the green boot is not a guard that never runs
