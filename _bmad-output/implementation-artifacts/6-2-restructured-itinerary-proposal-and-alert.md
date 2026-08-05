# Story 6.2: Restructured Itinerary Proposal + Alert

Status: ready-for-dev

## Story

As a user whose trip just got disrupted,
I want the app to propose an updated plan and tell me about it right away,
so that I'm not left re-planning manually.

## Acceptance Criteria

1. Given a detected or user-flagged disruption (a `disruptions` row created via Story 6.1's `flagDisruption()`), when the system processes it, then it proposes a restructured remaining itinerary for the user/group to accept or adjust — an actual revised plan, not only a text answer describing options (FR-18).
2. The restructured-itinerary proposal is generated as a prompted `LLMProvider` call against the current itinerary content plus the disruption's `detail`, never a separately trained ranking/embedding model (AD-7, per Epic 6's governing ADs — consistent with how Story 2.5's Compromise Itinerary is generated); on `{status:'unavailable', reason}` the UI shows a retry affordance rather than crashing the flow (AD-2).
3. The accepted replan is written only via `lib/domain/itinerary`'s `applyReplan(tripId, disruptionId, proposedItinerary)` entry point (AD-12); `lib/domain/disruption` never writes itinerary rows directly.
4. `replan_proposed`, `accepted`, `adjusted`, and `dismissed` events are appended to the append-only `disruption_events` table as the flow progresses (AD-3); current disruption/replan status is always derived from the highest-sequence row, never a denormalized status column.
5. Given a proposal is generated, when it's posted, then a persistent alert banner appears atop Overview and, simultaneously, the AI posts the proposal as a Thread message (UX-DR12).
6. Both the Overview banner and the Thread message read from the same `disruptions` row (joined with its latest `disruption_events` state) so the banner has durable state on page load — not client-only/ephemeral state that vanishes on refresh.
7. The system calls Epic 3's `notify(tripId, memberIds, 'disruption', payload)` for the alert — reusing the shared delivery path (AD-9), not a new one.
8. The user/group reviews and accepts or requests adjustment to the proposal via the same poll/vote-card interaction pattern used for the original Compromise Itinerary approval (Story 2.6, UX-DR7) — accepting calls `applyReplan(...)` (AC 3) and appends an `accepted` event; requesting adjustment appends an `adjusted` event without writing itinerary content; dismissing appends a `dismissed` event without writing itinerary content [Source: EXPERIENCE.md#Disruption mini-flow, step 4 — "reviews and approves/adjusts via the same poll pattern used for the original Compromise Itinerary"].

## Tasks / Subtasks

- [ ] Extend `lib/ports/llmProvider.ts` for replan generation (AC: 1, 2)
  - [ ] Add/reuse a method (e.g. `generateReplan(currentItinerary, disruptionDetail)`) returning the AD-2 discriminated shape (`{status:'ok', data} | {status:'unavailable', reason:'rate_limited'|'timeout'|'content_filtered'|'other'}`) — never throw for a vendor-side failure
  - [ ] No new adapter vendor is introduced — this reuses the same `LLMProvider`/Claude adapter (`lib/adapters/claude/`) already established for discovery (Epic 1) and Compromise Itinerary (Story 2.5)
- [ ] Implement the replan-proposal flow in `lib/domain/disruption` (AC: 1, 2, 4)
  - [ ] Add `lib/domain/disruption/proposeReplan.ts` (or equivalent): reads the disruption's `detail` and the Trip's current itinerary content (read-only), calls `LLMProvider` via the port, and on `ok` produces a `proposedItinerary` structure — this function only *proposes*, it does not write itinerary rows (AD-12)
  - [ ] Append a `disruption_events` `replan_proposed` event carrying the proposed itinerary content in its `detail` (AD-3) — this is the durable record both the Overview banner and Thread message render from (AC 6)
  - [ ] On `LLMProvider` returning `{status:'unavailable'}`, do not append `replan_proposed`; surface a retry affordance in the calling UI instead (AC 2)
  - [ ] `lib/domain/disruption/*` continues to import only from `lib/ports/*` — never a vendor SDK directly (AD-1), and never a direct write to the itinerary content table (AD-12)
- [ ] Implement `applyReplan()` in `lib/domain/itinerary` as the sole writer (AC: 3, 8)
  - [ ] Add `lib/domain/itinerary/applyReplan.ts` exporting `applyReplan(tripId, disruptionId, proposedItinerary)` — this is the only code path (alongside the existing `applyCompromise(...)` from Story 2.5) permitted to write the itinerary content table (AD-12)
  - [ ] `applyReplan()` records provenance on the written itinerary content (e.g. a `source: 'replanned'` marker plus the originating `disruption_id`) so the itinerary view can distinguish First-Draft (Story 1.4) / Compromise (Story 2.5) / Replanned content — extend the itinerary table's existing provenance convention from those earlier stories rather than inventing a new one
  - [ ] Wire the accept action's Server Action to call `applyReplan()` then append the `accepted` `disruption_events` row (AC 4, 8) — in that order, so an event is never appended for a write that didn't actually happen
  - [ ] Wire the "request adjustment" action to append an `adjusted` event only (no itinerary write) — note in code comments that a follow-up re-proposal loop (re-running `proposeReplan()` incorporating the adjustment feedback) is a reasonable extension but is not specified by epics.md's Given/When/Then for this story; do not silently build additional behavior beyond appending the event
  - [ ] Wire a "dismiss" action to append a `dismissed` event only (no itinerary write)
- [ ] Build the Overview persistent alert banner (AC: 5, 6)
  - [ ] In `app/trips/[tripId]/overview/`, query for any open disruption (per Story 6.1's "open" predicate: latest event is `detected` or `replan_proposed`, not yet `accepted`/`adjusted`/`dismissed`) and render a persistent banner atop Overview when one exists (UX-DR12)
  - [ ] Banner reads directly from the `disruptions` row + its latest `disruption_events` state on every page load — it must not rely on any client-only state that would vanish on refresh (AC 6)
  - [ ] Banner and any status pill it contains carry a text word, never color-alone, per the accessibility floor already established for pills (UX-DR2/NFR-8)
- [ ] Post the AI Thread message with the proposal (AC: 1, 5, 8)
  - [ ] In `app/trips/[tripId]/thread/`, when a `replan_proposed` event is appended, post an AI message-bubble variant (success-tinted, per Story 2.1's message-bubble spec) containing the proposed restructured itinerary — an actual revised plan rendering, not a plain text summary (AC 1)
  - [ ] Attach the accept/adjust interaction to that Thread message using the same poll/vote-card component built in Story 2.6 (`role="group"`, `aria-labelledby`, live per-Member tally) rather than building a new interaction pattern (AC 8)
- [ ] Wire the shared notification path (AC: 7)
  - [ ] After the `replan_proposed` event is appended and the banner/Thread message are posted, call `notify(tripId, memberIds, 'disruption', payload)` (Epic 3's shared function) — this story only calls the existing `notify()`, it does not modify Epic 3's delivery behavior or add a new notification path
- [ ] Tests
  - [ ] Unit-test `proposeReplan()` with `LLMProvider` mocked (both `ok` and `unavailable` branches) — assert no `disruptions`/itinerary write happens on `unavailable`
  - [ ] Unit-test `applyReplan()` as the sole itinerary writer: assert `lib/domain/disruption` contains no direct itinerary-table write (e.g. via a lint/import-boundary check or a code-search assertion in the test suite) and that `applyReplan()` is the only function touching the itinerary content table for the replan path
  - [ ] Unit-test the accept/adjust/dismiss Server Actions append the correct `disruption_events` type in each branch, and that only the accept branch results in an itinerary write
  - [ ] Integration-test that the Overview banner and Thread message render from the same underlying `disruptions`/`disruption_events` state after a simulated page reload (no reliance on in-memory client state)
  - [ ] Integration-test `notify()` is called exactly once per disruption alert with `kind: 'disruption'`, reusing Story 3.1's existing `notify()` test harness rather than re-testing its internals

## Dev Notes

- **AD-2** (discriminated result, never throw-and-swallow): applies to the `LLMProvider` call inside `proposeReplan()` exactly as it did for Story 1.3's suggestions and Story 2.5's Compromise Itinerary — `unavailable` must surface a retry affordance, never a crash.
- **AD-3** (append-only event logs): this story is what actually exercises the `replan_proposed`/`accepted`/`adjusted`/`dismissed` values in the `disruption_events` enum that Story 6.1 already defined in its migration. Current disruption/replan status is always derived from the highest-sequence row — do not add a denormalized status column to `disruptions` to make querying "is there an open disruption" more convenient.
- **AD-7** (LLM-prompted, not trained): the replan proposal, like the Compromise Itinerary, is a prompted `LLMProvider` call against domain data (current itinerary + disruption detail) — never a separately trained model.
- **AD-9** (shared `notify()`): this story is a pure caller of the `notify()` function Epic 3's Story 3.1 built — `kind: 'disruption'` is one of the three kinds AD-9 names explicitly. Do not re-implement email/in-app delivery here; call the existing function.
- **AD-10** (typed `Disruption` entity): this story is the consumer half of AD-10 — it reads the `disruptions` row and its discriminated `detail` (set by Story 6.1) to build the LLM prompt and to render both the banner and Thread message. It does not modify AD-10's schema.
- **AD-12** (itinerary has exactly one writer): this is this story's central invariant. `applyReplan(tripId, disruptionId, proposedItinerary)` is the *only* place a replan is written to itinerary content — `lib/domain/disruption` (including `proposeReplan()`) must never write itinerary rows directly, even as a shortcut. This mirrors the same sole-writer relationship Story 2.5 established between `lib/domain/discovery`-adjacent compromise logic and `applyCompromise(...)`.
- **UX-DR12** (disruption/alert state): the persistent Overview banner and the simultaneous AI Thread message are both required, not either/or — EXPERIENCE.md's State Patterns table lists this as a two-channel state, consistent with the in-app + email notification pattern already established for Nudges (Story 2.3/3.3) and price alerts (Story 5.2).
- General-knowledge/inference note: epics.md's Given/When/Then for this story does not specify the exact accept/adjust/dismiss UI mechanism beyond "propose... to accept or adjust." EXPERIENCE.md's Disruption mini-flow (step 4) states the group "reviews and approves/adjusts via the same poll pattern used for the original Compromise Itinerary" — Task list AC 8 and its tasks follow that guidance rather than inventing a new interaction; the `dismissed` event type (present in AD-3's enum but not narrated in the mini-flow) is inferred to mean "no action taken, disruption acknowledged and closed without a replan" — flagged here since it is not explicitly walked through in either epics.md or EXPERIENCE.md.
- Testing standards: unit-test `proposeReplan()` and `applyReplan()` in isolation with ports/adapters mocked, consistent with the pattern established for `flagDisruption()` in Story 6.1. The AD-12 sole-writer constraint is architecturally significant enough to warrant an explicit test (not just incidental coverage) — assert no itinerary-table write occurs anywhere under `lib/domain/disruption/`.

### Project Structure Notes

- Aligns with the Next.js App Router + `lib/domain`/`lib/ports`/`lib/adapters` structure: `lib/domain/disruption/proposeReplan.ts` (proposal-only) and `lib/domain/itinerary/applyReplan.ts` (sole writer) are deliberately two different domain modules per AD-12 — do not collapse them into one file/module, since the separation is the point of the invariant, not an implementation detail.
- No structural conflicts identified beyond the itinerary-table provenance extension noted above (First-Draft / Compromise / Replanned), which is additive to whatever schema Epic 1 Story 1.4 and Epic 2 Story 2.5 already established — flag to those epics' owners if the provenance column/convention does not already exist by the time this story is implemented, since this story assumes it can extend rather than invent it from scratch.

### Continuity Notes

- Story 6.1 establishes the `disruptions` table (with `source`, `confirmation_id`, discriminated `detail`) and the `disruption_events` append-only log (with its full type enum — `detected`, `replan_proposed`, `accepted`, `adjusted`, `dismissed` — already migrated even though 6.1 only ever writes `detected`). This story must not re-create or re-migrate either table; it only adds new rows using the enum values 6.1 already defined.
- Story 6.1's `flagDisruption()` entry point in `lib/domain/disruption` and the "open disruption" predicate (latest event not yet `accepted`/`adjusted`/`dismissed`) are the inputs this story consumes: this story's `proposeReplan()` operates on the `disruptions` row `flagDisruption()` created, and the Overview banner query reuses the same "open" predicate 6.1 defined (extended here to also treat `replan_proposed` as still-open, since a proposal awaiting a group decision is not yet resolved).
- This story does not modify Story 6.1's poll job, the `FlightStatusProvider` port, or the "Flag an issue" UI — it only reads what 6.1 wrote and adds the proposal/accept/adjust/dismiss layer on top.
- This story also depends on Epic 4's `confirmations` (read-only, via the disruption's optional `confirmation_id`), Epic 1/2's itinerary content table (extended, not recreated, per AD-12), and Epic 3's `notify()` (called, not modified) — none of these are created by this story.

### References

- [Source: epics.md#Story 6.2: Restructured Itinerary Proposal + Alert]
- [Source: epics.md#Story 6.1: Disruption Detection (Flight Poll + User-Flagged)] (continuity: `disruptions`/`disruption_events` schema, `flagDisruption()`)
- [Source: epics.md#Story 2.5: Compromise Itinerary Generation] (`applyCompromise(...)` precedent for AD-12's sole-writer pattern; AD-7 LLM-prompted precedent)
- [Source: epics.md#Story 2.6: In-Thread Poll for Itinerary Approval] (poll/vote-card pattern reused for accept/adjust)
- [Source: epics.md#Story 3.1: Shared Notification Delivery Function] (`notify()` being called, not reimplemented)
- [Source: epics.md#Epic 6: Mid-Trip Replanning] (Implementation notes: AD-2, AD-3, AD-7, AD-9, AD-10, AD-12)
- [Source: ARCHITECTURE-SPINE.md#AD-2 — External-service ports return a discriminated result, never throw-and-swallow]
- [Source: ARCHITECTURE-SPINE.md#AD-3 — StageGate, Confirmation-review, and Disruption are append-only event logs, not mutable-field state]
- [Source: ARCHITECTURE-SPINE.md#AD-7 — No proprietary matching/recommendation model; suggestions and matching are LLM-prompted, not trained]
- [Source: ARCHITECTURE-SPINE.md#AD-9 — One shared notify() function backs every alert channel, with a fixed per-kind timing policy]
- [Source: ARCHITECTURE-SPINE.md#AD-10 — Disruption is a first-class entity, linked to Confirmations, with a typed per-source payload]
- [Source: ARCHITECTURE-SPINE.md#AD-12 — Post-replan itinerary content has exactly one writer]
- [Source: ARCHITECTURE-SPINE.md#Capability → Architecture Map] (Mid-Trip Replanning row)
- [Source: EXPERIENCE.md#State Patterns] (Disruption / alert row)
- [Source: EXPERIENCE.md#Disruption mini-flow — FR-17/FR-18 (Mid-Trip Replanning)]
- [Source: DESIGN.md#Components] (message-bubble AI variant, pill status word requirement)

## Dev Agent Record

### Agent Model Used

Not yet implemented

### Debug Log References

None yet

### Completion Notes List

None yet

### File List

None yet
