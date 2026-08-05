# Story 3.1: Shared Notification Delivery Function

Status: ready-for-dev

## Story

As a developer building on this platform,
I want one shared `notify()` function that's the only writer of notifications and the only caller of the email sender,
so that every alert kind behaves consistently and nothing bypasses the timing policy.

## Acceptance Criteria

1. Given any call `notify(tripId, memberIds, kind, payload)`, when it executes, then it writes one `notifications` row per recipient in `memberIds`.
2. Given any call to `notify()`, when it executes, then `notify()` is the only code path in the codebase that calls `EmailSender` (AD-9) — no other domain module, Server Action, or scheduled job calls `EmailSender` directly.
3. Given a call to `notify()` for any `kind` value, when it executes, then for v1 every `kind` sends its in-app row and its email synchronously and immediately — no delayed/digest behavior, no per-kind or per-member timing variance.
4. Given `notify()`'s implementation, when `EmailSender` needs to be reached, then it is implemented via the Resend adapter (`lib/adapters/resend`), reached only through `lib/ports/emailSender.ts` — no direct Resend SDK usage anywhere outside `lib/adapters` (AD-1).
5. Given a call to `notify()` where the `EmailSender` call fails or the email bounces, when `notify()` handles the failure, then the `notifications` row is still written regardless of the email delivery outcome, so the recipient always has at least the in-app channel.
6. Given a call to `notify()` where the `EmailSender` call fails, when the failure occurs, then the email failure itself does not roll back or block the in-app write — the in-app write and the email send are not wrapped in a single all-or-nothing transaction with respect to each other.

## Tasks / Subtasks

- [ ] Define the `notifications` table migration (AC: #1, #5)
  - [ ] Add `supabase/migrations/*_create_notifications.sql`: `notifications` table with columns `id` (uuid pk), `trip_id` (uuid fk), `member_id`/`recipient_id` (uuid fk into `trip_members`/`members`), `kind` (text: `nudge` | `price_drop` | `disruption`), `payload` (jsonb), `created_at` (timestamptz default now), `read_at` (nullable timestamptz — needed by Story 3.2's inbox but the column belongs to this table's foundational shape, not a later migration).
  - [ ] Add RLS policy on `notifications` keyed off `trip_members`/recipient identity so a user can only ever select rows where they are the recipient (AD-4) — this is foundational for Story 3.2 but must exist from this table's first migration since RLS-only authorization is a hard invariant, not an opt-in added later.
  - [ ] Note in the migration comment that `notifications` is plain CRUD (insert-only from the app's perspective, update only for `read_at`), not part of the AD-3 append-only event-log family — it does not need a companion `notification_events` table.
- [ ] Define the `EmailSender` port (AC: #2, #4)
  - [ ] Create `lib/ports/emailSender.ts`: interface `EmailSender` with a `send({ to, subject, body, ... })` method returning a discriminated result, e.g. `{ status: 'sent', providerId } | { status: 'failed', reason }` (mirroring the AD-2/AD-8 discriminated-result convention used elsewhere in the codebase, applied here by inference since AD-9 doesn't spell out the exact return shape — flagging this as an inferred detail, not verbatim from epics.md/architecture).
- [ ] Implement the Resend adapter (AC: #4)
  - [ ] Create `lib/adapters/resend/emailSender.ts` implementing `EmailSender` using the `resend` npm SDK — this is the only file in the codebase permitted to `import` the Resend SDK for sending (AD-1). Reuse/share the adapter directory with the `EmailReceiver` implementation that Epic 4 will add later (`lib/adapters/resend/*`), but this story only needs the sender half.
  - [ ] Handle Resend send failures/bounces by returning `{ status: 'failed', reason }` rather than throwing, so the domain layer can apply AC #5/#6 without a try/catch around a vendor exception leaking through the port boundary.
- [ ] Implement the domain `notify()` function (AC: #1, #2, #3, #5, #6)
  - [ ] Create `lib/domain/notification/notify.ts` exporting `notify(tripId: string, memberIds: string[], kind: 'nudge' | 'price_drop' | 'disruption', payload: Record<string, unknown>): Promise<void>` (or a typed result — decide a lightweight return shape since callers in Epic 2/5/6 may want confirmation the call landed).
  - [ ] Implementation writes one `notifications` row per `memberId` in `memberIds` via the Supabase persistence adapter (`lib/adapters/supabase/*`), never a raw SQL string built inside the domain function (domain stays vendor-agnostic per AD-1 — it calls a persistence port/adapter function, not `@supabase/supabase-js` directly).
  - [ ] For each recipient, after (or alongside) the in-app row write, call `EmailSender.send(...)` via `lib/ports/emailSender.ts`. Do not gate the in-app write on the email result: perform the in-app insert first (or in a way that its success is independent of the email call's outcome), then attempt the email send and swallow/log a `failed` result without throwing — satisfies AC #5/#6's "email failure never blocks or rolls back the in-app write."
  - [ ] `notify()` is the single exported entry point for all three kinds in v1 — do not create per-kind wrapper functions that each independently touch `EmailSender` or `notifications`; kind-specific payload shaping happens in the caller (Epic 2/5/6) before calling `notify()`, not inside separate kind-specific notify variants.
- [ ] Wire kind-specific email templates/subject lines (AC: #3)
  - [ ] Add minimal per-`kind` email copy (subject + body) inside `notify()` or a small template helper it calls in `lib/domain/notification/` — kept in the domain layer since it's pure content logic, not vendor-specific formatting (vendor-specific MIME/HTML wrapping stays in the Resend adapter).
- [ ] Unit tests (AC: #1–#6)
  - [ ] Test `notify()` against a fake/mock `EmailSender` port implementation (not the real Resend adapter) verifying: one `notifications` row is written per recipient; `EmailSender.send` is called once per recipient; when the fake returns `{status:'failed'}`, the in-app row is still present and no exception propagates out of `notify()`.
  - [ ] Test that no other module in the codebase (grep-based or lint-rule-based check, since this is v1's first and only caller) imports `lib/ports/emailSender.ts` other than `lib/domain/notification/notify.ts` — consider an ESLint import-boundary rule enforcing AD-1/AD-9's "only caller" constraint mechanically rather than relying on code review alone.

## Dev Notes

- **AD-9** is the primary governing constraint for this entire story: one `notify(tripId, memberIds, kind, payload)` function is the *only* writer of `notifications` and the *only* caller of `EmailSender`. Every `kind` (`nudge`, `price_drop`, `disruption`) sends in-app + email synchronously and immediately in v1 — no delayed/digest email, no per-kind or per-member timing variance. Per-member notification preferences are explicitly Deferred (ARCHITECTURE-SPINE.md Deferred section) — do not build any opt-out/preference gating in this story; if added later it gates the email send inside `notify()` itself, not inside the calling feature.
- **AD-1** governs the port/adapter split: `lib/domain/notification/notify.ts` must never import the `resend` SDK or `@supabase/supabase-js` directly. It only imports `lib/ports/emailSender.ts` (interface) and whatever persistence port/adapter function the rest of the codebase uses for writing rows (align with however Epic 1/8's foundational Supabase adapter pattern is structured — this story does not invent a new persistence pattern, it reuses the established one).
- **AD-4** (RLS-only authorization) applies to the `notifications` table: every read of `notifications` in `app/*` code must rely on the RLS policy keyed off the recipient's identity/`trip_members` — no route re-implements a manual "is this my notification" check. This story's migration must ship the RLS policy even though Story 3.2 is the first consumer of reads, because shipping a table without RLS even briefly is the exact anti-pattern AD-4 exists to prevent.
- No UX-DR is directly implemented by this story — it is a pure backend/domain foundation story with no UI surface of its own (Story 3.2 is the first UI consumer).
- **Testing standard**: unit-test `notify()` against a fake `EmailSender` port implementation, not the live Resend API — this keeps the test suite deterministic and free of real email sends/costs. Do not attempt integration tests against the real Resend sandbox in this story; that's better suited to a manual/staging verification step given there's no separate staging Supabase project (per Deployment & Operations in ARCHITECTURE-SPINE.md).
- **Inferred/general-knowledge note:** epics.md and the architecture spine do not specify the exact shape of `EmailSender.send()`'s parameters or return type, or the exact `notifications` table column list beyond "`notifications` row per recipient." The migration schema and port signature above are reasonable inferences from AD-9's text and general Next.js/Supabase/Resend conventions — flag this as inferred, not verbatim-specified, and reconcile if a later story or architecture update pins down a different shape.

### Project Structure Notes

- Aligns with the Structural Seed: `lib/domain/notification/` (domain), `lib/ports/emailSender.ts` (port), `lib/adapters/resend/` (adapter), `supabase/migrations/*` (schema). No `app/*` route is needed for this story — `notify()` is called by other domain/scheduled-job code, not directly by a user-facing route.
- No conflicts with the architecture spine identified. One structural note: the Structural Seed's `lib/domain/notification/` entry is already named explicitly in ARCHITECTURE-SPINE.md's tree, confirming this is the intended location rather than an invented one.

### References

- [Source: epics.md#Story 3.1: Shared Notification Delivery Function]
- [Source: epics.md#AD-9]
- [Source: epics.md#AD-1]
- [Source: ARCHITECTURE-SPINE.md#AD-9 — One shared notify() function backs every alert channel, with a fixed per-kind timing policy]
- [Source: ARCHITECTURE-SPINE.md#AD-1 — Domain logic never imports a vendor SDK directly]
- [Source: ARCHITECTURE-SPINE.md#AD-4 — Authorization is RLS-only for user-facing code; service-role jobs are a named, scoped exception]
- [Source: ARCHITECTURE-SPINE.md#Structural Seed]
- [Source: ARCHITECTURE-SPINE.md#Capability → Architecture Map — Notifications row]
- [Source: ARCHITECTURE-SPINE.md#Deferred — Per-member notification preferences]

## Dev Agent Record

### Agent Model Used

Not yet implemented

### Debug Log References

None yet

### Completion Notes List

None yet

### File List

None yet
