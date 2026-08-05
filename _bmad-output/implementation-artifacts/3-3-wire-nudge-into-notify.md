# Story 3.3: Wire Nudge into notify()

Status: ready-for-dev

## Story

As a Member who's about to be Nudged,
I want that reminder to also reach me by email and my in-app inbox,
so that I don't have to have the Shared Thread open to know.

## Acceptance Criteria

1. Given Epic 2's nudge sweep appends a `nudge_sent` event, when the sweep runs, then it calls `notify(tripId, [memberId], 'nudge', payload)` in addition to (not instead of) the in-thread Stage Gate bar note already delivered in Story 2.3.
2. Given the nudge sweep calls `notify(...)` for a non-responding Member, when the call completes, then the Member receives both an in-app Notifications row and an email for the Nudge — FR-7's full "receives a reminder without any other Member having to prompt them" consequence, now delivered via all three channels (in-thread, in-app, email).
3. Given this story's scope, when it is implemented, then it only wires the sweep's existing `nudge_sent` event into `notify()` — it does not modify Story 2.3's own `stage_gate_events` event-log writing or Stage Gate bar UI behavior in any way.

## Tasks / Subtasks

- [ ] Locate and extend Epic 2's nudge sweep call site (AC: #1, #3)
  - [ ] Identify the Supabase pg_cron/Edge Function nudge sweep job established in Epic 2, Story 2.3 (`supabase/functions/*` — the 48h nudge sweep that appends the `nudge_sent` event to `stage_gate_events`). This story depends on that job already existing and already appending `nudge_sent` events; do not recreate or restructure the sweep job itself.
  - [ ] Add exactly one new call inside that same sweep job, immediately after (or alongside) the existing `nudge_sent` event append: `notify(tripId, [memberId], 'nudge', payload)`. Do not touch the sweep's existing `stage_gate_events` insert logic, its 48h-window query, or the in-thread Stage Gate bar note rendering (all owned by Story 2.3 and out of scope here per AC #3).
  - [ ] Shape `payload` for the `nudge` kind with whatever fields the in-app inbox entry (Story 3.2) and the email template (Story 3.1's per-kind copy) need to render a meaningful message — e.g. trip name/id, the outstanding Stage Gate question, and the elapsed-time context ("Nudge sent to Marcus 18h ago") already established as the microcopy convention for Nudge messaging in EXPERIENCE.md. Keep this payload shape consistent with whatever `notify()`'s `payload: Record<string, unknown>` contract from Story 3.1 expects — no new port/adapter changes needed, this is purely a caller-side payload-construction task.
- [ ] Determine `memberIds` targeting (AC: #1, #2)
  - [ ] `notify()`'s signature takes `memberIds: string[]`, but a single sweep-triggered Nudge targets exactly one non-responding Member — pass `[memberId]` (a single-element array) as specified verbatim in the AC, not the whole Trip's member list.
- [ ] Verify layering / import boundaries (AC: #3, cross-cutting AD-1/AD-9)
  - [ ] The nudge sweep job (`supabase/functions/*`) should call into `lib/domain/notification/notify.ts` (or whatever domain-layer entry point Story 3.1 established) rather than re-implementing an inline `EmailSender`/`notifications`-table write inside the Edge Function itself — this preserves AD-9's "`notify()` is the only writer of `notifications` and only caller of `EmailSender`" invariant now that a second real caller (the nudge sweep) exists.
  - [ ] Confirm the sweep job's `service_role` usage (per AD-4, scheduled jobs are the named exception permitted to use `service_role`) doesn't leak into how `notify()` itself performs the `notifications` insert — `notify()`'s own internal writes may reasonably use whatever privileged access the calling context provides (the sweep already runs with `service_role`), but this should not change `notify()`'s external contract or its callers elsewhere (e.g. future Epic 5/6 calls from user-triggered or other scheduled contexts).
- [ ] Tests (AC: #1, #2, #3)
  - [ ] Extend/add a test around the nudge sweep job (or a focused unit test of the new call site if the sweep job's core logic is otherwise already covered by Epic 2's own tests) verifying: `notify(tripId, [memberId], 'nudge', payload)` is called exactly once per non-responding Member per sweep run, using a fake `EmailSender`/mocked `notify()` to assert the call rather than sending real email.
  - [ ] Regression-check (or note for the test suite) that Story 2.3's own `stage_gate_events` `nudge_sent` append and Stage Gate bar note remain unchanged/unaffected — e.g. assert the event log write count and shape are identical to pre-Story-3.3 behavior, only the additional `notify()` call is new.
  - [ ] End-to-end-style check (manual or integration): after a simulated 48h-elapsed nudge sweep run, confirm the target Member has (a) the in-thread Stage Gate bar note, (b) a `notifications` row visible via Story 3.2's inbox, and (c) an email send attempt recorded via the fake/mock `EmailSender` in test, or via Resend's dashboard in a manual staging check.

## Dev Notes

- **Epic 2 dependency**: this story explicitly depends on Epic 2 (Story 2.3, Non-Responder Nudge) having already implemented the 48h nudge sweep and its `nudge_sent` event append to `stage_gate_events` (AD-3). Per the epics.md wave table, Epic 3 is unlocked by Epic 2 specifically because Epic 3 needs the `nudge_sent` event shape to exist first. **This agent does not create or modify any Epic 2 files** — Story 2.3's sweep job, `stage_gate_events` table, and Stage Gate bar UI are assumed to already exist (or be under active parallel development by the Epic 2 agent) by the time this story is implemented. If Epic 2's sweep job does not yet exist in the codebase when this story is picked up for implementation, the dev agent implementing this story should coordinate/sequence accordingly rather than stubbing out a duplicate sweep job.
- **AD-9** is again the central constraint here, now on the *caller* side rather than the *definition* side (Story 3.1 built `notify()`; this story is its first real production caller). The nudge sweep must call into the shared `notify()` domain function — it must not send its own email or insert its own `notifications` row inline within the Edge Function. This is exactly the kind of "second real trigger, will someone reimplement instead of reuse" risk AD-9 exists to prevent.
- **AD-3** context (not modified by this story, but relevant background): `nudge_sent` is one of the three event types in the append-only `stage_gate_events` table (`answered`, `nudge_sent`, `overridden`). This story reads/reacts to that event's existing append (already done by Story 2.3) — it does not add a new event type or touch the event log's schema.
- **AD-4**: the nudge sweep runs as a Supabase pg_cron/Edge Function scheduled job using `service_role` (the named, scoped exception to RLS-only authorization) — already established by Story 2.3, unchanged by this story. This story's new `notify()` call happens inside that same already-privileged execution context.
- No new UX-DR is introduced by this story specifically — the in-app inbox rendering (UX-DR10 empty state, general inbox layout) was already built in Story 3.2; this story only ensures real data flows into it. The in-thread Nudge note microcopy convention ("Nudge sent to Marcus 18h ago") from EXPERIENCE.md's Voice and Tone table is relevant context for shaping this story's `notify()` payload/email copy consistently with the in-thread version, even though this story does not touch the in-thread rendering itself.
- **Testing standard**: this is an integration-style story wiring two previously-independent pieces (Epic 2's sweep, Epic 3's `notify()`) together — tests should verify the *call* happens with the right arguments (`tripId`, `[memberId]`, `'nudge'`, payload) using a mock/fake `notify()` or fake `EmailSender`, plus a regression check that Story 2.3's existing behavior is untouched. Avoid a live end-to-end test against real Resend/Supabase pg_cron timing in the automated suite; reserve that for manual/staging verification given the 48h real-time window involved (tests should simulate elapsed time, not wait 48 real hours).

### Project Structure Notes

- No new `lib/domain/*`, `lib/ports/*`, or `lib/adapters/*` modules are created by this story — it is purely a wiring change inside an existing `supabase/functions/*` scheduled job (Epic 2's nudge sweep), adding one call to the existing `lib/domain/notification/notify.ts` (Story 3.1). This keeps the change minimal and consistent with AC #3's explicit "does not modify Story 2.3's own event-log or UI behavior" scope boundary.

### Continuity Notes

- Story 3.1 establishes `notify()` as the sole `notifications` writer / `EmailSender` caller, and Story 3.2 establishes the in-app inbox UI that reads from `notifications`. This story is the first one in Epic 3 that produces real, non-test `notifications` rows in normal product operation — it must call `notify()` exactly as defined in Story 3.1 (same signature, same "kind" enum value `'nudge'`) rather than introducing any variant call shape, and it must not add any new UI beyond what Story 3.2 already built (no story-3.3-specific inbox rendering changes).
- This story also does not modify Epic 2's Story 2.3 in any way (per AC #3) — it is additive-only. If a future dev agent implementing this story finds it needs to change Story 2.3's sweep job structure beyond adding the one `notify()` call (e.g. because the sweep job's current shape makes it hard to add a call without deeper refactoring), that should be flagged/escalated rather than silently expanding this story's scope into Epic 2's territory.

### References

- [Source: epics.md#Story 3.3: Wire Nudge into notify()]
- [Source: epics.md#Story 2.3: Non-Responder Nudge]
- [Source: epics.md#Epic 3: Notifications — Implementation notes]
- [Source: epics.md#Epic Dependency Waves — Wave 3 row]
- [Source: epics.md#AD-9]
- [Source: epics.md#AD-3]
- [Source: ARCHITECTURE-SPINE.md#AD-9 — One shared notify() function backs every alert channel, with a fixed per-kind timing policy]
- [Source: ARCHITECTURE-SPINE.md#AD-3 — StageGate, Confirmation-review, and Disruption are append-only event logs, not mutable-field state]
- [Source: EXPERIENCE.md#Voice and Tone — Nudge note microcopy row]

## Dev Agent Record

### Agent Model Used

Not yet implemented

### Debug Log References

None yet

### Completion Notes List

None yet

### File List

None yet
