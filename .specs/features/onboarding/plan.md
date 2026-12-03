# Onboarding

**Approved**: 2026-12-02 - user: "Aprovo o plano"

> Build this with **tlc-implement**. Every criterion becomes a check with a proof; nothing under
> the open questions is settled while building.

## Problem

Every new User of maréOS - `administrator`, `operator` or `inspector` - is created by the internal
Administrator with a password that Administrator chooses (`POST /users`) and lands on "Visão geral"
with nothing in the app that says what each area is for or what the User's Role does there. The
internal Administrator explains the app on a live call, one User at a time. The project is in
construction and runs for demonstrations; no usage is recorded, so the source gives no number.

When this ships, a User opening the app for the first time sees a short dialog of steps that
presents each area of the menu and what that User's Role does in it, sees it once on any device,
and the User's record keeps whether it was completed or skipped.

## Shape

This reuses the `GET /me` the layout already reads on every load, the `IUsersRepository` and
`AuthenticationController` of `identity`, the page header descriptions as step text, the body
scroll lock of the drawers and the backdrop and Esc handling of the app's dialog. The rules that
change an outcome run in the API use case (first exit wins), in the Prisma repository's write call
(one conditional update, L-029) and in a web function that picks the steps for a Role, each in a
layer `npm run test` (api) or `npm test` (web) reaches.

1. app load -> `InternalLayout` (exists) - requests `GET /me`
2. `AuthenticationController` (exists) -> `GetProfileUseCase` (exists) - reads the User through `IUsersRepository.findById` (exists) and answers `user.onboarding` (door 2)
3. `InternalLayout` (exists) - when `user.onboarding` is `null`, opens `OnboardingDialog` (new) on its first step
4. `OnboardingDialog` (new) - shows the steps a step rule (new) picks from `user.role` and `user.organization.isInternal`; on an exit sends `POST /me/onboarding` (door 3) and closes
5. `AuthenticationController` (exists) -> `RecordOnboardingUseCase` (new) -> `IUsersRepository` (exists) - records the outcome only while none is recorded, persists `users.onboardingOutcome` and `users.onboardingEndedAt` (door 1)
6. out: `204`; the next `GET /me` (step 2) answers the recorded outcome and step 3 opens nothing

```mermaid
sequenceDiagram
    participant L as InternalLayout
    participant D as OnboardingDialog
    participant C as AuthenticationController
    participant P as GetProfileUseCase
    participant U as RecordOnboardingUseCase
    participant R as IUsersRepository
    L->>C: 1. GET /me
    C->>P: 2. handle
    P->>R: 2. findById
    C-->>L: 2. user.onboarding = null
    L->>D: 3. open on step 1
    D->>D: 4. steps for role and isInternal
    D->>C: 4. POST /me/onboarding {outcome}
    C->>U: 5. record
    U->>R: 5. set outcome and endedAt where none is set
    C-->>D: 6. 204
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | `CONTEXT.md` gains the term Onboarding; nothing branches on it today |
| stored data | nothing to migrate: both columns are nullable with no default, so every existing User reads as not recorded (AD-131) |
| readers | `GET /me` gains `user.onboarding`; its one reader is the web layout (`MeResponse`), and a response without the field opens nothing, so a web deployed before the API changes nothing |
| tests | `api/test/layout.spec.ts` [C32] fixes the route list: it gains `POST /me/onboarding` |
| authorization | `POST /me/onboarding` is `@Can.Anyone()` (AD-127: every handler declares its check), so the counts of the nestjs-authorization tests grow by one: `layout.spec.ts` authorization C18 to 60 handlers, 20 open to any Role, with `AuthenticationController.onboarding` in its list; `authorization.http.spec.ts` gains the route in its handler table, C7 to 20 read handlers, C9 to 58 guarded, C18 to 60; the three proof lines of `.specs/features/nestjs-authorization/checks.md` follow the renamed tests |

```mermaid
erDiagram
    User ||--o{ Membership : "holds"
    Organization ||--o{ Membership : "has"
    User }o--o| Organization : "is active in"
```

New: two fields on `User`, no entity and no relation. One-way constraints: `onboardingOutcome` is
the enum `OnboardingOutcome` (door 1); `onboardingOutcome` and `onboardingEndedAt` are null
together.

```mermaid
stateDiagram-v2
    [*] --> not_recorded : User created, or existing at release
    not_recorded --> completed : Concluir on the last step
    not_recorded --> skipped : Pular, close button or Esc
    completed --> [*]
    skipped --> [*]
```

## Surface

| Route | In | Out | Status | Who |
| --- | --- | --- | --- | --- |
| `POST /me/onboarding` | `outcome`: `"completed"` or `"skipped"` | empty | `204`; `400` for any other body; `401` without a valid token | any signed-in User, every Role, acting on itself only |
| `GET /me` (changed) | nothing | `user.onboarding`: `null`, or `{ outcome, endedAt }` with `endedAt` in ISO 8601 | `200`; `401` without a valid token | unchanged |

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. the outcome on `users` | `onboardingOutcome OnboardingOutcome?` and `onboardingEndedAt DateTime?` on `User`; `enum OnboardingOutcome { completed skipped @@map("onboarding_outcome") }`; migration `add_user_onboarding` adds both columns and writes no row | a `user_onboardings` table per content key - no second guided content is planned (`.design/onboarding.md`, heavier alternative); localStorage - reappears on every device (AD-129) |
| 2. the `GET /me` field | `user.onboarding: null \| { outcome: "completed" \| "skipped", endedAt: string }` | a boolean `onboardingSeen` - loses whether it was completed or skipped, the success signal of AD-130 |
| 3. the write route | `POST /me/onboarding` with `{ "outcome": "completed" \| "skipped" }`, `204`, on `AuthenticationController` beside `GET /me` | `PATCH /me` - implies a profile edit route that does not exist; the `user` aggregate's `/users` - its controller is guarded for internal Administrators only |
| 4. first exit wins | one conditional update of the session's User where `onboardingOutcome` is null; a call that updates nothing still answers `204` | read then write in the use case - two tabs closing together could both write |

- Nothing else in this change is hard to reverse

## Criteria

### S1: The onboarding opens on a User's first access and its exit is kept (P1)

A User whose outcome is not recorded sees the dialog over the page that loaded, and the first exit
through it is recorded once.

**Acceptance Criteria**

1. WHEN `GET /me` answers for a User whose `onboardingOutcome` is null THEN the API SHALL return `user.onboarding: null`
2. WHEN `GET /me` answers for a User whose outcome is recorded THEN the API SHALL return `user.onboarding` as `{ outcome, endedAt }` with `endedAt` in ISO 8601
   - recorded `skipped` at 2026-12-03T10:00:00Z → `{ "outcome": "skipped", "endedAt": "2026-12-03T10:00:00.000Z" }`
3. WHEN a User with no recorded outcome sends `POST /me/onboarding` with `{ "outcome": "completed" }` THEN the API SHALL answer `204` and that User SHALL read `user.onboarding.outcome: "completed"` with `endedAt` set to the time of the call
4. IF a User whose outcome is already recorded sends `POST /me/onboarding` THEN the API SHALL answer `204` and leave the outcome and `endedAt` unchanged
   - `completed`, then `skipped` → stays `completed` with the first `endedAt`; `skipped`, then `skipped` → stays the first `skipped`
5. IF the body of `POST /me/onboarding` is not `{ "outcome": "completed" }` or `{ "outcome": "skipped" }` THEN the API SHALL answer `400` and record nothing
   - `{}` → `400`; `{ "outcome": "seen" }` → `400`; `{ "outcome": "COMPLETED" }` → `400`
6. IF `POST /me/onboarding` arrives without a valid token THEN the API SHALL answer `401` and record nothing
7. The Prisma users repository SHALL record the outcome with one update of the User's row filtered by its id and by `onboardingOutcome` being null, setting `onboardingOutcome` and `onboardingEndedAt` together
8. WHEN User A sends `POST /me/onboarding` THEN the API SHALL change only User A's row: User B, in the same Organization or another, keeps `user.onboarding: null`
9. WHILE a User's outcome is recorded, WHEN that User switches to another Organization THEN `GET /me` SHALL return the same `user.onboarding`
10. The migration `add_user_onboarding` SHALL add both columns with no default and update no row, so every User that exists before it reads `user.onboarding: null`
11. WHEN the layout receives `GET /me` with `user.onboarding: null` THEN the web SHALL open the dialog named "Apresentação do maréOS" on step 1 over the page that is showing, whatever the route
12. IF `GET /me` carries `user.onboarding` as an object, or carries no `onboarding` field, THEN the web SHALL open no dialog and send no `POST /me/onboarding`
13. WHEN the User uses "Concluir" on the last step THEN the web SHALL send one `POST /me/onboarding` with `{ "outcome": "completed" }` and close the dialog
14. WHEN the User uses "Pular", the close button or Esc on any step THEN the web SHALL send one `POST /me/onboarding` with `{ "outcome": "skipped" }` and close the dialog
15. WHEN the User clicks outside the dialog THEN the web SHALL keep it open on the same step and send no request
16. IF `POST /me/onboarding` fails (no connection or a `5xx`) THEN the web SHALL keep the dialog closed for the rest of that page load and show no error, and the next load of the app SHALL open it again on step 1
17. WHEN the User uses "Próximo" THEN the web SHALL show the next step, and WHEN the User uses "Voltar" THEN the previous one; step 1 shows no "Voltar", the last step shows "Concluir" in place of "Próximo" and no "Pular", and every step shows "Etapa <n> de <total>"
18. WHILE the dialog is open the web SHALL mark it `role="dialog"` and `aria-modal="true"` with the accessible name "Apresentação do maréOS", give the close button the accessible name "Fechar apresentação", move the focus into it, and keep the page behind from scrolling
19. WHILE the window is 375px wide or 1440px wide the dialog SHALL show every control of the step with no horizontal scroll

### S2: The steps say what each Role does (P1)

Every Role sees the same areas; the text of each step says what that Role does there, and the
internal Administrator sees one more step.

**Acceptance Criteria**

20. The web SHALL show the steps, in this order, "Boas-vindas", "Ordens de serviço e Agenda", "Inspeções", "Embarcações e Clientes" and "Equipe técnica", and a sixth, "Organizações", only WHILE `user.role` is `administrator` and `user.organization.isInternal` is true
    - `administrator` of a non-internal Organization → 5 steps; `administrator` of the internal Organization → 6; `operator` of the internal Organization → 5; `inspector` → 5
21. The web SHALL show on each step its title, the icon its area has in the sidebar, and the text of the step table below for the active `user.role`, character for character
22. WHEN step 1 shows THEN the web SHALL replace `<primeiro nome>` with the first name the dashboard greeting uses for `user.name`, `<organização>` with `user.organization.name` and `<papel>` with the Role label of the sidebar profile ("Administrador", "Operador", "Inspetor")
    - "Camila Rocha", "Pescados Atlântico", `inspector` → "Boas-vindas ao maréOS, Camila" and "Você está em Pescados Atlântico como Inspetor. …"
23. `CONTEXT.md` SHALL define Onboarding: the step dialog a User sees by itself while its outcome is not recorded, with the outcomes `completed` and `skipped`

**Step table**

| Step | Title | Text for `administrator` | Text for `operator` | Text for `inspector` |
| --- | --- | --- | --- | --- |
| 1 | Boas-vindas ao maréOS, `<primeiro nome>` | Você está em `<organização>` como `<papel>`. Veja em poucos passos onde fica cada parte do app e o que você faz em cada uma. O dia começa na Visão geral: as ordens em aberto, a agenda da semana e as equipes em campo. | same as `administrator` | same as `administrator` |
| 2 | Ordens de serviço e Agenda | Gerencie os serviços e acompanhe cada embarcação da sua frota. Crie ordens com os serviços a realizar, defina o responsável de cada serviço e acompanhe tudo na Agenda. | Gerencie os serviços e acompanhe cada embarcação da sua frota. Crie ordens com os serviços a realizar e acompanhe cada uma na Agenda. | Gerencie os serviços e acompanhe cada embarcação da sua frota. Consulte as ordens e a Agenda para saber o que está em andamento e o que vem a seguir. |
| 3 | Inspeções | Crie roteiros, atribua ordens e acompanhe as inspeções de campo. Monte os modelos de inspeção e atribua cada um a uma ordem de serviço ou a um dos seus serviços. | Crie roteiros, atribua ordens e acompanhe as inspeções de campo. Consulte os modelos de inspeção e as atribuições de cada ordem. | Crie roteiros, atribua ordens e acompanhe as inspeções de campo. Responda as inspeções atribuídas enquanto a ordem e o serviço estão em andamento e conclua cada uma como aprovada ou reprovada. |
| 4 | Embarcações e Clientes | Gerencie os dados cadastrais da sua frota. Cadastre os clientes e as embarcações de cada um: toda ordem de serviço começa por uma embarcação. | same as `administrator` | Gerencie os dados cadastrais da sua frota. Consulte os clientes, suas embarcações e os dados de contato. |
| 5 | Equipe técnica | Conheça os profissionais e organize as equipes da oficina. Cadastre os profissionais e as equipes que respondem pelos serviços. | Conheça os profissionais e organize as equipes da oficina. Consulte os profissionais e as equipes e veja quem está em serviço. | same as `operator` |
| 6 | Organizações | Consulte as organizações e seus membros. Crie organizações, seus usuários e convites, e troque de organização pelo seletor da barra lateral. | - | - |

The first sentence of steps 2 to 6 is the header description of the page the step presents
(Ordens de serviço, Inspeções, Embarcações, Equipe técnica, Organizações), as those pages write it
today.

## Out of scope

| Excluded | Why |
| --- | --- |
| "Ver apresentação" in the user menu | The next slice of `.design/onboarding.md`, Onboarding replay, planned on its own |
| Forcing a change of the password the internal Administrator chose | A security feature of its own; `/account` is still "Em breve" |
| A first-steps checklist and links from a step to its page | AD-132: the onboarding presents the areas; a link would end the dialog without an outcome |
| Recording the step at which a User skipped | `.design/onboarding.md`, alternatives considered: only if `skipped` turns out frequent |
| Showing the onboarding again after its text changes | Needs a migration that clears both columns, decided when it happens |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Step titles and texts | The step table above | Q "Os textos das etapas do onboarding podem ser estes?" -> user: "Aceito os textos (Recomendado)" | y |
| Controls of the dialog | "Pular" on every step but the last, "Voltar" from step 2, "Próximo", "Concluir" on the last step, the close button, "Etapa <n> de <total>"; no link from a step to its page | Q "Os controles da janela de onboarding podem ser estes...?" -> user: "Assim (Recomendado)" | y |
| A failed save | No error shown; the dialog returns on the next load | Q "Se a gravação do resultado do onboarding falhar... o que ele vê?" -> user: "Nada, volta no próximo acesso (Recomendado)" | y |
| Window widths | 375px and 1440px, the widths of the dashboard captures | Q "Em quais larguras de tela a janela de onboarding precisa funcionar...?" -> user: "375px e 1440px (Recomendado)" | y |
| A response without `onboarding` | Opens nothing | The web (Vercel) and the API (Render) deploy apart; a web first must not show the dialog to everyone | y - technical, not a product choice |
| Where the step text lives | In the web only (AD-132) | The API stores only the outcome | y |

**Open questions:** none - all resolved or logged above.

## Differences from the source

None - the product matches the source

## Sources

- `.design/onboarding.md` - binding - the Onboarding slice: behaviour, contract, data and decisions D1 to D4 (AD-129 to AD-132)
- `.specs/STATE.md` AD-129 to AD-132 - binding - the answers given in the discovery of 2026-12-02
- Page headers in `web/src/package/**/*-list.html`, `inspections-hub.html`, `agenda.html` - binding - the first sentence of steps 2 to 6
- No capture: the mareos source draws no onboarding (AD-132)
