# nestjs-mail proofs

**HEAD**: 0f95ac4
**Tree**: clean
**Shell**: /bin/sh
**Result**: 34 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `run api / ✓ email-invitation-delivery.spec.ts > mail C1 sends one InvitationMail to the User from MAIL_FROM wi` | pass |
| C2 | `run api / ✓ email-invitation-delivery.spec.ts > mail C2 writes the two paragraphs with the Role label and the ` | pass |
| C2 | `run api / ✓ email-invitation-delivery.spec.ts > inspector C18 names the inspector Role Inspetor in the email` | pass |
| C3 | `run api / ✓ email-invitation-delivery.spec.ts > mail C3 derives the text part from the HTML in three lines` | pass |
| C4 | `run api / ✓ email-invitation-delivery.spec.ts > mail C4 escapes the organization name in the HTML and keeps it` | pass |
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
| C13 | `run api / ✓ layout.spec.ts > mail C13 imports @nestjs/mail only from the mail module, the Invitation delivery ` | pass |
| C14 | `run api / ✓ mail.module.spec.ts > mail C14 takes the package's TLS defaults, plaintext only on a loopback host` | pass |
| C15 | `run api / ✓ mail.module.spec.ts > mail C15 authenticates only when MAIL_USER and MAIL_PASS are both set` | pass |
| C16 | `git diff --exit-code 5cdef00 -- api/.env.example api/src/package/shared/module/config/shared.config.ts` | pass |
| C17 | `run api / ✓ platform.spec.ts > mail C17 enables shutdown hooks between NestFactory.create and app.listen` | pass |
| C18 | `bash api/test/smoke/api-smoke.sh` | pass |
| C24 | `run api / ✓ mail.module.spec.ts > mail C24 lets a send in flight finish before the mail module closes` | pass |
| C19 | `run api / ✓ platform.spec.ts > mail C19 declares @nestjs/mail 0.0.2 exactly and no nodemailer package or impor` | pass |
| C20 | `run api / ✓ layout.spec.ts > mail C20 keeps no EmailSender, Nodemailer sender, fake sender or escapeHtml of it` | pass |
| C21 | `run api / ✓ layout.spec.ts > mail C21 runs the e-mail specs on InMemoryMailTransport with no vi.mock of a mail` | pass |
| C22 | `run api / ✓ docs.spec.ts > mail C22 documents @nestjs/mail in AGENTS.md and the deploy guide` | pass |
| C23 | `cd api && npm run test` | pass |
| C23 | `bash api/test/smoke/api-smoke.sh` | pass |
| C23 | `bash api/test/smoke/boot-smoke.sh` | pass |
| Build | `cd api && npm run lint` | pass |
| Build | `cd api && npm run build` | pass |

## Output

`Run api` - exit 0

```
 ✓ src/package/identity/auth/__test__/authenticate-user.use-case.spec.ts > AuthenticateUserUseCase > [C15] returns an access token encrypted from { sub: user id } 0ms
 ✓ src/package/work-order/__test__/work-order.facade.spec.ts > WorkOrderFacade > organization-list C9 has no records for an Organization with no WorkOrder and no template 2ms
 ✓ src/package/work-order/__test__/work-order.facade.spec.ts > WorkOrderFacade > organization-list C9 has records for a WorkOrder or an inspection template of the Organization 0ms
 ✓ src/package/identity/invitation/__test__/invitation.repository.spec.ts > PrismaInvitationsRepository > mail C10 writes the delivery record it is given 2ms
 ✓ src/package/identity/invitation/__test__/invitation.repository.spec.ts > PrismaInvitationsRepository > mail C11 requeues a failed or delivered delivery with zero attempts 0ms
 ✓ src/package/customer/__test__/customer.policy.spec.ts > CustomerPolicy > authorization C20 CustomerPolicy write allows an administrator and an operator only 1ms
 ✓ src/package/workforce/__test__/workforce.policy.spec.ts > WorkforcePolicy > authorization C20 WorkforcePolicy write allows an administrator only 1ms

 Test Files  110 passed (110)
      Tests  474 passed (474)
   Start at  21:03:00
   Duration  3.45s (transform 8.10s, setup 0ms, import 40.51s, tests 5.41s, environment 13ms)

[Nest] 2528329  - 28/11/2026, 21:03:02   ERROR [identity] {"operation":"invitation_enqueue_failed","organizationId":"dest","invitationId":"973a324a-6933-4039-b6b6-c1fc7821e496","message":"redis down"}
[Nest] 2528453  - 28/11/2026, 21:03:02   ERROR [identity] {"operation":"invitation_enqueue_failed","organizationId":"organization","invitationId":"f4e6f41d-4949-4bef-bfae-639d44effe21","message":"redis down"}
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
      Tests  474 passed (474)
   Start at  21:03:23
   Duration  3.49s (transform 7.97s, setup 0ms, import 40.72s, tests 5.38s, environment 11ms)

[Nest] 2531325  - 28/11/2026, 21:03:24   ERROR [identity] {"operation":"invitation_enqueue_failed","organizationId":"dest","invitationId":"3f4d9415-5843-41fe-b91a-fa9527851b96","message":"redis down"}
[Nest] 2531585  - 28/11/2026, 21:03:25   ERROR [identity] {"operation":"invitation_enqueue_failed","organizationId":"organization","invitationId":"a4b893a1-2511-437a-8b58-e7678eb9af7b","message":"redis down"}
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
  ok   prod: GET /uploads/work-order-service-images/4bfe01af-a055-47ff-ad6d-c39ab7e53276.png (200)
  ok   prod: served bytes (PNG-S3)
npm run start:dev
  ok   dev: /me without token (401)
  ok   dev: GET /uploads/work-order-service-images/4bfe01af-a055-47ff-ad6d-c39ab7e53276.png (200)
  ok   dev: served bytes (PNG-S3)

boot-smoke: all checks passed
```
