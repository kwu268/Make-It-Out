# Story 5.2: Post-Booking Price/Rebooking/Refund Monitoring

Status: ready-for-dev

## Story

As a user with a booked item,
I want the system to keep watching for a better price, rebooking opportunity, or refund eligibility,
so that I don't have to keep checking myself.

## Acceptance Criteria

1. Given a Confirmation marked booked, when a scheduled Supabase pg_cron/Edge Function price-poll job runs, it checks the item via `PriceShoppingProvider` without the user re-initiating a search — FR-16.
2. The scheduled price-poll job persists its result as an append-only row in `price_checks` (`trip_id`, `confirmation_id`, `price`, `checked_at`, `trigger: 'scheduled'`) — FR-16/AD-2.
3. The price-poll job runs as a Supabase pg_cron/Edge Function scheduled job, not Vercel Cron (Vercel Hobby caps cron to once/day, too coarse for price polling).
4. The Price Watch sparkline (Trip Tracker) charts from the full `price_checks` history, not just the latest live read — the history segment is de-emphasized (`{colors.text-faint}`), the current/most-recent point is emphasized (`{colors.success}` with a filled endpoint dot), and a signed delta callout (e.g. "↓ $12") renders in `{typography.data}`, colored by whether the change is favorable — UX-DR2.
5. Given a price drop, rebooking opportunity, or refund eligibility is detected, when the poll job finishes, it calls `notify(tripId, [memberId], 'price_drop', payload)` — Epic 3's shared delivery function — reusing the shared delivery path, not a new one.
6. The poll job handles `PriceShoppingProvider`'s discriminated `fresh`/`stale`/`unavailable` result per AD-2 for each item it checks: an `unavailable` result for one item is recorded via the normal `price_checks` append (or skipped per the port's contract) without crashing the job or blocking the remaining items in the same poll run — one vendor hiccup on one Confirmation must not stop the batch.

## Tasks / Subtasks

- [ ] Add a scheduled Edge Function under `supabase/functions/*` (e.g. `price-poll`) wired to run on a Supabase pg_cron schedule, per the job already named in the Structural Seed ("price poll") (AC: 1, 3)
  - [ ] Uses the `service_role` key inside this function only (never in `app/*`), with an explicit minimal row-scoping predicate selecting booked Confirmations eligible for price watch (AD-4)
  - [ ] The scoping predicate is written and reviewed with the same scrutiny as an authz check per AD-4, since RLS does not apply to `service_role`
- [ ] Extend `lib/domain/priceWatch` (established in Story 5.1) with a scheduled-check entry point (e.g. `checkScheduledPrice(confirmationId)`), sharing core price-check logic with Story 5.1's `checkBestPrice` rather than duplicating it (AC: 1, 2, 6)
  - [ ] Calls the same `lib/ports/priceShoppingProvider.ts` port — never a vendor SDK directly (AD-1)
  - [ ] Persists the result as a `price_checks` row with `trigger: 'scheduled'` (reusing the table/migration created in Story 5.1 — do not create a second table or duplicate the migration) (AC: 2)
  - [ ] Compares the new check's price against the booked price recorded on the Confirmation to determine "price drop"; surfaces rebooking-opportunity/refund-eligibility signals if/when the port's response payload carries fare-rule data for them (see Dev Notes — this business rule is intentionally underspecified pending vendor selection)
  - [ ] On a detected price drop / rebooking opportunity / refund eligibility, calls `notify(tripId, [memberId], 'price_drop', payload)` (AC: 5)
  - [ ] Iterates all eligible Confirmations in the poll run such that one item's `unavailable`/error outcome does not abort the loop for the rest (AC: 6)
- [ ] Add an index on `price_checks (confirmation_id, checked_at)` (via a `supabase/migrations/*` follow-on migration if not already covered by Story 5.1's migration) to support efficient full-history sparkline queries (AC: 4)
- [ ] Build the Price Watch sparkline stat tile on `app/trips/[tripId]/tracker/`, reading the full `price_checks` history for a Confirmation ordered by `checked_at` (AC: 4)
  - [ ] Reuses the shared `{components.sparkline}` component from Epic 8 Story 8.1's component library — do not reimplement the visual spec locally
  - [ ] Renders the same "unable to refresh — last checked [timestamp]" state (UX-DR11) when the most recent applicable check is `unavailable`/`stale`, consistent with Story 5.1's pre-booking treatment of the same discriminated result
- [ ] Unit-test `lib/domain/priceWatch.checkScheduledPrice` against a fake `PriceShoppingProvider` and a fake/spy `notify()` implementation: assert `price_checks` rows are appended with `trigger: 'scheduled'` for every discriminated status, and `notify(..., 'price_drop', ...)` is called only when a drop/rebooking/refund condition is actually met (AC: 2, 5, 6)
- [ ] Integration-test the Edge Function's `service_role` row-scoping predicate: assert it only selects booked Confirmations, and only the ones intended (not every trip's rows indiscriminately) (AD-4)

## Dev Notes

- **AD-2 (discriminated result + append-only history, batch context):** Same discriminated-result contract as Story 5.1, but now consumed inside a background/batch job rather than a single request — the job must not let one Confirmation's `unavailable` result abort the whole poll run for other Confirmations. Every scheduled check persists a `price_checks` row exactly like the manual path, differing only in `trigger: 'scheduled'`.
- **AD-9 (single shared `notify()`):** This story is a **caller** of Epic 3's `notify(tripId, memberIds, kind, payload)` — it must not write to `notifications` or call `EmailSender` directly, and must not invent a different timing policy (the shared function already fixes "synchronous and immediate, no digest" for v1). This depends on Epic 3 Story 3.1 (`notify()`) already existing; do not implement `notify()` here.
- **AD-4 (service-role scheduled-job exception):** This price-poll job is exactly the pattern AD-4 names as the one sanctioned `service_role` use case (alongside the flight-status poll, nudge sweep, and retention sweep) — write its row-scoping predicate as an explicit, minimal criteria object, following the precedent AD-6's `deleteSourceMaterial(criteria)` establishes elsewhere in the spine.
- **UX-DR2:** The Price Watch sparkline's visual spec (history de-emphasized in `text-faint`, current point in `success` with a filled endpoint dot, signed delta callout in `data` typography) is fixed by DESIGN.md's `{components.sparkline}` token block — consume it from the shared component library (Epic 8 Story 8.1), don't hand-roll a new chart.
- **UX-DR11:** The price-watch sparkline is the other of the two named provider-error states (the first being Story 5.1's pre-booking surfacing) — "unable to refresh — last checked [timestamp]" must render identically in spirit here when the latest relevant check came back `unavailable`/`stale`.
- **Rebooking/refund business rule — flagged as underspecified:** Neither epics.md nor the architecture/UX docs define the exact detection rule for "rebooking opportunity" or "refund eligibility" (what price/fare-rule threshold, what data the eventual vendor's API actually exposes for this). This note relies on general product/domain knowledge, not a specific source doc: treat "price drop" as comparable-price-below-booked-price, and treat "rebooking opportunity"/"refund eligibility" as dependent on whatever fare-rule/cancellation-policy fields the still-unpicked `PriceShoppingProvider` vendor eventually returns — implement the detection as an isolated, easily-revisable function inside `lib/domain/priceWatch` so the exact rule can be tightened once a vendor is selected, without needing to touch the job wiring, the port, or the `notify()` call site.
- **Source tree:** `supabase/functions/price-poll/*` (new scheduled job), `lib/domain/priceWatch/*` (extend with scheduled entry point), `lib/ports/priceShoppingProvider.ts` (reused, not modified), `app/trips/[tripId]/tracker/*` (sparkline UI, reused route from Story 5.1).
- **Testing standards:** As with Story 5.1, domain logic is unit-tested against a fake port implementation, plus a fake/spy `notify()` so drop/rebooking/refund detection logic can be asserted without a real email/notification round-trip. Because this job uses `service_role` (bypassing RLS), its row-scoping predicate needs its own integration test — RLS tests alone do not cover this path, per AD-4's explicit callout that `service_role` predicates are reviewed with the same scrutiny as an authz check.

### Project Structure Notes

- Fits the Capability → Architecture Map row exactly: "Proactive Price Automation (FR-15–FR-16) | `lib/domain/priceWatch`, `lib/ports/priceShoppingProvider.ts` | AD-2, AD-9" — this story is the second and final consumer of that row, adding the scheduled path alongside Story 5.1's manual path.
- The `supabase/functions/*` scheduled-job list in the Structural Seed already names "price poll" as one of the four expected jobs (alongside flight-status poll, nudge sweep, retention sweep) — this story is that job's implementation, not a new/unplanned addition.
- No structural conflicts identified beyond the general UX-DR15 responsive-behavior gap, which applies product-wide and is not specific to this story.

### Continuity Notes

- Story 5.1 establishes, and this story must build on without duplicating: the extended `lib/ports/priceShoppingProvider.ts` interface (discriminated multi-option result); the `lib/domain/priceWatch` domain module and its `checkBestPrice` manual entry point; the `supabase/migrations/*` `price_checks` table (`trip_id`, `confirmation_id`, `price`, `checked_at`, `trigger` enum, RLS via `trip_members`); the placeholder/stubbed `lib/adapters/priceShopping/*` adapter; and the UI convention for rendering the `unavailable`/"unable to refresh" state (UX-DR11).
- This story must not re-create the `price_checks` table or re-define the port's discriminated-result shape — it adds a second `trigger: 'scheduled'` writer into the same table Story 5.1's `trigger: 'manual'` writer already established, and a second caller of the same port method(s).
- This story must preserve Story 5.1's fresh/stale/unavailable handling contract end-to-end — the scheduled job is a new caller of the existing port, not a divergent one with its own error-handling shape.
- This story additionally depends on Epic 3 Story 3.1 (`notify()`) and Epic 4's marked-booked Confirmations (`confirmation_events` `marked_booked`, AD-3) — both external to this epic, consumed as given per the epic's Wave 4 dependency ordering, not implemented here.

### References

- [Source: epics.md#Story 5.2: Post-Booking Price/Rebooking/Refund Monitoring]
- [Source: epics.md#Story 5.1: Best-Price Surfacing Before Booking] (shared `price_checks` table, port, and domain module this story extends)
- [Source: epics.md#Epic 5: Proactive Price Automation]
- [Source: epics.md#Story 3.1: Shared Notification Delivery Function] (the `notify()` function this story calls)
- [Source: epics.md#Story 4.1: Typed Confirmation Entry + Trip Tracker View] (source of booked Confirmations this story polls)
- [Source: ARCHITECTURE-SPINE.md#AD-2 — External-service ports return a discriminated result, never throw-and-swallow]
- [Source: ARCHITECTURE-SPINE.md#AD-9 — One shared notify() function backs every alert channel, with a fixed per-kind timing policy]
- [Source: ARCHITECTURE-SPINE.md#AD-4 — Authorization is RLS-only for user-facing code; service-role jobs are a named, scoped exception]
- [Source: ARCHITECTURE-SPINE.md#AD-1 — Domain logic never imports a vendor SDK directly]
- [Source: ARCHITECTURE-SPINE.md#Structural Seed]
- [Source: ARCHITECTURE-SPINE.md#Capability → Architecture Map]
- [Source: ARCHITECTURE-SPINE.md#Deployment & Operations] (Vercel Cron vs. Supabase pg_cron rationale)
- [Source: DESIGN.md#Components] (sparkline)
- [Source: EXPERIENCE.md#Component Patterns] (Sparkline stat tile row)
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
