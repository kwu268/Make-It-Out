# Story 4.3: Forwarded Email Confirmation Parsing

Status: ready-for-dev

## Story

As a user,
I want to forward a confirmation email to my Trip's own address and have it parsed the same way,
so that I don't have to screenshot or retype it either.

## Acceptance Criteria

1. Given a Trip, when it's created, then it's assigned a unique Resend inbound address (e.g. `trip-{tripId}@inbound.tripcommand.app`) (AD-11).
2. Given an inbound `email.received` webhook, when it arrives at `app/api/webhooks/resend-inbound`, then the handler verifies the Resend signature before doing anything else and rejects unverified requests.
3. Given a verified webhook, when it is processed, then the handler routes by the `to` field to the matching Trip, then calls Resend's receiving-fetch API to retrieve the actual body/attachments before parsing (AD-11) — no OAuth grant or standing mailbox connection exists at any point.
4. Given the retrieved email body/attachments, when they are parsed, then parsing/review/fallback behavior mirrors Story 4.2 exactly (structured fields, review-before-booked, `parse_failed` fallback to typed entry) (FR-13).
5. Given the inbound-email mechanism as a whole, when a Confirmation is captured this way, then parsing is triggered only by this user-initiated forward — no standing inbox connection exists.

## Tasks / Subtasks

- [ ] Inbound address assignment (AC: #1)
  - [ ] `lib/domain/confirmation/getInboundAddress.ts`: a pure function deriving the Trip's inbound address deterministically from its existing `trip_id` UUID (e.g. `trip-${tripId}@inbound.tripcommand.app`) — since `trip_id` is already guaranteed unique, this story does **not** add a stored column or modify Epic 1's `createTrip` domain function; the address always exists implicitly the moment a Trip exists, satisfying AC #1 without a cross-epic write dependency. Flag this design choice for the implementing dev agent/architect to confirm, since epics.md states the address is "assigned... when created" without specifying storage vs. derivation — derivation is the lower-risk reading given AD-6/AD-11 don't require a stored column and it avoids touching Story 1.1's trip-creation code, which another parallel work stream owns.
  - [ ] Surface the derived address to the user somewhere on the Tracker/Trip settings screen (e.g. "Forward confirmations to trip-abc123@inbound.tripcommand.app") so they know where to send email — no dedicated screen is specified in epics.md; place it on `app/trips/[tripId]/tracker/` alongside the typed/screenshot entry options from Stories 4.1/4.2.
  - [ ] Resend inbound-routing configuration (domain-level, not per-Trip): a single inbound domain (`inbound.tripcommand.app`) with a wildcard/catch-all route to `app/api/webhooks/resend-inbound` — Resend routes all `trip-*@inbound.tripcommand.app` traffic to the one webhook, which then resolves the specific Trip from the `to` field per AC #3.
- [ ] Ports and adapters: EmailReceiver (AC: #2, #3)
  - [ ] `lib/ports/emailReceiver.ts`: define an `EmailReceiver` interface with `verifySignature(rawBody, headers): boolean` and `fetchMessage(messageId): Promise<{ status: 'ok', body, attachments } | { status: 'unavailable', reason }>` (mirroring AD-2's discriminated-result convention for the fetch call) — per the Structural Seed's `lib/ports/emailReceiver.ts`.
  - [ ] `lib/adapters/resend/emailReceiver.ts`: implements `EmailReceiver` using the Resend inbound-email signature-verification and receiving-fetch APIs — the Resend SDK is imported only here, never in `lib/domain/*` or `app/*` (AD-1), matching the Architecture Spine's `adapters/resend.ts (EmailSender **and** EmailReceiver)` pairing.
  - [ ] General-knowledge note: Resend's inbound webhook signature scheme (commonly svix-based headers: `svix-id`, `svix-timestamp`, `svix-signature`) is not specified in epics.md/ARCHITECTURE-SPINE.md beyond "verifies the Resend webhook signature" — implement per Resend's current documented verification method at build time rather than assuming a specific library; flag as general knowledge, not a documented product decision.
- [ ] Webhook route handler (AC: #2, #3)
  - [ ] `app/api/webhooks/resend-inbound/route.ts`: Route Handler that (a) calls `EmailReceiver.verifySignature()` on the raw request first, rejecting with a 401/400 immediately on failure before touching the payload further; (b) reads the `to` field from the (metadata-only) webhook payload and resolves the matching Trip by parsing the `trip-{tripId}` local part; (c) calls `EmailReceiver.fetchMessage()` to retrieve body/attachments; (d) hands the result to the same `parseFromScreenshot`-equivalent flow this story adds for email (see below).
  - [ ] **Open authorization question, flagged for architect/dev-agent resolution:** this webhook route has no authenticated user session (Resend calls it directly), yet it must resolve a Trip and write `source_material`/`confirmation_events` rows scoped to that Trip. AD-4 restricts `service_role` usage to `supabase/functions/*` scheduled jobs only, never `app/*` — but this route lives in `app/api/*`. epics.md/ARCHITECTURE-SPINE.md do not resolve this tension explicitly. Recommended approach (not dictated by the source docs, general-knowledge-informed): resolve the Trip lookup and the initial `source_material`/`confirmation_events` write via a narrowly-scoped Postgres `SECURITY DEFINER` function callable through the anon/authenticated Supabase client (keyed only off the `to`-derived `trip_id`, with no broader row access), rather than reaching for `service_role` inside `app/*`. Confirm this approach with the architect before implementation if a cleaner AD-4-compliant path isn't found.
- [ ] Domain layer: email parsing flow (AC: #4)
  - [ ] `lib/domain/confirmation/parseFromEmail.ts`: mirrors Story 4.2's `parseFromScreenshot.ts` exactly — accepts the fetched email body/attachments (already persisted to Storage + a `source_material` row with `artifact_type: 'email'`), calls `ConfirmationParser.parse()` via the same port used in Story 4.2, and on `{status:'parsed'}`/`{status:'failed'}` appends `parsed`/`parse_failed` events identically to the screenshot path.
  - [ ] Reuses Story 4.2's `reviewParsedConfirmation.ts` and Story 4.1's `markBooked.ts` unchanged — no email-specific review/booking logic is added; only the intake path (`parseFromEmail` vs. `parseFromScreenshot`) differs.
- [ ] App layer: review UI reuse (AC: #4)
  - [ ] No new review screen — the same parsed-fields review UI built in Story 4.2 renders regardless of source (`source_material.artifact_type: 'screenshot' | 'email'`), and the same parse-failure fallback to Story 4.1's typed-entry form applies identically (UX-DR11).
- [ ] Tests
  - [ ] Unit: `EmailReceiver` adapter (Resend) — mock signature verification for valid/invalid/missing-signature cases; mock `fetchMessage` for `ok`/`unavailable` branches.
  - [ ] Unit: webhook route handler — rejects unverified requests before any Trip lookup or parsing occurs; correctly resolves `trip_id` from the `to` field; routes a resolved message into `parseFromEmail`.
  - [ ] Unit: `lib/domain/confirmation/parseFromEmail` — appends `parsed`/`parse_failed` events identically to Story 4.2's `parseFromScreenshot` (parameterize/share the test suite structure with 4.2's where practical, since behavior must be identical).
  - [ ] Integration/RLS or SECURITY DEFINER-scope test: the webhook's Trip-resolution path cannot access/write rows for any Trip other than the one derived from the verified `to` field.
  - [ ] Integration: end-to-end — a forwarded email fixture produces the same review-before-booked UI state and the same `parse_failed` fallback behavior as a screenshot fixture from Story 4.2.

## Dev Notes

- **AD-11 (verified, metadata-then-fetch inbound webhook):** the ordering is strict and load-bearing — verify signature first, reject unverified requests outright, *then* route by `to`, *then* fetch body/attachments via Resend's receiving-fetch API. The initial webhook POST is metadata-only (no body/attachments in the payload itself), which is why the fetch step is a separate, required call rather than reading the payload directly. No OAuth grant or standing mailbox connection exists anywhere in this flow — the user's own forward action is the only trigger (AC #5).
- **AD-1 (no vendor SDK in domain):** the Resend SDK/inbound API calls live only in `lib/adapters/resend/emailReceiver.ts`; the webhook Route Handler in `app/api/*` calls the port, not the SDK directly, and `lib/domain/confirmation/parseFromEmail.ts` never touches Resend or Claude SDKs directly either.
- **AD-4 (RLS-only for app/*, service_role only in scheduled jobs):** this story's webhook route is the one place in Epic 4 where the standard "RLS via `trip_members`" pattern doesn't cleanly apply, because there is no authenticated user session driving the request. This is flagged explicitly above as an open question for the dev agent/architect — do not default to using `service_role` inside `app/api/webhooks/resend-inbound` without confirming it against AD-4's explicit restriction, since AD-4 reserves `service_role` for `supabase/functions/*` scheduled jobs only.
- **AD-3/AD-8 (event log, typed parser failures):** identical to Story 4.2 — `parsed`/`parse_failed` events append to the same `confirmation_events` table with the same enum, `parse_failed` never silently dropping a submission.
- **AD-6 (`source_material` convention):** this story writes into the exact same `source_material` table/Storage convention Story 4.2 established (`trip_id`, `captured_at`, `linked_confirmation_id`), with `artifact_type: 'email'` distinguishing the raw email body/attachments from a screenshot. Story 4.4's `deleteSourceMaterial()` must handle both artifact types identically — do not introduce an email-specific deletion path.
- **UX-DR11 (parsing-failure inline system message):** identical treatment to Story 4.2 — no separate UX pattern for email-sourced failures.
- Testing standards: mirror Story 4.2's test structure for the shared parse/review/fallback logic; add webhook-specific tests for signature verification ordering (reject-before-lookup) and `to`-field Trip resolution, since those are the genuinely new pieces this story introduces.

### Project Structure Notes

- `app/api/webhooks/resend-inbound/` matches the Structural Seed's explicit route (`api/webhooks/resend-inbound/ # FR-13: Resend email.received -> ConfirmationParser (AD-11)`).
- `lib/adapters/resend/` already exists conceptually as the `EmailSender` adapter home (Epic 3, Story 3.1); this story adds `emailReceiver.ts` alongside `emailSender.ts` in the same adapter directory, per the Architecture Spine's `adapters/resend.ts (EmailSender **and** EmailReceiver)` pairing.
- `lib/domain/confirmation/` continues to be the single domain module for Epic 4 — no new domain module for email specifically.

### Continuity Notes

- This story mirrors Story 4.2's parse/review/fallback behavior exactly, per epics.md's explicit instruction: "parsing/review/fallback behavior mirrors Story 4.2 exactly." What must stay identical: the `ConfirmationParser.parse()` port and its discriminated `{status:'parsed'|'failed'}` result shape; the `confirmation_events` event types written (`parsed`, `parse_failed`, `reviewed`, `edited`) and their sequence-column-derived status semantics; the review-before-booked UI and its delegation to Story 4.1's `markBooked`; the `parse_failed` fallback routing to Story 4.1's typed-entry form; and the `source_material` storage convention (`trip_id`, `captured_at`, `linked_confirmation_id`). What differs is only the intake path: a Resend inbound webhook (verified, metadata-then-fetch, per AD-11) instead of a direct file upload, and the corresponding `parseFromEmail.ts` entry point instead of `parseFromScreenshot.ts` — both call the identical downstream review/booking functions.
- Story 4.1 establishes `confirmations`, `confirmation_events` (with the full event enum), `deriveStatus`, and `markBooked`. Story 4.2 establishes `source_material`, the `ConfirmationParser` port/adapter, `reviewParsedConfirmation`, and the parse-failure UI pattern. This story adds no new domain tables and must not alter any of the above — it only adds the webhook intake path and `parseFromEmail`.
- Per epics.md's Epic Dependency Waves note, this story is independent of Story 4.2 in the sense that neither depends on the other's *feature logic* being complete to be designed — but in practice this story's implementation directly reuses Story 4.2's `ConfirmationParser` port, `source_material` convention, and review UI, so Story 4.2 should land first (or its port/table contracts must be finalized) before this story's `parseFromEmail` can be implemented against them.

### References

- [Source: epics.md#Story 4.3: Forwarded Email Confirmation Parsing]
- [Source: epics.md#AD-11]
- [Source: epics.md#Epic Dependency Waves — Epic 4's screenshot-parsing and email-parsing stories]
- [Source: ARCHITECTURE-SPINE.md#AD-11 — Forwarded-confirmation email arrives via a verified, metadata-then-fetch inbound webhook, not inbox access]
- [Source: ARCHITECTURE-SPINE.md#AD-4 — Authorization is RLS-only for user-facing code; service-role jobs are a named, scoped exception]
- [Source: ARCHITECTURE-SPINE.md#AD-1 — Domain logic never imports a vendor SDK directly]
- [Source: ARCHITECTURE-SPINE.md#Design Paradigm — adapters/resend.ts (EmailSender and EmailReceiver)]
- [Source: ARCHITECTURE-SPINE.md#Structural Seed]
- [Source: EXPERIENCE.md#State Patterns — Error - parsing failure]

## Dev Agent Record

### Agent Model Used

Not yet implemented

### Debug Log References

None yet

### Completion Notes List

None yet

### File List

None yet
