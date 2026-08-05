# Story 6.1: Disruption Detection (Flight Poll + User-Flagged)

Status: ready-for-dev

## Story

As a user,
I want the app to notice when my flight is delayed or cancelled, and to let me flag a closed venue or bad weather myself,
so that every disruption gets captured the same way.

## Acceptance Criteria

1. Given a tracked flight Confirmation, when a scheduled `FlightStatusProvider` poll job detects a delay or cancellation, then a `disruptions` row is created with `source: 'flight_status_poll'`, `confirmation_id` set to the matching flight Confirmation (resolved by the poll job, never re-derived by a consumer), and `detail: {flightNumber, delayMinutes, originalDeparture, newDeparture}` (FR-17).
2. Given a flight already has an open `disruptions` row from a prior poll and the next poll cycle detects the same ongoing delay, when the poll job runs again, then it updates that existing open row's `detail` (e.g. a revised delay estimate) rather than inserting a new `disruptions` row — one open disruption per affected Confirmation, not one per poll cycle.
3. Given a user notices a closed venue or bad weather, when they flag it, then a `disruptions` row is created with `source: 'user_flagged'`, `confirmation_id` null unless linked to a specific booked item, and `detail: {description, category: 'venue'|'weather'|'other'}` (FR-17).
4. Both the `flight_status_poll` path and the `user_flagged` path converge on exactly one `flagDisruption()` entry point in `lib/domain/disruption` — no consumer creates a `disruptions` row directly (AD-10).
5. A `disruption_events` `detected` event is appended to the append-only `disruption_events` table for every `disruptions` row created (or updated per AC 2) by either path (AD-3); current disruption status is always derived from the highest-sequence row, never a denormalized status column.
6. The `FlightStatusProvider` port returns a discriminated result (`{status:'fresh', data, checkedAt} | {status:'stale', lastData, lastCheckedAt} | {status:'unavailable', lastCheckedAt?}`) — never throw-and-swallow for a vendor-side failure (AD-2). This story implements `lib/ports/flightStatusProvider.ts` and a placeholder/stubbed adapter only; the concrete Flight-Status vendor is not named (vendor selection is a later, separate decision).

## Tasks / Subtasks

- [ ] Author the `disruptions` and `disruption_events` schema (AC: 1, 2, 3, 5)
  - [ ] Add `supabase/migrations/*`: `disruptions` table (`id` uuid PK, `trip_id` FK, `source: 'flight_status_poll' | 'user_flagged'`, `confirmation_id` nullable FK to `confirmations`, `detail` jsonb, `created_at`) — no denormalized status column on this table (AD-3)
  - [ ] Add `disruption_events` table (`id` bigserial PK — the sequence/ordering column per AD-3, `disruption_id` FK, `type: 'detected' | 'replan_proposed' | 'accepted' | 'adjusted' | 'dismissed'`, `detail` jsonb, `created_at`) — this story only ever writes `detected`; the other enum values are reserved for Story 6.2 so the enum does not need to be re-migrated later
  - [ ] Write RLS policies keyed off `trip_members` for both tables — no route/action re-implements its own membership check (AD-4), consistent with every other Trip-scoped table
  - [ ] Add a partial/queryable definition of "open disruption" for AC 2's dedup rule: a `disruptions` row for a given `confirmation_id` is "open" while no `accepted`/`adjusted`/`dismissed` event exists yet in `disruption_events` for it (derived at query time per AD-3, not a stored flag) — document this predicate in code comments since Story 6.2 is what actually appends those resolving events
- [ ] Implement `lib/ports/flightStatusProvider.ts` (AC: 6)
  - [ ] Define the port interface (e.g. `checkStatus(flightNumber, date): Promise<FlightStatusResult>`) returning the AD-2 discriminated shape — `fresh`/`stale`/`unavailable`, never a bare throw for a vendor/downstream failure
  - [ ] Add a placeholder/stubbed adapter under `lib/adapters/flightStatus/` implementing the port with a fixture/stub response only — do not name or wire a real vendor SDK; this mirrors Story 1.5's and Story 5.1's treatment of `priceShoppingProvider.ts`
- [ ] Implement `flagDisruption()` in `lib/domain/disruption` (AC: 1, 2, 3, 4, 5)
  - [ ] Add `lib/domain/disruption/flagDisruption.ts` as the single entry point both paths call; it accepts a discriminated input (`{source: 'flight_status_poll', confirmationId, detail}` or `{source: 'user_flagged', confirmationId: string | null, detail}`) matching AD-10's typed `detail` union
  - [ ] For `source: 'flight_status_poll'`: look up an existing open `disruptions` row for the given `confirmation_id` (per the predicate above); if found, update its `detail` in place; if not found, insert a new `disruptions` row — in both cases append a `disruption_events` `detected` event (AC 2's update case still logs a `detected` event capturing the revised detail, since AD-3 requires every state-affecting write to leave an event trail, not just inserts)
  - [ ] For `source: 'user_flagged'`: always insert a new `disruptions` row (no dedup rule specified for this path in epics.md — each user flag is treated as its own report) and append a matching `disruption_events` `detected` event
  - [ ] `lib/domain/disruption/*` imports only from `lib/ports/*` — never a vendor SDK directly (AD-1)
- [ ] Implement the scheduled flight-status poll job (AC: 1, 2, 6)
  - [ ] Add `supabase/functions/flight-status-poll/` as a Supabase pg_cron/Edge Function scheduled job (not Vercel Cron, per ARCHITECTURE-SPINE.md Deployment & Operations)
  - [ ] The job uses the `service_role` key exclusively (never inside `app/*`) with an explicit, minimal row-scoping predicate: select tracked flight Confirmations that are booked and not yet past their arrival window (AD-4)
  - [ ] For each tracked flight, call `FlightStatusProvider` via the port; on a `fresh`/`stale` result indicating a delay or cancellation, call `flagDisruption({source: 'flight_status_poll', ...})`; on `unavailable`, skip without writing a disruption for that cycle (do not fabricate a disruption from a provider outage)
  - [ ] Poll cadence is not specified in epics.md/ARCHITECTURE-SPINE.md — flag as an open implementation decision (e.g. every 15–30 min for tracked flights within N days of departure) rather than inventing a value silently
- [ ] Implement the user-flagged disruption entry point (AC: 3, 4)
  - [ ] Add a "Flag an issue" affordance reachable from the Trip Tracker (or Overview) screen — no dedicated mockup exists for this UI in DESIGN.md/EXPERIENCE.md (EXPERIENCE.md's Disruption mini-flow explicitly notes "no dedicated mockup exists for this flow"); build a minimal form: category select (`venue`/`weather`/`other`), free-text description, and an optional picker to link a specific Confirmation (`confirmation_id`) — this is a UX gap being filled with a reasonable minimal implementation, not a documented spec
  - [ ] Wire the form's Server Action to call `flagDisruption({source: 'user_flagged', ...})` — the Server Action itself contains no business logic, only parses input and calls the domain function (per ARCHITECTURE-SPINE.md's "Shell" description)
- [ ] Tests
  - [ ] Unit-test `flagDisruption()` in isolation (mock `lib/ports/flightStatusProvider.ts` and the Supabase adapter) covering: new poll detection (insert), repeated poll on same open disruption (update, not insert — AC 2), and user-flagged (always insert, with and without a linked `confirmation_id`)
  - [ ] Integration-test the `disruptions`/`disruption_events` RLS policies directly against a test Supabase instance (a user cannot read another Trip's disruptions; a Member of the Trip can)
  - [ ] Test that "current status" queries for `disruptions` always resolve via the highest-sequence `disruption_events` row, not `created_at` ordering (AD-3's ordering rule)

## Dev Notes

- **AD-1** (domain never imports a vendor SDK directly): `lib/domain/disruption/*` imports only from `lib/ports/flightStatusProvider.ts`; the Flight-Status vendor SDK, once picked, lives only inside `lib/adapters/flightStatus/*`.
- **AD-2** (discriminated result, never throw-and-swallow): `FlightStatusProvider` methods return `{status:'fresh'|'stale'|'unavailable', ...}`, mirroring `PriceShoppingProvider`'s shape from Epic 1/5. The poll job must not throw on a provider outage — it should skip that cycle for the affected flight and let the next cycle retry.
- **AD-3** (append-only event logs, no denormalized status column): `disruption_events` is one of the three AD-3 families (alongside `stage_gate_events`, `confirmation_events`). No status column may exist on `disruptions` itself, even a trigger-maintained one — "open" is always derived by checking for the absence of a resolving event at query time.
- **AD-4** (RLS-only authorization; service-role jobs are a named exception): the flight-status poll job is one of the four scheduled jobs explicitly named in AD-4 that legitimately uses `service_role` — its row-scoping predicate (tracked, booked, not-yet-arrived flights) must be explicit and minimal, reviewed with the same scrutiny as an authz check, since RLS does not apply inside it.
- **AD-10** (Disruption as a first-class entity with a typed per-source `detail` payload): this story is AD-10's primary implementation. The `detail` discriminated union is fixed by source — `{source:'flight_status_poll', flightNumber, delayMinutes, originalDeparture, newDeparture}` vs. `{source:'user_flagged', description, category:'venue'|'weather'|'other'}` — both converging on the one `flagDisruption()` entry point before any downstream consumer (Story 6.2's replan proposal, the Overview banner) reads them. Do not let either path bypass `flagDisruption()` with a direct insert.
- No UX-DR is directly scoped to this story's UI — UX-DR12 (the persistent alert banner + AI Thread message) is Story 6.2's concern, since it depends on a proposal existing, not just detection. The "Flag an issue" affordance built here has no DESIGN.md/EXPERIENCE.md visual spec to follow (EXPERIENCE.md's Disruption mini-flow explicitly calls out that no dedicated mockup exists); keep it visually consistent with Story 8.1's shared component library (card, button-secondary, structured-choice-style category buttons) rather than inventing new visual patterns.
- **Epic dependency note:** this story depends on Epic 4's flight Confirmations (the `confirmations` table and its `booked` status) to know which flights to poll, and on Epic 1/2's itinerary existing conceptually (though this story does not touch itinerary content — that's Story 6.2 via AD-12). Do not create or modify Epic 4's Confirmation schema here; only read from it.
- Testing standards: unit-test `flagDisruption()`'s branching (insert vs. update, per-source `detail` shape) with the `FlightStatusProvider` port mocked — never hitting a real vendor. Integration-test RLS directly against a test Supabase instance rather than only through the UI, consistent with the RLS testing approach established in Story 1.1, since AD-4 makes RLS the *only* authorization layer.
- General-knowledge note (not sourced from the docs): Supabase Edge Functions triggered by `pg_cron` typically call an HTTP endpoint via `net.http_post` on a cron schedule defined in a migration (`cron.schedule(...)`) — epics.md/ARCHITECTURE-SPINE.md establish that pg_cron/Edge Functions must be used and never Vercel Cron, but do not specify the exact scheduling mechanism; implement per current Supabase pg_cron + Edge Functions conventions.

### Project Structure Notes

- Aligns with the Next.js App Router + `lib/domain`/`lib/ports`/`lib/adapters` structure: this story's domain logic lives entirely in `lib/domain/disruption/`, its port in `lib/ports/flightStatusProvider.ts`, its adapter stub in `lib/adapters/flightStatus/`, and its scheduled job in `supabase/functions/flight-status-poll/` — matching ARCHITECTURE-SPINE.md's Capability → Architecture Map row for Mid-Trip Replanning (`lib/domain/disruption` detects/proposes; `lib/domain/itinerary` writes accepted replans, untouched by this story).
- No structural conflicts identified. The `disruption_events` type enum is defined in full here (including `replan_proposed`/`accepted`/`adjusted`/`dismissed`, which this story never writes) so Story 6.2 does not need a second migration just to extend the enum — this mirrors Story 1.1's pattern of forward-declaring tables/enum values that a later story fills in.

### References

- [Source: epics.md#Story 6.1: Disruption Detection (Flight Poll + User-Flagged)]
- [Source: epics.md#Epic 6: Mid-Trip Replanning] (Implementation notes: AD-2, AD-3, AD-7, AD-9, AD-10, AD-12; dependency on Epic 4 and Epic 1/2)
- [Source: epics.md#Additional Requirements] (AD-1, AD-2, AD-3, AD-4, AD-10; vendor integration requirement for `flightStatusProvider.ts`)
- [Source: ARCHITECTURE-SPINE.md#AD-1 — Domain logic never imports a vendor SDK directly]
- [Source: ARCHITECTURE-SPINE.md#AD-2 — External-service ports return a discriminated result, never throw-and-swallow]
- [Source: ARCHITECTURE-SPINE.md#AD-3 — StageGate, Confirmation-review, and Disruption are append-only event logs, not mutable-field state]
- [Source: ARCHITECTURE-SPINE.md#AD-4 — Authorization is RLS-only for user-facing code; service-role jobs are a named, scoped exception]
- [Source: ARCHITECTURE-SPINE.md#AD-10 — Disruption is a first-class entity, linked to Confirmations, with a typed per-source payload]
- [Source: ARCHITECTURE-SPINE.md#Structural Seed]
- [Source: ARCHITECTURE-SPINE.md#Capability → Architecture Map] (Mid-Trip Replanning row)
- [Source: EXPERIENCE.md#Disruption mini-flow — FR-17/FR-18 (Mid-Trip Replanning)]

## Dev Agent Record

### Agent Model Used

Not yet implemented

### Debug Log References

None yet

### Completion Notes List

None yet

### File List

None yet
