# Story 1.3: Destination Suggestions with Rationale

Status: ready-for-dev

## Story

As a solo traveler who completed intake,
I want a set of destination suggestions each with a stated reason,
so that I can trust they're grounded in what I said, not generic.

## Acceptance Criteria

1. Given completed intake answers, when the system generates suggestions, then it returns multiple destinations via `LLMProvider`, each with a distinct, answer-grounded reason (no generic/boilerplate reason text) — FR-2.
2. Given the `LLMProvider` call returns `{status:'unavailable', reason}`, when suggestion generation fails, then the UI shows a retry affordance rather than crashing (AD-2).
3. The AI "thinking" pulse (UX-DR9) shows during generation, with a static "generating…" fallback under `prefers-reduced-motion`.
4. Given none of the suggestions land, when the user answers further refining questions, then a refreshed suggestion set is generated (FR-1/FR-2 edge case).

## Tasks / Subtasks

- [ ] Implement `LLMProvider` port and Claude adapter (AC: 1, 2)
  - [ ] Define `lib/ports/llmProvider.ts`: an interface with a method (e.g. `generateDestinationSuggestions(intakeAnswers): Promise<LLMResult<Suggestion[]>>`) returning the discriminated result `{ status: 'ok', data } | { status: 'unavailable', reason: 'rate_limited' | 'timeout' | 'content_filtered' | 'other' }` per AD-2 — never throw for a vendor-side failure
  - [ ] Implement `lib/adapters/claude/llmProvider.ts` — the first concrete `LLMProvider` adapter, using the Anthropic Claude API (`claude-sonnet-5` per ARCHITECTURE-SPINE.md Stack table), structured-output/tool-use to get back a typed suggestion list rather than free text to parse (per AD-7: LLM-prompted, not a trained ranking model) — vendor SDK (`@anthropic-ai/sdk`) is imported only inside this adapter file, never in `lib/domain` (AD-1)
  - [ ] Map Claude API failure modes (rate limit, timeout, content filter, other) into the `unavailable` discriminated result's `reason` field — no bare throw escapes the adapter for an expected vendor-side failure
- [ ] Implement suggestion-generation domain logic (AC: 1, 4)
  - [ ] Add `lib/domain/discovery/generateSuggestions.ts` (or equivalent) that takes the Trip's persisted intake answers (from Story 1.2) and calls `LLMProvider` through the port only — no `@anthropic-ai/sdk` import here (AD-1)
  - [ ] Prompt design ensures each returned suggestion carries a distinct, answer-grounded reason string — not generic/boilerplate text (AC 1); this is a prompting/output-shape concern to solve via structured output (e.g. tool-use schema requiring a `reason` field per suggestion tied to specific intake answers), not a rules engine (AD-7 forbids a proprietary matching model)
  - [ ] Persist the generated suggestion set against the Trip (so a page reload doesn't lose it) — decide and document the storage shape (e.g. a `destination_suggestions` table or a JSON column keyed to the intake-answers version) since this isn't explicitly specified in epics.md; flag as an implementation-time decision
  - [ ] Add a `refreshSuggestions` path that re-runs generation once the user has submitted refining answers via Story 1.2's refine flow (AC 4) — reuses the same generation entry point, just called again with the expanded answer set
- [ ] Build the Destination Suggestions UI (AC: 1, 2, 3, 4)
  - [ ] Build the suggestions screen (part of `app/trips/[tripId]/discovery/` flow) rendering each suggestion with its destination and distinct rationale text, using Story 8.1's `card` component
  - [ ] Show the AI "thinking" pulse (subtle avatar pulse per UX-DR9) while the `LLMProvider` call is in flight; under `prefers-reduced-motion: reduce`, render a static "generating…" label instead (AC 3) — this is one of only two continuously-animated elements in the product per EXPERIENCE.md Interaction Primitives, so implement the reduced-motion fallback exactly, not as an afterthought
  - [ ] On `{status:'unavailable'}`, render a retry affordance (e.g. a "try again" button re-invoking generation) instead of crashing the flow or showing a raw error (AC 2)
  - [ ] Wire a "none of these land" affordance that routes the user back into Story 1.2's refining-questions entry point, then on submission triggers `refreshSuggestions` and re-renders this screen with the new set (AC 4)
  - [ ] On selecting a suggestion, hand off to Story 1.4 (destination confirmation → First-Draft Itinerary) — this story's scope ends at "user has picked a destination from grounded suggestions"

## Dev Notes

- **AD-1**: this is the first story in the codebase to add a real `lib/adapters/claude/*` module. Keep `lib/domain/discovery` free of any `@anthropic-ai/sdk` import — everything vendor-specific (API key handling, request/response shape, Claude-specific error codes) stays inside the adapter.
- **AD-2**: `LLMProvider` methods return `{status:'ok', data} | {status:'unavailable', reason}` — never throw for a vendor-side failure. This is the first story to implement AD-2's LLM-side discriminated result (the price/flight-status side of AD-2 comes later in Stories 1.5/5.x/6.1). The calling UI must show a retry affordance, not crash, on `unavailable` (AC 2) — this pattern (retry affordance on `unavailable`) recurs for every LLM-backed flow in the product (Compromise Itinerary in Story 2.5, First-Draft/Replan generation), so get the UI pattern right here since it will likely be reused/copied.
- **AD-7**: destination suggestions must be LLM-prompted only — no proprietary trained ranking/embedding model. This directly shapes the implementation approach: prompt engineering + structured output, not a custom scoring algorithm.
- **UX-DR9**: the AI thinking pulse and the reduced-motion static fallback are both required, not optional polish — EXPERIENCE.md Interaction Primitives calls out that this is one of only two continuously-animated elements in the entire product and both "must respect `prefers-reduced-motion: reduce`."
- Testing standards: unit-test `generateSuggestions`/`refreshSuggestions` domain functions against a mocked `LLMProvider` port covering both the `ok` and `unavailable` (each `reason` variant) paths. The Claude adapter itself is better covered by an integration/contract test (or a recorded-fixture test) rather than hitting the live API in CI, given cost/flakiness concerns at hobby scale — mock or fixture the Anthropic response shape for adapter-level tests, reserve any live-API test for manual/occasional verification.
- General-knowledge note (not sourced from the docs): using Claude's tool-use/structured-output feature (a JSON-schema-constrained tool call) is the standard way to get a reliably-typed suggestion list back rather than parsing free-form prose — epics.md/ARCHITECTURE-SPINE.md don't specify the exact Anthropic API call shape, so this is an implementation detail grounded in general Claude API knowledge, not the source docs.

### Project Structure Notes

- Alignment: `lib/adapters/claude/` was scaffolded empty in Story 1.1; this story is its first real implementation. `lib/ports/llmProvider.ts` was scaffolded as a stub in Story 1.1; this story fills in its real interface.
- Variance to flag: epics.md does not specify a persistence shape for the generated suggestion set (unlike intake answers, which have an explicit "persisted against the Trip" AC in Story 1.2). This story's task list makes an implementation-time call to persist suggestions so a reload doesn't lose them — reasonable given NFR-2/general UX expectations, but not explicitly required by an epics.md AC, so flag it as an inferred requirement rather than a literal one.

### Continuity Notes

- Story 1.2 establishes: the persisted `intake_answers` (or equivalent) data this story reads as its `LLMProvider` prompt input, the RLS-keyed-off-`trip_members` pattern for any new Trip-scoped table this story adds, and the "refine" entry point/UI this story's "none of these land" affordance re-enters and then calls back into for a refreshed suggestion set. This story must not bypass Story 1.2's answer-persistence entry points by reading/writing intake data directly — it should read through Story 1.2's established domain functions/query shape.
- This story does not yet touch itinerary content at all (`lib/domain/itinerary` is untouched here) — that begins in Story 1.4, which is the next story and the first to invoke AD-12's `lib/domain/itinerary` write boundary.
- Hand-off to Story 1.4: Story 1.4 consumes "a selected destination and the original intake answers" as its trigger — Story 1.4 needs this story's suggestion-selection action to persist which destination was picked (as a discrete, queryable fact) before First-Draft Itinerary generation can begin.

### References

- [Source: epics.md#Story 1.3: Destination Suggestions with Rationale]
- [Source: epics.md#Requirements Inventory] (FR-2)
- [Source: ARCHITECTURE-SPINE.md#AD-1 — Domain logic never imports a vendor SDK directly]
- [Source: ARCHITECTURE-SPINE.md#AD-2 — External-service ports return a discriminated result, never throw-and-swallow]
- [Source: ARCHITECTURE-SPINE.md#AD-7 — No proprietary matching/recommendation model; suggestions and matching are LLM-prompted, not trained]
- [Source: ARCHITECTURE-SPINE.md#Stack] (Anthropic Claude API row)
- [Source: EXPERIENCE.md#Interaction Primitives] (AI thinking pulse, reduced-motion requirement)
- [Source: EXPERIENCE.md#Key Flows] (Flow 1 — UJ-1, steps 3-4, 8)

## Dev Agent Record

### Agent Model Used

Not yet implemented

### Debug Log References

None yet

### Completion Notes List

None yet

### File List

None yet
