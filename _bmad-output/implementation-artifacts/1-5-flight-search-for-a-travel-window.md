# Story 1.5: Flight Search for a Travel Window

Status: ready-for-dev

## Story

As a solo traveler with a First-Draft Itinerary,
I want to specify a travel window and see flight options,
so that I know what's realistically available before I book on the provider's site.

## Acceptance Criteria

1. Given a chosen travel window, when the user requests flight options, then the system calls `PriceShoppingProvider` and shows options sourced from the API, not a static/mock list — FR-4.
2. Every option is labeled with the timestamp it was checked ("checked at HH:MM") per NFR-1/AD-2.
3. If the provider returns `unavailable`, the UI shows an explicit "unable to refresh" state instead of stale/mock data.
4. This story implements `lib/ports/priceShoppingProvider.ts` and a placeholder/stubbed adapter only — the concrete vendor is not named (per SPEC.md Constraints; vendor selection is a later, separate decision).

## Tasks / Subtasks

- [ ] Define the `PriceShoppingProvider` port (AC: 1, 2, 3, 4)
  - [ ] Implement `lib/ports/priceShoppingProvider.ts` (already stubbed in Story 1.1) with a method (e.g. `searchFlights(criteria: { origin, destination, windowStart, windowEnd, ... }): Promise<PriceShoppingResult>`) returning the AD-2 discriminated shape: `{ status: 'fresh', data, checkedAt } | { status: 'stale', lastData, lastCheckedAt } | { status: 'unavailable', lastCheckedAt? }` — never a bare throw for a downstream/vendor failure
  - [ ] Do **not** name or assume a specific Price-Shopping vendor anywhere in this port's interface, adapter, types, or naming — the vendor is explicitly unpicked (ARCHITECTURE-SPINE.md Deferred; epics.md Implementation notes for Epic 1 and Story 1.5 AC 4) — keep field names generic/vendor-neutral (e.g. `flightNumber`, `price`, `carrier`, not a vendor-specific response shape leaking through)
- [ ] Build a placeholder/stubbed adapter (AC: 1, 4)
  - [ ] Implement `lib/adapters/priceShopping/stub.ts` (or similarly named placeholder adapter) implementing `PriceShoppingProvider` — this stub should return deterministic, clearly-fake-but-structurally-realistic flight option data shaped exactly like a real vendor response would be, so the UI/domain logic built against it doesn't need rework when a real vendor adapter lands later; it must still return the `fresh`/`stale`/`unavailable` discriminated shape (not always `fresh`) so downstream error-state handling (AC 3) can be exercised and tested now
  - [ ] Keep the stub adapter clearly marked (file/module naming, code comments) as a placeholder pending vendor selection — do not let its presence be mistaken for a real integration
- [ ] Implement flight-search domain logic (AC: 1, 2, 3)
  - [ ] Add `lib/domain/priceWatch/searchFlights.ts` (or equivalent, under the `priceWatch` domain module scaffolded in Story 1.1 — this is the domain home for Price-Shopping-API-backed logic per ARCHITECTURE-SPINE.md's Capability → Architecture Map, "Proactive Price Automation... `lib/domain/priceWatch`") that takes a Trip's chosen travel window and calls `PriceShoppingProvider` through the port only — no adapter/vendor import in this module (AD-1)
  - [ ] Persist every price check (including this on-demand search) as an append-only row in `price_checks` (`trip_id`, `confirmation_id` nullable at this stage since nothing is booked yet, `price`, `checked_at`, `trigger: 'manual'`) per AD-2's price-history rule — author the corresponding `supabase/migrations/*` addition if `price_checks` was only schema-forward-declared (not fully fleshed out) in Story 1.1, with RLS keyed off `trip_members` (AD-4)
- [ ] Build the travel-window + flight-options UI (AC: 1, 2, 3)
  - [ ] Build a travel-window input (start/end date selection) in `app/trips/[tripId]/itinerary/` or a dedicated flight-search sub-view, calling the domain search function via a Server Action
  - [ ] Render each returned flight option labeled with "checked at HH:MM" using the `checkedAt`/`lastCheckedAt` value verbatim from the port result (AC 2) — never a client-computed "now" (per ARCHITECTURE-SPINE.md Consistency Conventions, "never a client-computed 'now'")
  - [ ] On `{status: 'unavailable'}`, render an explicit "unable to refresh" state (optionally showing `lastCheckedAt` if present) rather than falling back to stale/mock data presented as current (AC 3) — this is the first implementation of this UI pattern in the codebase (NFR-1/UX-DR11); later stories (5.1, 5.2, 6.1) reuse the same treatment for price-watch and disruption surfaces
  - [ ] Use Story 8.1's shared components (card, data typography role for prices/timestamps per DESIGN.md's monospace-for-numbers convention) if available

## Dev Notes

- **AD-1**: `lib/domain/priceWatch` must only import from `lib/ports/priceShoppingProvider.ts`, never a vendor SDK — trivially satisfiable here since the "adapter" is a stub with no real vendor SDK yet, but the layering must still be correct so a later real adapter drops in without touching domain code.
- **AD-2**: this is the first story to implement the *price-shopping* side of AD-2's discriminated-result rule (Story 1.3 implemented the *LLM* side). The three-state result (`fresh`/`stale`/`unavailable`) is richer than the LLM port's two-state (`ok`/`unavailable`) — do not collapse `stale` into `unavailable` or vice versa; they render different UI (AC 2 vs. AC 3). Also implements AD-2's price-history rule: every check, scheduled or manual, persists a `price_checks` row — this story is `trigger: 'manual'` only; `trigger: 'scheduled'` is Story 5.2's addition.
- **NFR-1**: "Price/flight-status data shown to the user is timestamped... an unavailable provider shows an explicit 'unable to refresh' state, never stale data presented as current." This story is NFR-1's first concrete implementation site.
- **UX-DR11**: the provider-unavailable "unable to refresh — last checked [timestamp]" state is a named UX pattern (price-watch sparkline, pre-booking price surfacing) — this story's flight-options screen is a pre-booking price-surfacing surface, so it should follow this exact treatment, not an ad hoc error message.
- Vendor-neutrality constraint: per epics.md's Epic 1 Implementation notes ("the Price-Shopping vendor is still unpicked; stories must not name one") and ARCHITECTURE-SPINE.md's Deferred section, do not reference Amadeus, Skyscanner, Kiwi, or any other named vendor anywhere in code, comments, types, or this story file's own future dev notes — keep everything vendor-neutral until a later, separate vendor-selection story/decision.
- Testing standards: unit-test `lib/domain/priceWatch/searchFlights` against a mocked `PriceShoppingProvider` port covering all three states (`fresh`, `stale`, `unavailable`) and assert a `price_checks` row is persisted on every call regardless of state (verify against AD-2's "every price check... persists a row" wording — decide whether an `unavailable` check with no data still logs a row with `checked_at`/null price, and document that decision in Completion Notes when implemented, since epics.md doesn't spell out the `unavailable`-case persistence shape explicitly). Integration-test RLS on `price_checks` the same way as other Trip-scoped tables.

### Project Structure Notes

- Alignment: `lib/domain/priceWatch/`, `lib/ports/priceShoppingProvider.ts`, and `lib/adapters/priceShopping/` were all scaffolded (empty/stub) in Story 1.1; this story is their first real implementation, consistent with the layering.
- Variance to flag: this story is explicitly scoped to stop at "port + placeholder adapter" (AC 4) — do not implement a real vendor integration here even if a vendor becomes known before this story is picked up by a dev agent; that would violate the epic's own stated constraint and ARCHITECTURE-SPINE.md's Deferred item. If a vendor has been selected by the time this story is implemented, still land the placeholder/stub-shaped adapter as specified, and treat swapping in the real vendor as a separate follow-on story/task, not a scope change to this one.

### Continuity Notes

- Story 1.4 establishes: a First-Draft Itinerary now exists for the Trip, which is this story's precondition ("As a solo traveler with a First-Draft Itinerary..."). This story does not modify itinerary content and does not call into `lib/domain/itinerary`'s AD-12 write entry points — flight options are additive data alongside the itinerary, not itinerary content itself.
- This story reuses Story 1.1's `trip_members`-keyed RLS pattern for its new/extended `price_checks` table and Story 1.3's discriminated-result-plus-retry-affordance UI convention conceptually (though the port shape differs — three states here vs. two for `LLMProvider`).
- Hand-off beyond Epic 1: this story's `PriceShoppingProvider` port and `price_checks` table are the foundation Epic 5 (Proactive Price Automation) extends directly — Story 5.1 ("this story only extends the `lib/ports/priceShoppingProvider.ts` interface and adapter stub already begun in Story 1.5 — no vendor is named") and Story 5.2's scheduled price-poll job both build on exactly what this story lands. Do not design the port/table in a way that would need a breaking change for `trigger: 'scheduled'` or for a `confirmation_id`-linked check once a Confirmation exists (Epic 4) — the schema task above already allows `confirmation_id` to be nullable for this reason.

### References

- [Source: epics.md#Story 1.5: Flight Search for a Travel Window]
- [Source: epics.md#Requirements Inventory] (FR-4, NFR-1)
- [Source: epics.md#Epic 1: Solo Trip Discovery] (Implementation notes — vendor not yet picked)
- [Source: ARCHITECTURE-SPINE.md#AD-1 — Domain logic never imports a vendor SDK directly]
- [Source: ARCHITECTURE-SPINE.md#AD-2 — External-service ports return a discriminated result, never throw-and-swallow]
- [Source: ARCHITECTURE-SPINE.md#Capability → Architecture Map] (Proactive Price Automation row — `lib/domain/priceWatch`)
- [Source: ARCHITECTURE-SPINE.md#Deferred] (Price-Shopping and Flight-Status vendor selection)
- [Source: EXPERIENCE.md#State Patterns] (Error — provider unavailable)
- [Source: EXPERIENCE.md#Key Flows] (Flow 1 — UJ-1, step 6)

## Dev Agent Record

### Agent Model Used

Not yet implemented

### Debug Log References

None yet

### Completion Notes List

None yet

### File List

None yet
