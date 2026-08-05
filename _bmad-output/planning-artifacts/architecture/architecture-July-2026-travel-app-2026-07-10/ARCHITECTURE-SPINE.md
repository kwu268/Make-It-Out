---
name: TripCommand
type: architecture-spine
purpose: build-substrate
altitude: initiative
paradigm: ports-and-adapters (hexagonal-lite) over a Next.js layered shell
scope: TripCommand v1 - solo + group discovery, Shared Thread/Stage Gate, Confirmation Capture & Trip Tracker, Proactive Price Automation, Mid-Trip Replanning, Group Expense Splitting
status: final
created: '2026-07-10'
updated: '2026-07-10'
binds: [FR-1, FR-2, FR-3, FR-4, FR-5, FR-6, FR-7, FR-8, FR-9, FR-10, FR-11, FR-12, FR-13, FR-14, FR-15, FR-16, FR-17, FR-18, FR-19, FR-20]
sources:
  - _bmad-output/planning-artifacts/prds/prd-July-2026-travel-app-2026-07-09/prd.md
  - _bmad-output/planning-artifacts/ux-designs/ux-July-2026-travel-app-2026-07-09/DESIGN.md
  - _bmad-output/planning-artifacts/ux-designs/ux-July-2026-travel-app-2026-07-09/EXPERIENCE.md
  - _bmad-output/planning-artifacts/briefs/brief-July-2026-travel-app-2026-07-08/addendum.md
companions: []
---

# Architecture Spine — TripCommand

## Design Paradigm

**Ports & Adapters (hexagonal-lite)** wrapped in a conventional Next.js App Router shell.

- **Domain layer** (`lib/domain/*`): pure application logic for Trip, Discovery, StageGate, CompromiseItinerary, Confirmation, PriceWatch, Disruption/Replanning, ExpenseLog. Contains no vendor SDK imports.
- **Ports** (`lib/ports/*`): small interfaces the domain depends on — `LLMProvider`, `PriceShoppingProvider`, `FlightStatusProvider`, `ConfirmationParser`, `EmailSender`, `EmailReceiver`.
- **Adapters** (`lib/adapters/*`): one module per vendor implementing a port — `claude.ts` (LLMProvider + ConfirmationParser), `priceShopping/*` (vendor not yet selected, see Deferred), `flightStatus/*` (vendor not yet selected, see Deferred), `resend.ts` (EmailSender **and** EmailReceiver — Resend's inbound-email webhook (`email.received`) covers FR-13's forwarded-confirmation intake, routed by a per-trip forwarding address in the `to` field; verified current, no second vendor needed), `supabase/*` (persistence + realtime + auth, treated as the primary data port since Supabase *is* the database, not a swappable vendor).
- **Shell** (`app/*`): Next.js routes, Server Actions, and Route Handlers. Thin — parse input, call a domain function, return a view model. No vendor SDK calls and no business rules live here.

Rationale (why hexagonal-lite over a plainer layered call-the-SDK-directly style): every feature touches at least one external vendor, the Price-Shopping/Flight-Status vendor is explicitly unpicked (PRD §8 Q2), and the Reliability NFR requires identical timestamp/fallback behavior across both integrations — a port boundary is what makes "swap the vendor" and "behave consistently when a vendor is down" both hold without re-deriving them per feature.

```mermaid
flowchart LR
    Shell["app/* (routes, Server Actions)"] --> Domain["lib/domain/*"]
    Domain --> Ports["lib/ports/* (interfaces)"]
    Ports -.implements.-> AdapterLLM["adapters/claude.ts"]
    Ports -.implements.-> AdapterPrice["adapters/priceShopping/*"]
    Ports -.implements.-> AdapterFlight["adapters/flightStatus/*"]
    Ports -.implements.-> AdapterEmail["adapters/resend.ts"]
    Ports -.implements.-> AdapterDB["adapters/supabase/*"]
    AdapterLLM --> Anthropic[(Anthropic Claude API)]
    AdapterPrice --> PriceVendor[(Price-Shopping API - vendor pending, see Deferred)]
    AdapterFlight --> FlightVendor[(Flight-Status API - vendor pending, see Deferred)]
    AdapterEmail --> Resend[(Resend: send + inbound receive)]
    AdapterDB --> Supabase[(Supabase: Postgres, Auth, Realtime, Storage)]
    Resend -. "email.received webhook (FR-13)" .-> Shell
```

## Invariants & Rules

### AD-1 — Domain logic never imports a vendor SDK directly

- **Binds:** all features (FR-1–FR-20)
- **Prevents:** vendor lock-in scattered across domain code; inconsistent behavior when swapping the still-unpicked Price-Shopping/Flight-Status vendor (PRD §8 Q2).
- **Rule:** `lib/domain/*` may only import from `lib/ports/*`. Vendor SDKs (`@anthropic-ai/sdk`, `resend`, `@supabase/supabase-js`, the eventual price/flight SDKs) are imported only inside `lib/adapters/*`.

### AD-2 — External-service ports return a discriminated result, never throw-and-swallow

- **Binds:** `PriceShoppingProvider`, `FlightStatusProvider`, `LLMProvider` (FR-1–FR-4, FR-9, FR-15–FR-18)
- **Prevents:** two features (price monitoring vs. flight-status polling vs. any of the three LLM-backed flows) inventing different "the vendor is down" behavior, violating the Reliability NFR's requirement that stale/unavailable data is never shown as current, and leaving Claude-backed flows (discovery, Compromise Itinerary, Replanning) to crash or hang on a rate-limit/timeout instead of degrading visibly.
- **Rule:** `PriceShoppingProvider`/`FlightStatusProvider` methods return `{ status: 'fresh', data, checkedAt } | { status: 'stale', lastData, lastCheckedAt } | { status: 'unavailable', lastCheckedAt? }` — never a bare throw for a downstream/vendor failure. UI components render `checkedAt`/`lastCheckedAt` verbatim ("checked at HH:MM") and render an explicit "unable to refresh" state for `unavailable`/`stale`, never silently falling back to showing old data as current. `LLMProvider` methods return `{ status: 'ok', data } | { status: 'unavailable', reason: 'rate_limited' | 'timeout' | 'content_filtered' | 'other' }` — never throw for a vendor-side failure; the calling UI (discovery Q&A, Compromise Itinerary, Replanning) shows a retry affordance rather than crashing the flow.
- **Price history:** every price check — scheduled poll **or** on-demand user-triggered check — persists a row in `price_checks` (`trip_id`, `confirmation_id`, `price`, `checked_at`, `trigger: 'scheduled' | 'manual'`), append-only. The port's return value is the live read; `price_checks` is the full history the Price Watch sparkline (DESIGN.md) charts from — an on-demand check that skipped persistence would leave the sparkline visibly stale relative to what the user just saw on screen.

### AD-3 — StageGate, Confirmation-review, and Disruption are append-only event logs, not mutable-field state

- **Binds:** FR-6, FR-7, FR-8, FR-12, FR-13, FR-17, FR-18
- **Prevents:** losing the transparency record the product repeatedly requires (Override's system message, the resolved Stage Gate bar staying visible, Confirmation review-before-booked, the Overview disruption banner's durable state) if state were just overwritten in place.
- **Rule:** a `stage_gate_events` table (types: `answered`, `nudge_sent`, `overridden`), a `confirmation_events` table (types: `parsed`, `parse_failed`, `reviewed`, `edited`, `marked_booked` — see AD-8), and a `disruption_events` table (types: `detected`, `replan_proposed`, `accepted`, `adjusted`, `dismissed` — see AD-10) are the only writers of their respective status. Current status is always derived by querying the event table — **no denormalized status column may exist on `stage_gates`, `confirmations`, or `disruptions`**, even a trigger-maintained one; the perf cost of deriving at query time is accepted at this data scale, and it closes off the direct-`UPDATE` bypass a denormalized column would otherwise leave open (a trigger only guards the *write path that fires it* — it does not stop a later, unrelated `UPDATE` against the same physical column).
- **Ordering:** "current state" = the row with the highest value of each table's bigserial identity/sequence column (**not** `created_at`) — timestamps are not guaranteed monotonic across two different processes/regions writing near-simultaneously (e.g. a retried webhook and a user action), the sequence column is.
- **Excluded:** `poll_responses` (FR-10) is deliberately **not** part of this event-log family — see Consistency Conventions for its mutability rule.

### AD-4 — Authorization is RLS-only for user-facing code; service-role jobs are a named, scoped exception

- **Binds:** all Trip/Member-scoped data (FR-5, §11 Privacy) for the RLS rule; every `supabase/functions/*` scheduled job (flight-status poll, price poll, nudge sweep, retention sweep) for the exception rule.
- **Prevents:** a route handler or Server Action that forgets a membership check and leaks Shared Thread content, Confirmations, or Expense Log entries to a non-Member. Separately: a scheduled job's ad hoc `WHERE` clause silently becoming an ungoverned second authorization mechanism, since `service_role` bypasses RLS entirely and none of the four scheduled jobs run inside an end-user session.
- **Rule:** every table scoped to a Trip carries a Postgres RLS policy keyed off `trip_members` (`user_id`, `trip_id`, `role: organizer | member`). `app/*` (all user-request-serving code — routes, Server Actions, Route Handlers) connects only with the anon/authenticated Supabase client and never re-implements a "is this user allowed to see this row" check — RLS is the only enforcement point there. The `service_role` key is used **only** inside `supabase/functions/*` scheduled jobs, never in `app/*`; each such job's row-scoping predicate is written as an explicit, minimal criteria object (the pattern AD-6's `deleteSourceMaterial(criteria)` already establishes) and is reviewed with the same scrutiny as an authz check, precisely because RLS does not apply to it.

### AD-5 — Realtime sync reads from Postgres, not a parallel pub/sub state

- **Binds:** FR-5, FR-6, FR-10 (Shared Thread, Stage Gate, polls — sub-2s update NFR)
- **Prevents:** the UI's live view and the persisted record silently diverging (a message appearing in a broadcast channel that never made it to a row, or vice versa).
- **Rule:** Thread messages, Stage Gate events, and poll responses are written to Postgres first; clients subscribe via Supabase Realtime **Postgres Changes** (CDC) on those tables. No `broadcast`-only channel is used for anything that must also be durable/auditable.

### AD-6 — One shared deleteSourceMaterial() function owns all source-material deletion, scheduled or on-demand

- **Binds:** FR-12, FR-13, §11 Retention policy (both the 30-day automatic sweep and the user's any-time deletion request)
- **Prevents:** a confirmation-entry path (screenshot vs. forwarded email) implementing its own deletion timing and drifting from the 30-days-post-trip-end rule; and, separately, the sweep's existence being misread as the *only* deletion path when §11 also requires an immediate user-triggered one.
- **Rule:** all source screenshots/forwarded-email bodies live in one `source_material` Storage convention (one row per artifact, `trip_id`, `captured_at`, `linked_confirmation_id`). A single domain function `deleteSourceMaterial(criteria)` performs the actual delete; it has exactly two callers — a Supabase pg_cron sweep (criteria: trip end date + 30 days elapsed) and a user-initiated "delete source material" action (criteria: explicit artifact/trip id, any time). No third path deletes `source_material` rows/objects directly.

### AD-7 — No proprietary matching/recommendation model; suggestions and matching are LLM-prompted, not trained

- **Binds:** FR-2 (destination suggestions), FR-9 (Compromise Itinerary), FR-25 (preference-fit score, v1.1)
- **Prevents:** solo-scale scope creep into building/training a custom recommender — explicitly against the PRD §1 identity guardrail and §8 Q3 carry-forward note (differentiation is integration/trust, not proprietary tech).
- **Rule:** destination suggestion, compromise-itinerary generation, and any future preference-fit scoring are implemented as prompted calls through `LLMProvider` (structured-output/tool-use against domain data), never a separately trained ranking/embedding model owned by this codebase.

### AD-8 — ConfirmationParser failures are typed and recorded, never a silent drop

- **Binds:** `ConfirmationParser` (FR-12, FR-13)
- **Prevents:** a screenshot- or email-sourced parse failure disappearing with nothing for the "fall back to typed entry" system message to point back to, undermining the FR-12/13 consequence that a failed submission is never silently discarded.
- **Rule:** `ConfirmationParser.parse()` returns `{ status: 'parsed', data } | { status: 'failed', reason }`, mirroring AD-2's discriminated-result shape. A `failed` result appends a `parse_failed` event to `confirmation_events` (per AD-3's event enum) before the UI falls back to prompting typed entry (FR-11) — the failed attempt is durable, not just an in-memory branch.

### AD-9 — One shared notify() function backs every alert channel, with a fixed per-kind timing policy

- **Binds:** Nudge (FR-7), price-drop/rebooking alerts (FR-16), disruption alerts (FR-17/18) — all three read as "in-app inbox + email" per EXPERIENCE.md's Notifications surface.
- **Prevents:** the three separate scheduled triggers (nudge sweep, price poll, disruption detection) each assuming a different email-timing policy (e.g. "delay the email" vs. "send immediately") and silently diverging since nothing in a shared function signature pins the policy.
- **Rule:** a single `notify(tripId, memberIds, kind, payload)` domain function is the only writer of the `notifications` table (one row per recipient per event) and the only caller of `EmailSender`. For v1, **every** `kind` (`nudge`, `price_drop`, `disruption`) writes its in-app row and sends its email synchronously and immediately — no delayed/digest email, no per-`kind` or per-member timing variance. Per-member notification preferences are Deferred; if added later, they gate the email send inside `notify()` itself, not inside the calling feature.

### AD-10 — Disruption is a first-class entity, linked to Confirmations, with a typed per-source payload

- **Binds:** FR-17 (auto-detected flight disruption + user-flagged venue/weather disruption), FR-18 (restructured-itinerary proposal and accept/adjust)
- **Prevents:** the auto-detected and user-flagged paths silently diverging in shape or in how they reference the affected Confirmation; the Overview persistent alert banner (EXPERIENCE.md State Patterns) having no durable state to render from on page load; two consumers (banner vs. Thread message) hand-rolling incompatible parsers for an untyped payload.
- **Rule:** a `disruptions` table (`trip_id`, `source: 'flight_status_poll' | 'user_flagged'`, `confirmation_id` nullable FK to `confirmations`, `detail`) plus its `disruption_events` log (AD-3) is the single source both the Overview banner and the Shared Thread message render from. `detail` is a discriminated union keyed by `source`: `{ source: 'flight_status_poll', flightNumber, delayMinutes, originalDeparture, newDeparture }` (with `confirmation_id` set to the matching flight Confirmation — resolved by the poll job at detection time, never re-derived by a consumer) `| { source: 'user_flagged', description, category: 'venue' | 'weather' | 'other' }` (`confirmation_id` null unless the user links it to a specific booked item). `lib/domain/disruption` exposes one `flagDisruption()` entry point used by both paths; both converge on this same typed shape before FR-18's replan logic runs.

### AD-11 — Forwarded-confirmation email arrives via a verified, metadata-then-fetch inbound webhook, not inbox access

- **Binds:** FR-13
- **Prevents:** re-introducing standing inbox/OAuth access (explicitly out of scope, PRD §5/§11/addendum) while still needing *some* mechanism for "the user forwards an email and the system parses it"; and an unauthenticated webhook route being spoofable, or the route assuming the webhook body already contains the email content it doesn't.
- **Rule:** each Trip is assigned a unique receiving address (e.g. `trip-{tripId}@inbound.tripcommand.app`) via Resend's inbound-email feature. Resend POSTs an `email.received` webhook (**metadata only** — no body/attachments) to `app/api/webhooks/resend-inbound`; the handler (a) verifies the Resend webhook signature before doing anything else, rejecting unverified requests, (b) routes by the `to` field to the matching Trip, then (c) calls Resend's receiving-fetch API to retrieve the actual body/attachments before handing them to `ConfirmationParser`. No OAuth grant or standing mailbox connection exists at any point — the user's own forward action is the only trigger, consistent with FR-13's "user-initiated forward, no standing access" consequence.

### AD-12 — Post-replan itinerary content has exactly one writer

- **Binds:** FR-18 (accepted restructured itinerary), FR-9 (Compromise Itinerary)
- **Prevents:** `lib/domain/disruption` writing itinerary rows directly once a replan is accepted (bypassing `lib/domain/itinerary`'s own versioning/provenance invariants for First-Draft vs. Compromise vs. Replanned content), while `lib/domain/itinerary` separately assumes it's the sole writer.
- **Rule:** `lib/domain/itinerary` is the only module that writes to the itinerary content table, via entry points it owns (`applyReplan(tripId, disruptionId, proposedItinerary)`, `applyCompromise(...)`, etc.). `lib/domain/disruption` and `lib/domain/discovery` call into these entry points; they never write itinerary rows themselves.

```mermaid
flowchart TB
    subgraph AuthN/AuthZ
        SupaAuth[Supabase Auth] --> RLS[Postgres RLS per trip_members]
    end
    RLS --> Domain2[Domain layer reads/writes]
```

## Consistency Conventions

| Concern | Convention |
| --- | --- |
| Naming (entities, files, interfaces) | Domain entities PascalCase matching the PRD Glossary exactly (Trip, Member, Confirmation, StageGate, ThreadMessage, Poll, ExpenseLog, Split). Postgres tables snake_case plural (`trips`, `members`, `confirmations`, `stage_gate_events`). Ports named `<Noun>Provider`/`<Noun>Sender`/`<Noun>Parser`; adapters named `<vendor>.ts` inside `lib/adapters/<port-name>/`. |
| Data & formats | All timestamps UTC ISO-8601, stored and passed as `checkedAt`/`createdAt`/etc. — never a client-computed "now." Money as integer cents (currency: USD-only assumption for v1, not decided with user — flag if multi-currency needed). IDs are Postgres UUIDs. |
| State & mutation | Event-log-first for anything requiring an audit trail (AD-3); everything else (Itinerary content via AD-12, Trip metadata) is plain CRUD with `updated_at`. `poll_responses` (FR-10) is plain CRUD, **not** an AD-3 event log: one row per `(poll_id, member_id)` under a `UNIQUE` constraint, upserted on vote change — current vote is always the row itself, never "latest of several." No client-side-only state that isn't eventually persisted — the Shared Thread's "no optimistic-UI complexity beyond send-then-confirm" (EXPERIENCE.md) applies to all mutations. |
| Errors | Domain functions return typed `Result`-style values for expected failure modes (parse failure, vendor unavailable per AD-2); Server Actions/Route Handlers throw only for truly unexpected/programmer errors, caught by a single Next.js error boundary per route group. |
| Auth | Supabase Auth, email magic-link only (no password flow to build/maintain). |

## Stack

| Name | Version |
| --- | --- |
| Next.js (App Router) | 16.2.10 (stable, 2026-07-01) |
| React | 19.x (per Next.js 16.2 peer requirement) |
| Tailwind CSS | v4.x |
| shadcn/ui | latest (component-copy model, no version pin) |
| TypeScript | 6.x (6.0 GA 2026-03-23 — final JS-hosted release before the Go-native 7.0 rewrite) |
| Supabase (Postgres, Auth, Realtime, Storage, pg_cron/Edge Functions) | hosted managed service, current platform |
| Anthropic Claude API | claude-sonnet-5 |
| Resend | current API, free tier (3,000 emails/mo, 100/day); inbound-email receiving feature (AD-11) |
| Hosting | Vercel (Hobby/free tier for app hosting only). Scheduled jobs run on Supabase pg_cron/Edge Functions, not Vercel Cron — Vercel Hobby caps cron to once/day, too coarse for flight/price polling (see Deployment & Operations). |

## Deployment & Operations

| Concern | Convention |
| --- | --- |
| Environments | Vercel Preview deployment per PR/branch, Production on `main`. One Supabase project for v1 (no separate staging project) — an accepted risk at friend-group hobby scale, revisit if a schema-migration mistake against real trip data becomes costly enough to justify a second project. |
| Logging | Vercel's built-in function/edge logs (app) + Supabase's built-in log explorer (DB, Auth, Edge Functions, Realtime) for v1. No dedicated APM/error-tracking service (e.g. Sentry) at hobby scale — Deferred, add if usage or bug-triage difficulty grows. |
| Backups | Supabase free tier has no point-in-time recovery. Accepted risk for v1 given no monetization and hobby/friend-group scale (PRD §11 Cost); Deferred — add Supabase's paid PITR tier if real trip data loss becomes a live concern. |
| Scheduled-job housekeeping | `cron.job_run_details` (pg_cron's own run-history table) grows unbounded on the free tier; the retention-sweep job (AD-6) also prunes `cron.job_run_details` rows older than 30 days in the same run, rather than leaving this as a separate untracked task. |

## Structural Seed

```text
app/
  (auth)/                    # sign-in, magic-link callback
  trips/
    [tripId]/
      overview/              # synthesis row + nav cards
      discovery/             # solo Q&A (FR-1-FR-4) or group Shared Thread entry
      thread/                # Shared Thread: messages, Stage Gate, polls (FR-5-FR-10)
      itinerary/             # First-Draft / Compromise / Replanned itinerary views
      tracker/               # Confirmations, spend chart, price-watch sparkline (FR-11-FR-16)
      expenses/              # Expense Log + Split (FR-19-FR-20, group only)
    new/                     # solo vs. group entry-point selector
  api/
    webhooks/
      resend-inbound/        # FR-13: Resend email.received -> ConfirmationParser (AD-11)
      # + any inbound provider webhooks, if a price/flight vendor offers push over poll
lib/
  domain/
    trip/ discovery/ stageGate/ itinerary/ confirmation/ priceWatch/ disruption/ expense/ notification/
  ports/
    llmProvider.ts  priceShoppingProvider.ts  flightStatusProvider.ts
    confirmationParser.ts  emailSender.ts  emailReceiver.ts
  adapters/
    claude/            # LLMProvider + ConfirmationParser
    priceShopping/      # vendor not yet selected, see Deferred
    flightStatus/       # vendor not yet selected, see Deferred
    resend/             # EmailSender + EmailReceiver (inbound webhook handling)
    supabase/           # persistence, realtime subscriptions, auth, storage
supabase/
  migrations/            # schema, RLS policies - incl. stage_gate_events, confirmation_events,
                         # disruption_events, price_checks, notifications, source_material
  functions/             # scheduled Edge Functions: flight-status poll, price poll,
                         # nudge sweep (48h), retention sweep (30d post trip-end)
```

```mermaid
erDiagram
    TRIP ||--o{ MEMBER : has
    TRIP ||--o{ CONFIRMATION : tracks
    TRIP ||--o{ THREAD_MESSAGE : contains
    TRIP ||--o{ STAGE_GATE : runs
    STAGE_GATE ||--o{ STAGE_GATE_EVENT : "answered/nudged/overridden by"
    TRIP ||--o| ITINERARY : has
    TRIP ||--o{ EXPENSE_ENTRY : logs
    TRIP ||--o{ DISRUPTION : experiences
    CONFIRMATION ||--o| DISRUPTION : "optionally affected by"
    DISRUPTION ||--o{ DISRUPTION_EVENT : "detected/proposed/accepted by"
    TRIP ||--o{ PRICE_CHECK : "polled for"
    TRIP ||--o{ NOTIFICATION : receives
    CONFIRMATION ||--o{ CONFIRMATION_EVENT : "parsed/reviewed/booked by"
    CONFIRMATION ||--o| SOURCE_MATERIAL : "sourced from (screenshot/email)"
    MEMBER ||--o{ EXPENSE_ENTRY : fronts
    MEMBER ||--o{ NOTIFICATION : "recipient of"
    TRIP ||--o{ POLL : proposes
    POLL ||--o{ POLL_RESPONSE : collects
```

## Capability → Architecture Map

| Capability / Area | Lives in | Governed by |
| --- | --- | --- |
| Solo Discovery (FR-1–FR-4) | `lib/domain/discovery`, `app/trips/[id]/discovery` | AD-1, AD-7 |
| Group Discovery & Stage Gate (FR-5–FR-10) | `lib/domain/stageGate`, `app/trips/[id]/thread` | AD-3, AD-4, AD-5, AD-9 |
| Confirmation Capture & Tracker (FR-11–FR-14) | `lib/domain/confirmation`, `app/trips/[id]/tracker`, `app/api/webhooks/resend-inbound` | AD-3, AD-6, AD-8, AD-11 |
| Proactive Price Automation (FR-15–FR-16) | `lib/domain/priceWatch`, `lib/ports/priceShoppingProvider.ts` | AD-2, AD-9 |
| Mid-Trip Replanning (FR-17–FR-18) | `lib/domain/disruption` (detects/proposes), `lib/domain/itinerary` (writes accepted replan via AD-12), `lib/ports/flightStatusProvider.ts` | AD-2, AD-3, AD-7, AD-9, AD-10, AD-12 |
| Group Expense Splitting (FR-19–FR-20) | `lib/domain/expense`, `app/trips/[id]/expenses` | AD-4 |
| Notifications (cross-cutting: Nudge, price-drop, disruption alerts) | `lib/domain/notification`, `lib/ports/emailSender.ts` | AD-9 |

## Deferred

- **Price-Shopping and Flight-Status vendor selection** (PRD §8 Q2) — port interfaces (AD-1, AD-2) are fixed now; concrete vendor (Amadeus-type / FlightAware-type per addendum.md) is picked when vendor research happens, without touching domain code.
- **Organizer Override interaction detail** (PRD §8 Q1 — confirm/edit partial answers vs. pick unilaterally) — a UX/behavior question, not structural; AD-3's event log accommodates either resolution once specced.
- **Responsive breakpoints and 200%-zoom/reflow behavior** (EXPERIENCE.md Responsive & Platform gap) — no breakpoint values exist yet; this is a UX spec gap, not an architectural one, since the chosen stack (Tailwind responsive utilities) supports whatever values are decided later without a structural change.
- **Multi-currency support** — v1 assumed USD-only cents; not raised with the user, flagged here rather than silently baked deeper into the money convention.
- **Cost ceiling / usage caps on Claude and vendor API calls** — PRD §11 Cost notes no budget ceiling defined yet; revisit if usage grows beyond initial friend-group testing.
- **On-Demand Concierge (FR-21–FR-22) and Peace-of-Mind Add-ons (FR-23–FR-26)** — PRD defers these to v1.1; this spine's ports (LLMProvider, FlightStatusProvider) already cover their likely needs, but no capability mapping is fixed for them yet.
- **Per-member notification preferences** — AD-9 fixes one uniform immediate-email policy for v1; a Settings-level opt-out/digest preference is deferred until requested.
- **Separate staging Supabase project, dedicated APM/error-tracking, and point-in-time-recovery backups** — all accepted risks at hobby/friend-group scale for v1 (see Deployment & Operations); revisit if real trip data loss or triage difficulty becomes a live problem.
