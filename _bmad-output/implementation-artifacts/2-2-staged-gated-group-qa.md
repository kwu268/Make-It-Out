# Story 2.2: Staged, Gated Group Q&A

Status: ready-for-dev

## Story

As a Member of a Group Trip,
I want the AI to ask the group one question at a time and wait for everyone to answer,
so that no one's preferences get skipped.

## Acceptance Criteria

1. Given an open Stage Gate question, when any invited Member has not yet answered, then the stage does not advance to the next question (FR-6).
2. Given a Member submits an answer to the open Stage Gate question, when it is recorded, then it is stored as an `answered` event in the append-only `stage_gate_events` table (AD-3).
3. Given the `stage_gate_events` table, when current stage status is determined (by any consumer — UI, domain logic, or a scheduled job), then it is always derived from the highest-sequence row (bigserial identity/sequence column, not `created_at`) — never a denormalized status column on `stage_gates` (AD-3).
4. Given a bounded-answer Stage Gate question, when it is rendered to Members, then it uses structured-choice buttons implemented as a `role="group"` (or native `fieldset`/`legend`) with `aria-labelledby` pointing at the question text, offering 2–4 options (UX-DR6).
5. Given an open-ended Stage Gate question (e.g. a genuinely open question with no bounded answer set), when it is rendered, then free text is used instead of structured-choice buttons (UX-DR6).
6. Given a Thread/Stage-Gate update (e.g. a new `answered` event), when it is persisted, then it appears to all connected Members without manual refresh, targeting under 2 seconds end-to-end (NFR-2, AD-5).
7. Given that same update, when it renders, then it is paired with an `aria-live="polite"` announcement (or an equivalent visually-hidden status element) so screen-reader users are told the update happened (UX-DR13).

## Tasks / Subtasks

- [ ] Data model: Stage Gate + event log (AC: #1, #2, #3)
  - [ ] `supabase/migrations/*`: add `stage_gates` table (`trip_id`, `question_id`/`sequence_number`, `question_text`, `question_type: structured | free_text`, `options` jsonb nullable for structured questions) — no status column on this table (AD-3).
  - [ ] `supabase/migrations/*`: add `stage_gate_events` table (`stage_gate_id`, `member_id` nullable for non-member event types, `type: answered | nudge_sent | overridden`, `payload` jsonb, bigserial sequence column, `created_at`). This story only writes `answered`; `nudge_sent` and `overridden` are written by Stories 2.3/2.4 but the table/enum is established here as the shared foundation.
  - [ ] RLS policies on `stage_gates`/`stage_gate_events` keyed off `trip_members` (AD-4) — only Members of the owning Trip may SELECT/INSERT.
- [ ] Domain layer: Stage Gate logic (AC: #1, #2, #3)
  - [ ] `lib/domain/stageGate/answerQuestion.ts`: appends an `answered` event for the given Member + Stage Gate question; never writes a denormalized status.
  - [ ] `lib/domain/stageGate/deriveStatus.ts` (or `getCurrentStatus.ts`): given a Stage Gate id, queries `stage_gate_events` ordered by sequence column descending and derives current status (which Members have answered, whether all have answered) — this is the single derivation function every consumer (UI, nudge sweep in Story 2.3, override check in Story 2.4) must call rather than re-deriving status independently.
  - [ ] `lib/domain/stageGate/advanceIfComplete.ts` (or equivalent): checks derived status; only advances to the next queued question when every invited Member has an `answered` event for the current one (AC #1).
  - [ ] Domain layer imports only `lib/ports/*` — no direct Supabase client usage (AD-1); actual queries go through `lib/adapters/supabase/*`.
- [ ] App layer: Stage Gate UI (AC: #4, #5, #6, #7)
  - [ ] `app/trips/[tripId]/thread/` (extends Story 2.1's Thread screen): renders the current open Stage Gate question inline in/alongside the thread.
  - [ ] Structured-choice question rendering: `role="group"`/`fieldset`+`legend`, `aria-labelledby` referencing the question text, 2–4 `{components.button-secondary}` options (consumed from Story 8.1's component library).
  - [ ] Free-text question rendering: plain text input/submit for open-ended questions.
  - [ ] Realtime subscription to `stage_gate_events` (Supabase Realtime Postgres Changes, per AD-5, reusing the pattern established in Story 2.1) drives the live per-Member chip state without manual refresh.
  - [ ] `aria-live="polite"` region (or visually-hidden status element) announces new answers/stage advances, throttled/coalesced so multiple near-simultaneous answers don't flood the announcement queue (UX-DR13).
- [ ] Tests
  - [ ] Unit: `lib/domain/stageGate/answerQuestion` — appends correct event type/payload, never mutates a status column.
  - [ ] Unit: `lib/domain/stageGate/deriveStatus` — correctly identifies "all answered" vs. "N of M answered" from a sequence of events, including out-of-order `created_at` but correct sequence-column ordering (simulate near-simultaneous writes).
  - [ ] Unit: `lib/domain/stageGate/advanceIfComplete` — does not advance while any invited Member is missing an `answered` event; advances exactly once all have answered.
  - [ ] Integration/RLS: non-Members cannot read/write `stage_gates`/`stage_gate_events` for a Trip they don't belong to.
  - [ ] Integration: structured-choice question renders as `role="group"` with `aria-labelledby`; free-text question renders as a text input — verify both question-type branches.

## Dev Notes

- **AD-3 (append-only event log, sequence-column ordering):** `stage_gate_events` is the single source of truth for Stage Gate status. The rule is strict: no denormalized status column may exist on `stage_gates`, even a trigger-maintained one — a trigger only guards the write path that fires it, not a later unrelated `UPDATE` against the same column. "Current state" is defined as the row with the highest sequence-column value, explicitly not `created_at`, because timestamps are not guaranteed monotonic across processes/regions writing near-simultaneously. This distinction becomes load-bearing in Story 2.4's Override race condition (which reads this same event log to detect a same-moment `answered` vs. `overridden` race) — get the sequence-column-based derivation right here since 2.4 depends on it.
- **AD-4 (RLS-only):** all new tables (`stage_gates`, `stage_gate_events`) get RLS policies keyed off `trip_members`. No route/Server Action re-implements membership checks.
- **AD-5 (Realtime from Postgres):** reuses the Realtime Postgres Changes pattern established in Story 2.1 for Thread messages — apply the same approach to `stage_gate_events`, not a new broadcast channel.
- **UX-DR6 (structured-choice vs. free text):** the decision of which question type to use is data-driven (`question_type` column) per this story's own Stage Gate question definitions — bounded-answer questions must use structured-choice buttons, reserving free text only for genuinely open-ended questions. This mirrors the same buttons pattern used later for the poll card (Story 2.6, UX-DR7) — both are `{components.button-secondary}` instances, so consider sharing a low-level "grouped choice buttons" UI primitive between Stage Gate structured-choice and the poll card, though each has its own semantics (Stage Gate: one answer per Member advances the question; poll: one vote per Member with visible live tally).
- **UX-DR13 (live-region announcements):** this is the first story in the epic that needs a working `aria-live` announcement pattern for silent updates — establish it well since Stories 2.3, 2.4, and 2.6 all reuse the same mechanism for their own silent updates (Nudge note, Override system message, poll tally).
- **NFR-2/AD-5 (sub-2s):** the <2s end-to-end target is a target, not a hard test gate at this project's scale — but the realtime subscription plumbing must be genuinely live (CDC-driven), not polling-based, to have a realistic shot at it.
- General-knowledge note: the exact question-authoring mechanism (who writes the Stage Gate question sequence — hardcoded per-trip-type list vs. LLM-generated) is not specified in epics.md/EXPERIENCE.md for Group Discovery (EXPERIENCE.md explicitly flags Solo Discovery's question sequence as an undesigned gap, and does not specify Group Stage Gate's question source either beyond "the AI runs the Stage-Gated Q&A"). This story treats Stage Gate questions as pre-seeded/configured content the domain layer advances through; the mechanism for authoring/generating the question set itself is out of this story's scope and should be flagged for follow-up if not covered elsewhere in the epic.

### Project Structure Notes

- `lib/domain/stageGate/*` matches the Structural Seed's explicit `stageGate/` domain module name exactly (unlike Story 2.1's `thread/` extension) — no structural ambiguity here.
- `app/trips/[tripId]/thread/` continues to host both Thread messages (Story 2.1) and Stage Gate Q&A (this story) per the Structural Seed, which places Stage Gate under the same `thread/` route (`Group Discovery & Stage Gate (FR-5–FR-10) | lib/domain/stageGate, app/trips/[id]/thread`).

### Continuity Notes

- Story 2.1 establishes the Shared Thread (`threads`, `thread_messages`), the RLS-via-`trip_members` pattern, and the Realtime Postgres Changes subscription approach — this story extends the same Thread screen with Stage Gate question rendering and reuses the identical RLS/Realtime patterns rather than inventing new ones. Do not duplicate or diverge from Story 2.1's `trip_members`-keyed RLS convention or its Realtime CDC (not broadcast) approach.
- This story must not break Story 2.1's Thread message flow — Stage Gate questions/answers render alongside Thread messages in the same screen, but are a structurally separate concern (separate tables, separate event log) from `thread_messages`.
- This story's `deriveStatus` function and `stage_gate_events` sequence-column-based ordering are a hard dependency for Story 2.3 (Nudge sweep needs to know who hasn't answered) and Story 2.4 (Override race-condition check needs to compare event sequence order). Both later stories assume this story's event log and derivation function exist and are correct — do not defer the sequence-column ordering rule to "clean up later."

### References

- [Source: epics.md#Story 2.2: Staged, Gated Group Q&A]
- [Source: epics.md#AD-3, AD-4, AD-5]
- [Source: ARCHITECTURE-SPINE.md#AD-3 — StageGate, Confirmation-review, and Disruption are append-only event logs, not mutable-field state]
- [Source: ARCHITECTURE-SPINE.md#AD-4 — Authorization is RLS-only for user-facing code]
- [Source: ARCHITECTURE-SPINE.md#AD-5 — Realtime sync reads from Postgres, not a parallel pub/sub state]
- [Source: ARCHITECTURE-SPINE.md#Capability → Architecture Map — Group Discovery & Stage Gate]
- [Source: EXPERIENCE.md#Component Patterns — Structured choice buttons]
- [Source: EXPERIENCE.md#Accessibility Floor — Live-region announcements]
- [Source: EXPERIENCE.md#Interaction Primitives]

## Dev Agent Record

### Agent Model Used

Not yet implemented

### Debug Log References

None yet

### Completion Notes List

None yet

### File List

None yet
