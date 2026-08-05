# Story 1.2: Guided Solo Intake

Status: ready-for-dev

## Story

As a solo traveler with no destination in mind,
I want to answer a guided sequence of vibe/budget/preference questions,
so that I don't have to start from a blank search box.

## Acceptance Criteria

1. Given a new Solo Trip, when the user starts the intake, then the app asks a guided sequence of questions covering vibe, budget, and preferences as free-text answers (not bounded/structured-choice, per EXPERIENCE.md Flow 1).
2. Given the user completes the sequence, when their answers are submitted, then the answers are persisted against the Trip.
3. The user can answer additional/refining questions later to get a refreshed result (FR-1 consequence) without losing their original answers.

## Tasks / Subtasks

- [ ] Design the intake question sequence and domain model (AC: 1, 2, 3)
  - [ ] Add `lib/domain/discovery/intake.ts` (or equivalent) defining the guided question sequence (vibe, budget, preferences) as domain data — free-text answer type only, no bounded/structured-choice options for this flow, distinguishing it from Epic 2's Stage Gate structured-choice pattern (UX-DR6 explicitly reserves structured-choice for bounded-answer questions; Solo Discovery's vibe/budget/preference questions are the named example of genuinely open-ended, free-text questions)
  - [ ] Define an `IntakeAnswer` domain type (question id, free-text answer, `created_at`/version marker) that supports being appended to, not overwritten, so refining answers later doesn't destroy the original set (AC 3)
  - [ ] Note in code: this is a Gap area per EXPERIENCE.md Flow 1 ("Solo Discovery's exact question sequence and screen-by-screen UI were not designed or mocked in this session... the actual intake screens remain undesigned") — implement a reasonable guided vibe/budget/preferences sequence consistent with FR-1's "vibe, budget, and preferences" framing, and flag the specific question wording/count as an implementation-time decision, not a spec-derived requirement
- [ ] Persist intake answers (AC: 2, 3)
  - [ ] Author a `supabase/migrations/*` addition for an `intake_answers` (or similarly named) table scoped to `trip_id`, storing each free-text answer with enough structure to append refining answers later without deleting/overwriting prior rows
  - [ ] Apply RLS keyed off `trip_members` for the new table (AD-4) — only the Trip's sole Member (solo trip) can read/write their own intake answers
  - [ ] Implement the persistence entry point in `lib/domain/discovery` (e.g. `submitIntakeAnswers(tripId, answers)` and `submitRefiningAnswers(tripId, answers)`), called only from a Server Action in `app/trips/[tripId]/discovery`, never directly from the client against Supabase
- [ ] Build the Solo Discovery intake UI (AC: 1, 2, 3)
  - [ ] Build `app/trips/[tripId]/discovery/` guided question flow: one question at a time or a short form, free-text inputs for vibe/budget/preferences, using Story 8.1's shared components (card, button-primary for submit) where available
  - [ ] On completion, submit answers via the Server Action from the task above and transition toward Story 1.3's suggestion-generation entry point (this story stops at "answers persisted" — suggestion generation itself is Story 1.3's scope)
  - [ ] Add an "answer more/refine" affordance reachable after initial suggestions are generated (Story 1.3) that re-enters this same intake flow to collect additional answers without clearing the original set (AC 3) — this story should build the reusable refining-entry UI even though its trigger point (from a "none of these land" moment) is fully wired up in Story 1.3

## Dev Notes

- **AD-1**: `lib/domain/discovery` must only import from `lib/ports`/`lib/adapters` wrappers, never a vendor SDK directly — this story doesn't yet call `LLMProvider` (that's Story 1.3), but keep the layering consistent from the start so Story 1.3 slots in cleanly.
- **AD-4**: the new `intake_answers` table (or equivalent) needs a `trip_members`-keyed RLS policy exactly like `trips`/`trip_members` from Story 1.1 — no bespoke authorization check in the Server Action.
- **UX-DR6**: structured-choice buttons are reserved for bounded-answer questions (Stage Gate, Epic 2); this story's Solo Discovery questions are explicitly the free-text/open-ended counter-example named in UX-DR6 itself — do not build structured-choice UI here.
- EXPERIENCE.md Flow 1 step 2 confirms: "free-text answers, since this is a genuinely open-ended intake, not a bounded Stage Gate question."
- EXPERIENCE.md flags an explicit **Gap**: no mockup or exact question sequence exists for Solo Discovery. Treat the specific questions/screens as an implementation decision grounded in FR-1's "vibe, budget, preferences" framing, not a literal spec to follow verbatim.
- Testing standards: unit-test the domain-level `submitIntakeAnswers`/`submitRefiningAnswers` functions for the append-not-overwrite guarantee (AC 3) with a mocked adapter. Integration-test RLS on the new table the same way as Story 1.1's `trips`/`trip_members` (a non-member cannot read another Trip's intake answers).

### Project Structure Notes

- Alignment: continues the App Router + `lib/domain`/`lib/ports`/`lib/adapters` layering established in Story 1.1 — `app/trips/[tripId]/discovery/` was already scaffolded (empty) in Story 1.1's directory setup; this story fills it in.
- No architectural variance to flag — this story is domain logic + a new table + RLS policy, following the exact pattern Story 1.1 established.

### Continuity Notes

- Story 1.1 establishes: the Next.js App Router shell, the `lib/domain/*`/`lib/ports/*`/`lib/adapters/*` layering (AD-1), the Supabase project with `trips`/`trip_members` tables and RLS-keyed-off-`trip_members` authorization (AD-4), Supabase Auth magic-link sign-in, and the empty `app/trips/[tripId]/discovery/` route that Story 1.1's solo-create flow redirects into.
- This story must not re-implement its own authorization check — it inherits Story 1.1's RLS pattern verbatim for the new `intake_answers` table.
- This story builds directly on Story 1.1's Trip/Member domain entities (a Solo Trip already exists with the user as its sole Member by the time this story's flow begins) — it does not create Trips itself.
- Hand-off to Story 1.3: Story 1.3 consumes this story's persisted intake answers as the input to the `LLMProvider` suggestion call, and reuses this story's "refine" entry point when "none of the suggestions land."

### References

- [Source: epics.md#Story 1.2: Guided Solo Intake]
- [Source: epics.md#Requirements Inventory] (FR-1)
- [Source: ARCHITECTURE-SPINE.md#AD-1 — Domain logic never imports a vendor SDK directly]
- [Source: ARCHITECTURE-SPINE.md#AD-4 — Authorization is RLS-only for user-facing code; service-role jobs are a named, scoped exception]
- [Source: EXPERIENCE.md#Key Flows] (Flow 1 — UJ-1, step 2 and the Gap note)
- [Source: EXPERIENCE.md#Component Patterns] (Structured choice buttons row — free text reserved for open-ended questions)

## Dev Agent Record

### Agent Model Used

Not yet implemented

### Debug Log References

None yet

### Completion Notes List

None yet

### File List

None yet
