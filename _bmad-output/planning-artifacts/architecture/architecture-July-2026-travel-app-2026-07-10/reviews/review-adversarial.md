---
name: review-adversarial
type: architecture-review
target: ARCHITECTURE-SPINE.md (TripCommand, 2026-07-10)
method: two-units-one-level-down incompatibility hunting
verdict: NOT-SAFE-AS-IS — several genuine "letter-compliant, spirit-incompatible" gaps found
---

# Adversarial Review — TripCommand Architecture Spine

## Method

For each finding below I construct a concrete pair — two features, two builders, or one
builder at two points in time — who each read the spine, follow every AD and Convention
to the letter, and still produce code/schema that collides with the other. Every finding
names the collision and the AD that should exist (new or tightened) to close it.

---

## Finding 1 — AD-4's "RLS-only" rule has no answer for the four service-role background jobs

**Severity: Critical**

**The pair:** Builder A implements the `flight-status poll` Edge Function (FR-17).
Builder B implements the `retention sweep` pg_cron job (AD-6, §11). Both connect to
Supabase using the service-role key, because neither runs inside an end-user session —
there is no `auth.uid()` to key an RLS policy off of. Both are 100% compliant with the
spine as written: AD-4 only says "every table scoped to a Trip carries a Postgres RLS
policy keyed off `trip_members`" and "application code never re-implements an
authorization check." Neither builder writes an authz check in application code — they
just connect with `service_role`, which by Postgres/Supabase design **bypasses RLS
entirely**. Nothing in AD-4 forbids this; nothing in AD-4 even acknowledges it's
happening.

**The collision:** AD-4's stated invariant — "a query returning zero rows for an
unauthorized user is the only enforcement point" — is silently false for every scheduled
job in the system (flight-status poll, price poll, nudge sweep, retention sweep, all
listed in the Structural Seed under `supabase/functions/`). Once you're on service_role,
"which trip's / which member's rows this query touches" is no longer enforced by
Postgres at all — it is enforced *only* by whatever `WHERE` clause the job author
happened to write. That is exactly the "parallel authz path in application code" AD-4
says must not exist — it's just moved into cron/Edge Function code, where AD-4's text
doesn't reach. Builder A might scope the poll job with an explicit per-trip loop;
Builder B might scope the sweep with a single bulk `DELETE ... WHERE trip_end_date <
now() - interval '30 days'` join. Both are unreviewed-by-RLS, ad hoc, and a bug in
either (a dropped join condition, a wrong interval sign) cross-contaminates trips with
zero backstop — the exact failure mode AD-4 exists to prevent for user-facing code.

**What's missing:** AD-4 needs an explicit carve-out and rule for service-role code
paths: e.g. "any service-role-authenticated job's row-scoping predicate must be reviewed
as if it were an authz check, because RLS does not apply; each job's function signature
takes an explicit, minimal criteria object (cf. AD-6's `deleteSourceMaterial(criteria)`
pattern) rather than ambient bulk queries." Right now that discipline exists by accident
in AD-6 (one function, two callers) but is not stated as a general rule, so the other
three jobs (flight-status poll, price poll, nudge sweep) have no equivalent guardrail.

---

## Finding 2 — No link between `disruptions` and `confirmations`; a disrupted flight that is a tracked Confirmation has no schema relationship

**Severity: High**

**The pair:** Builder A builds the flight-status poll job (FR-17, `lib/domain/disruption`,
port `FlightStatusProvider`). To know *which* flights to poll, it must read the trip's
flight Confirmations — but on detecting a delay it calls `flagDisruption()` per AD-10,
which writes only `{ trip_id, source: 'flight_status_poll', detail }`. Builder B builds
the Overview persistent alert banner and the Shared Thread disruption message (also per
AD-10, "the single source both... render from"). Builder B needs to say *which* flight is
disrupted when a trip has more than one flight Confirmation (outbound + return, or a
multi-city trip) — but the `disruptions` row, per the spine's own ER diagram, has no edge
to `CONFIRMATION` at all (`TRIP ||--o{ DISRUPTION` and `TRIP ||--o{ CONFIRMATION` are
siblings, never joined).

**The collision:** Both builders are fully AD-10-compliant — the rule only pins the
`disruptions` row shape (`trip_id, source, detail`) and the single `flagDisruption()`
entry point, not how a disruption identifies its Confirmation. Builder A, needing
*something* to hang the flight identity on, stuffs `flightNumber` + `confirmationId` into
the untyped `detail` JSON. Builder B, rendering the banner, doesn't know that field
exists (nothing documents it) and instead re-derives "which flight" by re-matching
`detail.flightNumber` against the trip's Confirmations at render time. The two now have
duplicate, divergent notions of "which Confirmation this disruption is about" — one by
FK-shaped reference buried in JSON, one by string-matching flight numbers — and if a trip
ever has two Confirmations with the same flight number (a common round-trip pattern:
outbound AA123 one week, return AA123 the next), Builder B's banner can silently attach
the wrong Confirmation's context to the disruption.

**What's missing:** AD-10 (or a tightened version) needs an explicit
`disruptions.confirmation_id` (nullable, for the venue/weather case where there is no
Confirmation) as a first-class column, not a `detail`-JSON convention, plus a stated rule
for how `flagDisruption()` resolves which Confirmation a `flight_status_poll`-sourced
disruption refers to.

---

## Finding 3 — `disruptions.detail` (and other event-payload JSON) has no schema contract across sources

**Severity: High**

**The pair:** Same two callers of `flagDisruption()` as Finding 2: the flight-status
poll job (`source: flight_status_poll`) and the user-initiated report action
(`source: user_flagged`, for venue/weather per FR-17). AD-10 says both "converge on the
same `disruptions` row shape before FR-18's replan logic runs" — but the row shape
described is only `{trip_id, source, detail}`; `detail` itself is typed as nothing more
specific than "detail." Builder A (flight poll) ships `detail: { flightNumber,
delayMinutes, originalDeparture, newDeparture }`. Builder B (user-flagged) ships
`detail: { description: string, category: 'venue' | 'weather' }` — a completely
different shape, because nothing constrains it.

**The collision:** Anything that must render *both* sources uniformly — the Overview
banner, the Shared Thread message, and critically FR-18's replan-proposal LLM prompt
(which per AD-7 is "prompted calls through `LLMProvider` ... against domain data") now
has to branch on `source` and hand-maintain two parsers for `detail`, and any third
consumer written later (e.g. an analytics job, or a "disruption history" view) has no
single contract to code against. Two builders each did exactly what AD-10 asked
("converge on the same row shape") while producing incompatible payloads, because "row
shape" was pinned but "payload shape" was not.

**What's missing:** AD-10 needs a discriminated union for `detail` keyed by `source`
(mirroring the discriminated-result pattern AD-2/AD-8 already use elsewhere in this same
spine — the precedent exists, it just wasn't applied here), so every consumer has one
typed contract instead of two ad hoc ones.

---

## Finding 4 — AD-9's `notify()` has no rule for email-vs-in-app decision; three callers can each assume a different policy

**Severity: High**

**The pair:** Builder A owns the Nudge sweep (FR-7, 48h stale-Stage-Gate reminder).
Builder B owns the disruption detector (FR-17/18). Both call the single shared
`notify(tripId, memberIds, kind, payload)` per AD-9, and both are compliant — AD-9 only
says notify() is "the only writer of the `notifications` table... and the only caller of
`EmailSender`." Nothing says *when* that email is actually sent. Builder A's mental model
(reasonable for a 48h reminder) is "email only as a fallback if still unread after some
delay." Builder B's mental model (reasonable for "your flight is delayed 3 hours,
replan now") is "email immediately, always, this is time-critical." AD-9's own binds
list describes all three triggers uniformly as "in-app inbox + email fallback" —
language that actively suggests one uniform policy exists, when the two features' actual
urgency needs are opposite.

**The collision:** Because `notify()` is genuinely one function with one implementation,
whichever builder writes it first bakes their assumption in as the *only* behavior —
there is no per-`kind` or per-member-preference parameter in the stated signature
(`tripId, memberIds, kind, payload`) that a second caller could use to request different
timing. If Builder A ships first with a "delay-then-email-if-unread" implementation,
Builder B's disruption alerts silently inherit a delay they never intended and never
tested for, and nothing in the spine catches the mismatch because both callers are
"correctly" calling the one shared function per AD-9's letter.

**What's missing:** AD-9 needs to state the email/in-app decision rule explicitly —
e.g., a per-`kind` urgency table (nudge: delayed fallback; disruption: immediate; price
drop: immediate) baked into `notify()`'s contract, not left for whichever
implementation lands first to decide by accident. If member-level email preferences are
ever added, AD-9 needs to say whether they override kind-urgency or not.

---

## Finding 5 — AD-3's "never a column, only a view/query" rule is a convention with no DB-level teeth

**Severity: Medium-High**

**The pair (same builder, two points in time):** In Sprint 1, the developer builds
`lib/domain/confirmation`'s `markBooked()` per AD-3/AD-8: it appends a `marked_booked`
event to `confirmation_events`, and "current status" is read via a SQL VIEW that picks
the latest event per confirmation. Fully compliant. In Sprint 4, the same developer
returns to add server-side filtering/sorting to the Tracker page ("show only Booked
confirmations," per FR-11-14) and finds that querying through a VIEW-joined-per-row is
slow at the scale they're now testing at. They add a denormalized `status` column to
`confirmations`, kept in sync by a Postgres trigger fired on `confirmation_events`
insert. They tell themselves this is still "a derived read" — the column's value is
*computed from* the event log, never hand-edited — and AD-3's rule ("current status is
always a derived read... never a column mutated directly by feature code outside the
domain function that appends the event") technically holds: the mutation happens in a
DB trigger, not "feature code," and the trigger only fires as a consequence of the
domain function's own event-append.

**The collision:** This is now a physical column that *can* be `UPDATE`d directly by any
future code with table access — the trigger provides no protection against a third
builder (Sprint 7, a different person, fixing a data-import bug) running a one-off
`UPDATE confirmations SET status = 'booked' WHERE id = ...` to patch bad data, which is
precisely the silent-overwrite failure mode AD-3 was written to prevent, and there is no
CHECK constraint, `REVOKE UPDATE (status)`, or lint rule that would catch it — because
AD-3 is prose, not a database policy. Two builders (or the same one, twice) can each
point to AD-3's literal text and claim compliance while holding incompatible schemas: no
`status` column at all (Sprint-1 self) vs. a mutable, trigger-fed `status` column
(Sprint-4 self) — and only the second is exploitable by a future direct-write bug.

**What's missing:** AD-3 should either (a) forbid denormalized status columns outright
and require query-time derivation only (accepting the performance cost, or requiring a
materialized view refreshed only by the domain function), or (b) explicitly permit
trigger-maintained denormalized columns *and* mandate `REVOKE UPDATE` on that column from
all roles except the trigger's owner — right now it says neither, so both schemas are
"compliant."

---

## Finding 6 — No tie-break rule for "current state" when reading an event log back out

**Severity: Medium**

**The pair:** Builder A writes the Overview banner's disruption-status read (derives
"current" from `disruption_events` by `ORDER BY created_at DESC LIMIT 1`). Builder B
writes the Shared Thread's disruption message read, and — because two Edge Function
regions/instances or a retried webhook can produce near-simultaneous inserts, and
because `created_at` timestamps are set by clients/functions rather than a single
transactional clock — orders by the row's serial `id DESC LIMIT 1` instead, reasoning
that insertion order is more reliable than wall-clock time across processes. Neither
choice is ruled out by AD-3, which only says "current status is always a derived read...
never a column mutated directly" — it never specifies the ordering key for that
derivation.

**The collision:** Under normal conditions the two orderings agree. Under a race (e.g.,
the flight-status poll job's webhook retry lands a duplicate `detected` event a few
hundred milliseconds after a user's `dismissed` action, with clock skew between the
Edge Function host and the app server reversing their apparent `created_at` order), the
banner and the Thread message can disagree about whether the disruption is currently
"detected" or "dismissed" — on the same page load, for the same user.

**What's missing:** AD-3 needs to name the canonical ordering key (recommend: a
monotonic serial/identity column, not `created_at`, precisely because AD-3 already
requires UTC ISO-8601 timestamps that are not guaranteed monotonic across writers) for
"latest event = current state" across all three event-log tables it governs.

---

## Finding 7 — `poll_responses` is bound to AD-5 (durability) but not to AD-3 (event-log) or CRUD (Conventions) — mutability is unspecified

**Severity: Medium**

**The pair:** Builder A builds the Shared Thread poll UI (FR-6) and lets a member change
their vote — implemented as an upsert on `poll_responses` keyed by a
`UNIQUE (poll_id, member_id)` constraint (`ON CONFLICT ... DO UPDATE`). Builder B builds
the Compromise Itinerary generator (FR-9, AD-7) that reads poll results to feed the LLM
prompt, and — reasoning from AD-3's dominant pattern in this same spine, where every
other "state that changes over time and must stay auditable" concept (Stage Gate,
Confirmation review, Disruption) is an append-only log — assumes `poll_responses` is
also append-only, and computes "each member's current vote" as "their latest row by
timestamp," expecting multiple historical rows per member to exist.

**The collision:** AD-5 only says poll responses are "written to Postgres first" and
read via Postgres Changes CDC for realtime sync — it says nothing about whether a vote
change is an `UPDATE` (Builder A's model) or a new `INSERT` (Builder B's model). If
Builder A's migration lands first with the `UNIQUE(poll_id, member_id)` constraint,
Builder B's "insert a new row per vote change" code either violates the constraint
outright (an unhandled DB error surfacing as a 500) or silently can't build the
vote-history UI it assumed was available; if Builder B's migration lands first with no
uniqueness constraint, Builder A's upsert has nothing to conflict on and simply
accumulates duplicate rows per member, breaking any tally logic that assumed one row per
member.

**What's missing:** the spine needs one sentence stating whether `poll_responses` is
mutable-CRUD (one row per member per poll, updated in place) or an AD-3-style
append-only log (one row per vote event, current vote = latest) — right now it is
governed by neither rule.

---

## Finding 8 — AD-2's `price_checks` persistence is scoped to "scheduled" polls only; a manual/on-demand check path is unaddressed

**Severity: Medium**

**The pair:** Builder A implements the scheduled price-poll Edge Function per AD-2's
literal text: "every scheduled price poll additionally persists its result as a row in
`price_checks`." Builder B, later, adds a "check price now" button on the Tracker page
(a natural extension of FR-16 that the PRD doesn't explicitly rule out, and the spine
doesn't rule out either) that calls the same `PriceShoppingProvider` port directly from
a Server Action for an immediate UI refresh. Builder B is fully AD-2-compliant: the rule
they're bound by only mandates persistence for *scheduled* polls; nothing says an
on-demand check must — or must not — also write a `price_checks` row.

**The collision:** If Builder B's manual check does *not* persist, the user clicks
"check now," sees a fresh price, but the sparkline (which AD-2 says charts from
`price_checks`, "the history... a single-snapshot return... would leave that component
with no data to draw from") doesn't reflect it — the chart appears stale relative to what
the user just saw on screen, immediately after they asked it to refresh. If Builder B's
manual check *does* persist, unscheduled and scheduled rows are now mixed in one
append-only history with no `trigger_type` discriminator, and any later consumer trying
to compute "check frequency" or de-duplicate near-simultaneous manual+scheduled checks
has no field to tell them apart. Either way, two AD-2-compliant builders land on
divergent, unreconciled behavior.

**What's missing:** AD-2 should state whether `price_checks` covers all checks
regardless of trigger, and if so add a `trigger: scheduled | manual` column now, before
a manual-check feature is built against an ambiguous contract.

---

## Finding 9 — Two plausible writers of "the itinerary" after a replan is accepted

**Severity: Low-Medium**

**The pair:** `lib/domain/itinerary` owns Compromise/Replanned itinerary content
(per the Structural Seed's `app/trips/[id]/itinerary/` route serving "First-Draft /
Compromise / Replanned itinerary views," and FR-9's Compromise Itinerary lives under
AD-7). `lib/domain/disruption` owns FR-18's "restructured-itinerary proposal and
accept/adjust" per the Capability Map (Mid-Trip Replanning → `lib/domain/disruption`,
governed by AD-2/AD-3/AD-7/AD-9/AD-10). Builder A (disruption/replanning) reasonably
writes the accepted replan's new itinerary content directly from
`lib/domain/disruption`, since that's the module FR-18 is mapped to and it already has
the accepted proposal in hand. Builder B (itinerary), maintaining
`lib/domain/itinerary` as *the* owner of itinerary content per the module's name and its
FR-9 mandate, reasonably assumes any itinerary mutation — including a post-replan one —
must route through its own domain function, so it never anticipates a write coming from
`lib/domain/disruption`.

**The collision:** No AD or capability-map entry says which module actually persists
itinerary content when a replan is accepted. Nothing stops Builder A from writing
itinerary rows straight from the disruption module (arguably even correct per AD-1,
since it's still `lib/domain/*` code, not a Shell or vendor SDK call) while Builder B's
itinerary module has its own internal invariants (e.g., versioning, "Compromise" vs
"Replanned" provenance tagging for the itinerary view described in the Structural Seed)
that get bypassed because the write didn't go through it.

**What's missing:** the Capability Map should name the itinerary-mutation path
explicitly for FR-18 — either "disruption calls into itinerary's own
`applyReplan()`/similar entry point" or "disruption owns the write, itinerary is a pure
read-side view" — right now both readings are equally supported by the spine's text.

---

## Summary Table

| # | Finding | Severity | AD affected |
| --- | --- | --- | --- |
| 1 | Service-role jobs bypass RLS; AD-4 doesn't govern them | Critical | AD-4 |
| 2 | No `disruptions` ↔ `confirmations` link | High | AD-10 |
| 3 | `disruptions.detail` has no per-source schema | High | AD-10 |
| 4 | `notify()` has no email/in-app decision rule | High | AD-9 |
| 5 | AD-3's "view not column" rule unenforced at DB level | Medium-High | AD-3 |
| 6 | No ordering/tie-break key for "current" event-log state | Medium | AD-3 |
| 7 | `poll_responses` mutability (upsert vs append) unspecified | Medium | AD-3 / AD-5 |
| 8 | `price_checks` persistence scoped to scheduled-only | Medium | AD-2 |
| 9 | Two plausible owners of post-replan itinerary writes | Low-Medium | Capability Map / AD-10 |
