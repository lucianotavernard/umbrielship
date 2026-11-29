# nestjs-mail proofs

**HEAD**: 7d8e5a4
**Tree**: clean
**Shell**: /bin/sh
**Result**: 38 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `run api / ✓ email-invitation-delivery.spec.ts > [C58] mail C1 sends one InvitationMail to the User from MAIL_F` | pass |
| C2 | `run api / ✓ email-invitation-delivery.spec.ts > [C58] mail C2 writes the two paragraphs with the Role label an` | pass |
| C2 | `run api / ✓ email-invitation-delivery.spec.ts > inspector C18 names the inspector Role Inspetor in the email` | pass |
| C3 | `run api / ✓ email-invitation-delivery.spec.ts > [C58] mail C3 derives the text part from the HTML in three lin` | pass |
| C4 | `run api / ✓ email-invitation-delivery.spec.ts > [C58] mail C4 escapes the organization name in the HTML and ke` | pass |
| C5 | `bash api/test/smoke/api-smoke.sh` | pass |
| C6 | `run api / ✓ mail.module.spec.ts > mail C6 refuses to start when MAIL_FROM is not exactly one address` | pass |
| C7 | `run api / ✓ email-invitation-delivery.spec.ts > mail C7 makes one transport call per attempt` | pass |
| C8 | `run api / ✓ deliver-invitation.use-case.spec.ts > mail C8 aborts the signal of an attempt that has not settled` | pass |
| C9 | `run api / ✓ email-invitation-delivery.spec.ts > mail C9 stops the send when the signal aborts and makes no sec` | pass |
| C10 | `run api / ✓ email-invitation-delivery.spec.ts > mail C10 throws InvitationDeliveryRejected for a permanent mai` | pass |
| C10 | `run api / ✓ deliver-invitation.use-case.spec.ts > mail C10 fails the delivery at once on InvitationDeliveryRej` | pass |
| C10 | `run api / ✓ invitation.repository.spec.ts > mail C10 writes the delivery record it is given` | pass |
| C10 | `run api / ✓ invitation-delivery-queue.spec.ts > asks the queue for a retry only when the attempt can be tried ` | pass |
| C11 | `run api / ✓ resend-invitation.use-case.spec.ts > mail C11 queues again an invitation that failed after a perma` | pass |
| C11 | `run api / ✓ invitation.repository.spec.ts > mail C11 requeues a failed or delivered delivery with zero attempt` | pass |
| C11 | `run api / ✓ invitation.http.spec.ts > mail C11 answers 200 with deliveryStatus queued when an internal adminis` | pass |
| C12 | `run api / ✓ email-invitation-delivery.spec.ts > mail C12 logs a refused recipient by ids without the email or ` | pass |
| C12 | `run api / ✓ deliver-invitation.use-case.spec.ts > mail C12 logs a timed-out attempt by ids without the email o` | pass |
| C13 | `run api / ✓ layout.spec.ts > mail C13 imports @nestjs/mail only from the mail module, the Invitation delivery ` | pass |
| C14 | `run api / ✓ mail.module.spec.ts > mail C14 takes the package's TLS defaults, plaintext only on a loopback host` | pass |
| C15 | `run api / ✓ mail.module.spec.ts > mail C15 authenticates only when MAIL_USER and MAIL_PASS are both set` | pass |
| C16 | `git diff --exit-code 5cdef00 -- api/.env.example api/src/package/shared/module/config/shared.config.ts` | pass |
| C17 | `run api / ✓ platform.spec.ts > mail C17 enables shutdown hooks between NestFactory.create and app.listen` | pass |
| C18 | `bash api/test/smoke/api-smoke.sh` | pass |
| C24 | `run api / ✓ mail.module.spec.ts > mail C24 lets a send in flight finish before the mail module closes` | pass |
| C25 | `run api / ✓ email-invitation-delivery.spec.ts > mail C25 keeps the SMTP server's diagnosis of a connection or ` | pass |
| C25 | `run api / ✓ mail.module.spec.ts > mail C25 keeps a malformed reply's diagnosis without the recipient's address` | pass |
| C19 | `run api / ✓ platform.spec.ts > mail C19 declares @nestjs/mail 0.0.2 exactly and no nodemailer package or impor` | pass |
| C20 | `run api / ✓ layout.spec.ts > mail C20 keeps no EmailSender, Nodemailer sender, fake sender or escapeHtml of it` | pass |
| C21 | `run api / ✓ layout.spec.ts > mail C21 mocks no mail package in any spec` | pass |
| C21 | `run api / ✓ email-invitation-delivery.spec.ts > [C58] mail C1 sends one InvitationMail to the User from MAIL_F` | pass |
| C22 | `run api / ✓ docs.spec.ts > mail C22 documents @nestjs/mail in AGENTS.md and the deploy guide` | pass |
| C23 | `cd api && npm run test` | pass |
| C23 | `bash api/test/smoke/api-smoke.sh` | pass |
| C23 | `bash api/test/smoke/boot-smoke.sh` | pass |
| Build | `cd api && npm run lint` | pass |
| Build | `cd api && npm run build` | pass |

## Output

`Run api` - exit 0

```
 ✓ src/package/workforce/__test__/workforce.policy.spec.ts > WorkforcePolicy > authorization C20 WorkforcePolicy write allows an administrator only 1ms
 ✓ src/package/identity/__test__/identity.policy.spec.ts > IdentityPolicy > authorization C20 IdentityPolicy administerPlatform allows an internal administrator only 2ms
 ✓ src/package/identity/__test__/identity.policy.spec.ts > IdentityPolicy > [C50] administerPlatform lets an internal administrator through 0ms
 ✓ src/package/identity/__test__/identity.policy.spec.ts > IdentityPolicy > [C50] administerPlatform refuses an administrator of a non-internal Organization 0ms
 ✓ src/package/identity/__test__/identity.policy.spec.ts > IdentityPolicy > [C50] administerPlatform refuses an internal operator 0ms
 ✓ src/package/identity/__test__/identity.policy.spec.ts > IdentityPolicy > [C50] administerPlatform refuses a request with no user 0ms
 ✓ src/package/identity/__test__/identity.policy.spec.ts > IdentityPolicy > inspector C13 administerPlatform refuses an internal inspector 0ms

 Test Files  110 passed (110)
      Tests  477 passed (477)
   Start at  21:44:33
   Duration  3.70s (transform 8.63s, setup 0ms, import 43.40s, tests 5.38s, environment 12ms)

[Nest] 2635348  - 28/11/2026, 21:44:34   ERROR [identity] {"operation":"invitation_enqueue_failed","organizationId":"dest","invitationId":"7715d30c-8b66-4a5c-aa28-56c1e2b520b3","message":"redis down"}
[Nest] 2635813  - 28/11/2026, 21:44:36   ERROR [identity] {"operation":"invitation_enqueue_failed","organizationId":"organization","invitationId":"11a5ee86-0d31-4d3e-8ef9-8cd3163b4abb","message":"redis down"}
```

`bash api/test/smoke/api-smoke.sh` - exit 0

```
  ok   accept organization (Org A)
  ok   second accept (409)
  ok   unknown secret (404)
  ok   switch to a member organization (204)
  ok   /me after switch (Org A)
  ok   switch to a stranger organization (404)
redis down, then recovery at boot
  ok   send invitation with Redis down (201)
  ok   recovered invitation email arrived (0)
shutdown
  ok   SIGTERM ends the API within 10 s (0)
postgres down
  ok   GET /customers with PostgreSQL down (500)

smoke: all checks passed
```

`git diff --exit-code 5cdef00 -- api/.env.example api/src/package/shared/module/config/shared.config.ts` - exit 0

```
(no output)
```

`cd api && npm run test` - exit 0

```
> api@0.0.1 test
> vitest run


 RUN  v4.1.12 /home/luciano/workspace/development/apps/umbrielship/.claude/worktrees/nestjs-mail-plan-82003e/api


 Test Files  110 passed (110)
      Tests  477 passed (477)
   Start at  21:44:57
   Duration  3.62s (transform 8.48s, setup 0ms, import 42.86s, tests 5.62s, environment 12ms)

[Nest] 2639447  - 28/11/2026, 21:44:58   ERROR [identity] {"operation":"invitation_enqueue_failed","organizationId":"dest","invitationId":"130ce657-b6b1-4d26-8ea1-af8c392a8910","message":"redis down"}
[Nest] 2639825  - 28/11/2026, 21:45:00   ERROR [identity] {"operation":"invitation_enqueue_failed","organizationId":"organization","invitationId":"65a7b7d0-6778-472f-b80f-1ceacbacd941","message":"redis down"}
```

`bash api/test/smoke/boot-smoke.sh` - exit 0

```
  ok   prod: authorization module loaded (1)
  ok   prod: sign in (201)
  ok   prod: customer (201)
  ok   prod: vessel (201)
  ok   prod: work order (201)
  ok   prod: service (201)
  ok   prod: upload image (201)
  ok   prod: GET /uploads/work-order-service-images/b799d5bb-0e42-4ef7-85c5-c09b9cc4e04f.png (200)
  ok   prod: served bytes (PNG-S3)
npm run start:dev
  ok   dev: /me without token (401)
  ok   dev: GET /uploads/work-order-service-images/b799d5bb-0e42-4ef7-85c5-c09b9cc4e04f.png (200)
  ok   dev: served bytes (PNG-S3)

boot-smoke: all checks passed
```
