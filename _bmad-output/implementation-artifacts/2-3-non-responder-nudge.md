# Story 2.3: Non-Responder Nudge

Status: ready-for-dev

## Story

As a Member who hasn't answered a Stage Gate question,
I want an automatic reminder,
so that I don't accidentally stall the group.

## Acceptance Criteria

1. Given a Member has not answered within the configured 48h window, when the window elapses, then the system automatically sends a reminder without any other Member having to prompt them (FR-7).
2. Given that automatic reminder fires, when it is recorded, then a `nudge_sent` event is appended to `stage_gate_events` (AD-3).
3. Given a `nudge_sent` event has been appended, when the Stage Gate bar renders, then it shows a visible, timestamped note to the whole thread (e.g. "Nudge sent to Marcus 18h ago") (UX-DR5).
4. This in-thread reminder (AC #1–#3) is this story's complete, standalone delivery of FR-7 — proactive email/in-app-inbox delivery of the same event is Epic 3's addition (Story 3.3), not a prerequisite for this story to be considered done.
5. Given the 48h non-response window needs to be checked on a schedule, when it runs, then it runs as a Supabase pg_cron/Edge Function job under `supabase/functions/*` — not Vercel Cron.

## Tasks / Subtasks

- [ ] Scheduled job: nudge sweep (AC: #1, #2, #5)
  - [ ] `supabase/functions/nudge-sweep/` (Edge Function, invoked via pg_cron on a short recurring interval, e.g. every 15–30 min, to catch the 48h boundary promptly without needing per-Member individual timers).
  - [ ] Sweep logic: for every open Stage Gate question across all Trips, call `lib/domain/stageGate/deriveStatus` (established in Story 2.2) to find Members with no `answered` event yet; for each such Member, check whether 48h has elapsed since the question opened (or since the Stage Gate became current — clarify the exact "window start" reference point against Story 2.2's Stage Gate question timing model) and whether a `nudge_sent` event already exists for that Member+question (to avoid re-nudging every sweep cycle).
  - [ ] Use `service_role` inside this Edge Function only (AD-4) — with an explicit, minimal row-scoping predicate (open Stage Gates + non-responding Members past the 48h window), reviewed with the same scrutiny as an authz check per AD-4's rule. Never use `service_role` in `app/*`.
  - [ ] Register the Edge Function's pg_cron schedule in `supabase/migrations/*` (or the project's established pg_cron registration convention) so the sweep interval is version-controlled, not manually configured only in the Supabase dashboard.
- [ ] Domain layer: nudge event + idempotency (AC: #2)
  - [ ] `lib/domain/stageGate/sendNudge.ts` (or similar): appends a `nudge_sent` event to `stage_gate_events` for the given Stage Gate question + Member; called by the Edge Function via the appropriate service-role-scoped adapter path.
  - [ ] Guard against duplicate `nudge_sent` events for the same (Stage Gate question, Member) pair across repeated sweep runs — either an idempotency check in the domain function (query for an existing `nudge_sent` event first) or a DB-level unique constraint/partial index, consistent with AD-3's append-only model (the guard prevents redundant appends, it does not mutate/overwrite a prior event).
- [ ] UI: Stage Gate bar Nudge note (AC: #3)
  - [ ] Extend the Stage Gate bar component (Story 2.2's rendering, consuming Story 8.1's `{components.card}`) to render the Nudge note line once a `nudge_sent` event is present in the derived status for a Member — sourced from the same `deriveStatus` call Story 2.2 already established, not a separate query.
  - [ ] Timestamp rendering follows the "Nudge sent to Marcus 18h ago" relative-time format called out in EXPERIENCE.md/UX-DR5.
  - [ ] Realtime: the Nudge note appears without manual refresh via the same Stage Gate `stage_gate_events` Realtime Postgres Changes subscription Story 2.2 established (AD-5) — this story does not add a new subscription, it renders an additional event type on the existing one.
- [ ] Tests
  - [ ] Unit: `lib/domain/stageGate/sendNudge` — appends correct event type; idempotency guard prevents duplicate `nudge_sent` for the same Member+question across repeated calls.
  - [ ] Integration: sweep logic correctly identifies only Members past the 48h window with no `answered` event and no prior `nudge_sent` event; does not nudge Members who already answered or were already nudged.
  - [ ] Integration/RLS: confirm the sweep Edge Function's `service_role` usage is scoped to this job only and that no `app/*` code path uses `service_role`.
  - [ ] UI: Stage Gate bar renders the Nudge note text and timestamp once a `nudge_sent` event exists in derived status.

## Dev Notes

- **AD-3 (append-only event log):** `nudge_sent` is one of the three fixed `stage_gate_events` types (`answered`, `nudge_sent`, `overridden`) established in Story 2.2's migration. This story is the first to actually write a `nudge_sent` row. Current Stage Gate status remains derived from the highest-sequence row across all event types — the Nudge note is additive UI information layered on top of the same derivation, not a new status source.
- **AD-4 (RLS-only for user code; `service_role` scoped exception):** the nudge sweep is one of the four named scheduled jobs in AD-4's exception clause (flight-status poll, price poll, nudge sweep, retention sweep) explicitly permitted to use `service_role`, precisely because it runs outside any end-user session and RLS (keyed off `trip_members`) would have no authenticated user context to check against. The row-scoping predicate inside the sweep must still be explicit and minimal — this is the one place in the codebase where `service_role`'s bypass of RLS is intentional and reviewed, not an accidental shortcut.
- **Structural Seed / scheduled jobs:** per epics.md's Structural setup note and ARCHITECTURE-SPINE.md's Deployment & Operations, all scheduled jobs (including this Nudge sweep) run via Supabase pg_cron/Edge Functions, never Vercel Cron — Vercel Hobby's free-tier cron caps at once/day, far too coarse for a 48h-window sweep that needs sub-day granularity to nudge promptly after the window elapses.
- **UX-DR5 (Stage Gate bar):** the Nudge note is one element of the broader Stage Gate bar pattern (per-Member chip, Nudge note, Override control) — this story delivers only the Nudge note; the Override control's appearance-after-48h behavior is Story 2.4's scope, not this one's, even though both read from the same Stage Gate bar component and the same 48h window concept.
- General-knowledge flag: the exact sweep cadence (e.g. every 15 min vs. hourly) is not specified in epics.md/ARCHITECTURE-SPINE.md — only that it's a pg_cron/Edge Function job checking a 48h window. A reasonably tight interval (e.g. 15–30 min) is assumed here based on general Supabase pg_cron conventions so the Nudge fires promptly after crossing 48h rather than with a large lag; confirm/tune this against Supabase pg_cron's actual scheduling granularity and free-tier invocation limits during implementation.

### Project Structure Notes

- `supabase/functions/nudge-sweep/` matches the Structural Seed's explicit `functions/` listing ("scheduled Edge Functions: flight-status poll, price poll, nudge sweep (48h), retention sweep (30d)") — no structural ambiguity.
- `lib/domain/stageGate/sendNudge.ts` extends the same `stageGate/` domain module Story 2.2 established — consistent placement, no new domain module needed.

### Continuity Notes

- Story 2.2 establishes the `stage_gate_events` table (with `nudge_sent` already reserved in its type enum), the sequence-column-based status derivation function (`deriveStatus`), and the Stage Gate bar UI shell with its Realtime Postgres Changes subscription. This story must reuse `deriveStatus` rather than re-querying `stage_gate_events` independently, and must render the Nudge note within the same Stage Gate bar component/subscription Story 2.2 built — do not stand up a second, parallel query path for the same table.
- This story must not break Story 2.2's "no advance until all answered" gating logic — sending a Nudge is purely informational/reminder behavior and never itself advances the stage (that remains gated on `answered` events only, until Story 2.4's Override).
- This story's `nudge_sent` event and its timing (48h window, per-Member) is a direct dependency for Story 2.4 (the Override control's availability is gated on this same 48h window having elapsed) and for Epic 3 Story 3.3 (which wires this exact `nudge_sent` event into the shared `notify()` function for email/in-app-inbox delivery, without modifying this story's own event-log or UI behavior).

### References

- [Source: epics.md#Story 2.3: Non-Responder Nudge]
- [Source: epics.md#AD-3]
- [Source: epics.md#Structural setup (Epic 1 / foundational story) — scheduled jobs run on Supabase pg_cron/Edge Functions, not Vercel Cron]
- [Source: epics.md#Epic 3: Notifications — Story 3.3: Wire Nudge into notify()]
- [Source: ARCHITECTURE-SPINE.md#AD-3 — StageGate, Confirmation-review, and Disruption are append-only event logs]
- [Source: ARCHITECTURE-SPINE.md#AD-4 — Authorization is RLS-only for user-facing code; service-role jobs are a named, scoped exception]
- [Source: ARCHITECTURE-SPINE.md#Deployment & Operations — Scheduled-job housekeeping]
- [Source: EXPERIENCE.md#Component Patterns — Stage Gate bar]
- [Source: EXPERIENCE.md#Voice and Tone — Nudge note copy example]

## Dev Agent Record

### Agent Model Used

Not yet implemented

### Debug Log References

None yet

### Completion Notes List

None yet

### File List

None yet
