# Mail on @nestjs/mail checks

Build: `cd api && npm run lint`; `cd api && npm run build`
Run api: `cd api && npx vitest run --reporter=verbose`
Plan: `.specs/features/nestjs-mail/plan.md`

25 checks in 5 slices · 5 one-way doors · 1 open, of which 0 block (1 blocks go-live)

## Checks

### S1 - The invited User gets the same e-mail through @nestjs/mail

**C1** - `EmailInvitationDelivery.deliver()`, on the real `Mailer` and the real mail module with `InMemoryMailTransport`, hands the transport exactly one mail whose `mail` is `InvitationMail`, `to` is `ana@acme.com`, `from` is the `MAIL_FROM` value `no-reply@mareos.local` and subject is `Convite para Costa Branca`, and `assertSent({ to: 'ana@acme.com', mail: InvitationMail })` finds it (AC 1)
Proof: run api | ✓ email-invitation-delivery.spec.ts > [C58] mail C1 sends one InvitationMail to the User from MAIL_FROM with the subject Convite para the organization

**C2** - The mail's HTML holds `<p>Você foi convidado para a organização Costa Branca como Operador.</p>` and `<p>Para aceitar, acesse <a href="<acceptUrl>"><acceptUrl></a></p>`; `administrator` reads `como Administrador`, `operator` `como Operador`, `inspector` `como Inspetor`; `link('/invitations/accept').searchParams.get('secret')` is `ab12` (AC 2)
Proof: run api | ✓ email-invitation-delivery.spec.ts > [C58] mail C2 writes the two paragraphs with the Role label and the acceptance link
Proof: run api | ✓ email-invitation-delivery.spec.ts > inspector C18 names the inspector Role Inspetor in the email

**C3** - The text part, with no `text` written by `InvitationMail`, is exactly three lines: `Você foi convidado para a organização Costa Branca como Operador.`, an empty line, and `Para aceitar, acesse ` followed by the acceptance URL (AC 3)
Proof: run api | ✓ email-invitation-delivery.spec.ts > [C58] mail C3 derives the text part from the HTML in three lines

**C4** - For the Organization name `A & <B> "C"` the HTML holds `A &amp; &lt;B&gt; &quot;C&quot;` and no `<B>`, and the text holds `A & <B> "C"`; for `D'Ávila` the HTML holds `D&#39;Ávila` and the text `D'Ávila` (AC 4)
Proof: run api | ✓ email-invitation-delivery.spec.ts > [C58] mail C4 escapes the organization name in the HTML and keeps it as typed in the text

**C5** - `api-smoke.sh` against Mailpit: the Invitation e-mail arrives, its text holds `secret=<hex>`, `POST /invitations/accept` with it answers 200, and the Invitation sent while Redis is down arrives after Redis returns ("email arrived", "accept", "recovered invitation email arrived") (AC 5)
Proof: `bash api/test/smoke/api-smoke.sh`

**C6** - Booting the mail module with `MAIL_FROM=a@x.test, b@x.test` fails with an error holding `MailModule: Invalid mail: from`; with `maréOS <no-reply@mareos.local>` and with `no-reply@mareos.local` it boots (AC 6)
Proof: run api | ✓ mail.module.spec.ts > mail C6 refuses to start when MAIL_FROM is not exactly one address

### S2 - A failed attempt ends the way its failure deserves

**C7** - With the transport failing once with `MailSmtpError` 451, `deliver()` rejects after exactly 1 transport call and the transport holds no mail; the next `deliver()` lands 1 mail, 2 transport calls in all (AC 7)
Proof: run api | ✓ email-invitation-delivery.spec.ts > mail C7 makes one transport call per attempt

**C8** - `DeliverInvitationUseCase` passes `deliver()` a signal that is not aborted at 4 999 ms and is aborted at 5 000 ms, records `queued` with `deliveryAttempts` 1 and returns `retry`; a delivery that ignores the signal also ends in `retry` at 5 000 ms; on the third attempt the same timeout records `failed` and returns `failed` (AC 8)
Proof: run api | ✓ deliver-invitation.use-case.spec.ts > mail C8 aborts the signal of an attempt that has not settled in 5000 ms

**C9** - With a signal aborted before the call, `EmailInvitationDelivery.deliver()` rejects after 0 transport calls; with a transport that waits on the signal and an abort once the transport has the mail, the transport sees `signal.aborted === true`, is called once, holds no mail, and `deliver()` rejects (AC 9)
Proof: run api | ✓ email-invitation-delivery.spec.ts > mail C9 stops the send when the signal aborts and makes no second call

**C10** - `EmailInvitationDelivery` throws `InvitationDeliveryRejected` for `MailSmtpError` 550 5.1.1, `MailSmtpError` 535 and a permanent `MailConnectionError`, and not for `MailSmtpError` 451 or a transient `MailConnectionError`; `DeliverInvitationUseCase` records `failed` with `deliveryAttempts` 1 for a rejection on attempt 1 and 2 on attempt 2, returning `failed`; a plain error on attempt 1 records `queued`, 1, `retry`, and on attempt 3 `failed`, 3; an abort on attempt 1 records `queued`, 1, `retry`; the real repository writes the `failed` record it is given; the consumer throws only on `retry` (AC 10)
Proof: run api | ✓ email-invitation-delivery.spec.ts > mail C10 throws InvitationDeliveryRejected for a permanent mail error only
Proof: run api | ✓ deliver-invitation.use-case.spec.ts > mail C10 fails the delivery at once on InvitationDeliveryRejected
Proof: run api | ✓ invitation.repository.spec.ts > mail C10 writes the delivery record it is given
Proof: run api | ✓ invitation-delivery-queue.spec.ts > asks the queue for a retry only when the attempt can be tried again

**C11** - "Reenviar" on an Invitation whose delivery `failed` after a permanent refusal sets `deliveryStatus` `queued` and `deliveryAttempts` 0, enqueues its id once and answers `deliveryStatus` `queued`; the real repository's conditional write accepts `failed` and `delivered` and writes `queued`, 0, `null`; `POST /invitations/:id/resend` from an internal Administrator answers 200 with `deliveryStatus` `queued` (AC 11)
Proof: run api | ✓ resend-invitation.use-case.spec.ts > mail C11 queues again an invitation that failed after a permanent refusal
Proof: run api | ✓ invitation.repository.spec.ts > mail C11 requeues a failed or delivered delivery with zero attempts
Proof: run api | ✓ invitation.http.spec.ts > mail C11 answers 200 with deliveryStatus queued when an internal administrator resends a failed invitation

**C12** - Through the real `EmailInvitationDelivery` and `DeliverInvitationUseCase`, a `MailRecipientsRejectedError` refusing `ana@acme.com` with 550 5.1.1 produces a log line that holds `550` and the Invitation id, and holds neither `ana@acme.com` nor the secret; a 5 000 ms timeout produces a line with the Invitation id and no address (AC 12)
Proof: run api | ✓ email-invitation-delivery.spec.ts > mail C12 logs a refused recipient by ids without the email or the secret
Proof: run api | ✓ deliver-invitation.use-case.spec.ts > mail C12 logs a timed-out attempt by ids without the email or the secret

**C13** - No file in `api/src` imports `@nestjs/mail` except under `shared/module/mail/`, `identity/invitation/email-invitation-delivery.ts`, `identity/invitation/invitation.mail.ts` and specs; `deliver-invitation.use-case.ts`, `invitation-delivery.contract.ts`, every `*.use-case.ts` and every `*.entity.ts` import nothing from it (AC 13)
Proof: run api | ✓ layout.spec.ts > mail C13 imports @nestjs/mail only from the mail module, the Invitation delivery and its mail

### S3 - The SMTP connection keeps the credentials encrypted

**C14** - The mail module builds `SmtpTransport` from `MAIL_HOST` and `MAIL_PORT` with none of `startTls`, `secure`, `tls` or `pool`: a fake SMTP server with no STARTTLS reached as `127.0.0.1` receives the mail in plaintext, the same server reached as `127.1` (not loopback by the package's rule) gets no `MAIL FROM` and the delivery throws `InvitationDeliveryRejected` (AC 14)
Proof: run api | ✓ mail.module.spec.ts > mail C14 takes the package's TLS defaults, plaintext only on a loopback host

**C15** - Against the fake SMTP server on `127.0.0.1`, with `MAIL_USER=mailer` and `MAIL_PASS=mailer-password` the transport sends `AUTH` with those credentials; with only `MAIL_USER`, and with neither, it sends no `AUTH` (AC 15)
Proof: run api | ✓ mail.module.spec.ts > mail C15 authenticates only when MAIL_USER and MAIL_PASS are both set

**C16** - `api/.env.example` and `api/src/package/shared/module/config/shared.config.ts` are unchanged from `5cdef00` (AC 16)
Proof: `git diff --exit-code 5cdef00 -- api/.env.example api/src/package/shared/module/config/shared.config.ts`

### S4 - A deploy waits for the send in progress

**C17** - `main.ts` calls `app.enableShutdownHooks()` after `NestFactory.create` and before `app.listen` (AC 17)
Proof: run api | ✓ platform.spec.ts > mail C17 enables shutdown hooks between NestFactory.create and app.listen

**C18** - `api-smoke.sh` sends SIGTERM to the API started with `node dist/main.js`, and the process is gone within 10 s (AC 18)
Proof: `bash api/test/smoke/api-smoke.sh`

**C24** - With a transport that holds the mail until it is released, closing the mail module (what SIGTERM runs once C17 enables the hooks) while `deliver()` is sending stays pending: after the transport has the mail and the event loop turns, `close()` has not resolved and the transport holds 0 mails; after the release, `close()` resolves with 1 mail and `deliver()` resolved (AC 18)
Proof: run api | ✓ mail.module.spec.ts > mail C24 lets a send in flight finish before the mail module closes

**C25** - The failure reason keeps the SMTP server's diagnosis of a connection or timeout failure and only codes otherwise: `MailConnectionError` `SMTP connection to 127.0.0.1:1 failed: ECONNREFUSED` gives a reason holding `MailConnectionError`, `127.0.0.1:1` and `ECONNREFUSED`; the STARTTLS refusal holds `doesn't offer STARTTLS`; `MailTimeoutError('greeting', 30000)` holds `MailTimeoutError` and `greeting`; `MailMessageError('to', ...)` naming `ana@acme.com` gives exactly `MailMessageError to`; a `MailRecipientsRejectedError` 550 for `ana@acme.com` gives exactly `MailRecipientsRejectedError 550 RCPT TO`; a malformed reply line quoting `<ana@acme.com>`, `ANA@ACME.COM` or another address keeps `malformed reply line` and shows `<address>` in place of every address, also through the real `SmtpTransport` against a server that answers RCPT TO with `550:5.1.1 <ana@acme.com>: Recipient address rejected` (AC 12; the-judge F1 on PR #10)
Proof: run api | ✓ email-invitation-delivery.spec.ts > mail C25 keeps the SMTP server's diagnosis of a connection or timeout failure and no address
Proof: run api | ✓ mail.module.spec.ts > mail C25 keeps a malformed reply's diagnosis without the recipient's address

### S5 - The package replaces Nodemailer in the repo

**C19** - `api/package.json` declares `"@nestjs/mail": "0.0.2"` in `dependencies` and neither `nodemailer` nor `@types/nodemailer`; no file in `api/src` or `api/test` imports `nodemailer`; `api/package-lock.json` has no `node_modules/nodemailer` entry (AC 19)
Proof: run api | ✓ platform.spec.ts > mail C19 declares @nestjs/mail 0.0.2 exactly and no nodemailer package or import

**C20** - `shared/module/mail/contracts/email-sender.ts`, `shared/module/mail/nodemailer-email-sender.ts`, `shared/module/mail/__test__/nodemailer-email-sender.spec.ts` and `api/test/mail/fake-email-sender.ts` do not exist, and no file in `api/src` or `api/test` names `EmailSender`, `SendEmailParams`, `NodemailerEmailSender`, `FakeEmailSender` or `escapeHtml` (AC 20)
Proof: run api | ✓ layout.spec.ts > mail C20 keeps no EmailSender, Nodemailer sender, fake sender or escapeHtml of its own

**C21** - No spec in `api/src` or `api/test` calls `vi.mock` on `nodemailer` or `@nestjs/mail`; `email-invitation-delivery.spec.ts` runs the real `Mailer` on `InMemoryMailTransport` (C1's test, through `bootMail`); the tests of C1-C4 carry `[C58]` in their names (their proof lines) (AC 21)
Proof: run api | ✓ layout.spec.ts > mail C21 mocks no mail package in any spec
Proof: run api | ✓ email-invitation-delivery.spec.ts > [C58] mail C1 sends one InvitationMail to the User from MAIL_FROM with the subject Convite para the organization

**C22** - `AGENTS.md` names `@nestjs/mail` and not Nodemailer in its Stack line; `.cursor/skills/modular-architecture/SKILL.md` names no Nodemailer; `docs/deploy-vercel-supabase.md` section 3 names `@nestjs/mail`, says STARTTLS is required except on localhost and that port 465 uses TLS from the first byte and 2465 does not, and holds no `require('nodemailer')` (AC 22)
Proof: run api | ✓ docs.spec.ts > mail C22 documents @nestjs/mail in AGENTS.md and the deploy guide

**C23** - `npm run test` exits 0 in `api/`, and `api-smoke.sh` and `boot-smoke.sh` pass against PostgreSQL, Redis and Mailpit in Docker; `npm run lint` and `npm run build` are the `Build:` line (AC 23)
Proof: `cd api && npm run test`
Proof: `bash api/test/smoke/api-smoke.sh`
Proof: `bash api/test/smoke/boot-smoke.sh`

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| Landing doors (5) | 1 dependency C19 · 2 module registration C6, C7, C14, C15 · 3 delivery contract C8, C9, C10, C13 · 4 mail class C1, C2, C3, C4, C21 · 5 shutdown hooks C17, C18, C24 | - |
| Roles and their labels (3) | `administrator` C2 · `operator` C2 · `inspector` C2 | - |
| AC 4 examples (2) | `A & <B> "C"` C4 · `D'Ávila` C4 | - |
| AC 6 examples (3) | two addresses C6 · `maréOS <no-reply@mareos.local>` C6 · `no-reply@mareos.local` C6 | - |
| AC 8 examples (3) | 4 999 ms not aborted C8 · 5 000 ms aborted, `retry` C8 · delivery that ignores the signal C8 | - |
| AC 9 examples (2) | aborted before C9 · aborted after 10 ms C9 | - |
| AC 10 failure classes (6) | 550 5.1.1 C10 · 535 C10 · permanent `MailConnectionError` C10 · 451 C10 · transient `MailConnectionError` on attempt 3 C10 · abort on attempt 1 C10 | - |
| AC 12 examples (2) | refused recipient C12 · timeout C12 | - |
| failure reasons by error class (6) | connection refused C25 · no STARTTLS C25 · malformed reply naming an address C25 · timeout C25 · invalid message C25 · refused recipient C12, C25 | - |
| AC 14 hosts (3) | loopback `127.0.0.1` C14, C5 · loopback `localhost` (the `MAIL_HOST` of `api/.env.example`) C14 · non-loopback `127.1` C14 | - |
| AC 15 credentials (3) | both C15 · only `MAIL_USER` C15 · neither C15 | - |
| `deliveryStatus` transitions of the plan (7) | queued→delivered C23 (unchanged, `deliver-invitation.use-case.spec.ts` `records the invitation delivered with the attempts it took`) · queued→queued C10 · queued→failed on attempt 3 C8, C10 · queued→failed permanent C10 · queued→failed gone C23 (unchanged, `deliver-invitation.use-case.spec.ts` `fails the delivery when the user or the organization is gone`) · delivered→queued C11 · failed→queued C11 | - |
| startup config: the mail module (2 assemblies) | `AppModule` through `node dist/main.js` C5, C18, C23 · spec harness through the same `shared/module/mail/mail.module.ts` C1-C4, C6, C7, C9, C12, C14, C15 | - |
| removed files (4) | `email-sender.ts` C20 · `nodemailer-email-sender.ts` C20 · its spec C20 · `fake-email-sender.ts` C20 | - |
| readers in `Changes underneath` (11) | `DeliverInvitationUseCase` C8, C10 · `EmailInvitationDelivery` C1-C4, C7, C9, C10 · `fake-invitation-delivery.ts` (deleted, unused) C23 · `ScriptedInvitationDelivery` C8, C10 · `shared/module/mail/index.ts` C20 · `main.ts` C17, C24 · `api-smoke.sh` / `boot-smoke.sh` `kill` C18, C23 · `AGENTS.md` C22 · modular-architecture skill C22 · deploy guide C22 · `platform.spec.ts` / `docs.spec.ts` C19, C22 | - |

## Swept

- validation: C4 (escaping), C6 (`MAIL_FROM`); the recipient is the User's stored email, validated when the User was created
- failure modes: C8 (timeout aborts), C9 (abort stops the send), C10 (permanent against transient), C24 (a send in flight finishes on shutdown)
- idempotency: existing - the job id is the Invitation id (`invitation-delivery-queue.spec.ts` `names each job by its invitation so a second add is ignored`); no `idempotencyKey` (plan, Out of scope)
- authorization: existing - `POST /invitations/:id/resend` stays behind `IdentityPolicy.administerPlatform` (`authorization C8`); no route changes
- concurrency: existing - the consumer runs with concurrency 1 and `requeueDelivery` is one conditional write (`resend-invitation.use-case.spec.ts` `throws ConflictDomainException for an accepted Invitation and for one already queued`); C7 keeps one SMTP call per attempt, so the mailer adds no parallel send
- data lifecycle: C10, C11 (a failed delivery is queued again with 0 attempts)
- dependency failure: C10 (SMTP refusal), C8 (slow SMTP), C14 (a server without STARTTLS)
- state transitions: C8, C10, C11 and the Coverage row of the seven transitions
- observability: C12 (logs by ids, no address), C25 (the SMTP server's diagnosis stays in the reason); `MailEvents` logging is out of scope in the plan

## Handoff

- **Settled mid-build:** after the PR, the-judge reviewed PR #10 (findings F1-F10); user: "Corrigir os achados". F1 became C25, F2-F9 and the overflow nit changed tests, helpers, docs and the use case; F10 (Organization names with a line break) stays out of this PR
- **Dispatched:** Verifier at `6360a76` (no screens sub-agent: no criterion cites a capture) - returned FAIL, 3 findings: C18's smoke step would pass without the shutdown hooks (C24 appended), C13 missed a double-quoted import, AC 14's `localhost` example had no proof; all three closed in `d2434f5`; resumed at `d03ba5b` to judge C24 and the tightened C13 and C14 tests (round 2, the last) - returned PASS, no new finding; resumed at `347d114` after the-judge fixes to judge C25 and the changed tests of C9, C12, C21 and C24 - returned FAIL, 1 finding: a malformed reply line quoted the recipient into the C25 reason; closed in the commit after `347d114`
- **Boundary:** C1-C23 built at `6360a76`; `proofs.md` 33 pass, 0 fail there; C13 and C14 tightened and C24 appended at `d2434f5`
- **Abandoned:** none
- **Notes (build):** `api/test/mail/` now holds `boot-mail.ts`, which boots the application's `shared/module/mail/mail.module.ts` with `EmailInvitationDelivery` and `InvitationMail` (with `InMemoryMailTransport` through `overrideProvider(MailTransport)`, or the real `SmtpTransport`), and `fake-smtp-server.ts`, a plaintext SMTP server on 127.0.0.1 that offers AUTH PLAIN and never STARTTLS; C14 reaches it as `127.1`, which the package's loopback rule does not match, to show STARTTLS required. `InvitationMail`'s `html` carries `// prettier-ignore`: Prettier formats `html` tagged templates as HTML and reflowed the paragraphs, which changed the copy. `deliveryError` in `email-invitation-delivery.ts` builds every message from the error's name, code, enhanced code, command and phase, never from `message`, and passes the caller's own abort reason back unchanged. Mutations run before the first commit, each killed by its check's test: `startTls: 'opportunistic'` (C14), AUTH with only `MAIL_USER` (C15), `retry: false` removed (C7), the reason taken from `error.message` (C12), `permanent` inverted (C10), the use case ignoring `InvitationDeliveryRejected` (C10), the timer no longer aborting the signal (C8), one Role label for every Role (C2). The deploy guide's credential test command was run against a local plaintext SMTP server with the host and port changed and printed `enviado <id>`
- **Notes (the-judge fixes):** the tests of C9, C12, C13, C21 and C24 changed after the Verifier's round 2, at the-judge's request (F2, F3, F7): C9 and C24 wait on the transport's `entered` promise instead of a sleep, C24 holds the send until `release()`, C12's timeout example moved to the use-case spec, C13 and C21 lost their redundant and source-text assertions (`layout.spec.ts` 1018 to 984 lines). C1-C4 proof lines carry `[C58]` again, which proves AC 21's naming. `api/test/env.ts` holds the environment `bootHttp` and `bootMail` share. `proofs.md` reruns at the new `HEAD`; no third Verifier round
- **Notes:** commits follow the identity and trailer of the previous features (`luciano tavernard <lucianotavernard@gmail.com>` passed per commit with `git -c`, `Co-Authored-By: Claude Opus 5.5`), since git has no identity configured in this worktree
