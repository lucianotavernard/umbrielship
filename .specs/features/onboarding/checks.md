# Onboarding checks

Build: `cd api && npm run lint`; `cd api && npm run build`; `cd web && npm run build`
Run api: `cd api && npx vitest run --reporter=verbose src/package/identity test`
Run smoke: `bash api/test/smoke/api-smoke.sh`
Run web: `cd web && npx ng test --watch=false --reporters=verbose`
Plan: `.specs/features/onboarding/plan.md`

24 checks in 2 slices (C24 appended from the walk) · 4 one-way doors · 0 open, of which 0 block

## Checks

### S1 - The onboarding opens on a User's first access and its exit is kept

**C1** - `GET /me` for a User whose `onboardingOutcome` is null answers `user.onboarding: null`, the seeded Administrator included; without a token `GET /me` still answers `401` (AC 1)
Proof: run api | ✓ get-profile.use-case.spec.ts > GetProfileUseCase > onboarding C1 answers onboarding null for a user with nothing recorded
Proof: run smoke | ok   onboarding C1 /me of a user with nothing recorded (null)
Proof: run smoke | ok   /me without token (401)

**C2** - `GET /me` for a User whose outcome is recorded answers `user.onboarding` as `{ outcome, endedAt }`; recorded `skipped` at 2026-12-03T10:00:00Z reads `{ "outcome": "skipped", "endedAt": "2026-12-03T10:00:00.000Z" }` (AC 2)
Proof: run api | ✓ get-profile.use-case.spec.ts > GetProfileUseCase > onboarding C2 answers the recorded outcome and when it ended
Proof: run api | ✓ authentication.http.spec.ts > GET /me > onboarding C2 answers endedAt in ISO 8601

**C3** - `POST /me/onboarding` with `{ "outcome": "completed" }` for a User with nothing recorded answers `204` with an empty body, and the User then reads `outcome: "completed"` with `endedAt` the time of the call (AC 3)
Proof: run api | ✓ record-onboarding.use-case.spec.ts > RecordOnboardingUseCase > onboarding C3 records the outcome at the time of the call
Proof: run api | ✓ authentication.http.spec.ts > POST /me/onboarding > onboarding C3 answers 204 with an empty body and records the outcome of the session user
Proof: run smoke | ok   onboarding C3 completed answers 204 (204)
Proof: run smoke | ok   onboarding C3 /me reads the recorded outcome (completed)

**C4** - A `POST /me/onboarding` for a User already recorded answers `204` and leaves the outcome and `endedAt` unchanged: `completed` then `skipped` stays `completed` with the first `endedAt`; `skipped` then `skipped` stays the first `skipped` (AC 4)
Proof: run api | ✓ record-onboarding.use-case.spec.ts > RecordOnboardingUseCase > onboarding C4 keeps completed and its time when skipped follows
Proof: run api | ✓ record-onboarding.use-case.spec.ts > RecordOnboardingUseCase > onboarding C4 keeps the first skipped and its time when skipped follows
Proof: run smoke | ok   onboarding C4 a second outcome answers 204 (204)
Proof: run smoke | ok   onboarding C4 the first outcome and time stand (same)

**C5** - `POST /me/onboarding` with `{}`, `{ "outcome": "seen" }` or `{ "outcome": "COMPLETED" }` answers `400` and records nothing (AC 5)
Proof: run api | ✓ authentication.http.spec.ts > POST /me/onboarding > onboarding C5 answers 400 for every other body and records nothing

**C6** - `POST /me/onboarding` without a token, or with an invalid one, answers `401` and records nothing (AC 6)
Proof: run api | ✓ authentication.http.spec.ts > POST /me/onboarding > onboarding C6 answers 401 without a valid token and records nothing
Proof: run smoke | ok   onboarding C6 without a token (401)

**C7** - The Prisma users repository records the outcome with one `user.updateMany` filtered by the User's id and `onboardingOutcome: null`, setting `onboardingOutcome` and `onboardingEndedAt` together; two `POST /me/onboarding` sent at once both answer `204` and leave one outcome that a later call does not change (AC 7)
Proof: run api | ✓ user.repository.spec.ts > PrismaUsersRepository > onboarding C7 records the outcome with one update guarded by a null outcome
Proof: run smoke | ok   onboarding C7 concurrent outcomes answer 204 and 204 (204 204)
Proof: run smoke | ok   onboarding C7 concurrent outcomes keep one (kept)

**C8** - User A's `POST /me/onboarding` changes only User A's row: User B, in the same Organization or another, keeps `user.onboarding: null` (AC 8)
Proof: run api | ✓ record-onboarding.use-case.spec.ts > RecordOnboardingUseCase > onboarding C8 changes only the user it is given
Proof: run smoke | ok   onboarding C8 a user of the same organization keeps null (null)
Proof: run smoke | ok   onboarding C8 a user of another organization keeps null (null)

**C9** - A User whose outcome is recorded reads the same `user.onboarding` after switching to another Organization (AC 9)
Proof: run api | ✓ get-profile.use-case.spec.ts > GetProfileUseCase > onboarding C9 answers the same outcome in every organization of the user
Proof: run smoke | ok   onboarding C9 the outcome survives a switch (skipped)

**C10** - The migration `add_user_onboarding` adds `onboardingOutcome` and `onboardingEndedAt` with no default and updates no row: a User inserted before it reads both as null after it (AC 10)
Proof: `bash api/test/db/migration-check.sh onboarding`

**C11** - When the layout receives `GET /me` with `user.onboarding: null` the dialog named "Apresentação do maréOS" opens on "Etapa 1 de 5" over the page that is showing, on `/agenda` as on `/dashboard` (AC 11)
Proof: run web | ✓ internal-layout.spec.ts > InternalLayout > onboarding C11 opens the onboarding on step 1 over any page when nothing is recorded

**C12** - A `GET /me` whose `user.onboarding` is an object, or that carries no `onboarding` field, opens no dialog and sends no `POST /me/onboarding` (AC 12)
Proof: run web | ✓ internal-layout.spec.ts > InternalLayout > onboarding C12 opens nothing for a recorded outcome or a response without the field

**C13** - "Concluir" on the last step sends one `POST /api/me/onboarding` with `{ "outcome": "completed" }` and closes the dialog (AC 13)
Proof: run web | ✓ onboarding-dialog.spec.ts > OnboardingDialog > onboarding C13 sends completed once from Concluir on the last step and closes

**C14** - "Pular" on step 1, the close button on step 3 and Esc on step 2 each send one `POST /api/me/onboarding` with `{ "outcome": "skipped" }` and close the dialog (AC 14)
Proof: run web | ✓ onboarding-dialog.spec.ts > OnboardingDialog > onboarding C14 sends skipped once from Pular, the close button and Esc and closes

**C15** - A click outside the dialog keeps it open on the same step and sends no request (AC 15)
Proof: run web | ✓ onboarding-dialog.spec.ts > OnboardingDialog > onboarding C15 keeps the step and sends nothing on a click outside

**C16** - When `POST /api/me/onboarding` fails with no connection or `500`, the dialog stays closed for that page load and no error toast is shown, and the next load of the layout with `user.onboarding: null` opens it again on step 1 (AC 16)
Proof: run web | ✓ onboarding-dialog.spec.ts > OnboardingDialog > onboarding C16 stays closed with no error when the save fails
Proof: run web | ✓ internal-layout.spec.ts > InternalLayout > onboarding C16 opens again on the next load after a failed save

**C17** - "Próximo" shows the next step and "Voltar" the previous; step 1 shows no "Voltar"; the last step shows "Concluir" in place of "Próximo" and no "Pular"; every step shows "Etapa <n> de <total>" (AC 17)
Proof: run web | ✓ onboarding-dialog.spec.ts > OnboardingDialog > onboarding C17 moves with Próximo and Voltar and shows each step's controls and counter

**C18** - The open dialog has `role="dialog"`, `aria-modal="true"` and the accessible name "Apresentação do maréOS"; its close button is named "Fechar apresentação"; the focus moves inside it; the body does not scroll while it is open and scrolls again once it closes (AC 18)
Proof: run web | ✓ onboarding-dialog.spec.ts > OnboardingDialog > onboarding C18 is a named modal dialog with the focus inside and the page scroll locked

**C24** - When a step change removes the control that held the focus - "Próximo" giving way to "Concluir" on the last step, "Voltar" leaving on step 1 - the focus moves to the step's primary button ("Concluir" or "Próximo") inside the dialog (AC 18; appended from the walk, where the focus fell to the page on step 5)
Proof: run web | ✓ onboarding-dialog.spec.ts > OnboardingDialog > onboarding C24 moves the focus to the primary button when a step change removes the focused one

**C19** - At 375px and at 1440px wide the open dialog shows every control of each step with no horizontal scroll (AC 19)
Proof: walk - open the app with nothing recorded at 375x812 and at 1440x1000, step through every step and read each control's box against the viewport and `scrollWidth` against `innerWidth`

### S2 - The steps say what each Role does

**C20** - The steps are, in order, "Boas-vindas", "Ordens de serviço e Agenda", "Inspeções", "Embarcações e Clientes", "Equipe técnica", plus "Organizações" only for an `administrator` of the internal Organization: non-internal `administrator` 5, internal `administrator` 6, internal `operator` 5, `inspector` 5 (AC 20)
Proof: run web | ✓ onboarding-steps.spec.ts > onboardingSteps > onboarding C20 picks five steps, six for the internal administrator
Proof: run web | ✓ onboarding-dialog.spec.ts > OnboardingDialog > onboarding C20 shows Organizações as step 6 of 6 for the internal administrator

**C21** - Each step shows its title, the icon its area has in the sidebar and, character for character, the text of the plan's step table for `administrator`, `operator` and `inspector` (AC 21)
Proof: run web | ✓ onboarding-steps.spec.ts > onboardingSteps > onboarding C21 writes every step text of the plan for each role
Proof: run web | ✓ onboarding-dialog.spec.ts > OnboardingDialog > onboarding C21 shows the title, the sidebar icon and the text of each step

**C22** - Step 1 reads "Boas-vindas ao maréOS, Camila" and "Você está em Pescados Atlântico como Inspetor. …" for "Camila Rocha", "Pescados Atlântico", `inspector`, with the dashboard's first name and the sidebar's Role label (AC 22)
Proof: run web | ✓ onboarding-steps.spec.ts > onboardingSteps > onboarding C22 fills the first name, the organization and the role label

**C23** - `CONTEXT.md` defines Onboarding with the outcomes `completed` and `skipped` (AC 23)
Proof: run api | ✓ docs.spec.ts > docs > onboarding C23 CONTEXT.md has the Onboarding entry

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| `POST /me/onboarding` statuses (3) | 204 C3, C4 · 400 C5 · 401 C6 | - |
| `GET /me` statuses (2) | 200 C1, C2 · 401 C1 | - |
| Landing doors (4) | door 1 columns C10, C7 · door 2 field C1, C2, C12 · door 3 route C3, C5, C6 and the route list of `layout.spec.ts` · door 4 first exit wins C4, C7 | - |
| first-exit rule, AC 4 (2 examples) | `completed` then `skipped` C4 · `skipped` then `skipped` C4 | - |
| body rule, AC 5 (3 examples) | `{}` C5 · `"seen"` C5 · `"COMPLETED"` C5 | - |
| step count rule, AC 20 (4 examples) | non-internal `administrator` C20 · internal `administrator` C20 · internal `operator` C20 · `inspector` C20 | - |
| exits that record (4) | "Concluir" C13 · "Pular" C14 · close button C14 · Esc C14 | - |
| ways out that record nothing (3) | click outside C15 · failed save C16 · reload or closed tab C16 (next load opens again) | - |
| controls of the dialog (5) | "Pular" C14, C17 · "Voltar" C17, C24 · "Próximo" C17, C24 · "Concluir" C13, C17, C24 · "Fechar apresentação" C14, C18 | - |
| step texts of the plan (18) | C21, table-driven over all 18 cells (6 steps × 3 Roles) | - |
| step 1 placeholders (3) | `<primeiro nome>` C22 · `<organização>` C22 · `<papel>` C22 | - |
| window widths (2) | 375px C19 · 1440px C19 | - |
| readers of `GET /me` (1) | web layout C11, C12 | - |
| startup config: `RecordOnboardingUseCase` (2 assemblies) | `AppModule` through `IdentityModule` C3 smoke · the HTTP harness `bootHttp` C3, C5, C6 | - |

## Swept

- validation: C5
- failure modes: C16
- idempotency: C4
- authorization: C6, C8 (the route acts on the session's User only)
- concurrency: C7
- data lifecycle: C10 (existing rows read null), C2 and C3 (what is recorded reads back)
- dependency failure: C16 (the API unreachable from the web); existing - `api-smoke.sh` "GET /customers with PostgreSQL down" covers the shared Prisma failure path
- state transitions: C4 (no transition leaves a recorded outcome)
- observability: n/a - the plan sets no logging or metric requirement

## Handoff

- **Settled mid-build:** none
- **Dispatched:** at `c35e82d` (diff `c0dc897..c35e82d`, `proofs.md` at `c35e82d`, 45 pass): the Verifier (fresh sub-agent) - returned, FAIL with 2 findings (an extra key in the body accepted; C16 watched two toast entry points of many); no screens sub-agent - no criterion cites a capture
- **Boundary:** C1-C23 closed at `40ae8e9` (API at `1fa8f95`), C24 appended from the walk and closed at `40ae8e9`, C17's test renamed to its proof at `c35e82d`; the Verifier's 2 findings closed at `2a0aa32`; `proofs.md` 45 pass at `2a0aa32`
- **Abandoned:** a smoke race written as `$(for … & done; wait)` - the bare `wait` also waited for the API process and hung the run; replaced by waiting on the two request PIDs, as the workforce race does
- **Walked:** at `1fa8f95` plus the web change, on an isolated stack started for the walk (PostgreSQL, Redis and Mailpit in new containers `onb-walk-pg`, `onb-walk-redis`, `onb-walk-mailpit` on 55811, 56811, 51811/58811; the API built from this checkout on 3333; `ng serve` on 4200 with its proxy), seeded through the API with fictional data only: the seeded internal Administrator, the Organization "Pescados Atlântico" and its `inspector` "Camila Rocha"; the session token set in `localStorage`, light theme, in the built-in browser. At 1440x1000 as Camila on `/dashboard` the dialog opened on "Etapa 1 de 5" with "Boas-vindas ao maréOS, Camila" and "Você está em Pescados Atlântico como Inspetor. …" over the dashboard; "Próximo" by click through the five steps, each measured: every control inside the viewport and `scrollWidth` 1440 = `innerWidth`; step 5 showed "Voltar" and "Concluir" and no "Pular". "Concluir" sent `POST /api/me/onboarding` → 204, `GET /me` then read `completed`, and `/agenda` loaded with no dialog and the page scrolling. The walk found the focus falling to the page when "Próximo" gave way to "Concluir" - C24 appended, its test red, then fixed. At 375x812 as the internal Administrator the dialog showed "Etapa 1 de 6" in a panel from x 16 to 359; through the six steps every control stayed inside the viewport and `scrollWidth` 375 = `innerWidth`; on step 6 "Organizações" the focus moved to "Concluir"; the close button sent the outcome and `GET /me` read `skipped`, the dialog left and the body scrolled again. A first 375 measure caught the panel mid slide-in while `ng serve` reloaded after the fix, and a second, settled, was the one recorded. A user reaches the dialog by opening the app, from any route, while nothing is recorded.
- **Rebased:** on 2026-12-03, after the build, the walk and the Verifier above, onto `origin/main` at `4d94cf9` (nestjs-authentication, nestjs-authorization and nestjs-mail). The hashes above name the commits before the rebase; rebased, they are `1fa8f95` → `d0cf92a`, `40ae8e9` → `114e4c8`, `c35e82d` → `9445f7d`, `2a0aa32` → `f1733e5`, `8fcdf0b` → `2692b71`, `dd707fd` → `fde98b2`, `8d3bcaf` → `212b3fb`. main already held AD-124 to AD-128, so this feature's decisions AD-124 to AD-127 became AD-129 to AD-132 in every commit, and its lessons L-065 and L-066 became L-075 and L-076. `POST /me/onboarding` declares `@Can.Anyone()` from `d0cf92a` on, with the nestjs-authorization counts the plan's `Changes underneath` names; its tests joined the `authentication.http.spec.ts` that main brought, under the same names. `web/` differs from before the rebase only in the renumbered comments, so the walk was not repeated; every proof, the smoke script and the migration check included, ran again at the rebased HEAD (`proofs.md`)
