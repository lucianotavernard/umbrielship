# Onboarding replay

**Approved**: 2026-12-03 - user: "Aprovo o plano"

> Build this with **tlc-implement**. Every criterion becomes a check with a proof; nothing under
> the open questions is settled while building.

## Problem

The onboarding ("Apresentação do maréOS") opens by itself only while a User's outcome is not
recorded, and that outcome is recorded once and never changes (AD-130). A User who skipped it by
accident, who wants to read a step again, or who now holds another Role in another Organization
has no way back to it: once recorded, nothing in the app opens the dialog again. The project is in
construction and runs for demonstrations; no usage is recorded, so the source gives no number.

When this ships, any User can pick "Ver apresentação" in the user menu, at any time, and read the
steps of the Role now active, and doing so changes nothing that is stored.

## Shape

This reuses the dialog `OnboardingDialog`, its step rule `onboardingSteps` and the step table the
onboarding slice built, the shared user menu `UserMenuItems` of both menus (AD-114, AD-118), and
the focus the menu already gives back to its trigger when it closes. The rules that change an
outcome - whether an exit sends the outcome, which steps show, where the focus lands - run in the
web components `OnboardingDialog`, `UserMenuItems` and `InternalLayout`, each reached by `npm test`
(web); the API does not change.

1. the User picks "Ver apresentação" in `UserMenuItems` (exists), in the sidebar's profile menu or the top bar's avatar menu - the item closes its `t-dropdown-menu` (exists) and tells `InternalLayout`
2. `InternalLayout` (exists) - closes the sidebar panel on a phone, notes which button opened the user menu, and opens `OnboardingDialog` (exists) on step 1 so that no exit records, with the `user` of the `GET /me` it already holds
3. `OnboardingDialog` (exists) - shows the steps `onboardingSteps` (exists) picks from `user.role` and `user.organization.isInternal`; on any exit it closes and sends no request
4. out: no request leaves the web; `InternalLayout` (exists) removes the dialog and moves the focus to the button noted in step 2, or to the top bar's "Abrir menu" when that button sat in the phone panel that closed

```mermaid
sequenceDiagram
    participant M as UserMenuItems
    participant T as t-dropdown-menu
    participant L as InternalLayout
    participant D as OnboardingDialog
    participant S as onboardingSteps
    M->>T: 1. Ver apresentação picked, close the menu
    M->>L: 1. Ver apresentação picked
    L->>L: 2. close the phone panel, note the menu button
    L->>D: 2. open on step 1, recording nothing
    D->>S: 3. steps for role and isInternal
    D-->>L: 3. closed, no request sent
    L->>L: 4. focus the menu button, or Abrir menu on a phone
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | `CONTEXT.md` Onboarding gains that "Ver apresentação" in the user menu opens it at any time and records nothing; nothing branches on the entry |
| stored data | nothing to migrate: nothing is stored or read beyond the `GET /me` the layout already reads |
| `OnboardingDialog` | gains a way to open without recording; the first-access dialog the layout opens keeps sending its outcome (onboarding criteria 13 and 14), proven on the layout itself (criterion 8) |
| `UserMenuItems` | gains "Ver apresentação"; both menus show it because they share the component (AD-118) |
| tests | `app-shell.spec.ts` "user-menu C1" and "user-menu C3" assert the items are exactly "Conta", "Notificações", "Sair"; they change with AD-133 to include "Ver apresentação", in the same commit; "customer-ui C10" (no element named "Ajuda", AD-025) stays as it is and stays true |

Data: none - this reads only the `GET /me` the layout already holds and writes nothing.

```mermaid
stateDiagram-v2
    [*] --> closed : app loaded
    closed --> first_access : GET /me answers onboarding null, once per load
    first_access --> closed : an exit, which sends the outcome
    closed --> replay : Ver apresentação picked
    replay --> closed : an exit, which sends nothing
```

## Surface

None - nothing consumed outside: no route is added or changed, and the web sends no new request.

## Landing

None - nothing here is one-way: no stored data, no route, no dependency; the menu item and the dialog's mode are reversed by a diff.

## Criteria

### S1: "Ver apresentação" reopens the onboarding without recording (P1)

Any User opens the dialog from either user menu, reads the steps of the Role now active, and
leaves it with nothing sent to the API.

**Acceptance Criteria**

1. The user menu, both in the sidebar's profile and in the top bar's avatar, SHALL list its items in this order: "Conta", "Notificações", "Ver apresentação", then the rule, then "Sair"; "Ver apresentação" SHALL carry the icon `lucideCircleHelp`
2. WHEN the User picks "Ver apresentação" in either user menu THEN the web SHALL close that menu and open the dialog named "Apresentação do maréOS" showing "Etapa 1 de <total>"
   - picked from the top bar's avatar → step 1; picked from the sidebar's profile → step 1; picked, closed, picked again after reaching step 3 → step 1 again
3. WHEN the User picks "Ver apresentação" in the sidebar's profile menu on a phone THEN the web SHALL close the sidebar panel too and show the dialog
4. WHILE the dialog was opened from "Ver apresentação", WHEN the User leaves it by "Concluir", "Pular", the close button or Esc THEN the web SHALL close it and send no request to `/api/me/onboarding`
   - "Concluir" on the last step → no request; "Pular" on step 1 → no request; the close button on step 3 → no request; Esc on step 2 → no request
5. IF the User's outcome is not recorded (`user.onboarding: null`, the first-access save having failed in this load) THEN an exit from the dialog opened from "Ver apresentação" SHALL send no request either, and the layout SHALL open no second dialog by itself in that load
6. WHEN the dialog opens from "Ver apresentação" THEN the web SHALL show the steps of the active Role and Organization as the onboarding plan's criteria 20 to 22 and its step table fix them
   - `inspector` of "Pescados Atlântico" → 5 steps, step 1 "Boas-vindas ao maréOS, Camila"; `administrator` of the internal Organization → 6 steps, the last "Organizações"; the same User answering `GET /me` as `operator` of another Organization → 5 steps with the `operator` texts
7. WHEN the dialog opened from "Ver apresentação" closes THEN the web SHALL move the focus to the button that opened the user menu: "Abrir menu da conta" (the top bar's avatar) or "Abrir menu do usuário" (the sidebar's profile); on a phone, opened from the sidebar's profile, whose panel closed, to the top bar's "Abrir menu"
8. WHILE the layout opens the dialog by itself on a first access, WHEN the User leaves it THEN the web SHALL still send one `POST /me/onboarding`: `{ "outcome": "completed" }` from "Concluir" and `{ "outcome": "skipped" }` from the close button
9. WHILE the window is 375px wide or 1440px wide the user menu SHALL show "Ver apresentação" in view, and the dialog it opens SHALL show every control of the step with no horizontal scroll
10. The Onboarding entry of `CONTEXT.md` SHALL say that "Ver apresentação" in the user menu opens the onboarding at any time and records nothing

## Out of scope

| Excluded | Why |
| --- | --- |
| A help button in the top bar | AD-025 left it out; `.design/onboarding.md` keeps it as the alternative if Users do not find the menu item |
| Recording that a User reopened the onboarding | `.design/onboarding.md`: the replay records nothing (AD-133) |
| Opening the replay on a chosen step, or links from a step to its page | AD-132: the onboarding presents the areas; the replay is the same dialog |
| Other text for the replay (a title other than "Boas-vindas") | `.design/onboarding.md`: the replay is the same dialog |
| Any change to the API | The replay writes nothing and reads only `GET /me`, which already carries what the steps need |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Place of "Ver apresentação" | After "Notificações" and before the rule that precedes "Sair", with the help icon `lucideCircleHelp` | Q "Onde fica \"Ver apresentação\" no menu do usuário...?" -> user: "Após Notificações (Recomendado)" (AD-133) | y |
| Focus after a replay closes | Back to the button that opened the user menu; on a phone, opened from the sidebar, to the top bar's "Abrir menu" | Q "Quando o User fecha a apresentação aberta por \"Ver apresentação\", para onde vai o foco do teclado?" -> user: "Volta ao botão do menu (Recomendado)" (AD-133) | y |
| Reopening exists, from the user menu | "Ver apresentação" in the shared user menu | Q "O usuário deve poder abrir o onboarding de novo depois de visto, por exemplo pelo menu do usuário...?" -> user: "Sim, pelo menu do usuário (Recomendado)" (AD-133) | y |
| What the replay shows | The same dialog, controls and step text as the first access, "Boas-vindas" included, on step 1 | `.design/onboarding.md`, slice Onboarding replay: "the dialog opens on its first step", "Same dialog, nothing recorded"; the design was confirmed by the owner | y |
| A replay while the outcome is not recorded | Records nothing; the next load opens the dialog by itself, as onboarding criterion 16 | `.design/onboarding.md`, slice Onboarding replay: "Any exit, \"Concluir\" included" records nothing | y |
| Window widths | 375px and 1440px | Q "Em quais larguras de tela a janela de onboarding precisa funcionar...?" -> user: "375px e 1440px (Recomendado)", for this same dialog in the onboarding plan | y |

**Open questions:** none - all resolved or logged above.

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| AD-114 and AD-118: the user menu holds "Conta", "Notificações" and "Sair" | "Conta", "Notificações", "Ver apresentação", then "Sair" | y - AD-133 |

## Sources

- `.design/onboarding.md` - binding - the slice Onboarding replay: behaviour, the default place in the menu, and D1, D2 and D4
- `.specs/STATE.md` AD-114, AD-118, AD-130, AD-132 and AD-133 - binding - the shared user menu, the recorded outcome, the dialog, and the answers of 2026-12-03
- `.specs/features/onboarding/plan.md` - binding - the dialog, its controls and its step table as built (criteria 13 to 22)
- No capture: the mareos source draws no onboarding (AD-132) and no capture draws the user menu
