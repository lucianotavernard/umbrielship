# Onboarding replay checks

Build: `cd api && npm run lint`; `cd web && npm run build`
Run web: `cd web && npx ng test --watch=false --reporters=verbose`
Run docs: `cd api && npx vitest run --reporter=verbose test/docs.spec.ts`
Plan: `.specs/features/onboarding-replay/plan.md`

10 checks in 1 slice · 0 one-way doors · 0 open, of which 0 block

## Checks

### S1 - "Ver apresentação" reopens the onboarding without recording

**C1** - The user menu of the sidebar's profile and the one of the top bar's avatar each list "Conta", "Notificações", "Ver apresentação", a rule, then "Sair", in that order, and "Ver apresentação" carries the icon `lucideCircleHelp` (AC 1)
Proof: run web | ✓ internal-layout.spec.ts > InternalLayout > onboarding-replay C1 lists Ver apresentação after Notificações with the help icon in both user menus

**C2** - Picking "Ver apresentação" in the top bar's avatar menu, and in the sidebar's profile menu, closes that menu and opens the dialog named "Apresentação do maréOS" on "Etapa 1 de 5"; picked again after the User went to step 3 and closed it, it opens on "Etapa 1 de 5" again (AC 2)
Proof: run web | ✓ internal-layout.spec.ts > InternalLayout > onboarding-replay C2 opens the onboarding on step 1 from either user menu and again on step 1

**C3** - On a phone, picking "Ver apresentação" in the sidebar's profile menu closes the sidebar panel and shows the dialog (AC 3)
Proof: run web | ✓ internal-layout.spec.ts > InternalLayout > onboarding-replay C3 closes the phone panel when picked from the sidebar

**C4** - The dialog opened from "Ver apresentação" closes and sends no request to `/api/me/onboarding` on "Concluir" on the last step, "Pular" on step 1, the close button on step 3 and Esc on step 2 (AC 4)
Proof: run web | ✓ internal-layout.spec.ts > InternalLayout > onboarding-replay C4 sends nothing from Concluir, Pular, the close button or Esc

**C5** - For a User with `user.onboarding: null` whose first-access save failed in this load, the dialog opened from "Ver apresentação" sends no request on any exit, and after it closes the layout opens no dialog by itself in that load (AC 5)
Proof: run web | ✓ internal-layout.spec.ts > InternalLayout > onboarding-replay C5 sends nothing and opens no second dialog after a failed first save

**C6** - The dialog opened from "Ver apresentação" shows the steps of the active Role and Organization: `inspector` "Camila Rocha" of "Pescados Atlântico" "Etapa 1 de 5" with "Boas-vindas ao maréOS, Camila"; `administrator` of the internal Organization "Etapa 1 de 6" ending on "Organizações"; the same User answering `GET /me` as `operator` of another Organization 5 steps with the `operator` text of step 2 (AC 6)
Proof: run web | ✓ internal-layout.spec.ts > InternalLayout > onboarding-replay C6 shows the steps of the active role and organization

**C7** - When the dialog opened from "Ver apresentação" closes, the focus is on "Abrir menu da conta" when the top bar's avatar opened the menu, on "Abrir menu do usuário" when the sidebar's profile opened it on a desktop, and on the top bar's "Abrir menu" when the sidebar's profile opened it on a phone (AC 7)
Proof: run web | ✓ internal-layout.spec.ts > InternalLayout > onboarding-replay C7 gives the focus back to the menu button and to Abrir menu on a phone

**C8** - The dialog the layout opens by itself for `user.onboarding: null` still sends one `POST /api/me/onboarding`: `{ "outcome": "completed" }` from "Concluir" on the last step, `{ "outcome": "skipped" }` from the close button (AC 8)
Proof: run web | ✓ internal-layout.spec.ts > InternalLayout > onboarding-replay C8 the first-access dialog still sends completed and skipped

**C9** - At 375px and at 1440px wide the user menu shows "Ver apresentação" inside the viewport, and the dialog it opens shows every control of each step with no horizontal scroll (AC 9)
Proof: walk - at 1440x1000 and at 375x812, open the user menu, read the box of "Ver apresentação" against the viewport, pick it, step through every step and read each control's box against the viewport and `scrollWidth` against `innerWidth`

**C10** - The Onboarding entry of `CONTEXT.md` says that "Ver apresentação" in the user menu opens it at any time and records nothing (AC 10)
Proof: run docs | ✓ test/docs.spec.ts > docs > onboarding-replay C10 CONTEXT.md says Ver apresentação reopens the onboarding and records nothing

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| user menu entries, AC 1 (5) | "Conta" C1 · "Notificações" C1 · "Ver apresentação" C1 · rule C1 · "Sair" C1 | - |
| user menus (2) | sidebar's profile C1, C2, C3, C7 · top bar's avatar C1, C2, C7 | - |
| AC 2 examples (3) | from the avatar C2 · from the profile C2 · again after step 3 C2 | - |
| replay exits, AC 4 (4) | "Concluir" C4 · "Pular" C4 · close button C4 · Esc C4 | - |
| AC 6 examples (3) | `inspector` C6 · internal `administrator` C6 · `operator` of another Organization C6 | - |
| focus targets, AC 7 (3) | "Abrir menu da conta" C7 · "Abrir menu do usuário" C7 · "Abrir menu" C7 | - |
| first-access exits that still record, AC 8 (2) | "Concluir" C8 · close button C8 | - |
| dialog transitions of the plan (4) | closed → first_access existing - the onboarding feature's check of the first access, here once per load C5, C8 · first_access → closed sends C8 · closed → replay C2 · replay → closed sends nothing C4, C5 | - |
| window widths (2) | 375px C9 · 1440px C9 | - |
| `Surface` routes (0) | none - the plan adds and changes no route | - |
| `Landing` doors (0) | none - the plan has no one-way door | - |

## Swept

- validation: n/a - the replay takes no input
- failure modes: C5 (a failed first-access save, then a replay)
- idempotency: C2 (a second replay opens on step 1 again), C4 (no request to repeat)
- authorization: n/a - the item is for every signed-in User and calls no route; C6 covers each Role's steps
- concurrency: n/a - nothing is written
- data lifecycle: C4, C5 (the stored outcome is never sent to, so it stays as it is)
- dependency failure: C5 (the API failing the first-access save)
- state transitions: C2, C4, C5, C8 (the dialog's four transitions)
- observability: n/a - the plan sets no logging or metric requirement

## Handoff

- **Settled mid-build:** none
- **Dispatched:** none yet
- **Boundary:** C1-C8 and C10 closed in the build commit; C9 (walk) not yet walked
- **Abandoned:** none
- **Walked:** not yet
