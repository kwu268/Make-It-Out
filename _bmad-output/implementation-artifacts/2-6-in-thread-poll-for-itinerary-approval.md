# Story 2.6: In-Thread Poll for Itinerary Approval

Status: ready-for-dev

## Story

As a Member,
I want to approve or request adjustments to the proposed itinerary via a poll in the thread,
so that the whole group's decision is visible to everyone.

## Acceptance Criteria

1. Given a posted Compromise Itinerary, when Members vote via the poll card, then the approve/adjust result is visible to all Members in the thread (FR-10).
2. Given a Member votes (or changes their vote), when the vote is recorded, then `poll_responses` is plain CRUD — one row per `(poll_id, member_id)`, upserted on vote change — explicitly not part of the AD-3 event-log family.
3. Given the poll card is rendered, when built, then it is a named `role="group"` with `aria-labelledby` pointing at the question text (UX-DR7).
4. Given a poll tally change, when it happens, then it is announced via `aria-live` (UX-DR13).

## Tasks / Subtasks

- [ ] Data model: poll + plain-CRUD responses (AC: #2)
  - [ ] `supabase/migrations/*`: add `polls` table (`trip_id`, `thread_message_id` FK to the Compromise Itinerary proposal message from Story 2.5, `question_text`, `option_a_label` e.g. "Approve", `option_b_label` e.g. "Request adjustment", `created_at`) and `poll_responses` table (`poll_id`, `member_id`, `response: 'approve' | 'adjust'`, `updated_at`, `UNIQUE(poll_id, member_id)`).
  - [ ] Confirm `poll_responses` has no append-only/event-log structure — no sequence column, no historical rows retained on vote change; a vote change is an `UPDATE`/`UPSERT` against the same `(poll_id, member_id)` row, explicitly diverging from the `stage_gate_events`/`confirmation_events`/`disruption_events` AD-3 pattern established in Stories 2.2–2.4 (AC #2).
  - [ ] RLS policies on `polls`/`poll_responses` keyed off `trip_members` (AD-4) — only Members of the owning Trip may SELECT/INSERT/UPDATE; a Member may only UPSERT their own `poll_responses` row (`member_id` must match the authenticated user's Member record).
- [ ] Domain layer: poll creation + voting (AC: #1, #2)
  - [ ] `lib/domain/itinerary/createApprovalPoll.ts` (or a poll-specific module if warranted — see Dev Notes on module placement): creates the `polls` row referencing the posted Compromise Itinerary Thread message from Story 2.5.
  - [ ] `lib/domain/itinerary/recordPollVote.ts`: upserts a `poll_responses` row for `(poll_id, member_id)` — plain CRUD, no event log.
  - [ ] Domain layer imports only `lib/ports/*` — no direct Supabase client usage (AD-1).
- [ ] Domain layer: approval-triggered `applyCompromise` write (AC: #1)
  - [ ] Wire poll-approval detection (e.g. all Members have voted "approve," or the group's approval rule as defined — clarify against Story 2.5's Continuity Notes, which flagged that `applyCompromise(...)` should be called at approval time, not at proposal-generation time) to call `lib/domain/itinerary`'s `applyCompromise(...)` entry point (AD-12), persisting the Compromise Itinerary as the Trip's accepted itinerary content only once approved.
  - [ ] If a Member votes "adjust," define and implement the resulting flow at a basic level for this story (e.g. surfacing the adjustment request back to the group/Organizer) — epics.md's Story 2.6 AC does not fully specify post-adjust-vote behavior beyond visibility; treat deeper adjustment-iteration handling (e.g. automatically regenerating a revised Compromise Itinerary) as out of this story's explicit scope unless epics.md's Story 2.5 flow is read to require it, and flag this as a gap if left unresolved (see Dev Notes).
- [ ] App layer: poll card UI (AC: #1, #3, #4)
  - [ ] Render the poll card (consuming Story 8.1's `{components.card}` + `{components.button-secondary}` for the two option buttons) directly beneath/attached to the Compromise Itinerary proposal message in `app/trips/[tripId]/thread/`.
  - [ ] Poll card markup: `role="group"` with `aria-labelledby` referencing the question text element's id (UX-DR7) — not a bare set of `div`s.
  - [ ] Live per-Member tally visible to all Members (name + approved/pending pill per Member) — no private ballot; sourced via Realtime Postgres Changes subscription on `poll_responses` (AD-5, consistent with the Thread/Stage-Gate Realtime pattern from Stories 2.1/2.2).
  - [ ] `aria-live="polite"` announcement on tally change, throttled/coalesced against multiple near-simultaneous votes (UX-DR13, reusing the live-region pattern from Stories 2.2/2.4).
  - [ ] Poll option buttons are real interactive `<button>` elements with click handlers, consistent with UX-DR14's general "real interactive element, not inert div" remediation requirement (the `.poll-btn` divs named in EXPERIENCE.md's Accessibility Floor as currently inert in the demo markup) — this story is one of the two places (alongside Overview nav cards, Epic 8 Story 8.2) that specific remediation item applies to.
- [ ] Tests
  - [ ] Unit: `recordPollVote` — first vote inserts a `poll_responses` row; a repeated vote from the same Member upserts (updates) the same row rather than creating a second row; `UNIQUE(poll_id, member_id)` constraint enforced.
  - [ ] Unit: approval detection correctly triggers `applyCompromise(...)` exactly once when the approval condition is met, and does not trigger it again on subsequent votes after the itinerary is already applied.
  - [ ] Integration/RLS: a Member cannot UPSERT a `poll_responses` row for another Member's `member_id`; a non-Member of the Trip cannot read/write `polls`/`poll_responses` for that Trip.
  - [ ] UI/accessibility: poll card exposes `role="group"` with correct `aria-labelledby`; tally updates trigger an `aria-live` announcement; option buttons are real `<button>` elements.

## Dev Notes

- **AD-3 exclusion (`poll_responses` is plain CRUD, not an event log):** this is the one explicit, named exception to the append-only event-log pattern established across Stories 2.2–2.4 (`stage_gate_events`) — AD-3 itself calls this out directly: "`poll_responses` (FR-10) is deliberately **not** part of this event-log family." The Consistency Conventions table in ARCHITECTURE-SPINE.md confirms the same: "`poll_responses`... is plain CRUD, **not** an AD-3 event log: one row per `(poll_id, member_id)` under a `UNIQUE` constraint, upserted on vote change — current vote is always the row itself, never 'latest of several.'" Do not carry the sequence-column/append-only pattern from Stories 2.2–2.4 into this table by habit — it is a deliberate architectural divergence, not an oversight.
- **AD-4 (RLS-only):** `polls`/`poll_responses` RLS follows the same `trip_members`-keyed pattern as every other Trip-scoped table in this epic, plus the additional "a Member may only write their own vote" constraint, which is a business rule layered on top of (not a replacement for) RLS Trip-membership scoping.
- **AD-5 (Realtime from Postgres):** poll tally live-updates reuse the same Realtime Postgres Changes (CDC) subscription approach established in Stories 2.1/2.2 — subscribe to `poll_responses` changes, not a broadcast channel.
- **AD-12 (sole writer of itinerary content):** this story is where the Compromise Itinerary proposal (generated and posted in Story 2.5) actually gets persisted as accepted content, via `applyCompromise(...)`. Confirm the exact trigger condition for "approved" (all Members voted approve? A majority? epics.md does not specify a quorum rule beyond FR-10's "result visible to all Members" — this is a gap; the safest default consistent with the Stage-Gate-style "everyone weighs in" spirit of the product is unanimous approval, but flag this as needing product confirmation rather than silently picking a threshold).
- **UX-DR7 (poll/vote card):** question text, 2 option buttons in `{components.button-secondary}`, live per-Member tally visible to all — "no private ballot" is explicit in both DESIGN.md-adjacent component spec and EXPERIENCE.md's Component Patterns table.
- **UX-DR13 (live-region announcements):** poll tally changes are one of the four specific silent-update types EXPERIENCE.md's Accessibility Floor names as requiring `aria-live="polite"` pairing (alongside new Thread messages, Stage Gate resolution, and the Override system message) — throttling/coalescing matters especially here since multiple Members may vote in quick succession.
- **UX-DR14 (real interactive elements):** the `.poll-btn` divs are explicitly named in EXPERIENCE.md's "Load-bearing build note" as currently inert (`cursor:pointer` only, no `onclick`) in the source demo markup — this story must ship them as real `<button>` elements with real click handlers from the start, not carry the demo's inert pattern forward.
- General-knowledge/gap flag: epics.md's Story 2.6 AC set does not specify (a) the exact approval quorum rule (unanimous vs. majority) that triggers `applyCompromise(...)`, or (b) what happens on an "adjust" vote beyond it being visible in the tally (e.g. does it trigger Story 2.5's generation flow again with feedback, or is it purely informational for the group/Organizer to act on manually in v1). Both are treated here as open implementation decisions to confirm against product intent during development, defaulting to the more conservative reading (unanimous approval triggers the write; "adjust" votes are visible but do not auto-trigger a new AI generation cycle in v1) rather than inventing unstated automated behavior.

### Project Structure Notes

- Poll domain logic is placed under `lib/domain/itinerary/*` in this story's task list (since polling exists specifically to gate itinerary acceptance) rather than creating a new `lib/domain/poll/*` module — the Structural Seed's domain module list (`trip/ discovery/ stageGate/ itinerary/ confirmation/ priceWatch/ disruption/ expense/ notification/`) does not name a standalone `poll/` module, and FR-10's poll mechanism exists in this epic solely to gate Compromise Itinerary approval (its only other product use, per the Capability Coverage Map, is itinerary-approval-shaped). If a future epic needs a generically reusable poll mechanism, this placement should be revisited; flagging here rather than silently introducing an unlisted top-level domain module.
- The poll card renders within `app/trips/[tripId]/thread/`, consistent with FR-10 and EXPERIENCE.md's Key Flow 2 describing approval "via an in-thread poll."

### Continuity Notes

- Story 2.5 generates and posts the Compromise Itinerary proposal as a Thread message but — per that story's own Continuity Notes — does **not** call `applyCompromise(...)` at generation/posting time. This story is the one that actually triggers the persisting write, gated on poll approval. Do not duplicate the write in both stories; Story 2.5 produces the proposal, this story accepts it.
- Story 2.1 established the Thread's Realtime Postgres Changes subscription pattern and RLS-via-`trip_members` convention; Story 2.2 established the `aria-live` announcement pattern for silent updates and the `role="group"`/`aria-labelledby` structured-choice pattern this poll card's `role="group"` requirement directly parallels (structurally, a poll is "one more grouped-choice-buttons instance," per Story 2.2's Dev Notes suggestion to consider a shared low-level primitive) — reuse rather than reinvent these patterns.
- This story is the last story in Epic 2's sequence — it completes the epic's realization of UJ-2 "through to an approved itinerary" per the Epic 2 summary. No later Epic 2 story depends on this one; downstream, Epic 6 (Mid-Trip Replanning) later reuses "the same poll pattern used for the original Compromise Itinerary" (per EXPERIENCE.md's Disruption mini-flow) for its own restructured-itinerary approval — implementers of this story should keep the poll card reasonably generic (question text + 2 options + tally) so Epic 6 can reuse rather than fork it, without over-engineering a premature abstraction here.

### References

- [Source: epics.md#Story 2.6: In-Thread Poll for Itinerary Approval]
- [Source: epics.md#AD-3 — poll_responses explicitly excluded from event-log family]
- [Source: epics.md#AD-4, AD-5, AD-12]
- [Source: ARCHITECTURE-SPINE.md#AD-3 — Excluded: poll_responses]
- [Source: ARCHITECTURE-SPINE.md#Consistency Conventions — State & mutation, poll_responses plain CRUD]
- [Source: ARCHITECTURE-SPINE.md#AD-4, AD-5, AD-12]
- [Source: EXPERIENCE.md#Component Patterns — Poll/vote card]
- [Source: EXPERIENCE.md#Accessibility Floor — Live-region announcements; Load-bearing build note, .poll-btn remediation]
- [Source: EXPERIENCE.md#Key Flows — Flow 2 UJ-2, step 4; Disruption mini-flow, step 4]

## Dev Agent Record

### Agent Model Used

Not yet implemented

### Debug Log References

None yet

### Completion Notes List

None yet

### File List

None yet
