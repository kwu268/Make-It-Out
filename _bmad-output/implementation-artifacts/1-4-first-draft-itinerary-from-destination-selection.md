# Story 1.4: First-Draft Itinerary from Destination Selection

Status: ready-for-dev

## Story

As a solo traveler,
I want a First-Draft Itinerary built automatically once I pick a destination,
so that I get a real plan without extra manual input.

## Acceptance Criteria

1. Given a selected destination and the original intake answers, when the user confirms their pick, then a First-Draft Itinerary is generated with no additional manual input required beyond the destination selection — FR-3.
2. The itinerary is written only by `lib/domain/itinerary`'s own entry points (AD-12), not by the discovery domain directly.
3. The loading state follows UX-DR9 (AI thinking pulse, reduced-motion-aware).

## Tasks / Subtasks

- [ ] Establish `lib/domain/itinerary` as the sole itinerary writer (AC: 2)
  - [ ] Create `lib/domain/itinerary/` module (already stubbed empty in Story 1.1's scaffold) with its first real entry point, e.g. `createFirstDraft(tripId, destination, intakeAnswers): Promise<Itinerary>` — this is the one and only write path for itinerary content this story introduces, per AD-12 ("`lib/domain/itinerary` is the only module that writes to the itinerary content table, via entry points it owns")
  - [ ] Author a `supabase/migrations/*` addition for an itinerary content table (`itineraries`, scoped to `trip_id`, with a `kind`/`source` marker distinguishing First-Draft vs. Compromise vs. Replanned content for forward-compatibility with Stories 2.5/6.2) and RLS keyed off `trip_members` (AD-4)
  - [ ] Ensure `lib/domain/discovery` (or any other domain module) never writes to the itinerary table directly — `lib/domain/discovery`'s job in this flow is only to call `lib/domain/itinerary`'s `createFirstDraft(...)` entry point, passing the selected destination and intake answers, and it holds no itinerary-table write access itself (AC 2; this is the first place AD-12's "discipline" constraint is actually exercised, since Epic 1 is discovery's only consumer this early)
- [ ] Implement First-Draft generation via `LLMProvider` (AC: 1)
  - [ ] Extend/reuse `lib/ports/llmProvider.ts` with a method for itinerary generation (e.g. `generateFirstDraftItinerary(destination, intakeAnswers): Promise<LLMResult<ItineraryContent>>`) returning the same discriminated `{status:'ok', data} | {status:'unavailable', reason}` shape as Story 1.3's suggestion call (AD-2)
  - [ ] Implement the corresponding method in `lib/adapters/claude/llmProvider.ts` (extends the adapter built in Story 1.3, not a separate one) — structured output producing a day-by-day plan shape `lib/domain/itinerary` can persist directly
  - [ ] Wire `createFirstDraft(...)` to: call `LLMProvider` for itinerary content, then on `ok` persist via the itinerary table write path from the task above; on `unavailable`, propagate the discriminated result up so the UI can show a retry affordance (consistent with Story 1.3's established pattern for `LLMProvider` failures)
- [ ] Build the destination-confirmation → itinerary UI (AC: 1, 3)
  - [ ] Add a destination-confirmation step after Story 1.3's suggestion selection (e.g. "Build my itinerary" confirm action) that requires no additional manual input beyond the destination pick itself (AC 1) — do not introduce a new form/question step here that isn't already covered by the intake answers
  - [ ] Show the AI thinking pulse during generation per UX-DR9, with the `prefers-reduced-motion` static "generating…" fallback (AC 3) — reuse the same pulse component/pattern built in Story 1.3 rather than re-implementing it
  - [ ] Build the First-Draft Itinerary view under `app/trips/[tripId]/itinerary/` (scaffolded empty in Story 1.1) rendering the generated day-by-day plan
  - [ ] On `LLMProvider` `unavailable`, show a retry affordance consistent with Story 1.3's pattern (AD-2) rather than crashing the flow, even though this specific AC list doesn't restate the retry requirement verbatim — it follows directly from AD-2 binding this port's every consumer

## Dev Notes

- **AD-12** is this story's central constraint: `lib/domain/itinerary` must be the itinerary content table's only writer, via entry points it owns (`createFirstDraft(...)` here; `applyCompromise(...)` and `applyReplan(...)` arrive in Epics 2 and 6 respectively, reusing the same table/module). Getting this boundary right in Story 1.4 — the first story to touch itinerary content at all — sets the pattern every later itinerary-writing story (2.5, 6.2) must follow without modification.
- **AD-2**: itinerary generation via `LLMProvider` must return the same discriminated result shape as Story 1.3's suggestion call — `{status:'ok', data} | {status:'unavailable', reason}`, never a bare throw.
- **UX-DR9**: reuse, don't re-derive, the AI thinking pulse + reduced-motion fallback built in Story 1.3 — this is the second of the product's only two continuously-animated elements' use sites (Solo Discovery's suggestion generation and First-Draft Itinerary generation are explicitly grouped together as one "Loading" state pattern in EXPERIENCE.md State Patterns: "also covers Solo Discovery's destination-suggestion and First-Draft Itinerary generation, FR-2/FR-3").
- Testing standards: unit-test `lib/domain/itinerary/createFirstDraft` against a mocked `LLMProvider` port (both `ok` and `unavailable` paths) and assert it is the only code path invoked to write the itinerary table (i.e. no other domain module under test writes to it). Integration-test that a Server Action in `app/trips/[tripId]/itinerary` cannot bypass `lib/domain/itinerary`'s entry point to write the table directly — this is best enforced by code review/lint convention (no other module imports the itinerary table's adapter-level write function) rather than a runtime test alone, since AD-12 is a structural discipline constraint.

### Project Structure Notes

- Alignment: `app/trips/[tripId]/itinerary/` and `lib/domain/itinerary/` were both scaffolded empty in Story 1.1; this story is their first real implementation, consistent with the App Router + domain/ports/adapters layering.
- No variance to flag — this story is a direct, first-time exercise of AD-12 as written in ARCHITECTURE-SPINE.md, with no deviation.

### Continuity Notes

- Story 1.3 establishes: the `LLMProvider` port (`lib/ports/llmProvider.ts`) and its Claude adapter (`lib/adapters/claude/llmProvider.ts`), the discriminated-result handling pattern (`ok`/`unavailable` with retry-affordance UI) this story reuses for itinerary generation, the AI thinking pulse + reduced-motion fallback component this story reuses, and the persisted destination-selection fact this story's `createFirstDraft(...)` call reads as its `destination` input. This story must not re-implement a second `LLMProvider` adapter or a second thinking-pulse component — it extends Story 1.3's.
- This story must not let `lib/domain/discovery` (Story 1.2/1.3's module) write itinerary content directly — the hand-off from discovery to itinerary generation must go through `lib/domain/itinerary`'s own entry point, per AD-12, even though both modules are conceptually "part of the solo discovery flow" from a UX standpoint.
- Hand-off to Story 1.5: Story 1.5 assumes a First-Draft Itinerary already exists for the Trip ("As a solo traveler with a First-Draft Itinerary...") — it does not modify itinerary content itself, only adds flight-search results alongside it, so it does not need to call into `lib/domain/itinerary`'s write entry points at all.

### References

- [Source: epics.md#Story 1.4: First-Draft Itinerary from Destination Selection]
- [Source: epics.md#Requirements Inventory] (FR-3)
- [Source: ARCHITECTURE-SPINE.md#AD-2 — External-service ports return a discriminated result, never throw-and-swallow]
- [Source: ARCHITECTURE-SPINE.md#AD-12 — Post-replan itinerary content has exactly one writer]
- [Source: ARCHITECTURE-SPINE.md#Capability → Architecture Map] (Solo Discovery row)
- [Source: EXPERIENCE.md#State Patterns] (Loading row — grouping First-Draft Itinerary generation with Solo Discovery's suggestion generation)
- [Source: EXPERIENCE.md#Key Flows] (Flow 1 — UJ-1, step 5)

## Dev Agent Record

### Agent Model Used

Not yet implemented

### Debug Log References

None yet

### Completion Notes List

None yet

### File List

None yet
