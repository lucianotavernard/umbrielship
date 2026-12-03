# onboarding proofs

**HEAD**: dd707fd
**Tree**: clean
**Shell**: /bin/sh
**Result**: 45 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `run api / ✓ get-profile.use-case.spec.ts > GetProfileUseCase > onboarding C1 answers onboarding null for a use` | pass |
| C1 | `run smoke / ok   onboarding C1 /me of a user with nothing recorded (null)` | pass |
| C1 | `run smoke / ok   /me without token (401)` | pass |
| C2 | `run api / ✓ get-profile.use-case.spec.ts > GetProfileUseCase > onboarding C2 answers the recorded outcome and ` | pass |
| C2 | `run api / ✓ authentication.http.spec.ts > GET /me > onboarding C2 answers endedAt in ISO 8601` | pass |
| C3 | `run api / ✓ record-onboarding.use-case.spec.ts > RecordOnboardingUseCase > onboarding C3 records the outcome a` | pass |
| C3 | `run api / ✓ authentication.http.spec.ts > POST /me/onboarding > onboarding C3 answers 204 with an empty body a` | pass |
| C3 | `run smoke / ok   onboarding C3 completed answers 204 (204)` | pass |
| C3 | `run smoke / ok   onboarding C3 /me reads the recorded outcome (completed)` | pass |
| C4 | `run api / ✓ record-onboarding.use-case.spec.ts > RecordOnboardingUseCase > onboarding C4 keeps completed and i` | pass |
| C4 | `run api / ✓ record-onboarding.use-case.spec.ts > RecordOnboardingUseCase > onboarding C4 keeps the first skipp` | pass |
| C4 | `run smoke / ok   onboarding C4 a second outcome answers 204 (204)` | pass |
| C4 | `run smoke / ok   onboarding C4 the first outcome and time stand (same)` | pass |
| C5 | `run api / ✓ authentication.http.spec.ts > POST /me/onboarding > onboarding C5 answers 400 for every other body` | pass |
| C6 | `run api / ✓ authentication.http.spec.ts > POST /me/onboarding > onboarding C6 answers 401 without a valid toke` | pass |
| C6 | `run smoke / ok   onboarding C6 without a token (401)` | pass |
| C7 | `run api / ✓ user.repository.spec.ts > PrismaUsersRepository > onboarding C7 records the outcome with one updat` | pass |
| C7 | `run smoke / ok   onboarding C7 concurrent outcomes answer 204 and 204 (204 204)` | pass |
| C7 | `run smoke / ok   onboarding C7 concurrent outcomes keep one (kept)` | pass |
| C8 | `run api / ✓ record-onboarding.use-case.spec.ts > RecordOnboardingUseCase > onboarding C8 changes only the user` | pass |
| C8 | `run smoke / ok   onboarding C8 a user of the same organization keeps null (null)` | pass |
| C8 | `run smoke / ok   onboarding C8 a user of another organization keeps null (null)` | pass |
| C9 | `run api / ✓ get-profile.use-case.spec.ts > GetProfileUseCase > onboarding C9 answers the same outcome in every` | pass |
| C9 | `run smoke / ok   onboarding C9 the outcome survives a switch (skipped)` | pass |
| C10 | `bash api/test/db/migration-check.sh onboarding` | pass |
| C11 | `run web / ✓ internal-layout.spec.ts > InternalLayout > onboarding C11 opens the onboarding on step 1 over any ` | pass |
| C12 | `run web / ✓ internal-layout.spec.ts > InternalLayout > onboarding C12 opens nothing for a recorded outcome or ` | pass |
| C13 | `run web / ✓ onboarding-dialog.spec.ts > OnboardingDialog > onboarding C13 sends completed once from Concluir o` | pass |
| C14 | `run web / ✓ onboarding-dialog.spec.ts > OnboardingDialog > onboarding C14 sends skipped once from Pular, the c` | pass |
| C15 | `run web / ✓ onboarding-dialog.spec.ts > OnboardingDialog > onboarding C15 keeps the step and sends nothing on ` | pass |
| C16 | `run web / ✓ onboarding-dialog.spec.ts > OnboardingDialog > onboarding C16 stays closed with no error when the ` | pass |
| C16 | `run web / ✓ internal-layout.spec.ts > InternalLayout > onboarding C16 opens again on the next load after a fai` | pass |
| C17 | `run web / ✓ onboarding-dialog.spec.ts > OnboardingDialog > onboarding C17 moves with Próximo and Voltar and sh` | pass |
| C18 | `run web / ✓ onboarding-dialog.spec.ts > OnboardingDialog > onboarding C18 is a named modal dialog with the foc` | pass |
| C24 | `run web / ✓ onboarding-dialog.spec.ts > OnboardingDialog > onboarding C24 moves the focus to the primary butto` | pass |
| C19 | `walk - open the app with nothing recorded at 375x812 and at 1440x1000, step through every step and read each c` | pass (Walked) |
| C20 | `run web / ✓ onboarding-steps.spec.ts > onboardingSteps > onboarding C20 picks five steps, six for the internal` | pass |
| C20 | `run web / ✓ onboarding-dialog.spec.ts > OnboardingDialog > onboarding C20 shows Organizações as step 6 of 6 fo` | pass |
| C21 | `run web / ✓ onboarding-steps.spec.ts > onboardingSteps > onboarding C21 writes every step text of the plan for` | pass |
| C21 | `run web / ✓ onboarding-dialog.spec.ts > OnboardingDialog > onboarding C21 shows the title, the sidebar icon an` | pass |
| C22 | `run web / ✓ onboarding-steps.spec.ts > onboardingSteps > onboarding C22 fills the first name, the organization` | pass |
| C23 | `run api / ✓ docs.spec.ts > docs > onboarding C23 CONTEXT.md has the Onboarding entry` | pass |
| Build | `cd api && npm run lint` | pass |
| Build | `cd api && npm run build` | pass |
| Build | `cd web && npm run build` | pass |

## Output

`Run api` - exit 0

```
 ✓ src/package/identity/auth/__test__/switch-organization.use-case.spec.ts > SwitchOrganizationUseCase > [C48] moves the active Organization so the next session resolves to it 2ms
 ✓ src/package/identity/auth/__test__/switch-organization.use-case.spec.ts > SwitchOrganizationUseCase > [C48] answers not found for an Organization the User is not a member of, existing or not 1ms
 ✓ src/package/workforce/__test__/workforce.facade.spec.ts > WorkforceFacade > organization-list C9 has no records for an Organization with no Staff and no Team 1ms
 ✓ src/package/workforce/__test__/workforce.facade.spec.ts > WorkforceFacade > organization-list C9 has records for a Staff or a Team of the Organization 0ms
 ✓ src/package/identity/user/__test__/fetch-users.use-case.spec.ts > FetchUsersUseCase > [C61] returns only the Users with no Membership in the Organization, paged, with the total 1ms
 ✓ src/package/identity/user/__test__/user.repository.spec.ts > PrismaUsersRepository > onboarding C7 records the outcome with one update guarded by a null outcome 2ms
 ✓ src/package/workforce/assignment/__test__/fetch-assignments.use-case.spec.ts > FetchAssignmentsUseCase > workforce C19 returns every assignment of the organization 2ms

 Test Files  104 passed (104)
      Tests  410 passed (410)
   Start at  00:23:15
   Duration  2.92s (transform 7.70s, setup 0ms, import 34.56s, tests 3.22s, environment 11ms)

[Nest] 1145297  - 03/12/2026, 00:23:16   ERROR [identity] {"operation":"invitation_enqueue_failed","organizationId":"dest","invitationId":"fb3f91e0-73c8-4c10-8b52-8ddbb26a81a0","message":"redis down"}
[Nest] 1145515  - 03/12/2026, 00:23:17   ERROR [identity] {"operation":"invitation_enqueue_failed","organizationId":"organization","invitationId":"7ea81d86-c256-4bfe-8da6-94760205b25d","message":"redis down"}
```

`Run smoke` - exit 0

```
  ok   accept (200)
  ok   accept organization (Org A)
  ok   second accept (409)
  ok   unknown secret (404)
  ok   switch to a member organization (204)
  ok   /me after switch (Org A)
  ok   onboarding C9 the outcome survives a switch (skipped)
  ok   switch to a stranger organization (404)
redis down, then recovery at boot
  ok   send invitation with Redis down (201)
  ok   recovered invitation email arrived (0)
postgres down
  ok   GET /customers with PostgreSQL down (500)

smoke: all checks passed
```

`Run web` - exit 0

```
 ✓  web  src/package/analytics/dashboard/__test__/dashboard.spec.ts > Dashboard > dashboard C19 deletes after the confirmation and drops the order and its assignments 39ms
 ✓  web  src/package/analytics/dashboard/__test__/dashboard.spec.ts > Dashboard > dashboard C20 exports the rows of the tab and search on every page 62ms
 ✓  web  src/package/analytics/dashboard/__test__/dashboard.spec.ts > Dashboard > dashboard C21 creates a work order from the drawer 58ms
 ✓  web  src/package/analytics/dashboard/__test__/dashboard.spec.ts > Dashboard > dashboard C21 offers responsável to an administrator only 88ms
 ✓  web  src/package/analytics/dashboard/__test__/dashboard.spec.ts > Dashboard > dashboard C23 shows skeletons and no sem responsável until the reads answer 30ms
 ✓  web  src/package/analytics/dashboard/__test__/dashboard.spec.ts > Dashboard > dashboard C23 toasts once and keeps the skeletons when a read fails 94ms
 ✓  web  src/package/analytics/dashboard/__test__/dashboard.spec.ts > Dashboard > dashboard C23 toasts once when several reads fail at once or one after another 45ms
 ✓  web  src/package/analytics/dashboard/__test__/dashboard.spec.ts > Dashboard > dashboard C27 falls back to the last page left after a delete or an edit 116ms
 ✓  web  src/package/analytics/dashboard/__test__/dashboard.spec.ts > Dashboard > dashboard C27 shows every open order after a create 85ms
 ✓  web  src/package/analytics/dashboard/__test__/dashboard.spec.ts > Dashboard > dashboard C24 says when no work order is open 24ms

 Test Files  70 passed (70)
      Tests  464 passed (464)
   Start at  00:23:42
   Duration  6.82s (transform 7.69s, setup 7.42s, import 19.21s, tests 63.65s, environment 44.38s)
```

`bash api/test/db/migration-check.sh onboarding` - exit 0

```
ok onboarding
```
