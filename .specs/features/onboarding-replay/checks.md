# Onboarding replay checks

Build: `cd api && npm run lint`; `cd web && npm run build`
Run web: `cd web && npx ng test --watch=false --reporters=verbose`
Run docs: `cd api && npx vitest run --reporter=verbose test/docs.spec.ts`
Plan: `.specs/features/onboarding-replay/plan.md`

11 checks in 1 slice (C11 appended from the Verifier) · 0 one-way doors · 0 open, of which 0 block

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

**C11** - Each of the four menu and width pairs shows "Ver apresentação" inside the viewport, and picking it opens the dialog with every control of step 1 inside the viewport and `scrollWidth` equal to `innerWidth`: the top bar's avatar menu at 1440x1000 and at 375x812, the sidebar's profile menu at 1440x1000 and at 375x812 (on the phone, after "Abrir menu"); walked as the `inspector` "Camila Rocha" and as the internal Administrator (AC 9; appended from the Verifier's finding that C9's walk named neither menu nor Role)
Proof: walk - at 1440x1000 and 375x812, for the avatar menu and for the profile menu, read the box of "Ver apresentação" against the viewport, pick it, and read each control of step 1 against the viewport and `scrollWidth` against `innerWidth`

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
| window widths (2) | 375px C9, C11 · 1440px C9, C11 | - |
| menu and width pairs, AC 9 (4) | avatar at 1440 C11 · avatar at 375 C11 · profile at 1440 C11 · profile at 375 C11 | - |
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
- **Dispatched:** at `dcf49b1` (diff `8d3bcaf..dcf49b1`, `proofs.md` at `dcf49b1`, 12 pass): the Verifier (fresh sub-agent) - returned, FAIL with 6 findings (C2 read the bell's menu, C1 the icon name not the drawn icon, C10 missing "at any time", C6 no step-1 organization, C5 two exits of four, C9 walk underspecified); no screens sub-agent - no criterion cites a capture
- **Boundary:** C1-C8 and C10 closed at `0cb2e49`; C9 walked at `0cb2e49`; the Verifier's 6 findings closed in the commit after `dcf49b1` (C1, C2, C5, C6 and C10 tightened, C11 appended and walked)
- **Abandoned:** none
- **Walked:** at `0cb2e49`, on an isolated stack started for the walk (PostgreSQL, Redis and Mailpit in new containers `rpl-walk-pg`, `rpl-walk-redis`, `rpl-walk-mailpit` on 55812, 56812, 51812/58812; the API built from this checkout on 3333; `ng serve` on 4200 with its proxy), seeded through the API with fictional data only: the seeded internal Administrator, the Organization "Pescados Atlântico" and its `inspector` "Camila Rocha", both with `completed` recorded through `POST /me/onboarding` so no dialog opened by itself; the session token set in `localStorage`, in the built-in browser. At 1440x1000 as Camila on `/dashboard`: the avatar menu listed "Conta", "Notificações", "Ver apresentação", "Sair", with "Ver apresentação" (icon `lucideCircleHelp`) at x 1185-1397, y 181-213, inside the viewport; picking it by click closed the menu and opened "Etapa 1 de 5", "Boas-vindas ao maréOS, Camila", with the focus inside; through the five steps the panel sat at x 480-960, every control inside the viewport and `scrollWidth` 1440 = `innerWidth`; "Concluir" by click closed it, the focus was on "Abrir menu da conta", the body scrolled, the network log held only `GET /api/me`, and `GET /me` still read `completed` with the `endedAt` of the seed. At 375x812 as the internal Administrator on `/agenda`: "Abrir menu" opened the panel, "Abrir menu do usuário" its menu, with "Ver apresentação" at x 53-265, y 686-718, inside the viewport; picking it closed the panel and opened "Etapa 1 de 6"; through the six steps, "Organizações" last, the panel sat at x 16-359, every control inside the viewport and `scrollWidth` 375 = `innerWidth`; Esc closed it, the focus was on the top bar's "Abrir menu", no `POST /api/me/onboarding` was sent and `GET /me` still read `completed` with its first `endedAt`. A first click on the profile menu fell while the panel was still sliding in and was repeated once it had opened. Afterwards the containers, the launch entry and the walk credentials were removed. A user reaches the item from the avatar in the top bar, or from the "…" of the sidebar's profile (on a phone, after "Abrir menu"). For C11, appended from the Verifier, a second walk at `dcf49b1` with the test changes only, on the same kind of stack started again (the same container names and ports) and the same fictional data, covered the two pairs the first one left: at 375x812 as Camila the avatar menu showed "Ver apresentação" at x 141-353, y 181-213; picking it opened "Etapa 1 de 5" with "Fechar apresentação", "Pular" and "Próximo" inside the viewport (the close button at x 303-335, y 224-256, the panel at x 16-359, y 204-608) and `scrollWidth` 375 = `innerWidth` - a first reading taken 1 s after the click caught the close button outside the viewport while the panel was still sliding in, and the reading after 2 s, with no animation running, is the one recorded; Esc and then the close button each left it with the focus on "Abrir menu da conta". At 1440x1000 as the internal Administrator on `/agenda` the profile menu showed "Conta", "Notificações", "Ver apresentação", "Sair", the item at x 269-481, y 906-938; picking it opened "Etapa 1 de 6" with its three controls inside the viewport and `scrollWidth` 1440 = `innerWidth`; "Pular" closed it with the focus on "Abrir menu do usuário" and the network log held only `GET /api/me`. With the first walk, the four pairs are: avatar at 1440 (Camila), profile at 375 (Administrator), avatar at 375 (Camila), profile at 1440 (Administrator). Afterwards the containers, the launch entry and the walk credentials were removed again.
- **Rebased:** on 2026-12-03, after the build, the walks and the Verifier above, onto `origin/main` at `4d94cf9` (nestjs-authentication, nestjs-authorization and nestjs-mail). The hashes above name the commits before the rebase; rebased, they are `8d3bcaf` → `212b3fb`, `0cb2e49` → `58fbdf7`, `dcf49b1` → `3cc5885`, `624e2f0` → `176087e`, `dbb627e` → `d7cf5a9`, `be5d1b3` → `52a0058`. main already held AD-128, so this feature's decision became AD-133 in every commit, and its lessons L-067 to L-072 became L-077 to L-082. `web/` differs from before the rebase only in the renumbered comments, so the walks were not repeated; every proof ran again at the rebased HEAD (`proofs.md`)
