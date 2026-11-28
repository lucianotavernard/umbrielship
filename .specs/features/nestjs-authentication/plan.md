# Authentication on @nestjs/authentication

**Approved**: 2026-11-28 - user: "Aprovo o plano"

> Build this with **tlc-implement**. Every criterion becomes a check with a proof; nothing under
> the open questions is settled while building.

## Problem

The API authenticates through three packages that each solve a third of the job: `@nestjs/passport`
and `passport-jwt` read and verify the bearer token (`JwtStrategy`, `JwtAuthGuard`), `@nestjs/jwt`
signs it (`JwtEncrypter`), and the repo keeps its own `@Public()` and `@CurrentUser()` on top. NestJS
now publishes an official package, `@nestjs/authentication` (0.1.8, pre-1.0, no third-party
dependencies), that does all of it with one global guard, and its sibling `@nestjs/authorization`
expects to run after that guard. The order agreed in the origin session is authentication first,
then authorization (which denies by default and touches 59 handlers), then mail; until this lands,
neither of the other two can start. Nothing is broken for a User today: the cost is three
dependencies, a hand-written guard and decorators the team maintains, and a blocked migration path.
The source gives no other evidence.

When this ships, a User signs in and works exactly as today: `POST /sessions` still returns
`{ access_token }`, a token issued before the deploy keeps working until it expires, and a request
without a token still gets 401. The difference is underneath: the token is signed and verified by
`@nestjs/authentication`, and Passport and `@nestjs/jwt` are gone from `api/`.

## Shape

This reuses `ResolveSessionUseCase`, the `Hasher` contract on bcryptjs, `RolesGuard`,
`InternalAdministratorGuard` and `POST /sessions` as they are, and replaces only the code that signs,
reads and verifies the token. The rules that change an outcome (who is authenticated, which token is
accepted, when the API refuses to start) run in the `JwtBearerProvider` subclass, the package's
global guard and `shared.config.ts`, all reached by the Vitest specs: `test/http.ts` boots the real
`AuthenticationModule` with fake use cases, and use cases still depend only on contracts, never on
the package.

1. `POST /sessions` with email and password -> `AuthenticationController` (exists) - validates with Zod and calls `AuthenticateUserUseCase` (exists), unchanged
2. `AuthenticateUserUseCase` (exists) - checks the password through `Hasher` (`BcryptHasher`, exists) and asks its token contract (exists, `Encrypter` today) for a token for the User id; the adapter behind that contract calls `TokenService.issue(userId)` of `AuthenticationModule` (door 1), which signs `{ sub, jti, iat, exp }` with HS256, `JWT_SECRET` and the `JWT_EXPIRATION_IN` lifetime, with no `iss`, no `aud` and no refresh token (door 2)
3. out: 201 `{ access_token }`, as today
4. any later request -> `AuthenticationGuard` (door 1), global, from `AuthenticationModule.forRootAsync({ globalGuard: false })` inside `AuthModule` (`shared/module/auth/auth.module.ts`), which registers it as the first `APP_GUARD` and `RolesGuard` as the second, and which `AppModule` and `test/http.ts` both import - skips `@Public()` handlers; otherwise asks the bearer provider (new, a `JwtBearerProvider<UserPayload>` subclass), which verifies the signature and `exp` and calls `ResolveSessionUseCase` (exists) with `sub`; a bad token, a `null` user or no credentials answers 401 with the package's body (door 3)
5. `RolesGuard` (exists), global, registered after the authentication guard in the same `AuthModule` - reads `request.user`, which the package sets, and answers 403 to a Role the handler does not declare; `InternalAdministratorGuard` (exists) does the same on the internal administration routes
6. Controller (exists) - reads the package's `@CurrentUser()` and calls its use case with `user.organizationId`, as today
7. at startup -> `sharedConfigFactory` (exists) - refuses a `JWT_SECRET` under 32 bytes and a `JWT_EXPIRATION_IN` the module cannot read (door 4); `AuthenticationModule` then boots with `NODE_ENV=production` and no store, since `refreshToken: false` uses none

```mermaid
sequenceDiagram
    participant W as Client (web)
    participant AC as AuthenticationController (exists)
    participant AU as AuthenticateUserUseCase (exists)
    participant TS as TokenService (door 1)
    participant G as AuthenticationGuard (door 1)
    participant P as Bearer provider (new)
    participant RS as ResolveSessionUseCase (exists)
    participant RG as RolesGuard / InternalAdministratorGuard (exists)
    participant C as Controller (exists)
    participant CF as sharedConfigFactory (exists)
    participant AM as AuthenticationModule (door 1)
    CF->>AM: 7. at startup: jwt.secret >= 32 bytes, jwt.expirationIn readable
    W->>AC: 1. POST /sessions { email, password }
    AC->>AU: 1. handle
    AU->>TS: 2. issue(userId) via the token contract
    TS-->>AU: 2. HS256 { sub, jti, iat, exp }
    AC-->>W: 3. 201 { access_token }
    W->>G: 4. request with Bearer token
    G->>P: 4. authenticate
    P->>RS: 4. handle({ userId: sub })
    RS-->>P: 4. UserPayload, or NotFound -> null
    alt no token, bad token or null
        G-->>W: 4. 401 errorCode / WWW-Authenticate
    else
        G->>RG: 5. request.user
        alt Role not declared
            RG-->>W: 5. 403
        else
            RG->>C: 6. @CurrentUser() -> use case
            C-->>W: 6. response as today
        end
    end
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | The session keeps its meaning: `UserPayload` stays `{ sub, name, organizationId, role, internal }`, resolved from the User's active Organization on every request. `@Public()` and `@CurrentUser()` now come from `@nestjs/authentication` - imported today by 13 controllers and `test/http.ts` |
| stored data | nothing to migrate - no authentication store, no table, bcrypt hashes unchanged |
| tokens in flight | tokens signed by `@nestjs/jwt` before the deploy (HS256, `{ sub, iat, exp }`) keep working until they expire, because the secret stays and no `iss`/`aud` is checked |
| 401 contract | a request without credentials gets `{"message":"Unauthorized","statusCode":401,"errorCode":"missing_credentials"}` and every guard 401 carries `WWW-Authenticate` - read by `web/src/package/shared/components/lib/auth.interceptor.ts`, which branches on the status only |
| configuration | `JWT_SECRET` must be at least 32 bytes and `JWT_EXPIRATION_IN` must match `<number><ms\|s\|m\|h\|d\|w>` - read by the Render environment, `.env.example`, `api/test/http.ts` (`http-spec`, 9 bytes), the `valid` fixture of `shared-config.spec.ts` (`secret`), `api/test/smoke/api-smoke.sh` (`smoke-secret`) and `api/test/smoke/boot-smoke.sh` (`boot-secret`), whose `npm run start:prod` phase now runs with `NODE_ENV=production` |
| readers | `api/test/platform.spec.ts` C66 (lists `@nestjs/jwt` and `@nestjs/passport`), `api/test/layout.spec.ts` C32 (the `@Public()` regex), `AGENTS.md` (the stack line on Passport JWT and the Tenancy line on `JwtAuthGuard`), `.cursor/skills/modular-architecture/SKILL.md` rule 3, `ROADMAP.md` item 1 status |

```mermaid
erDiagram
    User ||--o{ Membership : "holds"
    Organization ||--o{ Membership : "grants"
    User }o--|| Organization : "active"
```

New: nothing - read only, through `ResolveSessionUseCase` as today. One-way constraints: none on
stored data.

## Surface

| Route | In | Out | Status | Who |
| --- | --- | --- | --- | --- |
| every route without `@Public()` | `Authorization: Bearer <jwt>` | the handler's response, as today | `401` `{"message":"Unauthorized","statusCode":401,"errorCode":"missing_credentials"}` with `WWW-Authenticate: Bearer realm="mareos"` when no bearer token is sent; `401` with `WWW-Authenticate: Bearer realm="mareos", error="invalid_token", error_description="<reason>"` for a malformed, expired or badly signed token or an unknown subject | any signed-in User; anyone else gets 401 |
| `POST /sessions` | `{ email, password }` | `{ access_token }`, a JWT whose payload is now `{ sub, jti, iat, exp }` | `201`, `400` invalid body, `401` `Wrong credentials` | anyone |

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. New dependency replacing three | `"@nestjs/authentication": "0.1.8"` (exact, `npm i --save-exact`) in `api/package.json`; `@nestjs/passport`, `@nestjs/jwt`, `passport-jwt` and `@types/passport-jwt` removed | Range `^0.1.8`: the package is pre-1.0 with a release a week since October, so a behaviour change would arrive on an unreviewed `npm install` (user chose exact) |
| 2. Token contract | `AuthenticationModule.forRootAsync({ imports: [ConfigModule], inject: [ConfigService], useFactory: (c) => ({ accessToken: { key: c.get('jwt.secret'), ttl: c.get('jwt.expirationIn') }, refreshToken: false }) })`, `AuthenticationTypes` augmented with `user: UserPayload` and `refreshTokens: false`; HS256, payload `{ sub, jti, iat, exp }`, no `iss`, no `aud` | Refresh tokens with a Prisma `RefreshTokenStore`: a new table, raw SQL for the revocations, contract tests on PostgreSQL and a renewal flow in the web (user chose `refreshToken: false`). `issuer`/`audience`: every User would sign in again at the deploy, for little protection on an API that signs and verifies with its own secret (user chose none) |
| 3. 401 body and challenge | `{"message":"Unauthorized","statusCode":401,"errorCode":"missing_credentials"}` and `WWW-Authenticate: Bearer realm="mareos"`; `error="invalid_token"` added for a refused token | An exception filter that rewrites the body back to `{"message":"Unauthorized","statusCode":401}`: it fights the package's errors, and no consumer reads the body |
| 4. Environment contract | `jwt.secret`: `z.string().refine((s) => Buffer.byteLength(s) >= 32)`; `jwt.expirationIn`: `z.string().regex(/^\d+(\.\d+)?(ms\|s\|m\|h\|d\|w)$/)` | `allowShortSecret: true`: keeps a secret guessable offline from any token and logs a warning; production's secret is generated with `openssl rand -base64 48` (64 characters) per `docs/deploy-vercel-supabase.md` |

- Door 4 also bounds the lifetime, as the package reads it: `JWT_EXPIRATION_IN` from `1s` to 100 years
  (`100 * 365.25` days). Under one second a token's `exp` equals its `iat`; over 100 years the
  package fails at boot with its own `TypeError` instead of a `ConfigException` (Verifier finding 2,
  check C23).
- Nothing else in this change is hard to reverse: the bearer provider, the token adapter and the
  module wiring are code behind existing contracts.

## Criteria

### S1: Sign-in and every request authenticate through @nestjs/authentication (P1)

A User signs in and calls the API as today, with the token signed and verified by the package.

**Acceptance Criteria**

1. WHEN a User posts a correct email and password to `POST /sessions` THEN the API SHALL answer 201 with a body whose only field is `access_token`, an HS256 JWT whose payload holds `sub` = the User's id, `jti`, `iat` and `exp`, with `exp - iat` equal to the `JWT_EXPIRATION_IN` lifetime and no `iss` or `aud`
   - `JWT_EXPIRATION_IN=1d` → `exp - iat` = 86400; `JWT_EXPIRATION_IN=15m` → 900
2. IF the email is unknown or the password is wrong THEN `POST /sessions` SHALL answer 401 with the message `Wrong credentials`, as today
   - unknown email → 401; right email, wrong password → 401
3. WHEN a request carries `Authorization: Bearer <token from POST /sessions>` to a route without `@Public()` THEN the API SHALL resolve the session through `ResolveSessionUseCase` with the token's `sub`, and `@CurrentUser()` SHALL hand the handler `{ sub, name, organizationId, role, internal }` of the User's active Organization
   - `GET /me` → 200 with the User, as today; after `POST /organizations/switch` to Organization B, the next `GET /me` with the same token reports B as active
4. IF a request to a route without `@Public()` carries no bearer token THEN the API SHALL answer 401 with body `{"message":"Unauthorized","statusCode":401,"errorCode":"missing_credentials"}` and header `WWW-Authenticate: Bearer realm="mareos"`
   - no `Authorization` header → 401; `Authorization: Basic dXNlcjpwYXNz` → 401 with the same body
5. IF the bearer token is malformed, expired or signed with another secret THEN the API SHALL answer 401 with a `WWW-Authenticate` header containing `error="invalid_token"`
   - `Bearer abc` → 401; a token expired one second ago → 401; a token signed with another 32-byte secret → 401
6. IF the token verifies but `ResolveSessionUseCase` throws `NotFoundDomainException` (the User, its Membership in the active Organization, or the Organization is gone), or `sub` is not a UUID, THEN the API SHALL answer 401, never 404 or 500
   - deleted User → 401; `sub: "abc"` → 401 without calling `ResolveSessionUseCase`
7. WHILE a handler has `@Public()` (`POST /sessions`, `POST /invitations/accept`) the API SHALL run it without reading the `Authorization` header
   - `POST /sessions` with `Authorization: Bearer garbage` and correct credentials → 201
8. WHEN a signed-in User whose Role a handler's `@Roles` does not list calls it THEN the API SHALL answer 403, and the same call without a token SHALL answer 401, so authentication runs before `RolesGuard`
   - an `inspector` on `POST /customers` → 403; no token on `POST /customers` → 401; an `operator` on `POST /customers` → 201
9. WHEN a User who is not an `administrator` of the internal Organization calls `GET /organizations` THEN the API SHALL answer 403, an internal `administrator` SHALL get 200, and a call without a token SHALL get 401
10. The API SHALL keep `@nestjs/authentication` out of every `*.use-case.ts` and every entity: no use case or entity file imports it, and use cases keep receiving `organizationId` and the User id as arguments, never from `AuthenticationContext`

### S2: The API boots and keeps sessions across the deploy (P1)

The deploy on Render, with today's environment, starts the API and signs nobody out.

**Acceptance Criteria**

11. WHEN the API starts with `NODE_ENV=production` and no authentication store registered THEN it SHALL boot and answer `GET /me` without a token with 401
12. IF `JWT_SECRET` is shorter than 32 bytes in UTF-8 THEN the API SHALL refuse to start with a `ConfigException` whose message names `jwt.secret`
    - 31 bytes → refused; 32 bytes → starts; a 64-character `openssl rand -base64 48` output → starts
13. IF `JWT_EXPIRATION_IN` does not match `<number><ms|s|m|h|d|w>` THEN the API SHALL refuse to start with a `ConfigException` whose message names `jwt.expirationIn`
    - `1d` → starts; `15m` → starts; `86400` → refused; `1 day` → refused
14. WHEN a request carries a token issued before this change (HS256 signed with the same `JWT_SECRET`, payload `{ sub, iat, exp }`, no `jti`, `iss` or `aud`, not expired) THEN the API SHALL accept it as it accepts a new one
    - such a token on `GET /me` → 200; the same token one second after its `exp` → 401
15. WHEN a User whose password was hashed with bcrypt (by `npx prisma db seed` or `POST /users`) signs in with the right password THEN `POST /sessions` SHALL answer 201: `CryptographyModule` keeps binding `Hasher` to `BcryptHasher`, and nothing calls the package's `PasswordHasher`
    - the seeded Administrator with `SEED_ADMIN_PASSWORD` → 201 in `api-smoke.sh`

### S3: Passport and @nestjs/jwt leave the API (P2)

The repo states, tests and documents one authentication stack.

**Acceptance Criteria**

16. The API SHALL declare `"@nestjs/authentication": "0.1.8"` exactly in `api/package.json` and SHALL NOT declare `@nestjs/passport`, `@nestjs/jwt`, `passport-jwt` or `@types/passport-jwt`; no file in `api/src` or `api/test` imports any of them, and `test/platform.spec.ts` C66 asserts both
17. The API SHALL have no `JwtStrategy`, `JwtAuthGuard`, own `Public` or own `CurrentUser`: `jwt.strategy.ts`, `jwt-auth.guard.ts`, `public.ts` and `current-user.decorator.ts` no longer exist, and every controller imports `Public` and `CurrentUser` from `@nestjs/authentication`
18. WHEN `test/layout.spec.ts` C32 lists the handlers opted out of the global guard THEN it SHALL still find exactly `POST /accept` and `POST /sessions`
19. The documents `AGENTS.md`, `.cursor/skills/modular-architecture/SKILL.md` and `ROADMAP.md` item 1 SHALL name `@nestjs/authentication` (its global `AuthenticationGuard` and the bearer provider) wherever they name Passport JWT or `JwtAuthGuard` today, and `.env.example` SHALL say `JWT_SECRET` needs at least 32 bytes (`openssl rand -base64 48`)
20. The test harness `api/test/http.ts` and the smoke scripts `api/test/smoke/api-smoke.sh` and `api/test/smoke/boot-smoke.sh` SHALL set a `JWT_SECRET` of at least 32 bytes, and both smoke scripts SHALL pass against PostgreSQL, Redis and Mailpit in Docker
21. WHEN `npm run lint`, `npm run test` and `npm run build` run in `api/` THEN each SHALL exit 0

## Out of scope

| Excluded | Why |
| --- | --- |
| `@nestjs/authorization` (replacing `RolesGuard`, `@Roles`, `InternalAdministratorGuard`) | its own plan, next in the agreed order |
| `@nestjs/mail` | its own plan, after authorization |
| Refresh tokens and a `RefreshTokenStore` | user chose `refreshToken: false`; a plan of its own if wanted |
| scrypt through `PasswordHasher` | user kept bcrypt; scrypt takes about 128 MiB per hash on a 512 MB instance |
| Session cookies, CSRF protection, MFA, magic links, OIDC, email verification, password reset, API keys, sign-in rate limiting | capabilities the package offers that this request does not ask for |
| Web changes (moving the token out of `localStorage`, reading `errorCode`) | the web reads only the status and `access_token`, both unchanged |
| Sign-out and token revocation | tokens stay stateless, as today |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Refresh tokens | `refreshToken: false`; one access token of `JWT_EXPIRATION_IN` | user chose "refreshToken: false (Recomendado)" | y |
| `iss` and `aud` | none written, none checked; tokens issued before the deploy keep working | user chose "Sem iss/aud (Recomendado)" | y |
| Password hashing | bcryptjs behind `Hasher`, `seed.ts` unchanged | user chose "Manter bcrypt (Recomendado)" | y |
| Version range | exact `0.1.8` | user chose "Exata 0.1.8 (Recomendado)" | y |
| Access-token lifetime | `JWT_EXPIRATION_IN` as today (`1d` in production per `docs/deploy-vercel-supabase.md`) | the refresh answer's option read "Igual a hoje: um access token de JWT_EXPIRATION_IN" | y |
| Where the bearer provider lives | `identity/auth/`, replacing `jwt.strategy.ts`, since it calls `ResolveSessionUseCase`; `shared/module/auth/` keeps `auth.module.ts` (registering `RolesGuard` only), `roles.guard.ts`, `roles.ts` and `user-payload.ts` until the authorization plan | `identity` owns the session (`AGENTS.md` context table); the authorization plan replaces what stays | n |
| Global guard order | `AuthModule` imports `AuthenticationModule.forRootAsync({ globalGuard: false })` and registers `{ provide: APP_GUARD, useExisting: AuthenticationGuard }` before `RolesGuard` (AD-126) | Nest applies a module's `APP_GUARD` providers in array order, so one module owns the order; first chosen as import order, changed after review finding F1 on PR #8; criterion 8 proves it | n |
| `WWW-Authenticate` realm | `mareos` | the brand (AD-123); the package default `api` names nothing | n |
| A `sub` that is not a UUID | the provider returns `null` (401) without reading the repository | today's strategy rejects it with Zod; a non-UUID reaching Prisma on a `uuid` column would answer 500 | n |
| Production `JWT_SECRET` length | already at least 32 bytes | `docs/deploy-vercel-supabase.md` generates it with `openssl rand -base64 48` (64 characters); confirmed before go-live below | n |
| The old 401 body | not preserved | no consumer reads it: the web branches on the status | n |

**Open questions:**

- `blocks go-live` - Confirm on the Render dashboard that `JWT_SECRET` is at least 32 characters. If it is shorter, generate a new one with `openssl rand -base64 48` before deploying; that signs every User out once. Owner: user.

## Differences from the source

None - the product matches the source

## Sources

- Task from the origin session, 2026-11-28 - binding - scope is authentication only; authorization and mail follow in separate plans; facts already verified about the package
- `nestjs/docs.nestjs.com` `content/security/authentication.md`, fetched 2026-11-28 - reference - "Register the authentication module", "Read the current user", "Issue tokens to the mobile app", "Testing", "Production checklist", "The store contract", "Reference"
- `github.com/nestjs/authentication` at tag `0.1.8` (`lib/jwt/jwt-bearer.provider.ts`, `lib/jwt/token.service.ts`, `lib/jwt/jwt-signer.service.ts`, `lib/authentication.module-definition.ts`, `lib/utils/duration.util.ts`) - reference - claims signed, guard order, storage requirements, duration format
- `docs/deploy-vercel-supabase.md` - reference - production runs `NODE_ENV=production`, `JWT_SECRET` from `openssl rand -base64 48`, `JWT_EXPIRATION_IN=1d`, on a 512 MB instance
