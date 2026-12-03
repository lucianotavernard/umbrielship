# onboarding-replay proofs

**HEAD**: dbb627e
**Tree**: clean
**Shell**: /bin/sh
**Result**: 13 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `run web / ✓ internal-layout.spec.ts > InternalLayout > onboarding-replay C1 lists Ver apresentação after Notif` | pass |
| C2 | `run web / ✓ internal-layout.spec.ts > InternalLayout > onboarding-replay C2 opens the onboarding on step 1 fro` | pass |
| C3 | `run web / ✓ internal-layout.spec.ts > InternalLayout > onboarding-replay C3 closes the phone panel when picked` | pass |
| C4 | `run web / ✓ internal-layout.spec.ts > InternalLayout > onboarding-replay C4 sends nothing from Concluir, Pular` | pass |
| C5 | `run web / ✓ internal-layout.spec.ts > InternalLayout > onboarding-replay C5 sends nothing and opens no second ` | pass |
| C6 | `run web / ✓ internal-layout.spec.ts > InternalLayout > onboarding-replay C6 shows the steps of the active role` | pass |
| C7 | `run web / ✓ internal-layout.spec.ts > InternalLayout > onboarding-replay C7 gives the focus back to the menu b` | pass |
| C8 | `run web / ✓ internal-layout.spec.ts > InternalLayout > onboarding-replay C8 the first-access dialog still send` | pass |
| C9 | `walk - at 1440x1000 and at 375x812, open the user menu, read the box of "Ver apresentação" against the viewpor` | pass (Walked) |
| C10 | `run docs / ✓ test/docs.spec.ts > docs > onboarding-replay C10 CONTEXT.md says Ver apresentação reopens the onb` | pass |
| C11 | `walk - at 1440x1000 and 375x812, for the avatar menu and for the profile menu, read the box of "Ver apresentaç` | pass (Walked) |
| Build | `cd api && npm run lint` | pass |
| Build | `cd web && npm run build` | pass |

## Output

`Run web` - exit 0

```
 ✓  web  src/package/analytics/dashboard/__test__/dashboard.spec.ts > Dashboard > dashboard C19 deletes after the confirmation and drops the order and its assignments 37ms
 ✓  web  src/package/analytics/dashboard/__test__/dashboard.spec.ts > Dashboard > dashboard C20 exports the rows of the tab and search on every page 60ms
 ✓  web  src/package/analytics/dashboard/__test__/dashboard.spec.ts > Dashboard > dashboard C21 creates a work order from the drawer 52ms
 ✓  web  src/package/analytics/dashboard/__test__/dashboard.spec.ts > Dashboard > dashboard C21 offers responsável to an administrator only 81ms
 ✓  web  src/package/analytics/dashboard/__test__/dashboard.spec.ts > Dashboard > dashboard C23 shows skeletons and no sem responsável until the reads answer 27ms
 ✓  web  src/package/analytics/dashboard/__test__/dashboard.spec.ts > Dashboard > dashboard C23 toasts once and keeps the skeletons when a read fails 84ms
 ✓  web  src/package/analytics/dashboard/__test__/dashboard.spec.ts > Dashboard > dashboard C23 toasts once when several reads fail at once or one after another 49ms
 ✓  web  src/package/analytics/dashboard/__test__/dashboard.spec.ts > Dashboard > dashboard C27 falls back to the last page left after a delete or an edit 107ms
 ✓  web  src/package/analytics/dashboard/__test__/dashboard.spec.ts > Dashboard > dashboard C27 shows every open order after a create 72ms
 ✓  web  src/package/analytics/dashboard/__test__/dashboard.spec.ts > Dashboard > dashboard C24 says when no work order is open 24ms

 Test Files  70 passed (70)
      Tests  472 passed (472)
   Start at  11:11:30
   Duration  6.22s (transform 7.74s, setup 7.71s, import 18.38s, tests 57.09s, environment 42.44s)
```

`Run docs` - exit 0

```
 ✓ test/docs.spec.ts > documents follow the acme platform > [C74] CONTEXT.md defines the tenancy terms, keeps the old ones and scopes uniqueness by Organization 0ms
 ✓ test/docs.spec.ts > documents follow the acme platform > [C75] the modular-architecture skill and the roadmap-execution skill describe the flat layout 3ms
 ✓ test/docs.spec.ts > documents follow the acme platform > [C76] ROADMAP.md marks items 5 and 6 built, keeps item 7 a proposal and drops the old routes 0ms
 ✓ test/docs.spec.ts > documents follow the acme platform > inspector C16 CONTEXT.md and AGENTS.md name the three Roles 0ms
 ✓ test/docs.spec.ts > documents follow the acme platform > template C13 CONTEXT.md has the InspectionTemplate entry 0ms
 ✓ test/docs.spec.ts > documents follow the acme platform > assignment C16 CONTEXT.md has the InspectionAssignment entry 0ms
 ✓ test/docs.spec.ts > documents follow the acme platform > inspection C6 CONTEXT.md describes the question types and the Inspection 0ms
 ✓ test/docs.spec.ts > documents follow the acme platform > workforce C36 the documents describe the workforce as built 0ms
 ✓ test/docs.spec.ts > docs > onboarding C23 CONTEXT.md has the Onboarding entry 0ms
 ✓ test/docs.spec.ts > docs > onboarding-replay C10 CONTEXT.md says Ver apresentação reopens the onboarding and records nothing 0ms

 Test Files  1 passed (1)
      Tests  11 passed (11)
   Start at  11:11:36
   Duration  111ms (transform 18ms, setup 0ms, import 26ms, tests 11ms, environment 0ms)
```
