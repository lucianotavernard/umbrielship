# Onboarding

| | |
|---|---|
| **Status** | confirmed by Luciano Sousa, project owner, 2026-12-02, in the request for this document (committed before discovery) |
| **Ready to plan?** | 2 slices, both clear with defaults taken. Nothing blocks a spec. |
| **Review** | Once the third Organization created after release is in use - Luciano Sousa, project owner |

**How to read.** From Summary to Open is the design the team aligns on. Slices cuts the work: one section per slice, with its rules, its contract and the data that matters. The spec of each feature starts from its slice and details the rest against the code.

## Summary

Today a User created by the internal Administrator signs in and lands on "Visão geral" with nothing that explains the app, so somebody explains maréOS on a live call. This design opens a short step dialog, the onboarding, the first time each User opens the app, presenting the areas of the menu and what the User's Role does in each. It is not a first-steps checklist, it creates no record for the User, and it does not force a password change.

1. The onboarding opens once per User, on any device, until the User leaves it through the dialog.
2. The User's record (`users`) keeps how it ended, `completed` or `skipped`, and that is the only data this adds.
3. The steps are chosen in the web from the active Membership's Role and whether the active Organization is internal; the API knows nothing of their content.
4. "Ver apresentação" in the user menu reopens it at any time and records nothing.

**What is expensive to get wrong:** where the "already seen" mark lives. Kept on the User, it cannot later become per device or per Organization without a migration, and every User who has already seen it would see it again or never.

## Context and problem

**Where the project is.** In active construction. The API runs on Render's free plan for demonstrations, a few Users exist, and nothing in the app records sign-ins or usage.

**Who cannot do this today.** Every new User - `administrator`, `operator` or `inspector` - is created by the internal Administrator (the Administrator of the maréOS Organization, who creates every Organization and User) with a password that Administrator chooses (`POST /users`), and meets the app with no guidance.

**What they do instead.** The internal Administrator explains the app on a live call or demonstration, one User at a time. A recorded video sent with the access would also replace the call, but it lives outside the app; the owner chose guidance inside it.

**What this reuses.** The user menu items that the sidebar's profile and the top bar's avatar share, the app's confirmation dialog (its backdrop and Esc handling, but not its footer of "Cancelar" and "Confirmar", and it has no close button today), and the title and description each page already shows in its header. The user menu comes from two decisions in `.specs/STATE.md`: AD-114 (its items "Conta", "Notificações" and "Sair") and AD-118 (the top bar's avatar opening the same set). It does not reuse how the notifications bell keeps what was seen (see D1).

## How we will know it worked

| What to watch | Target | How to measure |
|---|---|---|
| New Users start without a live explanation | The Users of the next three Organizations created after release start using the app with no explanation call | The project owner notes, for each new Organization, whether its Users needed a call |

**Signs it is going wrong:**

- Most new Users end it as `skipped` (read from `users.onboardingOutcome`): the steps are too long or say the wrong things.
- A new User asks for a call after having `completed` it: the steps do not say what that Role needs.

## Scope

**In**

- The onboarding dialog, opened on a User's first access and ended by "Pular", the close button, Esc or "Concluir".
- One step list per Role, with an extra step for the internal Administrator.
- The outcome kept on the User and returned by `GET /me`.
- "Ver apresentação" in the user menu.
- The term Onboarding in `CONTEXT.md`.

**Out**

| Left out | Why / where it lands |
|---|---|
| Forcing a change of the password the internal Administrator chose | A security feature of its own; `/account` is still "Em breve" |
| A first-steps checklist (first Customer, Vessel, WorkOrder) | The owner chose presenting the areas, not guiding the first records |
| A guided tour pointing at sidebar items | Breaks with the collapsed sidebar (AD-113: the desktop sidebar collapses to its icons) and on phones, where the menu is closed |
| Help inside each page, "what's new" announcements | No second guided content is planned; see the heavier alternative |
| Recording the step at which a User skipped | See [Onboarding](#onboarding), alternatives considered |

**Unchanged** (so nobody hunts): `POST /sessions` and its token, the redirect to `/dashboard` after sign-in, `POST /users`, the Invitation flow, the sidebar items.

## How it works

### Overview

```mermaid
flowchart TD
  A[Sign-in or app opened] --> B[Layout loads GET /me]
  B --> C{user.onboarding}
  C -- null --> D[Onboarding dialog, steps of the active Role]
  C -- recorded --> E[App as today]
  D -- Pular, close button, Esc --> F[POST /me/onboarding skipped]
  D -- Concluir on the last step --> G[POST /me/onboarding completed]
  D -- tab closed or reload before any exit --> B
  F -- 204 --> E
  G -- 204 --> E
  F -- save fails: nothing recorded --> E
  G -- save fails: nothing recorded --> E
  E -- user menu: Ver apresentação --> H[Same dialog, nothing recorded]
  H --> E
```

1. The layout already reads `GET /me` on every load of the app; the response now says whether this User's onboarding was recorded.
2. With nothing recorded, the dialog opens over whatever page is showing, with the steps of the active Role.
3. Leaving it through the dialog records how it ended and closes it. Leaving the page any other way, or a save that fails, records nothing, so it opens again on the next load.
4. From then on it opens only from "Ver apresentação", and that path writes nothing.

### Lifecycle

```mermaid
stateDiagram-v2
  [*] --> not_recorded: User created, or existing at release
  not_recorded --> completed: Concluir
  not_recorded --> skipped: Pular, close button, Esc
  completed --> [*]
  skipped --> [*]
```

Only `not_recorded` opens the dialog by itself. Neither recorded state changes again; reopening from the menu leaves it as it is.

### Data model

| Record | Role | New? | Detail in |
|---|---|---|---|
| `users` | The User, who now carries how the onboarding ended | gains `onboardingOutcome` and `onboardingEndedAt` | [Onboarding](#onboarding) |

### Vocabulary

| Term | Means |
|---|---|
| **Onboarding** | The step dialog that presents the app's areas for the User's Role; on screen "Apresentação do maréOS" |
| **First access** | Any load of the app by a User whose onboarding is not recorded. Not tied to `POST /sessions`: a User whose token survives a reload still sees it |

### Heavier alternative

A table of guided contents per User (`user_onboardings`: User, a content key, outcome, when), so later tours or a new version of this one need no schema change.

- **Why not now:** neither `ROADMAP.md` nor `.specs/STATE.md` plans a second guided content.
- **When it wins:** a second guided content is planned, such as a "what's new" per release or a tour per screen.
- **What this design does not survive:** that second content. It forces the new table and a migration moving the two columns into it. Showing this onboarding again to everyone after its content changes does not need that table: a deliberate migration can clear both columns, as `20261120180000_rename_internal_organization` changes rows. That is the one way a recorded outcome is ever cleared; the app never rewrites it.

## Key decisions

The decisions below are hard to reverse once Users have records; slices cite them by code.

| | Decision | Slices it affects |
|---|---|---|
| D1 | Once per User, kept on the User | Onboarding, Onboarding replay |
| D2 | The first exit through the dialog is recorded, with how it ended | Onboarding, Onboarding replay |
| D3 | Users that exist at release see it once | Onboarding |
| D4 | The content lives in the web and follows the active Role | Onboarding, Onboarding replay |

### D1 — Once per User, kept on the User

**Rule.** Whether a User's onboarding is recorded belongs to the User, not to a device, a browser or a Membership. A User who saw it on a laptop does not see it on a phone, and a User invited to a second Organization does not see it again.

**Consequence.** The record has no `organizationId`: it sits on `users` like `activeOrganizationId`, outside the tenant tables. The other-Organization boundary that `AGENTS.md` asks every use case spec to cover becomes: the route writes only the session's User, and the outcome reads the same whichever Organization is active. A User whose Role differs in another Organization reaches those steps through "Ver apresentação" ([Onboarding replay](#onboarding-replay)).

**Careful.** The notifications bell keeps what a User has seen in the browser (`@mareos:notifications-seen:<userId>` in localStorage). Do not copy it here: it reappears on every new device and after site data is cleared.

### D2 — The first exit through the dialog is recorded, with how it ended

**Rule.** "Concluir" on the last step records `completed`; "Pular", the close button and Esc record `skipped`, on any step. The first record stands: a later write changes neither the outcome nor its time.

**Consequence.** Closing the tab or reloading before any of those records nothing, and so does a save that fails; the dialog opens on the next load. Two tabs open on a first access both show it, and whichever ends first is the one recorded. The outcome is the early signal of [How we will know it worked](#how-we-will-know-it-worked).

**Careful.** The app's confirmation dialog closes on a click outside it. In the onboarding a click outside does nothing, so an accidental click is not recorded as `skipped`. The close button is new: the confirmation dialog has none.

### D3 — Users that exist at release see it once

**Rule.** No backfill: every User that exists when this ships starts with nothing recorded, exactly as a new one.

**Consequence.** The internal Administrator and every demonstration User see it on their next load of the app. Nothing records who signed in before, so there is no way to tell existing Users apart anyway.

**Alternative.** Marking every existing User as `completed` in the migration wins if real customers already use the app when this ships and must not be interrupted.

### D4 — The content lives in the web and follows the active Role

**Rule.** The API stores only whether and how the onboarding ended. The steps and their text are chosen in the web from the active Membership's Role and whether the active Organization is internal, both already in `GET /me`.

**Consequence.** Changing a step's text is a web deploy and touches no record. A User who switches to an Organization with another Role sees that Role's steps the next time the dialog opens.

## Open

Nothing needs a decision before this ships. The defaults each slice took are listed in the slice.

## Slices

| Slice | Delivers | Status |
|---|---|---|
| [Onboarding](#onboarding) | The dialog opens on a User's first access with the steps of the Role, and the User keeps how it ended | clear — 4 defaults taken |
| [Onboarding replay](#onboarding-replay) | "Ver apresentação" in the user menu reopens the dialog without recording anything | clear — 1 default taken |

**Order:** Onboarding → Onboarding replay. Onboarding replay reuses the dialog and its steps, so it starts once the first is built. Between the two releases a User who skipped by accident cannot reopen it; that state may ship.

**Already handled by existing code** (not a task):

- `GET /me` fails → the layout has no User and behaves as today; the dialog opens only from a `GET /me` that answered.
- A User left with no active Organization → the session check answers 401 and the web signs the User out, as today; the dialog never opens.
- An Organization switch reloads the page → a dialog left open without an exit opens again, as any reload (D2).

**Left to the spec** (derivable from the repository, all as `POST /organizations/switch` and `GET /me` do them): the route on the `auth` aggregate's controller beside them, the use case and its spec in `auth/__test__/`, the route list that `api/test/layout.spec.ts` fixes (it gains the new route), the Prisma migration, the Zod body, the web component and its tests. The `user` aggregate's controller is not the place: it is for internal Administrators only.

---

### Onboarding

> **Delivers:** the onboarding dialog on a User's first access, with the steps of the active Role, and the outcome kept on the User.
> **Status:** clear — 4 defaults taken · **Applies:** D1 (Once per User, kept on the User), D2 (The first exit through the dialog is recorded, with how it ended), D3 (Users that exist at release see it once), D4 (The content lives in the web and follows the active Role) · **Depends on:** nothing · **Screens:** the onboarding dialog. The mareos app, the outside design whose captures the web's screens copy (AD-020: the web adopts its look), draws no onboarding: the dialog is built from the app's dialog, palette and icons, and its screenshots are reviewed with the owner as each built screen is (the screen round).

**Behaviour**

| Situation | What happens | Response |
|---|---|---|
| The app loads for a User with nothing recorded | The dialog opens on its first step over the current page, with the steps of the active Role | `GET /me` → `user.onboarding: null` |
| "Concluir" on the last step | The dialog closes; `completed` is recorded | `POST /me/onboarding` → 204 |
| "Pular", the close button or Esc on any step | The dialog closes; `skipped` is recorded | `POST /me/onboarding` → 204 |
| A click outside the dialog | Nothing happens | — |
| The record fails to save (network or server error) | The dialog closes anyway, with no error shown; it opens again on the next load | — |
| A second write for a User already recorded (second tab, retry) | Nothing changes; the first outcome and time stand | 204 |

**Steps.** Every Role sees the same five steps, in the sidebar's order with the Agenda grouped with Ordens de serviço; the text of each step says what that Role does there. The internal Administrator (an `administrator` whose active Organization is internal) also sees a sixth, Organizações. The title and description of each area reuse its page header.

| Step | administrator | operator | inspector |
|---|---|---|---|
| Boas-vindas: the User's name, the Organization, the Role, and "Visão geral" as where the day starts | yes | yes | yes |
| Ordens de serviço e Agenda | Creates WorkOrders with their services and names each Responsável | Creates WorkOrders with their services | Follows the WorkOrders it will inspect |
| Inspeções | Writes InspectionTemplates and assigns them to WorkOrders | Reads templates and assignments | Answers the Inspections of WorkOrders `IN_PROGRESS` |
| Embarcações e Clientes | Registers Customers and their Vessels | Registers Customers and their Vessels | Reads them |
| Equipe técnica | Registers Staff and Teams | Reads them | Reads them |
| Organizações | Only the internal Administrator: creates Organizations, Users and Invitations | — | — |

**Contract**

`GET /me` → `user.onboarding`: `null`, or `{ outcome: "completed" | "skipped", endedAt }` — the web layout.
`POST /me/onboarding` `{ outcome: "completed" | "skipped" }` → 204, empty — the web dialog. Acts on the session's User only, for every Role; a repeated call answers 204 and changes nothing.

**Data**

`users` gains two fields.

| Field or constraint | What it means |
|---|---|
| `users.onboardingOutcome` | `completed` or `skipped`; null means the onboarding is not recorded and the dialog opens by itself |
| `users.onboardingEndedAt` | When the first exit happened; null exactly when the outcome is null, and never rewritten by the app |

**Flow**

```mermaid
sequenceDiagram
  participant W as Web
  participant A as API
  participant DB
  W->>A: POST /me/onboarding {outcome}
  A->>DB: record outcome and endedAt unless the User is already recorded
  alt the User was already recorded
    DB-->>A: nothing updated
    A-->>W: 204, first outcome kept
  else
    DB-->>A: one row updated
    A-->>W: 204
  end
```

**Alternatives considered**

- Keep the mark in localStorage, as the notifications bell does — wins if showing it again on every new device were acceptable; the owner chose once per User (D1).
- Record the step at which a User skipped — wins if `skipped` turns out frequent and the next question is which step loses them.

**Open — defaults taken**

1. Step text. **Default: each area's page header title and description, plus one line per Role as in Steps; the owner approves it in the screen round.** The copy that exists is already approved.
2. Links from a step to its page. **Default: none.** A link would end the dialog midway without a recorded outcome.
3. A failed save. **Default: no error is shown.** The User did nothing wrong, and the dialog simply returns next time.
4. Step count. **Default: five, six for the internal Administrator.** The owner asked for four to six.

---

### Onboarding replay

> **Delivers:** "Ver apresentação" in the user menu, reopening the onboarding with the steps of the active Role.
> **Status:** clear — 1 default taken · **Applies:** D1 (Once per User, kept on the User), D2 (The first exit through the dialog is recorded, with how it ended), D4 (The content lives in the web and follows the active Role) · **Depends on:** Onboarding · **Screens:** the user menu (AD-114), shared by the sidebar's profile and the top bar's avatar (AD-118)

**Behaviour**

| Situation | What happens |
|---|---|
| "Ver apresentação" picked in either user menu | The menu closes (on a phone, its panel too) and the dialog opens on its first step |
| Any exit, "Concluir" included | The dialog closes; nothing is recorded and the stored outcome is unchanged |
| The User switched to an Organization with another Role | The dialog shows the steps of the Role now active |

**Alternatives considered**

- Reopen from a help button in the top bar — wins if Users do not find it in the user menu. AD-025 (the shell built without the mareos help button) left it out.

**Open — defaults taken**

1. Place in the menu. **Default: after "Notificações", before the rule that precedes "Sair", with a help icon.** It sits with the User's own pages.

## References

- `ROADMAP.md` — no second guided content is planned, which keeps the heavier alternative out.
- `.specs/STATE.md` — AD-025 (help button left out), AD-113 (collapsible sidebar), AD-114 and AD-118 (the shared user menu), AD-123 (the maréOS brand).
- `CONTEXT.md` — User, Membership, Role and the internal Organization as this document uses them.
- `docs/deploy-vercel-supabase.md` — the API runs on Render's free plan for demonstrations.
