# Story 4.2: Screenshot/Photo Confirmation Parsing

Status: ready-for-dev

## Story

As a user,
I want to submit a screenshot of a confirmation and have it parsed automatically,
so that I don't have to retype it.

## Acceptance Criteria

1. Given a submitted screenshot/photo, when `ConfirmationParser.parse()` runs, then common formats (flight, hotel) parse into structured fields (dates, provider, price) without manual re-entry (FR-12).
2. Given a successful parse, when the result is returned, then it is shown to the user for review before being marked booked — no silent auto-confirmation (NFR-3/AD-8).
3. Given parsing fails outright, when the failure occurs, then a `parse_failed` event is appended to `confirmation_events` (AD-8) and the UI falls back to prompting typed entry (Story 4.1) rather than silently discarding the submission.
4. Given a submitted screenshot, when it is stored, then it is stored under the shared `source_material` convention (`trip_id`, `captured_at`, `linked_confirmation_id`) that Epic 4's retention story (Story 4.4) reads from (AD-6).

## Tasks / Subtasks

- [ ] Ports and adapters: ConfirmationParser (AC: #1, #3)
  - [ ] `lib/ports/confirmationParser.ts`: define the `ConfirmationParser` interface with `parse(input): Promise<{ status: 'parsed', data: {itemType, dates, provider, price, ...} } | { status: 'failed', reason }>` — mirrors AD-2's discriminated-result shape per AD-8; never throws for a vendor-side parse failure.
  - [ ] `lib/adapters/claude/confirmationParser.ts`: implements `ConfirmationParser` using the Claude API's multimodal/vision input against the uploaded screenshot, per the Architecture Spine's `adapters/claude.ts (LLMProvider + ConfirmationParser)` mapping — the Anthropic SDK is imported only here, never in `lib/domain/*` (AD-1).
  - [ ] General-knowledge note: the exact prompt/schema used to extract structured fields (dates, provider, price) from an image via Claude's vision input is not specified in epics.md/ARCHITECTURE-SPINE.md — this is an implementation detail for the adapter, informed by general Claude API multimodal/tool-use conventions rather than a documented product decision; flag for the implementing dev agent to design a structured-output (tool-use) prompt against a fixed field schema.
- [ ] Data model: source material + event log extension (AC: #3, #4)
  - [ ] `supabase/migrations/*`: add `source_material` table (`id`, `trip_id`, `captured_at`, `linked_confirmation_id` nullable FK to `confirmations` — nullable because a `parse_failed` submission may have no successfully created Confirmation to link to yet, `artifact_type: screenshot | email`, `storage_path`, `created_at`) per AD-6's shared convention. This story is the first writer; Story 4.3 reuses the same table/convention for forwarded emails, and Story 4.4 is the only reader/deleter.
  - [ ] Supabase Storage bucket (e.g. `source-material`) for the raw screenshot bytes; `storage_path` in the `source_material` row references the object.
  - [ ] RLS policies on `source_material` keyed off `trip_members` (AD-4) — only Members of the owning Trip may SELECT/INSERT; no direct client-side DELETE policy (deletion is a domain-function-only path per AD-6, enforced in Story 4.4).
  - [ ] No migration changes needed to `confirmation_events`'s `type` enum — `parsed`, `parse_failed`, `reviewed`, `edited` were already established in Story 4.1's migration; this story is the first to actually write `parsed`/`parse_failed`/`reviewed`/`edited`.
- [ ] Domain layer: screenshot parsing flow (AC: #1, #2, #3, #4)
  - [ ] `lib/domain/confirmation/parseFromScreenshot.ts`: accepts the uploaded screenshot (already persisted to Storage + a `source_material` row), calls `ConfirmationParser.parse()` via the port, and on `{status:'parsed'}` appends a `parsed` event to `confirmation_events` with the extracted fields as payload; on `{status:'failed'}` appends a `parse_failed` event (AD-8) instead.
  - [ ] `lib/domain/confirmation/reviewParsedConfirmation.ts`: given a parsed result awaiting review, records a `reviewed` event (and an `edited` event if the user changed any field before confirming) when the user confirms the parsed fields are correct, then calls Story 4.1's `markBooked` entry point to complete the flow — reuses that single entry point rather than duplicating the `marked_booked` write.
  - [ ] Domain layer imports only `lib/ports/*` (`ConfirmationParser`) — no direct Claude/Anthropic SDK usage in `lib/domain/*` (AD-1).
- [ ] App layer: upload + review UI (AC: #1, #2, #3)
  - [ ] `app/trips/[tripId]/tracker/` (extends Story 4.1's Tracker screen): "Add Confirmation" flow gains a screenshot/photo upload option alongside the typed-entry form.
  - [ ] Upload Server Action: receives the file, writes it to Supabase Storage + a `source_material` row, then calls `parseFromScreenshot`.
  - [ ] Review screen: shows the parsed fields (dates, provider, price) for user confirmation/edit before calling `reviewParsedConfirmation` → `markBooked` — no field is ever auto-marked booked without this step (NFR-3/AD-8).
  - [ ] Parse-failure fallback: on `{status:'failed'}`, an inline system message in context (not a dead-end modal) explains the parse failed and routes the user into Story 4.1's typed-entry form, pre-empty (or pre-filled with whatever partial data is available, if any) rather than discarding the submission (UX-DR11).
- [ ] Tests
  - [ ] Unit: `lib/domain/confirmation/parseFromScreenshot` — on `{status:'parsed'}` appends a `parsed` event with correct payload; on `{status:'failed'}` appends `parse_failed` and never a `marked_booked` event.
  - [ ] Unit: `lib/domain/confirmation/reviewParsedConfirmation` — appends `reviewed`/`edited` as appropriate, then delegates to `markBooked` from Story 4.1 (verify it is the same function, not a duplicate write path).
  - [ ] Unit: `ConfirmationParser` adapter (Claude) — mock the vendor call to test both the `parsed` and `failed` discriminated-result branches; the port must never throw for a vendor-side failure.
  - [ ] Integration/RLS: non-Members cannot read/write `source_material` rows for a Trip they don't belong to.
  - [ ] Integration: parse-failure flow — submission is never silently discarded; `parse_failed` event exists and the UI falls back to the typed-entry form from Story 4.1.

## Dev Notes

- **AD-8 (typed parser failures, never a silent drop):** `ConfirmationParser.parse()`'s discriminated result and the `parse_failed` event are the load-bearing pieces of this story — a parse failure must always be durable (the event row) before the UI ever falls back to typed entry, so the "fell back to typed entry" system message has something to point back to.
- **AD-3 (event log):** this story is the first to actually exercise the `parsed`/`parse_failed`/`reviewed`/`edited` event types that Story 4.1's migration pre-established in the `confirmation_events` enum. Do not add new event types outside that enum; do not add a denormalized status column to `confirmations` to track "parsed vs. reviewed" — that state is derived from the event log exactly as Story 4.1's `deriveStatus` already does.
- **AD-6 (shared `source_material` convention):** this story establishes the `source_material` table/Storage convention that Story 4.3 reuses verbatim for forwarded emails and that Story 4.4's `deleteSourceMaterial()` is the sole deleter of. Do not add any ad hoc deletion logic here — deletion (including any "discard failed upload" affordance) must route through Story 4.4's function once it exists; if this story ships before 4.4, do not build a local delete path as a stopgap.
- **AD-1 (no vendor SDK in domain):** the Claude vision call lives only in `lib/adapters/claude/confirmationParser.ts`; `lib/domain/confirmation/*` calls it only through the `ConfirmationParser` port interface.
- **NFR-3 (review before booked):** no parsed screenshot result may reach `marked_booked` without passing through the review step — this is a hard product/data-integrity requirement, not just a UX nicety, and is the reason `reviewParsedConfirmation` is a distinct domain function from `parseFromScreenshot` rather than one combined call.
- **UX-DR11 (parsing-failure inline system message):** the failure surfaces in context (inline, in the Tracker/upload flow), not as a blocking modal, and always routes to Story 4.1's existing typed-entry form rather than a new/duplicate form.
- **UX-DR10 (empty/zero states):** unaffected by this story beyond what Story 4.1 already established for the Tracker's zero state.
- Testing standards: unit-test `parseFromScreenshot`/`reviewParsedConfirmation` with a mocked `ConfirmationParser` port (no real Claude API calls in unit tests); a small number of integration tests may exercise the real adapter against fixture images if a test budget allows, but the discriminated-result contract (parsed/failed) is what unit tests must pin down. RLS tests follow the same `trip_members`-scoping pattern as Story 4.1.

### Project Structure Notes

- `lib/domain/confirmation/*` continues to be the single domain module for all of Epic 4 (typed entry, screenshot parsing, email parsing all live here) per the Capability → Architecture Map — this story adds files to that module rather than creating a sibling module.
- `lib/adapters/claude/` already exists conceptually as the `LLMProvider` adapter home (Epic 1); this story adds `confirmationParser.ts` alongside it in the same adapter directory, per the Architecture Spine's explicit `adapters/claude.ts (LLMProvider + ConfirmationParser)` pairing — do not create a separate `lib/adapters/confirmationParser/` directory.
- `app/trips/[tripId]/tracker/` continues to be the single route for all Confirmation entry modes (typed, screenshot, and — in Story 4.3 — forwarded email review) per the Structural Seed.

### Continuity Notes

- Story 4.1 establishes the `confirmations` table (no status column), the `confirmation_events` table with its full `type` enum (`parsed | parse_failed | reviewed | edited | marked_booked`), the `deriveStatus` derivation function, and the `markBooked` entry point. This story is the first to write `parsed`/`parse_failed`/`reviewed`/`edited` events and reuses `markBooked` unchanged as the final step of a successful review — do not duplicate or bypass it with a separate write.
- Story 4.1 establishes the Trip Tracker screen and RLS/event-log conventions this story extends (same route, same `trip_members`-keyed RLS pattern, same sequence-column-based status derivation). This story must not modify Story 4.1's typed-entry form logic — it adds an additional entry mode alongside it and reuses the same form as the parse-failure fallback destination.
- This story is independent of Story 4.3 (both build on Story 4.1's foundation, not on each other) — per epics.md's Epic Dependency Waves note that Epic 4's screenshot-parsing and email-parsing stories "both build on the same typed-entry/Tracker foundation but not on each other." However, this story establishes the `source_material` table/convention and the `ConfirmationParser` port that Story 4.3 depends on and must reuse exactly.

### References

- [Source: epics.md#Story 4.2: Screenshot/Photo Confirmation Parsing]
- [Source: epics.md#AD-8, AD-3, AD-6, AD-1]
- [Source: epics.md#Epic Dependency Waves — Epic 4's screenshot-parsing and email-parsing stories]
- [Source: ARCHITECTURE-SPINE.md#AD-8 — ConfirmationParser failures are typed and recorded, never a silent drop]
- [Source: ARCHITECTURE-SPINE.md#AD-3 — StageGate, Confirmation-review, and Disruption are append-only event logs, not mutable-field state]
- [Source: ARCHITECTURE-SPINE.md#AD-6 — One shared deleteSourceMaterial() function owns all source-material deletion, scheduled or on-demand]
- [Source: ARCHITECTURE-SPINE.md#AD-1 — Domain logic never imports a vendor SDK directly]
- [Source: ARCHITECTURE-SPINE.md#Design Paradigm — adapters/claude.ts (LLMProvider + ConfirmationParser)]
- [Source: EXPERIENCE.md#State Patterns — Error - parsing failure]
- [Source: EXPERIENCE.md#Voice and Tone]

## Dev Agent Record

### Agent Model Used

Not yet implemented

### Debug Log References

None yet

### Completion Notes List

None yet

### File List

None yet
