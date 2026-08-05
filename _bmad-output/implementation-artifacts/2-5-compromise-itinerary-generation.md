# Story 2.5: Compromise Itinerary Generation

Status: ready-for-dev

## Story

As a group with divergent preferences,
I want the AI to propose one itinerary blending what we each want,
so that we don't have to negotiate from scratch.

## Acceptance Criteria

1. Given two-way or N-way divergent preference sets among the group's Members, when the Stage Gate completes, then the system proposes a single Compromise Itinerary referencing elements of each preference set (FR-9).
2. Given the Compromise Itinerary is generated, when generation runs, then it is a prompted `LLMProvider` call — never a separately trained ranking/embedding model (AD-7).
3. Given the `LLMProvider` call returns `{status: 'unavailable'}`, when generation fails, then the UI shows a retry affordance rather than crashing (AD-2).
4. Given the Compromise Itinerary is accepted, when it is written, then it is written only via `lib/domain/itinerary`'s `applyCompromise(...)` entry point (AD-12) — no other module writes itinerary rows directly.
5. Given all Members' stated preferences turn out identical — no actual divergence — when the Stage Gate completes, then the system builds the itinerary directly from that shared preference set rather than fabricating a "blend" framed as a compromise between preferences that never differed.

## Tasks / Subtasks

- [ ] Trigger: Stage Gate completion hook (AC: #1, #5)
  - [ ] Extend `lib/domain/stageGate/advanceIfComplete.ts` (Story 2.2) or add a completion-event listener so that when the Stage Gate reaches its final completed state (either via full organic `answered` consensus per Story 2.2, or via a Story 2.4 `overridden` resolution — both count as "the Stage Gate completes" per Story 2.4's Continuity Notes), a Compromise Itinerary generation request is initiated exactly once per Stage Gate completion (guard against duplicate triggering from a retriggered/re-subscribed client).
  - [ ] Gather all Members' recorded preference answers (from `stage_gate_events` `answered` events across the full Stage Gate question set) as the input to generation.
- [ ] Domain layer: divergence detection + prompted generation (AC: #1, #2, #5)
  - [ ] `lib/domain/itinerary/generateCompromiseItinerary.ts` (or similarly named entry point within `lib/domain/itinerary/*`): compares Members' preference answers; if they diverge (two-way or N-way), constructs a prompt referencing each distinct preference set and calls `LLMProvider` (via `lib/ports/llmProvider.ts`) to produce a proposed itinerary blending elements of each.
  - [ ] If all Members' preference answers are identical (no divergence), the same function (or an explicit branch within it) builds the itinerary directly from the shared preference set — still via `LLMProvider` for itinerary content generation (consistent with AD-7's "LLM-prompted, not trained" rule for itinerary content generally, per Epic 1's Story 1.4 precedent), but without prompting the model to fabricate a "blend" narrative between preferences that never actually differed (AC #5). Frame this branch's prompt/output accordingly (e.g. no "compromise" language when there was nothing to compromise on).
  - [ ] `LLMProvider` call returns the discriminated `{status: 'ok', data} | {status: 'unavailable', reason}` result (AD-2) — domain function propagates this typed result to the caller rather than throwing.
  - [ ] Domain layer (`lib/domain/itinerary/*`, `lib/domain/stageGate/*`) imports only from `lib/ports/*` — no direct LLM vendor SDK import (AD-1); the concrete adapter lives in `lib/adapters/claude/*`.
- [ ] Domain layer: sole-writer entry point (AC: #4)
  - [ ] `lib/domain/itinerary/applyCompromise.ts`: the only function that writes the accepted Compromise Itinerary content to the itinerary table. `generateCompromiseItinerary` produces a proposal; a separate acceptance step (this story posts the proposal; Story 2.6's poll approval is what triggers acceptance) calls `applyCompromise(...)` to persist it as the Trip's current itinerary content.
  - [ ] Confirm `lib/domain/stageGate/*` never calls into the itinerary table directly — it only calls `lib/domain/itinerary`'s entry points, preserving AD-12's sole-writer invariant across the Stage-Gate-to-Itinerary boundary this story sits on.
- [ ] App layer: posting the proposal + retry UI (AC: #1, #3)
  - [ ] Post the generated Compromise Itinerary proposal as an AI-authored message in the Shared Thread (`thread_messages`, Story 2.1's table) so it's visible in-context, ahead of Story 2.6's poll card rendering against it.
  - [ ] `app/trips/[tripId]/thread/` (or `app/trips/[tripId]/itinerary/`, per the Structural Seed's separate `itinerary/` route for itinerary content views) renders the Compromise Itinerary card with real heading/landmark structure (UX-DR13, Overview/Stage-Gate/Compromise-Itinerary-card semantic structure requirement carried over from the cross-cutting Accessibility Floor).
  - [ ] On `{status: 'unavailable'}`, render a retry affordance (button re-invoking generation) rather than a crash or dead-end state — mirrors the same AD-2 retry pattern established in Epic 1 Story 1.3 (destination suggestions) and Story 1.4.
  - [ ] AI "thinking" pulse (UX-DR9) shows during generation, with a static "generating…" fallback under `prefers-reduced-motion`.
- [ ] Tests
  - [ ] Unit: `generateCompromiseItinerary` — divergent preference sets produce a prompt referencing each; identical preference sets take the non-"compromise"-framed branch (AC #5) and never fabricate blend language.
  - [ ] Unit: `LLMProvider` returning `{status: 'unavailable'}` is propagated as a typed result, not thrown.
  - [ ] Unit: `applyCompromise` is the only function invoked to persist itinerary content from this flow — verify no other code path in `lib/domain/stageGate` or `lib/domain/itinerary`'s compromise-generation path writes itinerary rows directly.
  - [ ] Integration: Stage Gate completion (both organic all-answered and Override-driven) triggers exactly one Compromise Itinerary generation request, not zero and not a duplicate.
  - [ ] UI: retry affordance renders and re-triggers generation on an `unavailable` result.

## Dev Notes

- **AD-7 (LLM-prompted, never trained):** Compromise Itinerary generation must go through `LLMProvider` as a prompted call against domain data (Members' preference answers) — this story must not introduce or assume any custom ranking/embedding/matching model. This is one of AD-7's two explicitly named bindings (destination suggestions in Epic 1 being the other) — consistency with Epic 1's established `LLMProvider` prompting pattern is expected, not a fresh design.
- **AD-2 (discriminated result, never throw-and-swallow):** `LLMProvider.generate(...)`-style calls return `{status: 'ok', data} | {status: 'unavailable', reason: 'rate_limited' | 'timeout' | 'content_filtered' | 'other'}` — the calling UI (this story's Compromise Itinerary card) shows a retry affordance on `unavailable`, matching the pattern Epic 1 Stories 1.3/1.4 already established for `LLMProvider`-backed flows. Do not let a vendor-side failure crash the flow or hang indefinitely.
- **AD-12 (sole writer of itinerary content):** `lib/domain/itinerary` owns `applyCompromise(...)` as one of its named entry points (alongside `applyReplan(...)` from Epic 6). `lib/domain/stageGate` and `lib/domain/discovery` (Epic 1) must never write itinerary rows themselves — they call into `lib/domain/itinerary`'s entry points. This story is a key point where that boundary is exercised: Stage Gate completion is the trigger, but Itinerary is still the sole writer.
- **AD-3 relevance (indirect):** while Compromise Itinerary content itself is plain CRUD via AD-12 (not an AD-3 event log — per the Consistency Conventions table, "everything else... is plain CRUD with `updated_at`" except the three named event-log families), the trigger for this story (Stage Gate completion) is itself derived from the `stage_gate_events` event log established in Stories 2.2/2.4 — this story is a consumer of that derived status, not a modifier of it.
- **UX-DR9 (AI thinking pulse):** reuse the same subtle avatar pulse + `prefers-reduced-motion` static fallback pattern already required for Solo Discovery generation (Epic 1 Stories 1.3/1.4) — this is a shared, cross-cutting UX requirement, not a bespoke animation for this story.
- **UX-DR13 (semantic structure):** the Compromise Itinerary card is one of the three surfaces EXPERIENCE.md's Accessibility Floor explicitly names as requiring real heading/landmark structure (alongside Overview's synthesis row and the Stage Gate bar) — do not render it as an undifferentiated block within the Thread message stream.
- Dependency note: per epics.md's Wave table, Epic 2 depends on Epic 1's Trip/Member/Itinerary scaffold. Specifically, this story assumes `lib/domain/itinerary` and its base itinerary content table already exist from Epic 1 (Story 1.4, First-Draft Itinerary) — this story extends that same module with a second entry point (`applyCompromise`) rather than creating the itinerary domain module from scratch.

### Project Structure Notes

- `lib/domain/itinerary/applyCompromise.ts` lives in the `itinerary/` domain module per the Structural Seed's explicit listing (`trip/ discovery/ stageGate/ itinerary/ confirmation/ priceWatch/ disruption/ expense/ notification/`) — no ambiguity, this module is shared with Epic 1 and later Epic 6.
- The generation-trigger logic straddles two domain modules (`stageGate/` detecting completion, `itinerary/` performing generation+write) — this cross-module call must flow one direction only (`stageGate` calls into `itinerary`'s entry points), consistent with AD-12's sole-writer rule; `itinerary/` must not need to import from `stageGate/` to satisfy this flow.
- Whether the Compromise Itinerary card renders inside `app/trips/[tripId]/thread/` (as a Thread message) or `app/trips/[tripId]/itinerary/` (the Structural Seed's dedicated itinerary route) or both (message in Thread linking to/mirrored on the Itinerary screen) is not fully specified in epics.md/EXPERIENCE.md — EXPERIENCE.md's Key Flow 2 describes the AI proposing it "in the Shared Thread" (step 3) while the Structural Seed separately lists `itinerary/` as the route for "First-Draft / Compromise / Replanned itinerary views." Treat this as: the proposal posts as a Thread message (matching Key Flow 2 and Story 2.6's poll-in-thread requirement) and the same content is also viewable on the dedicated Itinerary screen once accepted — flag this dual-surface assumption for confirmation during implementation if it proves ambiguous against Epic 1's Story 1.4 itinerary-viewing UI.

### Continuity Notes

- Story 2.2 establishes the Stage Gate question set and `stage_gate_events`-derived "all answered" completion signal this story triggers on. Story 2.4 establishes that an `overridden` resolution also counts as Stage Gate completion — this story must treat both completion paths identically when deciding to generate the Compromise Itinerary, per Story 2.4's Continuity Notes already flagging this forward dependency.
- This story must not break Stories 2.2–2.4's Stage Gate event-log/derivation behavior — it only reads from `deriveStatus`'s completion signal, it does not write to `stage_gate_events`.
- This story produces the Compromise Itinerary proposal that Story 2.6 (In-Thread Poll for Itinerary Approval) immediately builds on — Story 2.6's poll card renders against the specific Compromise Itinerary this story posts, and a poll "approve" vote is what should ultimately trigger the `applyCompromise(...)` acceptance write (vs. this story's own generation step, which produces the proposal content). Clarify in Story 2.6's implementation exactly which step calls `applyCompromise(...)` — proposal-time (optimistic write, then poll only gates visibility) vs. approval-time (poll approval is what triggers the persisting write) — since epics.md's Story 2.5 AC states "the accepted Compromise Itinerary is written only via `applyCompromise(...)`," implying the write happens at acceptance, not at proposal-generation time; this story should generate and post the proposal without calling `applyCompromise(...)` until Story 2.6's approval flow triggers it.

### References

- [Source: epics.md#Story 2.5: Compromise Itinerary Generation]
- [Source: epics.md#AD-2, AD-7, AD-12]
- [Source: epics.md#Story 2.6: In-Thread Poll for Itinerary Approval]
- [Source: ARCHITECTURE-SPINE.md#AD-2 — External-service ports return a discriminated result, never throw-and-swallow]
- [Source: ARCHITECTURE-SPINE.md#AD-7 — No proprietary matching/recommendation model; suggestions and matching are LLM-prompted, not trained]
- [Source: ARCHITECTURE-SPINE.md#AD-12 — Post-replan itinerary content has exactly one writer]
- [Source: ARCHITECTURE-SPINE.md#Capability → Architecture Map — Group Discovery & Stage Gate]
- [Source: EXPERIENCE.md#Accessibility Floor — Semantic structure, Compromise Itinerary card]
- [Source: EXPERIENCE.md#Key Flows — Flow 2 UJ-2, steps 1-4]

## Dev Agent Record

### Agent Model Used

Not yet implemented

### Debug Log References

None yet

### Completion Notes List

None yet

### File List

None yet
