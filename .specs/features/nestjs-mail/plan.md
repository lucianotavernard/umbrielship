# Mail on @nestjs/mail

**Approved**: 2026-11-28 - user: "Aprovo o plano"

> Build this with **tlc-implement**. Every criterion becomes a check with a proof; nothing under
> the open questions is settled while building.

## Problem

The API sends one e-mail, the Invitation's. `EmailInvitationDelivery` builds it with a
hand-written `escapeHtml` and a text part written beside the HTML, and hands it to a hand-written
`EmailSender` contract that `NodemailerEmailSender` implements on `nodemailer` 10
(`createTransport` with `secure: false`). Four things are true today that should not be:

- A slow attempt is abandoned, not stopped. `DeliverInvitationUseCase` races the send against
  5 000 ms with `Promise.race`; after the timeout the SMTP exchange keeps running, and when the
  server accepts the message late, the queue's next attempt sends the invited User a second copy.
- A refusal that can never succeed is retried. Every error counts as a retry, so a
  `550 5.1.1 User unknown`, a `535` for bad credentials or a sender outside the provider's verified
  domain spends all 3 attempts and 15 s of backoff before the Invitation reads `failed`.
- Credentials can cross the network in plaintext. With `secure: false` and no `requireTLS`,
  Nodemailer upgrades with STARTTLS only when the server offers it and otherwise authenticates in
  plaintext, so a server or a path that drops the STARTTLS offer receives `MAIL_PASS`, which in
  production is the Resend API key (`docs/deploy-vercel-supabase.md`, section 3).
- A deploy cuts a send in half. `main.ts` does not enable shutdown hooks, so SIGTERM ends the
  process mid-exchange; BullMQ later runs the stalled job again, which can send a second copy.

NestJS now publishes `@nestjs/mail` (0.0.2, pre-1.0, no dependencies beyond Nest), the sibling of
the `@nestjs/authentication` (AD-124, lucianotavernard/umbrielship#8) and
`@nestjs/authorization` (AD-127, lucianotavernard/umbrielship#9) the API already adopted; the
order agreed in the origin session is authentication, authorization, then this. The source cites
no incident: the evidence is the code above.

When this ships, an invited User gets the same e-mail (the subject, the two paragraphs and the
link) after the same queue attempts. A permanent refusal reads `failed` after one attempt, and
"Reenviar" still queues it again; an attempt past 5 s is cancelled in the SMTP exchange itself;
credentials leave the API only over TLS, except to localhost; a deploy waits for the send in
progress. `nodemailer` and `@types/nodemailer` leave the API.

## Shape

This reuses the BullMQ queue (3 attempts, 5 s then 10 s), `DeliverInvitationUseCase`,
`InvitationDeliveryRecovery`, `ResendInvitationUseCase`, the `InvitationDelivery` port and the
`MAIL_*` settings that `shared.config.ts` validates; it replaces only `EmailSender`,
`NodemailerEmailSender`, the hand-written escaping and the hand-written text part. The rules that
change an outcome run where the Vitest specs reach them: which failure retries, which ends the
delivery and when an attempt is cancelled are decided in `DeliverInvitationUseCase` (its spec runs
a scripted `InvitationDelivery` under fake timers) and in `EmailInvitationDelivery` (its spec runs
the real `Mailer` on `InMemoryMailTransport`); the copy and its escaping run in `InvitationMail`,
reached by that same spec.

1. `POST /invitations`, `POST /invitations/:id/resend` or the boot recovery -> `InvitationDeliveryQueueProducer` (exists) - adds the job `deliver` with the Invitation id as job id, 3 attempts, backoff 5 s then 10 s
2. `InvitationDeliveryQueueConsumer` (exists) - calls `DeliverInvitationUseCase`; throws, so the queue tries again, only on the outcome `retry`
3. `DeliverInvitationUseCase` (exists) - reads the Invitation, its User and its Organization; one 5 000 ms timer aborts the signal it passes to `InvitationDelivery.deliver(input, { signal })` (door 3) and fails the race it keeps; on success records `delivered`; on `InvitationDeliveryRejected` (door 3) records `failed` with the attempt counted and returns `failed`; on any other error records `queued`, or `failed` on the third attempt, as today; logs by ids only
4. `EmailInvitationDelivery` (exists) - calls `Mailer.send(InvitationMail, { to: email, data, signal })`; turns a `MailError` whose `permanent` is `true` into `InvitationDeliveryRejected`, and every failure into an error whose message holds no address
5. `InvitationMail` (door 4) - renders the subject `Convite para <organizationName>` and the two paragraphs with the package's `html` tag, which escapes every value; the text part is derived from the HTML
6. `Mailer` (door 1), registered by `shared/module/mail/mail.module.ts` (exists, door 2) - validates the message, makes one attempt (`retry: false`), stops when the signal aborts
7. `SmtpTransport` (door 2) - one connection per mail to `MAIL_HOST:MAIL_PORT`; STARTTLS required except on a loopback host, TLS from the first byte on port 465, certificates verified, AUTH only when `MAIL_USER` and `MAIL_PASS` are both set; out: the mail, to Mailpit (development and smoke) or to Resend on port 2587 (production)
8. on SIGTERM -> `main.ts` (exists) with `app.enableShutdownHooks()` (door 5) - the BullMQ worker finishes its active job, `MailModule` drains the sends in flight and closes the transport, then the process ends

```mermaid
flowchart TD
    P["1. InvitationDeliveryQueueProducer (exists)<br/>job deliver: 3 attempts, 5 s then 10 s"] --> Q["2. InvitationDeliveryQueueConsumer (exists)"]
    Q --> U["3. DeliverInvitationUseCase (exists)<br/>5 000 ms timer aborts the signal"]
    U -->|"deliver(input, { signal }) (door 3)"| D["4. EmailInvitationDelivery (exists)"]
    D --> M["5. InvitationMail (door 4)<br/>subject and html, text derived"]
    D --> X["6. Mailer (door 1)<br/>MailModule in shared/module/mail (door 2), retry: false"]
    X --> T["7. SmtpTransport (door 2)<br/>STARTTLS required except loopback"]
    T --> S(["7. Mailpit, or Resend on port 2587 (exists)"])
    T -->|"accepted"| OK["3. DeliverInvitationUseCase (exists): records delivered"]
    T -->|"MailError permanent: InvitationDeliveryRejected"| NO["3. DeliverInvitationUseCase (exists): records failed, outcome failed"]
    T -->|"transient error, or the signal aborted"| RE["3. DeliverInvitationUseCase (exists): records queued, or failed on attempt 3; outcome retry"]
    RE -->|"2. throws: the queue tries again"| Q
    K["8. SIGTERM: main.ts (exists) calls app.enableShutdownHooks() (door 5)"] -.->|"worker finishes the job"| Q
    K -.->|"drains, closes the transport"| X
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | `InvitationDelivery.deliver` takes a second argument `{ signal }`, and the contract file adds the error `InvitationDeliveryRejected` (AD-128). Readers: `DeliverInvitationUseCase`, `EmailInvitationDelivery`, `ScriptedInvitationDelivery` in `deliver-invitation.use-case.spec.ts`; `api/test/invitation/fake-invitation-delivery.ts` had no importer and is deleted. `deliveryStatus` keeps its three values (`CONTEXT.md` unchanged); `failed` is now also reached after one attempt, on a permanent refusal |
| shared mail | `shared/module/mail/` keeps `mail.module.ts`, which now configures the package; `contracts/email-sender.ts`, `nodemailer-email-sender.ts`, `__test__/nodemailer-email-sender.spec.ts` and `api/test/mail/fake-email-sender.ts` go, and `index.ts` stops exporting the contract. `api/test/mail/` now holds `boot-mail.ts` (boots the real mail module, with `InMemoryMailTransport` or the real SMTP transport, and shares the Invitation fixtures) and `fake-smtp-server.ts` (a plaintext SMTP server on 127.0.0.1), and `api/test/env.ts` holds the environment `bootHttp` and `bootMail` share, so the fakes `AGENTS.md` lists under `api/test/` and line 43 of the modular-architecture skill stay true |
| stored data | nothing to migrate - the use case writes the existing `deliveryStatus`, `deliveryAttempts` and `lastDeliveryFailureAt` |
| shutdown | `main.ts` enables shutdown hooks, so SIGTERM now runs every module's `onModuleDestroy` and `onApplicationShutdown` (the BullMQ worker, `MailModule`) before the process ends. Readers: the Render deploy and the `kill` in `api-smoke.sh` and `boot-smoke.sh` |
| e-mail copy | subject and HTML stay character for character; `'` in a value is now written `&#39;` (the package escapes `& < > " '`); the text part is derived, so its two sentences are now separated by a blank line instead of a space |
| readers | `GET /organizations/:id/invitations` returns `deliveryStatus` as before; the web's Convites list shows only `status` ("Pendente", "Aceito") and keeps "Reenviar" on every row. Documents: `AGENTS.md` (Stack line), `docs/deploy-vercel-supabase.md` (line 3, section 3 lines 154, 190 and 192, and the references, line 569); `.cursor/skills/modular-architecture/SKILL.md` names no Nodemailer and keeps line 43, since `api/test/mail/` stays. Tests: `api/test/platform.spec.ts`, `api/test/docs.spec.ts`, `api/test/layout.spec.ts`, `email-invitation-delivery.spec.ts`, `deliver-invitation.use-case.spec.ts`, `resend-invitation.use-case.spec.ts`, and the new `invitation.repository.spec.ts`, `invitation.http.spec.ts` and `shared/module/mail/__test__/mail.module.spec.ts`; `api-smoke.sh` gains a SIGTERM step |

```mermaid
erDiagram
    Organization ||--o{ Invitation : "offers"
    User ||--o{ Invitation : "receives"
```

New: nothing - writes only the existing delivery columns of `invitations`. One-way constraints:
none.

```mermaid
stateDiagram-v2
    [*] --> queued : POST /invitations
    queued --> delivered : the SMTP server accepted the mail
    queued --> queued : transient failure or 5 000 ms timeout, attempt 1 or 2
    queued --> failed : transient failure or timeout on attempt 3
    queued --> failed : permanent refusal on any attempt (new)
    queued --> failed : the User or the Organization is gone
    delivered --> queued : Reenviar
    failed --> queued : Reenviar
```

## Surface

None - no route is added and no route's input, output or status changes; the e-mail keeps its
subject, paragraphs and link (S1).

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. New dependency | `"@nestjs/mail": "0.0.2"` (exact, `npm i --save-exact`) in `api/package.json` dependencies; `nodemailer` and `@types/nodemailer` removed | Range `^0.0.2`: for a 0.0.x version it resolves only 0.0.2 too, so it buys nothing and hides the pin that AD-124 and AD-127 state plainly for pre-1.0 packages |
| 2. Module registration | `shared/module/mail/mail.module.ts` imports `MailModule.forRootAsync({ imports: [ConfigModule], inject: [ConfigService], useFactory: (config) => ({ transport: new SmtpTransport({ host: config.get('mail.host'), port: config.get('mail.port'), ...(user && pass ? { auth: { user, pass } } : {}) }), from: config.get('mail.from'), retry: false }) })`, with no `templates`, `pool`, `startTls`, `secure` or `tls`, global as the package's default; `IdentityModule` imports it as it does today | The package's default `retry` (3 attempts, 1 s to 30 s with jitter): times the queue's 3 attempts it sends up to 9 times per round, and its waits outlive the 5 000 ms limit. `pool: true` (user chose one connection per mail). `startTls: 'opportunistic'` on every host: a server that drops the STARTTLS offer would get the mail in plaintext |
| 3. Delivery contract | `abstract deliver(input: InvitationDeliveryInput, options: { signal: AbortSignal }): Promise<void>` and `export class InvitationDeliveryRejected extends Error` in `identity/invitation/contracts/invitation-delivery.contract.ts`; an adapter throws it when sending again cannot succeed, the use case records `failed` on it, and neither the contract nor the use case imports `@nestjs/mail` | Keep `deliver(input)` with the `Promise.race` alone: the SMTP exchange outlives the timeout and can deliver a duplicate (user chose the signal). Let the use case test `error instanceof MailError`: a use case would import the package, which AD-124 keeps out of use cases (user chose to fail permanent refusals at once) |
| 4. Mail class pattern | one `@Injectable()` class `implements Mailable<TData>` per e-mail, beside the adapter that sends it (`identity/invitation/invitation.mail.ts`, `InvitationMail`), listed in its context module's `providers`; `render()` returns `{ subject, html }` built with the `html` tag and no `text`, so the text part is derived; no hand-written escaping | Keep the `EmailSender` contract behind a `MailerEmailSender`: it drops the mail class, so tests cannot find a mail by class, and it keeps a second abstraction over `Mailer`. HTML files with `FileTemplateEngine`: needs `assets` in `nest-cli.json` for a two-paragraph mail (user chose the mail class with inline `html`) |
| 5. Shutdown hooks | `app.enableShutdownHooks();` in `main.ts`, after `NestFactory.create` and before `app.listen` | No hooks: SIGTERM ends a send mid-exchange and BullMQ runs the stalled job again (user chose hooks) |

- Nothing else in this change is hard to reverse: the mail class, the error mapping and the specs
  are code behind these five shapes.

## Criteria

### S1: The invited User gets the same e-mail through @nestjs/mail (P1)

The Invitation e-mail keeps its subject, paragraphs and link, rendered by `InvitationMail` and
sent by `Mailer`.

**Acceptance Criteria**

1. WHEN `EmailInvitationDelivery.deliver()` runs for a pending Invitation THEN the transport SHALL receive exactly one mail rendered by `InvitationMail`, with `to` the User's email, `from` the value of `MAIL_FROM` and the subject `Convite para <organizationName>`
   - Costa Branca, `ana@acme.com` → subject `Convite para Costa Branca`, `to` `ana@acme.com`, `from` `no-reply@mareos.local`; `assertSent({ to: 'ana@acme.com', mail: InvitationMail })` finds it
2. The mail's HTML SHALL hold today's two paragraphs, `<p>Você foi convidado para a organização <organizationName> como <label>.</p>` and `<p>Para aceitar, acesse <a href="<acceptUrl>"><acceptUrl></a></p>`, with the label `Administrador`, `Operador` or `Inspetor` for the Role
   - `operator` → `como Operador`; `administrator` → `como Administrador`; `inspector` → `como Inspetor` (inspector C18); `link('/invitations/accept').searchParams.get('secret')` → `ab12`
3. The mail's text part SHALL be derived from the HTML: the first sentence, a blank line, then `Para aceitar, acesse ` followed by the acceptance URL, with nothing else
   - Costa Branca, `operator`, `WEB_ORIGIN` of the test, secret `ab12` → line 1 is `Você foi convidado para a organização Costa Branca como Operador.`, line 2 is empty, line 3 is `Para aceitar, acesse ` followed by `<WEB_ORIGIN>/invitations/accept?secret=ab12`, and there is no line 4
4. IF the Organization name holds `&`, `<`, `>`, `"` or `'` THEN the HTML SHALL carry them escaped and the text part SHALL carry them as typed
   - `A & <B> "C"` → the HTML holds `A &amp; &lt;B&gt; &quot;C&quot;` and no `<B>`, the text holds `A & <B> "C"`; `D'Ávila` → the HTML holds `D&#39;Ávila`, the text `D'Ávila`
5. WHEN `api/test/smoke/api-smoke.sh` sends an Invitation THEN Mailpit SHALL receive one message whose text holds `secret=<hex>`, `POST /invitations/accept` with that secret SHALL answer 200, and the Invitation sent while Redis is down SHALL arrive after Redis returns
   - the checks "email arrived", "accept" and "recovered invitation email arrived" pass
6. IF `MAIL_FROM` does not hold exactly one address THEN the API SHALL refuse to start, with an error that holds `MailModule: Invalid mail: from`
   - `a@x.test, b@x.test` → refuses to start; `maréOS <no-reply@mareos.local>` → starts; `no-reply@mareos.local` → starts

### S2: A failed attempt ends the way its failure deserves (P1)

A timeout is cancelled, a transient failure is retried by the queue alone, and a permanent refusal
ends the delivery at once.

**Acceptance Criteria**

7. WHILE `Mailer` sends an Invitation it SHALL make exactly one transport call per queue attempt
   - the transport fails once with `MailSmtpError` 451 → `deliver()` rejects after 1 transport call and the transport holds no mail; the next `deliver()` → 1 mail, 2 transport calls in all
8. WHEN an attempt has not settled after 5 000 ms THEN `DeliverInvitationUseCase` SHALL abort the signal it passed to `deliver()`, record the attempt as failed (`queued` with `deliveryAttempts` + 1, or `failed` on the third attempt) and return `retry` (or `failed` on the third)
   - a delivery that never settles: at 4 999 ms the signal is not aborted; at 5 000 ms it is aborted and the outcome is `retry`; a delivery that ignores the signal → still `retry` at 5 000 ms
9. IF the signal is aborted before or during the send THEN `EmailInvitationDelivery.deliver()` SHALL reject, the transport SHALL hold no mail, and `Mailer` SHALL make no second transport call
   - aborted before the call → 0 transport calls, rejects; a transport that waits on the signal, aborted after 10 ms → it sees `signal.aborted === true`, 1 transport call, rejects
10. IF the transport throws a `MailError` whose `permanent` is `true` THEN `EmailInvitationDelivery` SHALL throw `InvitationDeliveryRejected`, and `DeliverInvitationUseCase` SHALL record `deliveryStatus` `failed` with that attempt counted and return `failed`, so the consumer throws nothing and the queue makes no further attempt
    - `MailSmtpError` 550 5.1.1 on attempt 1 → `failed`, `deliveryAttempts` 1; `MailSmtpError` 535 on attempt 2 → `failed`, 2; a permanent `MailConnectionError` (a server without STARTTLS) on attempt 1 → `failed`, 1; `MailSmtpError` 451 on attempt 1 → `queued`, 1, outcome `retry`; a transient `MailConnectionError` on attempt 3 → `failed`, 3; the signal aborted on attempt 1 → `queued`, 1, outcome `retry`
11. WHEN an internal Administrator calls `POST /invitations/:id/resend` for an Invitation whose delivery `failed` after a permanent refusal THEN the API SHALL answer 200 with `deliveryStatus` `queued`, set `deliveryAttempts` to 0 and enqueue it again, as today
12. The use case SHALL log each failed attempt with `organizationId`, `invitationId`, `userId` and a reason that holds neither the User's email nor the Invitation's secret, also when the SMTP server names the recipient
    - `MailRecipientsRejectedError` refusing `ana@acme.com` with 550 5.1.1 → the log line holds `550` and `invitation-1`, and holds neither `ana@acme.com` nor `ab12`; a 5 000 ms timeout → the line holds `invitation-1` and no address
13. The API SHALL import `@nestjs/mail` only from `shared/module/mail/`, `EmailInvitationDelivery`, `InvitationMail` and their specs: `DeliverInvitationUseCase`, `invitation-delivery.contract.ts` and every `*.use-case.ts` and `*.entity.ts` import nothing from it

### S3: The SMTP connection keeps the credentials encrypted (P1)

The transport takes the package's TLS defaults, and authenticates only when both credentials are
set.

**Acceptance Criteria**

14. The API SHALL build, in `shared/module/mail/mail.module.ts`, `SmtpTransport` from `MAIL_HOST` and `MAIL_PORT` with none of `startTls`, `secure`, `tls` or `pool`, so STARTTLS is required on every host that is not loopback, port 465 uses TLS from the first byte, certificates are verified and each mail opens one connection
    - `MAIL_HOST=smtp.resend.com`, `MAIL_PORT=2587` → STARTTLS required; `MAIL_HOST=127.0.0.1` or `localhost` (Mailpit) → STARTTLS when offered, plaintext otherwise, and the smoke e-mail arrives
15. WHERE `MAIL_USER` and `MAIL_PASS` are both set the transport SHALL authenticate with them; IF either is empty THEN it SHALL send without AUTH
    - both set → AUTH as `mailer` with `mailer-password`; only `MAIL_USER` → no AUTH; neither (Mailpit) → no AUTH
16. The API SHALL keep the variables `MAIL_HOST`, `MAIL_PORT`, `MAIL_FROM`, `MAIL_USER` and `MAIL_PASS` with today's validation in `shared.config.ts`, and `api/.env.example` SHALL not change

### S4: A deploy waits for the send in progress (P2)

SIGTERM runs the shutdown hooks before the process ends.

**Acceptance Criteria**

17. The API SHALL call `app.enableShutdownHooks()` in `main.ts`, after `NestFactory.create` and before `app.listen`
18. WHEN the built API gets SIGTERM THEN it SHALL run the shutdown hooks and its process SHALL be gone within 10 s
    - a smoke step sends SIGTERM to the API started with `node dist/main.js` → the process is gone within 10 s

### S5: The package replaces Nodemailer in the repo (P2)

The repo depends on, tests and documents one mail mechanism.

**Acceptance Criteria**

19. The API SHALL declare `"@nestjs/mail": "0.0.2"` exactly in the `dependencies` of `api/package.json` and neither `nodemailer` nor `@types/nodemailer`; no file in `api/src` or `api/test` SHALL import `nodemailer`, and `api/package-lock.json` SHALL hold no `node_modules/nodemailer` entry
20. The API SHALL have no `EmailSender`, `SendEmailParams`, `NodemailerEmailSender`, `FakeEmailSender` or `escapeHtml` of its own: `shared/module/mail/contracts/email-sender.ts`, `shared/module/mail/nodemailer-email-sender.ts`, `shared/module/mail/__test__/nodemailer-email-sender.spec.ts` and `api/test/mail/fake-email-sender.ts` no longer exist, and no file in `api/src` or `api/test` names them
21. The e-mail specs SHALL run the real `Mailer` on `InMemoryMailTransport`, with no `vi.mock` of a mail package, and the tests that prove criteria 1-4 SHALL keep `[C58]` in their names
22. The documents SHALL name `@nestjs/mail` where they name Nodemailer: the Stack line of `AGENTS.md` (and its list of fakes under `api/test/` when `mail/` goes), line 43 of `.cursor/skills/modular-architecture/SKILL.md` when `api/test/mail/` goes, and section 3 of `docs/deploy-vercel-supabase.md` (STARTTLS required except on localhost; TLS from the first byte on 465 and not on 2465; the credential test command run with `@nestjs/mail` instead of `require('nodemailer')`) and its references; `api/test/docs.spec.ts` SHALL check the `AGENTS.md` wording
23. WHEN `npm run lint`, `npm run test` and `npm run build` run in `api/` THEN each SHALL exit 0, and `api/test/smoke/api-smoke.sh` and `api/test/smoke/boot-smoke.sh` SHALL pass against PostgreSQL, Redis and Mailpit in Docker

## Out of scope

| Excluded | Why |
| --- | --- |
| `idempotencyKey` and a fixed `Message-ID` | user chose none: a key from the Invitation id alone would repeat the `Message-ID` on "Reenviar", and one that changes per resend needs a new column and a migration. A duplicate stays possible when the connection drops after the server accepted the message |
| `ResendTransport` over Resend's HTTP API, or a transport chosen by environment | a new provider integration the request does not ask for; production keeps Resend over SMTP on port 2587 |
| `pool: true` | user chose one connection per mail; the queue runs with concurrency 1 |
| Logging or alerting from `MailEvents` and the `nestjs:mail:*` channels | a capability the request does not ask for; the use case's logs stay as they are |
| A preview route (`mailer.render()`) and file templates with `FileTemplateEngine`, with locales | not asked; the one e-mail is written inline |
| `@nestjs/outbox` | the BullMQ queue and the boot recovery already send after the commit |
| A display name in the recipient (`{ name, address }`) | the e-mail goes to the address alone, as today |
| The queue's attempts and backoff, the 5 000 ms limit, the recovery, the `MAIL_*` names | fixed by the source; user chose to keep `MAIL_*` |
| Web changes | no route or field changes; the Convites list shows `status` only |
| Rewriting earlier `.specs/features/*` and `.design/` documents that name Nodemailer or `EmailSender` | they record what was true when written |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| How the e-mail is built | `InvitationMail` (mail class) sent through `Mailer`; HTML inline with the `html` tag; text derived; `EmailSender` and `NodemailerEmailSender` removed | user chose "Mail class + html inline (Recomendado)" | y |
| The 5 000 ms limit | `deliver(input, { signal })`; the use case aborts the signal at 5 000 ms and keeps the race as a guard | user chose "signal pelo contrato (Recomendado)" | y |
| A permanent refusal | `MailError.permanent` becomes `InvitationDeliveryRejected`; the use case records `failed` with no further attempt | user chose "Falhar na hora (Recomendado)" | y |
| `idempotencyKey` | none; a random `Message-ID` on every attempt, as today | user chose "Sem idempotencyKey (Recomendado)" | y |
| Pool and shutdown | no pool; `app.enableShutdownHooks()` in `main.ts` | user chose "Sem pool, com shutdown hooks (Recomendado)" | y |
| Environment variables | keep `MAIL_HOST`, `MAIL_PORT`, `MAIL_FROM`, `MAIL_USER`, `MAIL_PASS` | user chose "Manter MAIL_* (Recomendado)" | y |
| Version | exact `0.0.2` | AD-124 and AD-127 pinned their pre-1.0 packages exactly; for 0.0.x `^0.0.2` installs the same version | n |
| Where `retry: false` sits | in the module options, not on each send | the queue owns the retries of every e-mail this API sends; a new send cannot opt back in by forgetting an option | n |
| One timer | the use case aborts an `AbortController` from the same 5 000 ms timer that fails the race, instead of `AbortSignal.timeout` | one timer, which Vitest fake timers reach as they reach the current `[C55]` timeout spec | n |
| A failure message without the address | the adapter writes the reason from the error's class, then the SMTP code, enhanced code and command of a `MailSmtpError` (`MailRecipientsRejectedError 550 5.1.1 RCPT TO`), the `field` of a `MailMessageError`, and the `message` of a `MailConnectionError` or `MailTimeoutError` with every address replaced by `<address>` (a malformed reply line is quoted into it); never the `message` of a `MailSmtpError` or `MailMessageError` | `MailRecipientsRejectedError.message` lists the refused addresses, and the `[C55]` log rule forbids the email; the-judge F1 on PR #10 found that dropping every `message` left connection failures logged as the bare class name; user: "Corrigir os achados" | y |
| Where `InvitationMail` lives | `identity/invitation/invitation.mail.ts`, in `IdentityModule` `providers` | beside the adapter that sends it; the builder may rename it in the diff | n |
| Spec ids | the `[C58]` tests move to the `EmailInvitationDelivery` spec with their id; the `[C55]` tests stay and gain the new cases | the proofs of earlier features cite them | n |
| `MAIL_FROM` validation | the package checks it at startup; `shared.config.ts` keeps `min(1)` | one validator, and the boot fails either way | n |
| STARTTLS in production | Resend on `smtp.resend.com:2587` offers STARTTLS, so the required default works with today's Render settings | `docs/deploy-vercel-supabase.md` section 3 lists 2587 among Resend's STARTTLS ports; Render itself is checked at go-live | n |

**Open questions:**

1. `blocks go-live` - after the deploy, does an Invitation sent from Render reach `delivered`
   through `smtp.resend.com:2587` with STARTTLS required? The deploy guide says the port was not
   tested on Render itself. If it fails, the log shows a `MailConnectionError` and the Invitation
   reads `failed`; the fix is a setting, not code.

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| "Fica como está: ... o contrato `InvitationDelivery`" | `deliver(input, { signal })` and the error `InvitationDeliveryRejected` in the contract file | y - AD-128 |
| "Fica como está: ... o `DeliverInvitationUseCase` (attempts, `DELIVERY_TIMEOUT_MS = 5_000` via `Promise.race` ...)" | the attempts, the 5 000 ms limit and the race stay; the use case also aborts the signal at 5 000 ms and records `failed` at once on `InvitationDeliveryRejected` | y - AD-128 |

## Sources

- Task from the origin session, 2026-11-28 - binding - replace `nodemailer` with `@nestjs/mail` in the API's e-mail; keep the BullMQ queue, `DeliverInvitationUseCase`, `InvitationDeliveryRecovery` and the `InvitationDelivery` contract; facts about the package; gray areas to ask; lint, test, build and smoke must pass and `nodemailer` and `@types/nodemailer` leave `package.json`
- `nestjs/docs.nestjs.com` `content/application/mail.md`, fetched 2026-11-28 - reference - "Register the mail module", "Write the order confirmation mail" (with "Mails written inline"), "Send after the order commits", "Send in production", "Testing", "Production checklist", "Reference"
- `github.com/nestjs/mail` at tag `0.0.2` (`lib/mailer.service.ts`, `lib/smtp/smtp.transport.ts`, `lib/smtp/smtp-connection.ts`, `lib/interfaces/smtp-transport-options.interface.ts`, `lib/message/text.util.ts`, `lib/message/html.util.ts`, `lib/message/normalize.util.ts`, `lib/message/address.util.ts`, `lib/errors/*.ts`, `lib/mail.module.ts`) - reference - `retry` default and `false`, the signal, `isTransient`, the loopback rule for STARTTLS, credentials refused over plaintext except to loopback, the derived text, the escaper, the `from` check at startup, the addresses in `MailRecipientsRejectedError.message`, `onApplicationShutdown`
- `docs/deploy-vercel-supabase.md` section 3 - reference - production sends through Resend on port 2587 with STARTTLS, set by `MAIL_*` on Render
- `.specs/features/nestjs-authentication/plan.md`, `.specs/features/nestjs-authorization/plan.md`, AD-124, AD-127 - reference - the model this plan follows and the exact pin
