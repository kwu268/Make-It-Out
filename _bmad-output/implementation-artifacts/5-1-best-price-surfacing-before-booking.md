# Story 5.1: Best-Price Surfacing Before Booking

Status: ready-for-dev

## Story

As a user about to book a tracked item,
I want to see more than one priced option,
so that I know I'm not overpaying before I commit.

## Acceptance Criteria

1. Given a tracked item (a Confirmation not yet marked booked) and the user views pricing for it, the system calls `PriceShoppingProvider` and returns more than one priced option (e.g. multiple providers/fares) for the same item — FR-15.
2. Each returned priced option is labeled with the timestamp it was checked ("checked at HH:MM") — FR-15/NFR-1.
3. The `PriceShoppingProvider` port method returns a discriminated result — `fresh` / `stale` / `unavailable` — per AD-2, never a bare throw for a vendor/downstream failure.
4. When the result is `unavailable`, the UI shows an explicit "unable to refresh" state; stale data is never presented as current (NFR-1/AD-2).
5. Given the provider genuinely has only one priced option for this item (not a provider failure — the market itself has one option), that single option is shown with its timestamp; the UI does not block display on an option count that may not exist for every item.
6. Given any price check — including this on-demand one — when it completes, an append-only row is persisted in `price_checks` with columns `trip_id`, `confirmation_id`, `price`, `checked_at`, `trigger: 'manual'` (AD-2).
7. This story only extends the `lib/ports/priceShoppingProvider.ts` interface and adapter stub already begun in Story 1.5 — no vendor is named or assumed.

## Tasks / Subtasks

- [ ] Extend the `PriceShoppingProvider` port interface begun in Story 1.5 to support a multi-option price query for a specific tracked item (AC: 1, 2, 3, 5, 7)
  - [ ] In `lib/ports/priceShoppingProvider.ts`, add/extend a method (e.g. `getBestPrice(criteria): Promise<PriceShoppingResult>`) whose return type is a discriminated union: `{status:'fresh', options: PricedOption[], checkedAt}` | `{status:'stale', options: PricedOption[], lastCheckedAt}` | `{status:'unavailable', lastCheckedAt?}` (AD-2)
  - [ ] `PricedOption` shape carries at minimum `provider`/`fare` label, `price` (integer cents), and is always returned as an array (length 1 allowed) — no vendor name hardcoded into the port's types
  - [ ] Update the placeholder/stubbed adapter under `lib/adapters/priceShopping/*` (from Story 1.5) to satisfy the extended interface with fixture/stub data — do not select or wire a real vendor SDK (AD-1)
- [ ] Implement `lib/domain/priceWatch` domain module with a `checkBestPrice(tripId, confirmationId)` entry point (AC: 1, 3, 5, 6)
  - [ ] Calls only `lib/ports/priceShoppingProvider.ts` — never imports a vendor SDK directly (AD-1)
  - [ ] On any result (`fresh`/`stale`/`unavailable`), persists an append-only `price_checks` row with `trigger: 'manual'` before returning a view model to the caller (AC: 6)
  - [ ] Returns a view model preserving the discriminated status so the UI layer can render the correct state without re-deriving it
- [ ] Add `supabase/migrations/*` for the `price_checks` table: `trip_id`, `confirmation_id`, `price`, `checked_at`, `trigger` (`'scheduled' | 'manual'`), append-only (no `UPDATE`/`DELETE` policy granted to user-facing roles), RLS policy keyed off `trip_members` (AC: 6; AD-2, AD-4)
- [ ] Wire a manual "check price" Server Action (e.g. in `app/trips/[tripId]/tracker/`) that calls `lib/domain/priceWatch.checkBestPrice` and returns the view model to the client (AC: 1, 6, 7)
- [ ] Build the pre-booking price-surfacing UI within the existing Tracker surface (`app/trips/[tripId]/tracker/`) (AC: 1, 2, 4, 5)
  - [ ] Render each returned option as a card (`{components.card}`) with price in `{typography.data}`/`{typography.data-lg}` and a "checked at HH:MM" timestamp
  - [ ] Render the `unavailable` state as an explicit "unable to refresh — last checked [timestamp]" message per UX-DR11 — never silently falling back to a stale-looking price
  - [ ] Do not block rendering when only one option is returned; render it identically to a multi-option result, just with one card
- [ ] Unit-test `lib/domain/priceWatch.checkBestPrice` against a fake `PriceShoppingProvider` implementation covering all three discriminated statuses, asserting a `price_checks` row is appended in every case (AC: 3, 6)
- [ ] Integration-test the `price_checks` RLS policy: a user who is not a `trip_members` row for the trip cannot read/insert rows for it (AD-4)

## Dev Notes

- **AD-2 (discriminated result + append-only history):** `PriceShoppingProvider` must return `{status:'fresh'|'stale'|'unavailable', ...}`, never throw-and-swallow. Every price check — this on-demand one included — persists a `price_checks` row regardless of status. `price_checks` is its own append-only convention defined by AD-2, and is **not** part of AD-3's event-log family (AD-3 explicitly scopes to `stage_gate_events`/`confirmation_events`/`disruption_events` only) — do not route price-check writes through any AD-3 event-log pattern or table.
- **AD-1 (no vendor SDK in domain):** `lib/domain/priceWatch` may only import from `lib/ports/priceShoppingProvider.ts`. The concrete vendor is still unpicked (Deferred per ARCHITECTURE-SPINE.md) — this story extends the port interface and stub adapter only, and must not name or assume a specific vendor.
- **AD-4 (RLS-only authorization):** The `price_checks` table is Trip-scoped; its RLS policy is keyed off `trip_members` like every other Trip-scoped table. This story's price check is user-initiated (on-demand, `trigger: 'manual'`), so it runs under the normal authenticated/anon Supabase client — no `service_role` usage here (that's reserved for Story 5.2's scheduled job).
- **UX-DR2:** The pricing option cards reuse the shared `{components.card}` and `{typography.data}`/`{typography.data-lg}` tokens from Epic 8 Story 8.1's component library — do not hardcode hex/px values or reinvent a card style for this feature.
- **UX-DR11 (provider-unavailable state):** The pre-booking price-surfacing UI is one of the two named provider-error states in UX-DR11 (the other, the price-watch sparkline "unable to refresh" state, is Story 5.2's concern). Show "unable to refresh — last checked [timestamp]" rather than a spinner or a silently-stale price.
- **Source tree:** `lib/ports/priceShoppingProvider.ts` (extend), `lib/domain/priceWatch/*` (new), `lib/adapters/priceShopping/*` (extend stub), `supabase/migrations/*_price_checks.sql` (new), `app/trips/[tripId]/tracker/*` (pricing UI + Server Action) — the Tracker route already exists per the Structural Seed as the home for FR-11–FR-16 surfaces.
- **Testing standards:** Domain logic (`lib/domain/priceWatch`) is unit-tested against a fake/in-memory `PriceShoppingProvider` implementation of the port — never against a real or stubbed HTTP adapter directly, keeping the test independent of the eventual vendor choice. RLS behavior on the new `price_checks` table is verified with an integration test (e.g. against a local Supabase instance) asserting membership-scoped read/write, consistent with how AD-4 is tested elsewhere in the codebase.
- **Cross-epic dependencies (do not implement, only depend on):** Epic 4 (Confirmation Capture & Trip Tracker) must already exist to provide the tracked `confirmations` rows (with a pending/not-yet-booked status) this story prices against — a Confirmation record is created via Epic 4 Story 4.1's typed entry (or its parsing-based stories) before it has anything to price-check. This story does not create or modify the `confirmations` table or its RLS.

### Project Structure Notes

- Fits the existing Ports & Adapters layering: `app/*` (thin Server Action) → `lib/domain/priceWatch` → `lib/ports/priceShoppingProvider.ts` → `lib/adapters/priceShopping/*` (stub). Matches the Capability → Architecture Map row: "Proactive Price Automation (FR-15–FR-16) | `lib/domain/priceWatch`, `lib/ports/priceShoppingProvider.ts` | AD-2, AD-9".
- The Structural Seed's `app/trips/[tripId]/tracker/` folder is documented as covering FR-11–FR-16 broadly (Confirmations, spend chart, price-watch sparkline); this story's pre-booking pricing UI lives inside that same route rather than a new top-level route.
- **Variance/flag:** EXPERIENCE.md and DESIGN.md do not specify the exact placement/interaction for "view pricing on a not-yet-booked item" within the Tracker screen (e.g. whether it's inline on the item's row, a modal, or a dedicated sub-view) — no mockup exists for this specific state. Treat this as an underspecified UI-detail gap requiring dev judgment during implementation, consistent with UX-DR15's broader flag that responsive/interaction detail below the fixed mockup width was not fully decided in the UX session.

### References

- [Source: epics.md#Story 5.1: Best-Price Surfacing Before Booking]
- [Source: epics.md#Epic 5: Proactive Price Automation]
- [Source: epics.md#Story 1.5: Flight Search for a Travel Window] (origin of `lib/ports/priceShoppingProvider.ts` and its stub adapter)
- [Source: epics.md#Story 4.1: Typed Confirmation Entry + Trip Tracker View] (source of tracked/pending Confirmations this story prices against)
- [Source: ARCHITECTURE-SPINE.md#AD-2 — External-service ports return a discriminated result, never throw-and-swallow]
- [Source: ARCHITECTURE-SPINE.md#AD-1 — Domain logic never imports a vendor SDK directly]
- [Source: ARCHITECTURE-SPINE.md#AD-4 — Authorization is RLS-only for user-facing code; service-role jobs are a named, scoped exception]
- [Source: ARCHITECTURE-SPINE.md#Structural Seed]
- [Source: ARCHITECTURE-SPINE.md#Capability → Architecture Map]
- [Source: DESIGN.md#Components] (card, data/data-lg typography)
- [Source: EXPERIENCE.md#State Patterns] ("Error — provider unavailable" row)

## Dev Agent Record

### Agent Model Used

Not yet implemented

### Debug Log References

None yet

### Completion Notes List

None yet

### File List

None yet
