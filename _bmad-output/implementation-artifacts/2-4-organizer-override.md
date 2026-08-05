# Story 2.4: Organizer Override

Status: ready-for-dev

## Story

As the trip Organizer,
I want to manually resolve a Stage Gate that's stalled past the Nudge window,
so that the group doesn't get stuck indefinitely.

## Acceptance Criteria

1. Given the 48h Nudge window has elapsed with no response, when the Organizer views the Stage Gate, then an Override control becomes available (FR-8).
2. Given the Override control is available, when the Organizer uses it, then the stage advances without the missing Member's answer (FR-8).
3. Given the Override is used, when it completes, then an `overridden` event is appended to `stage_gate_events` (AD-3).
4. Given an `overridden` event has been appended, when the Stage Gate bar renders, then it collapses to a compact resolved summary line that stays visible — it never disappears once resolved (UX-DR5).
5. Given the missing Member submits their answer at the same moment the Organizer clicks Override (a race), when both actions occur, then the Override action re-checks current Stage Gate status immediately before acting.
6. Given that re-check, when an `answered` event already landed first (determined by event sequence order per AD-3's bigserial sequence column, not by wall-clock timestamp), then the answer wins and the Override becomes a no-op.
7. Given the Override became a no-op due to a won race, when the Organizer is informed, then the result is surfaced back to them explicitly (e.g. "Marcus answered — no override needed") — not silently applied on top of a stale view, and no `overridden` event is appended in this case.
8. Given the Override is used (the non-race, successful path), when it completes, then a plain-language system message posts to the whole thread (e.g. "Jordan advanced without Marcus's answer · just now") with no extra confirmation dialog required — transparency is the confirmation.
9. Given the Override control is rendered, when built, then it is a real, focusable `<button>` element carrying the click handler — not a `div` with `onclick` (UX-DR14).

## Tasks / Subtasks

- [ ] Domain layer: Override with race-safe re-check (AC: #2, #3, #5, #6, #7)
  - [ ] `lib/domain/stageGate/overrideStageGate.ts`: the sole entry point for the Override action. Implementation must, within a single transaction/atomic operation (not two sequential round-trips vulnerable to a TOCTOU gap):
    1. Re-query `stage_gate_events` for the target Stage Gate question, ordered by the bigserial sequence column descending (reusing/calling `lib/domain/stageGate/deriveStatus` from Story 2.2, or an equivalent sequence-ordered read within the same transaction).
    2. If an `answered` event for the missing Member already exists at a higher sequence position than any prior state the Organizer's client had observed (i.e., the Member has in fact answered by the time this write is attempted), return a typed "already answered, no-op" result — do not append an `overridden` event.
    3. Otherwise, append the `overridden` event to `stage_gate_events` and advance the stage.
  - [ ] Use a DB-level guard (e.g. a serializable/`SELECT ... FOR UPDATE`-style row lock on the Stage Gate row, or an equivalent Postgres transaction-isolation mechanism, or a unique constraint that makes a late `overridden` event impossible once an `answered` event for every Member already exists) so the re-check-then-append sequence is atomic against a concurrent `answered` insert — a plain "read status, then separately insert `overridden`" without a locking/transactional guarantee reintroduces the exact race this AC exists to close.
  - [ ] Return a discriminated result type from `overrideStageGate` (e.g. `{status: 'overridden', ...} | {status: 'no-op-already-answered', memberName}`) so the calling UI can render either the system message (AC #8) or the "no override needed" message (AC #7) correctly.
  - [ ] Domain layer imports only `lib/ports/*` — no direct Supabase client usage (AD-1).
- [ ] Domain layer: system message posting (AC: #8)
  - [ ] On a successful Override, `overrideStageGate` (or a function it calls) posts a system message to `thread_messages` (Story 2.1's table) with `author_type` distinguishing it as a system/AI-authored message, containing the plain-language transcript text (e.g. "Jordan advanced without Marcus's answer · just now").
  - [ ] No confirmation dialog is required or built anywhere in this flow — the Override action itself, followed by the transparent system message, is the complete interaction (per EXPERIENCE.md's explicit "no extra confirmation dialog" rule).
- [ ] App layer: authorization + control gating (AC: #1)
  - [ ] `app/trips/[tripId]/thread/` (extends Stories 2.1/2.2/2.3's Thread screen): the Override control is rendered only when the current derived Stage Gate status shows a Member outstanding past 48h since their `nudge_sent` event (or the original 48h window start, per Story 2.3's window definition) — reuse Story 2.2's `deriveStatus` for this check, not a new independent query.
  - [ ] Server-side, the Override Server Action itself must also verify the caller's `role: organizer` in `trip_members` before invoking `overrideStageGate` — this is a role check (organizer vs. member), which is distinct from and additional to the RLS Trip-membership check (AD-4); RLS confirms Trip membership, but "is this specific Member the Organizer" is a business rule the domain/Server Action layer must enforce explicitly since a non-organizer Member is still an authenticated Trip member under RLS.
- [ ] UI: Override control + resolved summary + accessibility (AC: #4, #7, #8, #9)
  - [ ] Override control implemented as a real `<button>` (not a `div` with `onclick`), consuming Story 8.1's `{components.button-secondary}` styling (UX-DR14).
  - [ ] On successful Override, the Stage Gate bar collapses to the compact resolved summary line (e.g. "✓ Stage advanced") and remains permanently visible/rendered thereafter — never removed from the DOM/view once resolved (UX-DR5).
  - [ ] On a no-op race result, render the "Marcus answered — no override needed" message inline to the Organizer (transient UI feedback, not a Thread system message, since nothing actually happened to announce to the group) rather than silently refreshing the view with no explanation.
  - [ ] `aria-live="polite"` announcement for both outcomes: the Override system message posting to the Thread, and the resolved Stage Gate bar's collapse (UX-DR13, reusing the live-region pattern established in Story 2.2).
- [ ] Tests
  - [ ] Unit: `lib/domain/stageGate/overrideStageGate` — successful path appends `overridden` event and returns the correct discriminated result.
  - [ ] Unit/race-condition test: simulate a concurrent `answered` insert landing (by sequence order) before the Override's atomic check-and-append completes — assert no `overridden` event is appended and the function returns the no-op result. This is the story's highest-priority test; write it as an explicit concurrency test (e.g. two near-simultaneous transactions against a real or emulated Postgres instance) rather than relying only on a unit test with mocked sequencing, since the correctness claim here is fundamentally about transactional/locking behavior, not just function logic.
  - [ ] Unit: Override attempted by a non-organizer Member is rejected before any event is appended.
  - [ ] Integration: Override control does not render/is disabled before the 48h window has elapsed.
  - [ ] UI/accessibility: Override control is a real `<button>`, keyboard-focusable and activatable via Enter/Space (native button behavior); resolved summary line persists in the DOM after collapse.

## Dev Notes

- **This story's central risk is the race condition in AC #5–#7 — treat it as the primary design constraint, not an edge-case afterthought.** AD-3's rule that "current state" is defined by the append-only event log's highest-sequence row (not wall-clock time) is exactly what makes a correct resolution possible: the Override logic must not trust a Stage Gate status snapshot the Organizer's client fetched even milliseconds earlier — it must re-derive status inside the same atomic operation that would append the `overridden` event. A naive implementation (`if (memberHasNotAnswered) { insertOverriddenEvent() }` as two separate steps) is exactly the bug this AC exists to prevent, because the Member's `answered` event could land in the gap between the check and the insert.
- **AD-3 (append-only, sequence-column ordering):** builds directly on Story 2.2's `stage_gate_events` table and `deriveStatus` function. `overridden` is the third of the three fixed event types (`answered`, `nudge_sent`, `overridden`) already reserved in that table's enum. No denormalized status column may be added to make this "simpler" — the event log stays the single source of truth even under this race-condition pressure.
- **AD-4 (RLS + explicit role check):** RLS confirms the Organizer is a Trip Member, but does not by itself distinguish `role: organizer` from `role: member` for the purposes of "who may invoke Override" — that authorization is a business rule this story's domain/Server Action layer must check explicitly (query `trip_members.role` for the caller), on top of (not instead of) RLS.
- **UX-DR5 (Stage Gate bar):** the resolved-and-collapsed-but-never-disappearing bar is the same transparency principle EXPERIENCE.md ties directly to Override — "preserving a visible record, consistent with the transparency principle set for Override." Do not implement the collapse as a client-side-only visual state that resets on reload; it must be derived from the persisted `overridden` event so a page refresh still shows the resolved summary.
- **UX-DR14 (real `<button>`, load-bearing remediation):** this is one of the three explicitly named per-element remediation items in EXPERIENCE.md's Accessibility Floor (the demo's `override-btn` already has a real `onclick` handler on a `div` — the fix is only the element type, not the behavior). Do not carry a `div`/`onclick` pattern forward from any reference mockup.
- **EXPERIENCE.md Interaction Primitives — "no extra confirmation dialog":** explicitly called out as a deliberate exception to the product's general "confirm-before-action" rule (reserved for hard-to-reverse operations like deleting a trip) — Override is already a deliberate, transparently-logged action, and the system message posted to the whole group after the fact is treated as the confirmation. Do not add a "Are you sure?" modal.
- General-knowledge flag: the exact Postgres mechanism for the atomic check-and-append (row-level lock via `SELECT ... FOR UPDATE`, `SERIALIZABLE` isolation, or a constraint-based approach) is an implementation choice not specified in ARCHITECTURE-SPINE.md — AD-3 mandates the sequence-column-based *logical* ordering rule but does not prescribe the specific Postgres concurrency-control primitive. This is standard Postgres transaction-isolation knowledge, not sourced from the provided docs; choose whichever mechanism the project's Supabase/Postgres conventions elsewhere in the codebase favor once other stories establish a precedent, and document the choice in this story's Completion Notes when implemented.

### Project Structure Notes

- `lib/domain/stageGate/overrideStageGate.ts` extends the same `stageGate/` domain module as Stories 2.2 and 2.3 — no new domain module required, consistent with the Structural Seed's `stageGate/` naming.
- The Override control lives in the same `app/trips/[tripId]/thread/` screen as the rest of the Stage Gate bar (Stories 2.2/2.3) — no separate route.

### Continuity Notes

- Story 2.2 establishes `stage_gate_events`, the `deriveStatus` sequence-column-based derivation function, and the Stage Gate bar UI — this story's race-condition-safe re-check must call into (or be logically consistent with) that same derivation, not a divergent one, since the whole point of AD-3's ordering rule is that every consumer agrees on what "current state" means.
- Story 2.3 establishes the `nudge_sent` event and the 48h-window concept the Override control's visibility is gated on (AC #1) — this story reads that same window/event, it does not redefine "48h" independently.
- This story must not allow the Override path to bypass Story 2.1's RLS/AD-4 authorization model — the additional organizer-role check here is layered on top of RLS, not a replacement for it.
- This story's `overridden` event and its resulting Stage Gate advance are what unblocks the group's Q&A flow to reach the point where Story 2.5 (Compromise Itinerary Generation) can run — Story 2.5 triggers "when the Stage Gate completes," which includes completion via a successful Override, not only via full organic consensus. Story 2.5 must treat an Override-completed Stage Gate identically to an all-answered one when deciding to generate the Compromise Itinerary.

### References

- [Source: epics.md#Story 2.4: Organizer Override]
- [Source: epics.md#AD-3]
- [Source: ARCHITECTURE-SPINE.md#AD-3 — StageGate, Confirmation-review, and Disruption are append-only event logs, not mutable-field state]
- [Source: ARCHITECTURE-SPINE.md#AD-4 — Authorization is RLS-only for user-facing code]
- [Source: EXPERIENCE.md#Component Patterns — Stage Gate bar]
- [Source: EXPERIENCE.md#Interaction Primitives — Confirm-before-action / Override needs no extra confirmation dialog]
- [Source: EXPERIENCE.md#Voice and Tone — Override system message copy example]
- [Source: EXPERIENCE.md#Accessibility Floor — Load-bearing build note, Override control button remediation]
- [Source: EXPERIENCE.md#Key Flows — Flow 2 UJ-2, steps 6-8]

## Dev Agent Record

### Agent Model Used

Not yet implemented

### Debug Log References

None yet

### Completion Notes List

None yet

### File List

None yet
