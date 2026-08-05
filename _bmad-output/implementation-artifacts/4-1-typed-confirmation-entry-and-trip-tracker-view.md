# Story 4.1: Typed Confirmation Entry + Trip Tracker View

Status: ready-for-dev

## Story

As a user,
I want to manually type a booked item's details and see it in a Trip Tracker,
so that I have one place tracking what's actually booked.

## Acceptance Criteria

1. Given a Trip, when the user fills in a Confirmation's typed fields (item type, dates, provider, price, booked/pending status), then a complete Confirmation record is created with no dependency on parsing (FR-11).
2. Given that a Confirmation is created, when the write completes, then a `confirmation_events` `marked_booked` event is appended (AD-3); current status is always derived from the event log, never a denormalized status column.
3. Given a new Confirmation is added, when the Trip Tracker is viewed, then it shows all Confirmations for the Trip grouped booked vs. pending plus an overall progress indicator, updated immediately (FR-14).
4. Given the Trip Tracker's Confirmation list, when it renders, then same-item-type Confirmations (e.g. per-Member flights) group into one row with a chevron that expands/collapses only that row; shared Confirmations (Airbnb, rental car) always render as their own single non-expanding row (UX-DR4).
5. Given the expandable grouped-flight row, when built, then it carries `tabindex`, Enter/Space keydown handling, and `aria-expanded` on a control within the row (the chevron) — not on the `<tr>` itself, since a table row cannot become a `<button>` (UX-DR14).

## Tasks / Subtasks

- [ ] Data model: Confirmation + event log (AC: #1, #2)
  - [ ] `supabase/migrations/*`: add `confirmations` table (`id`, `trip_id`, `item_type` — e.g. `flight | hotel | activity | rental_car | other`, `owner_member_id` nullable (per-Member items like flights vs. shared items like an Airbnb), `dates` (start/end or single date), `provider`, `price` (integer cents), `created_at`, `updated_at`) — **no `status` column** on this table (AD-3); status is always derived from `confirmation_events`.
  - [ ] `supabase/migrations/*`: add `confirmation_events` table (`id`, `confirmation_id`, `type: parsed | parse_failed | reviewed | edited | marked_booked`, `payload` jsonb, bigserial sequence column, `created_at`). This story only ever writes `marked_booked` (typed entry has no parse step); the fuller enum (`parsed`, `parse_failed`, `reviewed`, `edited`) is established here as the shared foundation for Stories 4.2/4.3 to write into, per AD-3's full event-type list.
  - [ ] RLS policies on `confirmations`/`confirmation_events` keyed off `trip_members` (AD-4) — only Members of the owning Trip may SELECT/INSERT.
- [ ] Domain layer: Confirmation logic (AC: #1, #2)
  - [ ] `lib/domain/confirmation/createConfirmation.ts`: validates and writes a typed Confirmation record from the submitted fields (item type, dates, provider, price, booked/pending intent), then calls `markBooked` if the user indicated "booked" at entry time.
  - [ ] `lib/domain/confirmation/markBooked.ts`: the single entry point that appends a `marked_booked` event to `confirmation_events` for a given Confirmation id — Stories 4.2/4.3 reuse this same function after their own review step completes, rather than each writing `marked_booked` independently.
  - [ ] `lib/domain/confirmation/deriveStatus.ts`: given a Confirmation id, queries `confirmation_events` ordered by the sequence column (not `created_at`) descending and derives current status (`pending` vs. `booked`, plus any parse-related state for later stories) — the single derivation function every consumer (Tracker UI, later price/disruption stories) must call.
  - [ ] Domain layer imports only `lib/ports/*` — no direct Supabase client usage (AD-1); actual queries go through `lib/adapters/supabase/*`.
- [ ] App layer: typed entry form (AC: #1)
  - [ ] `app/trips/[tripId]/tracker/new/` (or an in-page "Add Confirmation" form on the Tracker screen): typed fields for item type, dates, provider, price, booked/pending status; Server Action calls `createConfirmation`.
  - [ ] Form submission is a thin Server Action — parses input, calls the domain function, returns a view model; no business logic or Supabase SDK calls in `app/*` directly (per the Shell layer's role in the Architecture Spine).
- [ ] App layer: Trip Tracker view (AC: #3, #4, #5)
  - [ ] `app/trips/[tripId]/tracker/page.tsx`: reads all Confirmations for the Trip (via `deriveStatus` per Confirmation), groups booked vs. pending, and renders an overall progress indicator (`{components.meter-ring}` from Story 8.1's component library, e.g. "3/5 confirmed" per UX-DR2/EXPERIENCE.md Component Patterns).
  - [ ] Grouped flight row component: groups Confirmations sharing the same `item_type` where multiple Members each own one (e.g. four Members' flights) into a single row labeled "Flights — 3/4 confirmed" with a chevron; expanding reveals per-Member detail (name, dates, price, status) (UX-DR4).
  - [ ] Shared-item rows (Airbnb, rental car — `owner_member_id` null) always render as their own single, non-expanding row, never grouped or given a chevron (UX-DR4).
  - [ ] Expandable row keyboard/ARIA remediation: `tabindex` on the row, `onKeyDown` handling Enter/Space to toggle, `aria-expanded` placed on the chevron control inside the row (not the `<tr>`) (UX-DR14).
  - [ ] Empty state: a brand-new Trip's Tracker shows quieted real zero-values ("0/6 confirmed") rather than fabricated sample rows (UX-DR10, per EXPERIENCE.md State Patterns — Empty (new trip)).
- [ ] Tests
  - [ ] Unit: `lib/domain/confirmation/createConfirmation` — writes a complete record from typed fields with no parsing dependency.
  - [ ] Unit: `lib/domain/confirmation/markBooked` — appends exactly one `marked_booked` event, never mutates a status column.
  - [ ] Unit: `lib/domain/confirmation/deriveStatus` — correctly resolves current status from the highest-sequence event row, including out-of-order `created_at`.
  - [ ] Integration/RLS: non-Members cannot read/write `confirmations`/`confirmation_events` for a Trip they don't belong to.
  - [ ] Integration: Tracker grouping logic — same-`item_type`-with-multiple-owners groups into one expandable row; shared (single-owner-null) items render as their own non-expanding row.
  - [ ] Integration: expandable row keyboard operability — Enter/Space toggles `aria-expanded` on the chevron, not the row.

## Dev Notes

- **AD-1 (no vendor SDK in domain):** `lib/domain/confirmation/*` calls only `lib/ports/*`; the actual Supabase read/write goes through `lib/adapters/supabase/*`. This story has no external vendor dependency of its own (typed entry only) but must still respect the layering, since Stories 4.2/4.3 add `ConfirmationParser`/`EmailReceiver` port calls into this same domain module next.
- **AD-3 (append-only event log):** `confirmation_events` is the source of truth for a Confirmation's status; `confirmations` itself carries no status column, even a trigger-maintained one. "Current state" = highest sequence-column value, not `created_at` — get this right here since Story 4.2's `parse_failed` event and Story 4.4's retention logic both read the same table and derivation pattern. This story establishes the full `type` enum (`parsed | parse_failed | reviewed | edited | marked_booked`) in the migration even though only `marked_booked` is exercised by typed entry.
- **AD-4 (RLS-only):** `confirmations`/`confirmation_events` RLS keyed off `trip_members`, matching the pattern already used for Thread/Stage Gate tables in Epic 2. No route/Server Action re-implements a membership check.
- **UX-DR3 (nav card navigation):** the Trip Tracker nav card on Overview (Story 8.2, later) navigates to `app/trips/[tripId]/tracker/` rather than expanding in place — this story's route is the destination screen that card will eventually point to.
- **UX-DR4 (grouped flight row):** the grouping rule is item-type-plus-multiple-owners, not a generic "same type" grouping — a shared Airbnb Confirmation is never grouped even though other Confirmations might share its `item_type` label in a loose sense; use `owner_member_id` presence as the discriminator (per-Member flights have it set per row, shared items have it null).
- **UX-DR14 (per-element remediation):** the expandable Tracker row is explicitly called out in EXPERIENCE.md's Accessibility Floor as a `<tr onclick="...">` anti-pattern in the source demo — this story's first implementation must not carry that forward. Keyboard handling and `aria-expanded` placement on the chevron (not the row) are load-bearing, not optional polish.
- **UX-DR10 (empty state):** a brand-new Trip's Tracker uses the same "quieted real zero-values" convention as Overview/Thread — "0/6 confirmed" rather than a placeholder or fabricated sample Confirmation.
- Testing standards: unit-test the domain layer's event-append and status-derivation logic in isolation (no Supabase network calls); integration/RLS tests exercise actual Postgres RLS policies against `trip_members` scoping (per the pattern used in Epic 2's stories); UI/accessibility integration tests verify the keyboard/ARIA remediation on the expandable row specifically, since it's a named UX-DR14 item.

### Project Structure Notes

- `lib/domain/confirmation/*` matches the Structural Seed's explicit `confirmation/` domain module name and the Capability → Architecture Map's `Confirmation Capture & Tracker (FR-11–FR-14) | lib/domain/confirmation, app/trips/[id]/tracker` mapping exactly.
- `app/trips/[tripId]/tracker/` matches the Structural Seed's route (`tracker/ # Confirmations, spend chart, price-watch sparkline (FR-11-FR-16)`) — this story implements the Confirmations portion; the spend-by-category bar chart and price-watch sparkline belong to Epic 5 (Proactive Price Automation) and are not built here, only the route/screen shell and Confirmation list/grouping.
- This is Epic 4's first (foundational) story — no prior-story continuity to reconcile.

### References

- [Source: epics.md#Story 4.1: Typed Confirmation Entry + Trip Tracker View]
- [Source: epics.md#AD-3, AD-4]
- [Source: ARCHITECTURE-SPINE.md#AD-3 — StageGate, Confirmation-review, and Disruption are append-only event logs, not mutable-field state]
- [Source: ARCHITECTURE-SPINE.md#AD-4 — Authorization is RLS-only for user-facing code; service-role jobs are a named, scoped exception]
- [Source: ARCHITECTURE-SPINE.md#Capability → Architecture Map — Confirmation Capture & Tracker]
- [Source: ARCHITECTURE-SPINE.md#Structural Seed]
- [Source: DESIGN.md#Components — meter-ring, pill]
- [Source: EXPERIENCE.md#Component Patterns — Tracker grouped flight row]
- [Source: EXPERIENCE.md#Accessibility Floor — Load-bearing build note (per-element remediation)]
- [Source: EXPERIENCE.md#State Patterns — Empty (new trip)]

## Dev Agent Record

### Agent Model Used

Not yet implemented

### Debug Log References

None yet

### Completion Notes List

None yet

### File List

None yet
