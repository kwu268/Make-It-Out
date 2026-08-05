# Story 4.4: Source Material Retention

Status: ready-for-dev

## Story

As a user,
I want my source screenshots and forwarded emails automatically deleted after my trip ends (or on my request),
so that I'm not keeping sensitive material around forever.

## Acceptance Criteria

1. Given a single shared `deleteSourceMaterial(criteria)` function, when it's called, then it has exactly two callers: a Supabase pg_cron sweep (criteria: trip end date + 30 days elapsed) and a user-initiated "delete source material" action (criteria: explicit artifact/trip id, any time) — no third path deletes `source_material` rows/objects directly (AD-6).
2. Given the retention sweep runs, when it completes its `source_material` deletion pass, then it also prunes `cron.job_run_details` rows older than 30 days in the same run.
3. Given source material is deleted (by either caller), when the deletion completes, then the already-parsed structured Confirmation data is never deleted with it — that persists as trip history until the user deletes the whole trip.
4. Given a user deletes an entire Trip before its 30-day retention window would otherwise elapse, when the trip deletion completes, then all of that Trip's `source_material` rows/objects are cascade-deleted immediately as part of the same deletion — the pg_cron sweep is not relied on to clean up a Trip that no longer exists.

## Tasks / Subtasks

- [ ] Domain layer: the single deletion function (AC: #1, #3)
  - [ ] `lib/domain/confirmation/deleteSourceMaterial.ts`: the one shared function, accepting a discriminated `criteria` union — `{ type: 'expired', olderThanTripEndPlusDays: 30 }` (used only by the sweep) or `{ type: 'artifact', artifactId }` / `{ type: 'trip', tripId }` (used by the user-initiated caller, including the "whole Trip" case in AC #4 — see Dev Notes for why that still counts as the same caller). Deletes the matching `source_material` row(s) **and** their underlying Supabase Storage object(s); never touches `confirmations` or `confirmation_events` rows (AC #3).
  - [ ] This is the **only** function in the codebase permitted to delete `source_material` rows/objects — no other domain function, Server Action, or scheduled job may perform this deletion directly (AD-6). Add a code-review/lint note (e.g. a comment convention or a repo-level check) flagging any other direct `DELETE FROM source_material` or Storage-object removal as a violation.
  - [ ] Domain layer imports only `lib/ports/*` (Supabase storage/db access via `lib/adapters/supabase/*`) — no direct Supabase SDK usage in `lib/domain/*` (AD-1).
- [ ] Scheduled job: retention sweep (AC: #1, #2)
  - [ ] `supabase/functions/retention-sweep/`: a Supabase pg_cron/Edge Function job (per the Structural Seed's `retention sweep (30d post trip-end)`) that queries Trips whose end date + 30 days has elapsed, calls `deleteSourceMaterial({ type: 'expired', ... })` for each matching Trip's outstanding `source_material` rows, then prunes `cron.job_run_details` rows older than 30 days in the same run (AC #2, per the Deployment & Operations housekeeping requirement).
  - [ ] Uses the `service_role` key inside this scheduled job only (AD-4's named, scoped exception) — never inside `app/*`. The job's row-scoping predicate (which Trips/artifacts qualify as "expired") is written as an explicit, minimal criteria object, reviewed with the same scrutiny as an authz check, per AD-4.
  - [ ] Registers the pg_cron schedule (e.g. daily) — not Vercel Cron (Vercel Hobby caps cron to once/day, and per the Architecture Spine's explicit rule that all scheduled jobs run on Supabase pg_cron/Edge Functions).
  - [ ] **Open dependency flagged for the dev agent:** the sweep's "trip end date" criteria requires a `trips.end_date` (or equivalent) field. epics.md does not specify where a Trip's end date is set (likely populated from itinerary date range during Epic 1's First-Draft Itinerary or Epic 2's Compromise Itinerary generation) — confirm this field exists on the `trips` table (added by an earlier epic's migration) before wiring the sweep's query; if it does not yet exist, this story must add it as a minimal schema addition rather than inventing a different retention trigger.
- [ ] App layer: user-initiated deletion (AC: #1, #3)
  - [ ] `app/trips/[tripId]/tracker/` (or a Trip settings screen): a "Delete source material" action per artifact (and/or a bulk "delete all source material for this Trip" action), gated behind the Interaction Primitives' "Confirm-before-action" rule (deleting source confirmation material is named explicitly as a hard-to-reverse operation requiring confirmation, per EXPERIENCE.md).
  - [ ] Server Action calls `deleteSourceMaterial({ type: 'artifact', artifactId })` (or `{ type: 'trip', tripId }` for a bulk action) under normal RLS — the user must be a Member of the Trip that owns the artifact; RLS keyed off `trip_members` gates the Server Action's own read of the artifact before deletion is attempted (AD-4).
- [ ] Trip deletion cascade (AC: #4)
  - [ ] `supabase/migrations/*`: `source_material.trip_id` carries `ON DELETE CASCADE` as a schema-level referential-integrity backstop for the DB rows — this is not a "third path" that bypasses AD-6's two-caller rule, since it is a declarative constraint tied to the Trip row's own deletion (which is itself a separate, already-guarded operation), not independent application code deleting `source_material` while the Trip and its Confirmations still exist.
  - [ ] The Trip-deletion flow (wherever Trip deletion itself is implemented — flagged here as a cross-cutting touch point, not owned by this story) must also explicitly call `deleteSourceMaterial({ type: 'trip', tripId })` as part of the same deletion transaction/Server Action **before** or alongside the row cascade, specifically to clean up the underlying Supabase Storage objects — the FK `ON DELETE CASCADE` removes DB rows but does **not** remove Storage objects, which have no foreign-key relationship to Postgres rows. This satisfies AC #4's "cascade-deleted immediately as part of the same deletion" via the same user-initiated caller (AD-6 explicitly allows "artifact/trip id" as valid criteria for that caller), not a third path.
  - [ ] Flag for coordination: if Trip deletion is implemented in a different epic/story than this one, that implementation must call this story's `deleteSourceMaterial({ type: 'trip', tripId })` rather than reimplementing its own `source_material` cleanup.
- [ ] Tests
  - [ ] Unit: `deleteSourceMaterial` — each `criteria` variant deletes exactly the intended row(s)/object(s) and never touches `confirmations`/`confirmation_events`.
  - [ ] Unit: retention sweep job — correctly identifies Trips past end-date+30-days using a fixed/mocked "now," calls `deleteSourceMaterial({type:'expired',...})`, and separately prunes `cron.job_run_details` rows older than 30 days.
  - [ ] Integration/RLS: user-initiated deletion Server Action enforces `trip_members` membership before deletion; a non-Member cannot delete another Trip's source material.
  - [ ] Integration: Trip-deletion flow — deleting a Trip immediately removes its `source_material` DB rows (via cascade) and Storage objects (via the explicit `deleteSourceMaterial({type:'trip',...})` call), without waiting on/depending on the pg_cron sweep.
  - [ ] Integration: confirm Confirmation data (`confirmations`, `confirmation_events`) survives a `deleteSourceMaterial` call untouched, for both the sweep and user-initiated paths.

## Dev Notes

- **AD-6 (single shared deletion function, exactly two callers):** the "two callers" are the pg_cron sweep and "a user-initiated action" — note that AD-6's own text defines the user-initiated caller's criteria as "explicit artifact/**trip** id, any time," meaning the whole-Trip-deletion case in AC #4 is still an instance of the *same* user-initiated caller (invoked with trip-level criteria), not a third caller. This is the key modeling decision this story makes explicit — do not create a separate `deleteAllSourceMaterialForTrip()` function or treat Trip deletion as bypassing AD-6.
- **AD-4 (service_role scoping):** the retention sweep is one of the four named `supabase/functions/*` scheduled jobs permitted to use `service_role` (flight-status poll, price poll, nudge sweep, retention sweep) — this is the retention sweep's story. Its row-scoping predicate (which Trips/artifacts are "expired") must be explicit and minimal, reviewed with authz-level scrutiny, since RLS does not apply to `service_role` connections.
- **AD-1 (no vendor SDK in domain):** `deleteSourceMaterial` calls Supabase Storage/DB deletion only through `lib/ports/*`/`lib/adapters/supabase/*`, never a direct SDK import in `lib/domain/*`.
- **Deployment & Operations (`cron.job_run_details` pruning):** the Architecture Spine explicitly assigns this housekeeping to the *same* retention-sweep run rather than a separate untracked task — do not split it into a second scheduled job.
- **Cross-story data-integrity boundary (AC #3):** this is the story that makes explicit and testable the boundary the Architecture Spine implies elsewhere — `source_material` (raw screenshots/email bodies) and the structured `confirmations`/`confirmation_events` data extracted from them are lifecycle-independent. Retention only ever touches the former.
- **EXPERIENCE.md Interaction Primitives ("Confirm-before-action"):** user-initiated source-material deletion is one of the two operations EXPERIENCE.md explicitly names as needing a confirmation dialog (the other being whole-Trip deletion) — unlike, e.g., the Organizer Override in Epic 2, which explicitly does *not* need one. Build the confirmation step deliberately here.
- Testing standards: unit-test `deleteSourceMaterial`'s criteria-branch logic and the retention sweep's date-window logic against a mocked/fixed clock (avoid real-time-dependent flaky tests); RLS integration tests follow the same `trip_members`-scoping pattern used throughout Epic 4; the Trip-deletion cascade test is the one genuinely cross-cutting integration test in this story and should mock or stub whichever epic/story ultimately owns Trip deletion if it isn't implemented yet at the time this story is built.

### Project Structure Notes

- `lib/domain/confirmation/deleteSourceMaterial.ts` stays inside the existing `lib/domain/confirmation/` module (the Capability → Architecture Map keeps all of FR-11–FR-14 under `lib/domain/confirmation`) rather than a new `lib/domain/sourceMaterial/` module — `source_material` has no independent domain concept apart from being a Confirmation's source artifact.
- `supabase/functions/retention-sweep/` matches the Structural Seed's explicit scheduled-function list (`retention sweep (30d post trip-end)`).
- Variance flag: the Structural Seed lists `retention sweep` as pruning `cron.job_run_details` as part of its description already — this story's task list makes that explicit as a subtask rather than a separate job, consistent with the Structural Seed and Deployment & Operations sections, which agree on this point (no conflict, just calling out that both source documents independently confirm the same-run requirement).

### Continuity Notes

- Stories 4.2 and 4.3 establish the `source_material` table and Storage convention (`trip_id`, `captured_at`, `linked_confirmation_id`, plus `artifact_type: screenshot | email` and `storage_path` per this epic's migrations) that this story is the sole deleter of. This story must not alter that table's shape — it only adds deletion logic (and the `ON DELETE CASCADE` constraint) against it. If either 4.2 or 4.3 already added an ad hoc deletion affordance as a stopgap (they should not have, per this epic's guidance to those stories), it must be removed and routed through this story's `deleteSourceMaterial` instead.
- Story 4.1's `confirmations`/`confirmation_events` tables are the "already-parsed structured Confirmation data" referenced in AC #3 — this story's deletion logic must never reach into those tables; the boundary is enforced by `deleteSourceMaterial` only ever operating on `source_material`.
- This story closes out Epic 4's dependency chain: it is the one story in the epic that reads a convention (the `source_material` shape) established by both of the two prior stories rather than just one, per epics.md's own framing ("Story 4.4 depends on the source_material convention established in 4.2/4.3").

### References

- [Source: epics.md#Story 4.4: Source Material Retention]
- [Source: epics.md#AD-6, AD-4]
- [Source: epics.md#Epic 4 Implementation notes — AD-6 (single deleteSourceMaterial() retention path)]
- [Source: ARCHITECTURE-SPINE.md#AD-6 — One shared deleteSourceMaterial() function owns all source-material deletion, scheduled or on-demand]
- [Source: ARCHITECTURE-SPINE.md#AD-4 — Authorization is RLS-only for user-facing code; service-role jobs are a named, scoped exception]
- [Source: ARCHITECTURE-SPINE.md#Deployment & Operations — Scheduled-job housekeeping]
- [Source: ARCHITECTURE-SPINE.md#Structural Seed]
- [Source: EXPERIENCE.md#Interaction Primitives — Confirm-before-action]

## Dev Agent Record

### Agent Model Used

Not yet implemented

### Debug Log References

None yet

### Completion Notes List

None yet

### File List

None yet
