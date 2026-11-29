# Mail on @nestjs/mail verification

**Verdict**: PASS
**Proofs**: `proofs.md` at d03ba5b
**Verifier**: independent sub-agent (author != verifier)

## Checks

| Check | Test | Holds |
| --- | --- | --- |
| C1 | `email-invitation-delivery.spec.ts` `[C58] mail C1 sends one InvitationMail to the User from MAIL_FROM with the subject Convite para the organization` | yes - asserts `mails` length 1, `assertSent({ to, mail: InvitationMail })`, `mail.mail` is `InvitationMail`, `to` `['ana@acme.com']`, `from` `no-reply@mareos.local`, subject `Convite para Costa Branca` |
| C2 | `email-invitation-delivery.spec.ts` `[C58] mail C2 writes the two paragraphs with the Role label and the acceptance link` | yes - all three Roles with their labels, both paragraphs, `link(...).searchParams.get('secret')` is `ab12` |
| C2 | `email-invitation-delivery.spec.ts` `inspector C18 names the inspector Role Inspetor in the email` | yes - `como Inspetor` in the HTML and the text |
| C3 | `email-invitation-delivery.spec.ts` `[C58] mail C3 derives the text part from the HTML in three lines` | yes - `text.split('\n')` equals the three exact lines, so a fourth line or a `URL (URL)` link fails it |
| C4 | `email-invitation-delivery.spec.ts` `[C58] mail C4 escapes the organization name in the HTML and keeps it as typed in the text` | yes - both plan values; HTML escaped and no `<B>`, text as typed |
| C5 | `api-smoke.sh` checks "email arrived", "link carries a 64 hex secret" (read from Mailpit's `.Text`), "accept" (200) and "recovered invitation email arrived" | yes |
| C6 | `mail.module.spec.ts` `mail C6 refuses to start when MAIL_FROM is not exactly one address` | yes - two addresses reject with `MailModule: Invalid mail: from`; both single-address forms boot and deliver (2 messages on the fake SMTP server) |
| C7 | `email-invitation-delivery.spec.ts` `mail C7 makes one transport call per attempt` | yes - with the package's default retry the 451 would be retried inside `deliver()` and `calls` would be 2 after the first call |
| C8 | `deliver-invitation.use-case.spec.ts` `mail C8 aborts the signal of an attempt that has not settled in 5000 ms` | yes - not aborted at 4 999 ms, aborted at 5 000 ms, `retry`/`queued`/1; a delivery that ignores the signal still `retry` at 5 000 ms; third attempt `failed`/3 |
| C9 | `email-invitation-delivery.spec.ts` `mail C9 stops the send when the signal aborts and makes no second call` | yes - before: rejects with the reason, 0 calls, 0 mails; during: rejects with the reason, `sawAborted` true, 1 call |
| C10 | `email-invitation-delivery.spec.ts` `mail C10 throws InvitationDeliveryRejected for a permanent mail error only` | yes - 550 5.1.1, 535 and a permanent `MailConnectionError` are rejections; 451 and a transient `MailConnectionError` are not |
| C10 | `deliver-invitation.use-case.spec.ts` `mail C10 fails the delivery at once on InvitationDeliveryRejected` | yes - rejection on attempt 1 `failed`/1, on attempt 2 `failed`/2; plain error `queued`/1 `retry`, on attempt 3 `failed`/3; abort `queued`/1 `retry` |
| C10 | `invitation.repository.spec.ts` `mail C10 writes the delivery record it is given` | yes - asserts the exact `update` arguments |
| C10 | `invitation-delivery-queue.spec.ts` `[C56] asks the queue for a retry only when the attempt can be tried again` | yes - throws on `retry` only, for all four outcomes |
| C11 | `resend-invitation.use-case.spec.ts` `mail C11 queues again an invitation that failed after a permanent refusal` | yes - `queued`, 0, `null`, enqueued once |
| C11 | `invitation.repository.spec.ts` `mail C11 requeues a failed or delivered delivery with zero attempts` | yes - asserts the conditional `where` (`in: ['delivered', 'failed']`) and the written values, and `false` on count 0 |
| C11 | `invitation.http.spec.ts` `mail C11 answers 200 with deliveryStatus queued when an internal administrator resends a failed invitation` | yes |
| C12 | `email-invitation-delivery.spec.ts` `mail C12 logs a refused recipient by ids without the email or the secret` | yes - through the real adapter and use case: refusal line holds `550` and the id, no email or secret; timeout line holds the id, no address; no logged line holds the email |
| C13 | `layout.spec.ts` `mail C13 imports @nestjs/mail only from the mail module, the Invitation delivery and its mail` | yes (at `d2434f5`) - the importer list now matches `/['"]@nestjs\/mail['"]/` and must equal the three allowed non-spec files; the use cases, entities and contract are checked for any `@nestjs/mail` |
| C14 | `mail.module.spec.ts` `mail C14 takes the package's TLS defaults, plaintext only on a loopback host` | yes (at `d2434f5`) - `127.0.0.1` (plaintext, one session per mail) and `localhost` (one message on the server, which never offers STARTTLS, so a non-loopback reading would reject) deliver; `127.1` gets no `MAIL FROM` and `InvitationDeliveryRejected` |
| C15 | `mail.module.spec.ts` `mail C15 authenticates only when MAIL_USER and MAIL_PASS are both set` | yes - decodes `AUTH PLAIN` to `\0mailer\0mailer-password`; no `AUTH` with only `MAIL_USER` or with neither |
| C16 | `git diff --exit-code 5cdef00 -- api/.env.example api/src/package/shared/module/config/shared.config.ts` | yes |
| C17 | `platform.spec.ts` `mail C17 enables shutdown hooks between NestFactory.create and app.listen` | yes - source order and a single call |
| C18 | `api-smoke.sh` step "SIGTERM ends the API within 10 s" | yes with C17 and C24 - alone it holds only "gone within 10 s" and passes with `app.enableShutdownHooks()` removed (round-1 finding, closed by C24) |
| C24 | `mail.module.spec.ts` `mail C24 lets a send in flight finish before the mail module closes` | yes - 0 mails 20 ms in, 1 mail and `deliver()` resolved when `moduleRef.close()` resolves; a throwaway run with `Mailer.drain` stubbed out saw 0 mails and `deliver()` unresolved at close, so the test fails without the drain |
| C19 | `platform.spec.ts` `mail C19 declares @nestjs/mail 0.0.2 exactly and no nodemailer package or import` | yes - the import regex reads single quotes only, but a `nodemailer` import of any form would fail `npm run build` with no package installed |
| C20 | `layout.spec.ts` `mail C20 keeps no EmailSender, Nodemailer sender, fake sender or escapeHtml of its own` | yes |
| C21 | `layout.spec.ts` `mail C21 runs the e-mail specs on InMemoryMailTransport with no vi.mock of a mail package` | yes |
| C22 | `docs.spec.ts` `mail C22 documents @nestjs/mail in AGENTS.md and the deploy guide` | yes - `expectNone` ignores case, so `Nodemailer` and `nodemailer` both fail it |
| C23 | `cd api && npm run test` | yes |
| C23 | `api-smoke.sh` "smoke: all checks passed" | yes |
| C23 | `boot-smoke.sh` "boot-smoke: all checks passed" | yes |

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| C18 does not prove that SIGTERM runs the shutdown hooks, and no test shows a send in flight finishing on shutdown (the fourth bullet of the plan's Problem and step 8 of its Shape) | Without `app.enableShutdownHooks()`, Node's default SIGTERM handler ends the process at once. Nothing in `api/src`, BullMQ's worker, ioredis or Prisma registers a SIGTERM listener, so the `api-smoke.sh` step "SIGTERM ends the API within 10 s" would also pass on `main.ts` at `5cdef00`. "Runs the shutdown hooks" rests only on C17's `indexOf` over the source. A throwaway probe at HEAD (slow transport, `moduleRef.close()` during `deliver()`) shows the mail landing before close resolves, so the behaviour holds; no test proves it | Add a test to `mail.module.spec.ts`: start a delivery on a transport that settles after about 200 ms, call `moduleRef.close()` (the hooks SIGTERM runs), and assert that the mail is in the transport and the send resolved before `close()` did. Cite it under C18 beside the smoke step | `d2434f5` - C24 (`mail.module.spec.ts` `mail C24 lets a send in flight finish before the mail module closes`), with C17 |
| C13's "only from" half accepts an import of `@nestjs/mail` in double quotes from any file | `layout.spec.ts` keeps the importers with `read(file).includes("'@nestjs/mail'")`, so `from "@nestjs/mail"` in a controller passes. `npm run lint` is oxlint, which does not enforce quote style; Prettier's `singleQuote` applies only on `npm run format` | Match `/['"]@nestjs\/mail['"]/` when listing the importers | `d2434f5` - C13 now lists importers by `/['"]@nestjs\/mail['"]/` |
| AC 14's `localhost` example, which is `MAIL_HOST` in `api/.env.example` (local development against Mailpit), is proven by no check | C14 runs `127.0.0.1` and `127.1`; `api-smoke.sh` and `boot-smoke.sh` export `MAIL_HOST=127.0.0.1`; the Coverage row "AC 14 hosts (2)" drops `localhost`. A throwaway probe at HEAD shows `localhost` delivering in plaintext to the fake server without STARTTLS, so the behaviour holds; no test proves it | In C14, also deliver with `MAIL_HOST=localhost` to the fake SMTP server and assert that the message arrives | `d2434f5` - C14 now delivers with `MAIL_HOST=localhost` and asserts the message arrives |

Own examples run at HEAD as throwaway specs, then deleted. All held:

- The failure classification held for `MailTimeoutError`, `MailMessageError`, a 450 `MailRecipientsRejectedError`, `MailSmtpError` 421, 499, 500 and 554 on DATA, a permanent SMTPUTF8 `MailConnectionError`, a plain `Error` that names the address, and a thrown string. Each one landed on the right side of the line, and no message kept the address.
- Through the real use case, `MailTimeoutError` gave `queued`/`retry` and `MailMessageError` gave `failed` at once.
- In the escaping and the derived text, `A &amp; B`, `<p>X</p>`, `&#39;quoted&#39;`, a 300-character name and `` `${x}` `` were escaped once in the HTML. Each still gave exactly three text lines, with the name as typed.
- The HTML equals today's two paragraphs character for character.
- In the timeout handling, a success at 4 999 ms is never aborted afterwards, and a rejection at 4 999 ms on attempt 2 gives `failed`/2. When a transport answers the abort with a permanent error, the attempt still reads `queued`/`retry`.
- Round 2, at `d03ba5b`: C24's body with `Mailer.drain` stubbed out saw 0 mails and `deliver()` unresolved when `close()` resolved, so C24 fails if the module closes without draining. No new finding.
- Two behaviours outside the criteria came from the package's `htmlToText`. A doubled space in the name collapses in the text. An `acceptUrl` that holds `&` would render as `URL (URL)`, which cannot happen today: the secret is hex and `WEB_ORIGIN` is an origin.
