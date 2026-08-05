---
stepsCompleted: [step-01-validate-prerequisites, step-02-design-epics, step-03-create-stories, step-04-final-validation]
inputDocuments:
  - _bmad-output/specs/spec-July-2026-travel-app/SPEC.md
  - _bmad-output/planning-artifacts/prds/prd-July-2026-travel-app-2026-07-09/prd.md
  - _bmad-output/planning-artifacts/architecture/architecture-July-2026-travel-app-2026-07-10/ARCHITECTURE-SPINE.md
  - _bmad-output/planning-artifacts/ux-designs/ux-July-2026-travel-app-2026-07-09/DESIGN.md
  - _bmad-output/planning-artifacts/ux-designs/ux-July-2026-travel-app-2026-07-09/EXPERIENCE.md
---

# TripCommand v1 - Epic Breakdown

## Overview

This document provides the complete epic and story breakdown for TripCommand v1, decomposing the requirements from SPEC.md (spec-July-2026-travel-app — the canonical kernel adopted as this run's primary organizing document) and its companions — the PRD, the Architecture Spine (AD-1–AD-12), and the DESIGN.md/EXPERIENCE.md UX contract — into implementable epics and stories. Epics are organized around SPEC.md's 7 capabilities (CAP-1–CAP-7), which map 1:1 onto the Architecture Spine's Capability → Architecture Map.

## Requirements Inventory

### Functional Requirements

**In scope for this epic breakdown (MVP, SPEC.md CAP-1–CAP-7):**

FR-1: Guided preference intake (solo) — user answers a guided vibe/budget/preference sequence with no free-text destination entry required.
FR-2: Destination suggestion generation with rationale — each suggestion carries a distinct, answer-grounded reason.
FR-3: First-draft itinerary generation (solo) — built from destination selection + intake answers alone.
FR-4: Flight search for chosen travel window — Price-Shopping-API-sourced, window-scoped.
FR-5: Shared real-time group thread — one Shared Thread per Group Trip, all Members see the same content/history.
FR-6: Staged, gated group Q&A — no stage advance while any Member's answer is outstanding.
FR-7: Non-responder nudge — automatic reminder after a configured (48h) window.
FR-8: Organizer override — Organizer can resolve a stalled Stage Gate after the Nudge window elapses.
FR-9: Compromise itinerary generation — overlap-based proposal across 2-way or N-way divergent preferences.
FR-10: In-thread poll for itinerary approval — result visible to all Members.
FR-11: Typed confirmation entry — complete Confirmation record via typed fields alone.
FR-12: Screenshot/photo confirmation parsing — parsed fields shown for review before booked; falls back to FR-11 on failure.
FR-13: Forwarded email confirmation parsing — same review/fallback behavior as FR-12, user-initiated forward only.
FR-14: Trip Tracker view — booked vs. pending Confirmations + overall progress, updates on any entry mode.
FR-15: Best-price surfacing before booking — 2+ timestamped options via Price-Shopping API.
FR-16: Post-booking price/rebooking/refund monitoring — continues unattended, notifies user.
FR-17: Disruption detection — flight disruptions auto-detected (Flight-Status API poll); venue/weather user-flagged.
FR-18: Active itinerary restructuring — proposes a revised itinerary, not just a text answer.
FR-19: Expense logging — amount, payer, shared/individual tag; factors into Split without a separate step.
FR-20: Running split calculation — running balance + final per-Member Split, individual expenses excluded.

**Out of scope for this epic breakdown (v1.1 Should/Could-have, per SPEC.md Non-goals — listed for traceability only, not decomposed into epics/stories here):**

FR-21: On-demand logistics query (Concierge). FR-22: On-demand disruption query (Concierge). FR-23: Weather-aware alerts. FR-24: Auto-generated packing list. FR-25: Preference-fit score. FR-26: Agenda feasibility/buffer check.

### NonFunctional Requirements

NFR-1 (Reliability): Price/flight-status data shown to the user is timestamped ("checked at HH:MM"); an unavailable provider shows an explicit "unable to refresh" state, never stale data presented as current. [SPEC Constraints; AD-2]
NFR-2 (Performance): Shared Thread interactions (messages, polls, Stage Gate advances) update without manual refresh, targeting under 2 seconds end-to-end. [SPEC Constraints; AD-5]
NFR-3 (Data integrity): Parsed Confirmations (screenshot/email) are shown to the user for review before being marked booked — no silent auto-confirmation. [SPEC Constraints; AD-8]
NFR-4 (Safety): No automatic booking, rebooking, or cancellation action is ever taken on the user's behalf — the AI proposes, a human always executes.
NFR-5 (Privacy): No standing, passive, or OAuth inbox access anywhere — confirmation ingestion is always a discrete, user-initiated action. [AD-11]
NFR-6 (Privacy/Retention): Source screenshots and forwarded confirmation emails are retained trip duration + 30 days then auto-deleted via one shared deletion path; a user can request deletion at any time. [AD-6]
NFR-7 (Security/Authorization): Authorization is RLS-only for all user-facing code; the `service_role` key is used only inside scheduled jobs (flight-status poll, price poll, nudge sweep, retention sweep), never in app-request-serving code. [AD-4]
NFR-8 (Accessibility): Every status/data-viz element carries a text or aria-label equivalent and is never color-alone; full keyboard operability with visible focus states for nav cards, poll/structured-choice buttons, the Override control, and the expandable Tracker row; live-region announcements for all silent Thread/Stage-Gate/poll updates, throttled/coalesced; semantic landmark/heading structure for Overview's synthesis row, Stage Gate bar, and Compromise Itinerary card. [EXPERIENCE.md Accessibility Floor]
NFR-9 (Platform): Web only, responsive (React + Tailwind) for v1 — no native app or mobile-web PWA.
NFR-10 (Cost/Scale): Solo-built, friend-group hobby scale — free tiers (Vercel Hobby, Supabase free, Resend free 3,000/mo) sized for this scale, no budget ceiling defined yet.

### Additional Requirements

(Architecture Spine, AD-1–AD-12 — bind to the epics/stories touching each area; AD-n IDs kept stable per the SPEC.)

- AD-1: Domain logic (`lib/domain/*`) never imports a vendor SDK directly; vendor SDKs live only inside `lib/adapters/*`.
- AD-2: `PriceShoppingProvider`, `FlightStatusProvider`, and `LLMProvider` ports return a discriminated result (`fresh`/`stale`/`unavailable` or `ok`/`unavailable`), never throw-and-swallow; every price check (scheduled or manual) persists an append-only row in `price_checks`.
- AD-3: `stage_gate_events`, `confirmation_events`, and `disruption_events` are append-only event logs; current status is always derived from the highest-sequence row, never a denormalized status column; `poll_responses` is explicitly excluded from this family (plain CRUD, one row per `(poll_id, member_id)`).
- AD-4: RLS-only authorization keyed off `trip_members` for all user-facing code; `service_role` used only inside `supabase/functions/*` scheduled jobs, each with an explicit minimal row-scoping predicate.
- AD-5: Realtime sync (Thread, Stage Gate, polls) reads from Postgres via Supabase Realtime Postgres Changes (CDC) — no broadcast-only channel for anything durable/auditable.
- AD-6: One shared `deleteSourceMaterial(criteria)` function is the only writer of `source_material` deletions, called by exactly two callers (pg_cron 30-day sweep, user-initiated delete).
- AD-7: No proprietary matching/recommendation model — destination suggestions, Compromise Itinerary, and future preference-fit scoring are LLM-prompted only.
- AD-8: `ConfirmationParser.parse()` returns a typed `{status:'parsed'|'failed', ...}` result; a `failed` result appends a `parse_failed` event before UI falls back to typed entry.
- AD-9: One shared `notify(tripId, memberIds, kind, payload)` function is the only writer of `notifications` and the only caller of `EmailSender`; every `kind` (nudge, price_drop, disruption) sends in-app + email synchronously and immediately, no per-kind/per-member timing variance in v1.
- AD-10: `disruptions` table with `source: 'flight_status_poll' | 'user_flagged'`, nullable `confirmation_id` FK, and a discriminated `detail` payload keyed by `source`; one `flagDisruption()` entry point in `lib/domain/disruption` used by both paths.
- AD-11: Each Trip gets a unique Resend inbound-email address; `email.received` webhook is metadata-only — handler verifies signature, routes by `to`, then fetches body/attachments via Resend's receiving-fetch API before parsing. No OAuth/standing mailbox access.
- AD-12: `lib/domain/itinerary` is the sole writer of itinerary content, via `applyReplan(...)`/`applyCompromise(...)` entry points; `lib/domain/disruption` and `lib/domain/discovery` never write itinerary rows directly.
- Structural setup (Epic 1 / foundational story): Next.js App Router shell (`app/*`), `lib/domain/*`, `lib/ports/*`, `lib/adapters/*` per the Structural Seed; Supabase project with `supabase/migrations/*` (incl. `stage_gate_events`, `confirmation_events`, `disruption_events`, `price_checks`, `notifications`, `source_material`) and `supabase/functions/*` scheduled jobs (flight-status poll, price poll, nudge sweep 48h, retention sweep 30d, which also prunes `cron.job_run_details`); Supabase Auth email magic-link (no password flow); scheduled jobs run on Supabase pg_cron/Edge Functions, not Vercel Cron (Vercel Hobby caps cron to once/day).
- Vendor integration requirement: `lib/ports/priceShoppingProvider.ts` and `lib/ports/flightStatusProvider.ts` are fixed now; concrete adapters under `lib/adapters/priceShopping/*` and `lib/adapters/flightStatus/*` are Deferred — **no epic/story may name or assume a specific vendor** for these two ports.
- Deployment/ops requirement: one Supabase project for v1 (no separate staging), Vercel Preview per PR/branch + Production on `main`, Vercel/Supabase built-in logging only (no APM), no PITR backups — all accepted risks at this scale, not epic-level work items unless revisited.

### UX Design Requirements

(DESIGN.md + EXPERIENCE.md, TripCommand "Quiet Operator" spine)

UX-DR1: Implement the full design-token set (colors incl. dark/light pairs, `data`/`data-lg`/`eyebrow` monospace typography roles, `rounded` scale sm/md/lg/full, `panel-padding`/`nav-card-gap` spacing overrides) as the shared token layer consumed by every component below.
UX-DR2: Build the core component library to DESIGN.md visual specs: button-primary, button-secondary (incl. selected/confirmed border-color state), card, pill (status word required, never color-alone), meter-ring, bar-chart, sparkline, message-bubble (own/other/AI variants), avatar (incl. AI tint swap).
UX-DR3: Implement the Overview screen as a synthesis row (Confirmations ring, Stage Gate status, Itinerary status) plus four flat nav cards (Thread, Itinerary, Trip Tracker, Expense Log) — nav cards navigate to their own screen, they do not expand in place (explicit reversal of an earlier accordion iteration).
UX-DR4: Implement the Tracker grouped flight row pattern — same-item-type Confirmations (e.g. per-Member flights) group into one row with a chevron that expands/collapses only that row; shared Confirmations (Airbnb, rental car) always render as their own non-expanding row.
UX-DR5: Implement the Stage Gate bar — per-Member chip (done/waiting), Nudge note, Override control appearing after the 48h window, collapsing to a compact resolved summary line that stays visible (never disappears) once resolved.
UX-DR6: Implement structured-choice buttons (2–4 options, `role="group"`/`fieldset`+`legend`, `aria-labelledby`) for bounded-answer Stage Gate questions, reserving free text for genuinely open-ended questions (e.g. Solo Discovery vibe description).
UX-DR7: Implement the poll/vote card (question text, 2 option buttons, live per-Member tally visible to all, `role="group"` + `aria-labelledby`) for itinerary approval (FR-10).
UX-DR8: Implement the Shared Thread message list (own/other/AI bubble variants, no typing/presence indicators anywhere in the product).
UX-DR9: Implement the AI "thinking" pulse (subtle avatar pulse during Q&A/suggestion/itinerary generation) and the signature slow-pulsing "live" status dot (2.2s ease-in-out) — both are the only continuously-animated elements and both must respect `prefers-reduced-motion` with a static fallback.
UX-DR10: Implement empty/zero states with quieted real values, never fabricated sample data: new trip (Overview/Tracker/Thread), no expenses yet (Expense Log), first trip (Trips list), empty inbox (Notifications).
UX-DR11: Implement the two provider-error states: parsing-failure inline system message (falls back to typed entry, FR-12/13) and provider-unavailable "unable to refresh — last checked [timestamp]" state (price-watch sparkline, pre-booking price surfacing) per NFR-1.
UX-DR12: Implement the disruption/alert state — persistent alert banner atop Overview and simultaneously an AI-posted Thread message with the restructured-itinerary proposal (FR-17/18).
UX-DR13: Implement the accessibility floor: WCAG 4.5:1-verified status colors and `text-faint` (values as computed in DESIGN.md, already re-darkened/lightened where the originals failed) across all surfaces/modes; `aria-live="polite"` (or equivalent) regions for Thread messages, Stage Gate resolution, poll tally changes, and the Override system message, throttled/coalesced against simultaneous updates.
UX-DR14: Apply the load-bearing per-element remediation list against the demo markup, none of which may carry into production: the Override control must be a real focusable `<button>` (not a `div` with `onclick`); poll-option and Overview nav-card elements need both a real interactive element and click behavior added (currently inert `cursor:pointer` divs in the demo); the expandable Tracker row needs `tabindex`, Enter/Space keydown handling, and `aria-expanded` on a control within the row (not the `<tr>` itself, since a table row cannot become a `<button>`).
UX-DR15: **Gap, needs a decision before implementation:** no responsive breakpoints or mobile-stacking/collapse behavior, and no 200%-zoom/OS-text-scaling reflow behavior, were decided in the UX session — flag as an open item rather than inferring values from the fixed-width demo mockups.

### Capability Coverage Map

| Capability (SPEC.md) | FRs | Governing ADs | UX-DRs (primary) |
| --- | --- | --- | --- |
| CAP-1 Solo Discovery | FR-1–FR-4 | AD-1, AD-7 | UX-DR6, UX-DR9, UX-DR10 |
| CAP-2 Group Discovery & Stage Gate | FR-5–FR-10 | AD-3, AD-4, AD-5, AD-9 | UX-DR3, UX-DR5, UX-DR6, UX-DR7, UX-DR8, UX-DR9, UX-DR13, UX-DR14 |
| CAP-3 Confirmation Capture & Trip Tracker | FR-11–FR-14 | AD-3, AD-6, AD-8, AD-11 | UX-DR3, UX-DR4, UX-DR10, UX-DR11, UX-DR14 |
| CAP-4 Proactive Price Automation | FR-15–FR-16 | AD-2, AD-9 | UX-DR2, UX-DR11 |
| CAP-5 Mid-Trip Replanning | FR-17–FR-18 | AD-2, AD-3, AD-7, AD-9, AD-10, AD-12 | UX-DR12 |
| CAP-6 Group Expense Splitting | FR-19–FR-20 | AD-4 | UX-DR10 |
| CAP-7 Notifications (cross-cutting) | Nudge (FR-7), price alerts (FR-16), disruption alerts (FR-17/18) | AD-9 | UX-DR10 |
| Cross-cutting (all capabilities) | — | AD-1 (all), NFR-1–NFR-10 | UX-DR1, UX-DR13, UX-DR15 |

### FR Coverage Map

FR-1: Epic 1 - Guided solo intake (vibe/budget/preferences)
FR-2: Epic 1 - Destination suggestions with rationale
FR-3: Epic 1 - First-draft itinerary from destination selection
FR-4: Epic 1 - Flight search for a chosen window
FR-5: Epic 2 - Shared real-time group thread
FR-6: Epic 2 - Staged, gated group Q&A
FR-7: Epic 2 - Non-responder nudge (in-thread delivery); Epic 3 - proactive email/in-app delivery of the same nudge
FR-8: Epic 2 - Organizer override
FR-9: Epic 2 - Compromise itinerary generation
FR-10: Epic 2 - In-thread poll for itinerary approval
FR-11: Epic 4 - Typed confirmation entry
FR-12: Epic 4 - Screenshot/photo confirmation parsing
FR-13: Epic 4 - Forwarded email confirmation parsing
FR-14: Epic 4 - Trip Tracker view
FR-15: Epic 5 - Best-price surfacing before booking
FR-16: Epic 5 - Post-booking price/rebooking/refund monitoring; Epic 3 - proactive email/in-app delivery of the price alert
FR-17: Epic 6 - Disruption detection; Epic 3 - proactive email/in-app delivery of the disruption alert
FR-18: Epic 6 - Active itinerary restructuring
FR-19: Epic 7 - Expense logging
FR-20: Epic 7 - Running split calculation

All 20 in-scope FRs (FR-1–FR-20) are covered by exactly one primary epic; FR-7, FR-16, and FR-17 additionally name Epic 3 for their notification-delivery half, per Epic 3's implementation notes. No FR is uncovered.

## Epic List

### Epic 1: Solo Trip Discovery

A solo traveler with no destination in mind completes a guided vibe/budget/preference intake, receives destination suggestions each with a distinct grounded reason, picks one and gets a First-Draft Itinerary, then sees real flight options for a chosen travel window — realizing UJ-1 end-to-end, without typing a destination search.
**FRs covered:** FR-1, FR-2, FR-3, FR-4.
**Implementation notes:** Stands up the foundational Trip/Member/Itinerary domain and the Next.js/Supabase project scaffold (Structural Seed, AD-1, AD-4). First consumer of `LLMProvider` (suggestions) and `PriceShoppingProvider` (flight search, AD-7, AD-2) — the Price-Shopping vendor is still unpicked; stories must not name one.

### Epic 2: Group Trip Discovery & Stage Gate

A group of friends creates a Group Trip, collaborates in one Shared Thread, answers a Stage-Gated Q&A that only advances once everyone answers (a visible Nudge note appears in-thread for a non-responder, and the Organizer can Override after 48h with a transparent system message), and approves an AI-proposed Compromise Itinerary via an in-thread poll — realizing UJ-2 through to an approved itinerary.
**FRs covered:** FR-5, FR-6, FR-7, FR-8, FR-9, FR-10.
**Implementation notes:** AD-3 (append-only `stage_gate_events`), AD-4 (RLS via `trip_members`), AD-5 (Realtime Postgres Changes), AD-7 (Compromise Itinerary is LLM-prompted, not trained). FR-7's Nudge is delivered here as a visible, timestamped in-thread reminder (Stage Gate bar note) — this epic stands alone without depending on Epic 3's proactive email/inbox layer.

### Epic 3: Notifications

Members receive a proactive alert — both an in-app Notifications-inbox entry and an email — the moment they're Nudged, so they don't have to have the app open to know. Establishes the one shared delivery path every later alert-producing epic reuses.
**FRs covered:** Cross-cutting; delivers the `nudge` kind now, reserves the `price_drop` and `disruption` kinds for Epics 5 and 6.
**Implementation notes:** AD-9 — a single `notify(tripId, memberIds, kind, payload)` function is the only writer of `notifications` and the only caller of `EmailSender` (Resend); one uniform immediate-send policy, no per-kind/per-member timing variance in v1. Builds on Epic 2's already-emitted `nudge_sent` event but does not modify Epic 2's own delivery — additive, not a dependency Epic 2 needs to function.

### Epic 4: Confirmation Capture & Trip Tracker

A user (solo or group) logs a booked item by typing it, submitting a screenshot/photo, or forwarding a confirmation email; parsed results are shown for review before counting as booked, with a graceful fallback to typed entry on parse failure; one Trip Tracker view shows booked vs. pending items with overall progress.
**FRs covered:** FR-11, FR-12, FR-13, FR-14.
**Implementation notes:** AD-3 (`confirmation_events`), AD-6 (single `deleteSourceMaterial()` retention path), AD-8 (typed parser failure), AD-11 (Resend inbound-email webhook — signature-verified, metadata-then-fetch, no OAuth). No dependency on Epic 3.

### Epic 5: Proactive Price Automation

Before booking a tracked item, a user sees more than one timestamped priced option; after booking, the system keeps watching for price drops, rebooking, or refund opportunities and proactively notifies the user without them re-searching.
**FRs covered:** FR-15, FR-16.
**Implementation notes:** AD-2 (discriminated `fresh`/`stale`/`unavailable` result + append-only `price_checks` history). Calls Epic 3's `notify()` with `kind: 'price_drop'`. Depends on Epic 4 for tracked Confirmations to price-check against. The Price-Shopping vendor is still unpicked; stories must not name one.

### Epic 6: Mid-Trip Replanning

When a tracked flight is delayed or cancelled (auto-detected) or a user flags a venue/weather disruption, the system proposes a restructured remaining itinerary to accept or adjust, surfaced as both a persistent Overview banner and an AI Thread message, with a proactive alert through the same notification channel.
**FRs covered:** FR-17, FR-18.
**Implementation notes:** AD-2, AD-3 (`disruption_events`), AD-7 (LLM-prompted replan, not trained), AD-10 (typed `Disruption` entity with discriminated `detail` payload), AD-12 (`lib/domain/itinerary` is the sole writer of accepted replans). Calls Epic 3's `notify()` with `kind: 'disruption'`. Depends on Epic 4 (flight Confirmations to detect against) and Epic 1/2 (itinerary to restructure). The Flight-Status vendor is still unpicked; stories must not name one.

### Epic 7: Group Expense Splitting

Any Member who fronts a shared or individual cost logs it against the Group Trip, and every Member sees a running per-Member balance and a final Split — calculation and tracking only, no payment movement — so no one person carries the coordination or the money.
**FRs covered:** FR-19, FR-20.
**Implementation notes:** AD-4 (RLS via `trip_members`). Group-trip-only surface (Expense Log), builds on Epic 2's Group Trip/Member model; independent of Epics 3–6.

### Epic 8: Design System & Overview

The token set and core shared components (buttons, cards, pills, meter-ring, bar-chart, sparkline, avatar) are built once and consumed by every other epic; the Trip Overview screen synthesizes status across Thread, Itinerary, Tracker, and Expense Log into one glance-only landing hub.
**FRs covered:** Cross-cutting UX infrastructure (UX-DR1, UX-DR2, UX-DR3, UX-DR9, UX-DR13, UX-DR14) — no FR of its own.
**Implementation notes:** Story 8.1 (tokens/components) is foundational and belongs in Wave 1, effectively alongside or just before Epic 1. Story 8.2 (Overview) is necessarily last — it summarizes Thread (Epic 2), Tracker (Epic 4), and Expense Log (Epic 7) — so it belongs in its own final wave. This epic is why the wave table below has 5 waves, not 4: Epic 8 is the one epic whose two stories don't share a wave.

## Epic Dependency Waves

Epics form a partial order, not a strict 1→8 chain. Relevant if work is split across parallel dev-agent sessions/worktrees: everything in a wave can be started as soon as its prerequisite wave(s) are done, with no cross-epic blocking inside the same wave.

| Wave | Epics (parallelizable within the wave) | Unlocked by |
| --- | --- | --- |
| 1 | Epic 8, Story 8.1 only (tokens/component library); Epic 1 — Solo Trip Discovery | Nothing — Story 8.1 and Epic 1 both only need the bare Next.js/Supabase scaffold; Epic 1's UI stories consume Story 8.1's components as soon as they land. |
| 2 | Epic 2 — Group Discovery & Stage Gate; Epic 4 — Confirmation Capture & Trip Tracker | Epic 1's scaffold + Epic 8.1's component library. Neither needs the other's feature logic. |
| 3 | Epic 3 — Notifications; Epic 7 — Group Expense Splitting | Epic 2 (Epic 3 needs the `nudge_sent` event shape; Epic 7 needs the Group Trip/Member model). Epic 4 is already done by this point but isn't required by either. |
| 4 | Epic 5 — Proactive Price Automation; Epic 6 — Mid-Trip Replanning | Epic 3 (`notify()`) and Epic 4 (tracked Confirmations); Epic 6 additionally needs the itinerary from Epic 1/2. Epic 5 and Epic 6 don't depend on each other. |
| 5 | Epic 8, Story 8.2 only (Overview screen) | Epic 2 (Thread), Epic 4 (Tracker), and Epic 7 (Expense Log) — the three surfaces it synthesizes. |

Within an epic, stories are sequential by design (no story may depend on a later one) — but where two adjacent stories are genuinely independent of each other once their shared foundation story lands (e.g. Epic 4's screenshot-parsing and email-parsing stories both build on the same typed-entry/Tracker foundation but not on each other), that will be called out explicitly in the story itself during step-03, since it affects how parallel-session work can be split at the story level too.

---

## Epic 1: Solo Trip Discovery

A solo traveler with no destination in mind completes a guided vibe/budget/preference intake, receives destination suggestions each with a distinct grounded reason, picks one and gets a First-Draft Itinerary, then sees real flight options for a chosen travel window — realizing UJ-1 end-to-end, without typing a destination search.

**FRs covered:** FR-1, FR-2, FR-3, FR-4.

### Story 1.1: Sign In and Start a Solo Trip

As a user,
I want to sign in and create a new Solo Trip,
So that I have a place for the app to build my plan around.

**Acceptance Criteria:**

**Given** a new visitor with an email address
**When** they request a magic link and click it
**Then** they are signed in via Supabase Auth with no password required

**Given** a signed-in user with no trips
**When** they choose the "no destination" solo entry point
**Then** a new Trip is created with them as its sole Member and they land on that Trip's Solo Discovery screen
**And** double-submitting the create action (e.g. a double-click) creates exactly one Trip, not two — the create action is idempotent per user interaction

**Given** a signed-in user
**When** they load any Trip they belong to
**Then** RLS (keyed off `trip_members`) is the only authorization check — no route/action re-implements its own membership check (AD-4)
**And** the Trips list shows "No trips yet" plus the entry-point CTA when the user has none (UX-DR10)

### Story 1.2: Guided Solo Intake

As a solo traveler with no destination in mind,
I want to answer a guided sequence of vibe/budget/preference questions,
So that I don't have to start from a blank search box.

**Acceptance Criteria:**

**Given** a new Solo Trip
**When** the user starts the intake
**Then** the app asks a guided sequence of questions covering vibe, budget, and preferences as free-text answers (not bounded/structured-choice, per EXPERIENCE.md Flow 1)

**Given** the user completes the sequence
**When** their answers are submitted
**Then** the answers are persisted against the Trip
**And** the user can answer additional/refining questions later to get a refreshed result (FR-1 consequence) without losing their original answers

### Story 1.3: Destination Suggestions with Rationale

As a solo traveler who completed intake,
I want a set of destination suggestions each with a stated reason,
So that I can trust they're grounded in what I said, not generic.

**Acceptance Criteria:**

**Given** completed intake answers
**When** the system generates suggestions
**Then** it returns multiple destinations via `LLMProvider`, each with a distinct, answer-grounded reason (no generic/boilerplate reason text) — FR-2

**Given** the `LLMProvider` call returns `{status:'unavailable', reason}`
**When** suggestion generation fails
**Then** the UI shows a retry affordance rather than crashing (AD-2)
**And** the AI "thinking" pulse (UX-DR9) shows during generation, with a static "generating…" fallback under `prefers-reduced-motion`

**Given** none of the suggestions land
**When** the user answers further refining questions
**Then** a refreshed suggestion set is generated (FR-1/FR-2 edge case)

### Story 1.4: First-Draft Itinerary from Destination Selection

As a solo traveler,
I want a First-Draft Itinerary built automatically once I pick a destination,
So that I get a real plan without extra manual input.

**Acceptance Criteria:**

**Given** a selected destination and the original intake answers
**When** the user confirms their pick
**Then** a First-Draft Itinerary is generated with no additional manual input required beyond the destination selection — FR-3
**And** the itinerary is written only by `lib/domain/itinerary`'s own entry points (AD-12), not by the discovery domain directly
**And** the loading state follows UX-DR9 (AI thinking pulse, reduced-motion-aware)

### Story 1.5: Flight Search for a Travel Window

As a solo traveler with a First-Draft Itinerary,
I want to specify a travel window and see flight options,
So that I know what's realistically available before I book on the provider's site.

**Acceptance Criteria:**

**Given** a chosen travel window
**When** the user requests flight options
**Then** the system calls `PriceShoppingProvider` and shows options sourced from the API, not a static/mock list — FR-4
**And** every option is labeled with the timestamp it was checked ("checked at HH:MM") per NFR-1/AD-2; if the provider returns `unavailable`, the UI shows an explicit "unable to refresh" state instead of stale/mock data
**And** this story implements `lib/ports/priceShoppingProvider.ts` and a placeholder/stubbed adapter only — the concrete vendor is not named (per SPEC.md Constraints; vendor selection is a later, separate decision)

## Epic 2: Group Trip Discovery & Stage Gate

A group of friends creates a Group Trip, collaborates in one Shared Thread, answers a Stage-Gated Q&A that only advances once everyone answers (a visible Nudge note appears in-thread for a non-responder, and the Organizer can Override after 48h with a transparent system message), and approves an AI-proposed Compromise Itinerary via an in-thread poll — realizing UJ-2 through to an approved itinerary.

**FRs covered:** FR-5, FR-6, FR-7, FR-8, FR-9, FR-10.

### Story 2.1: Create a Group Trip and Shared Thread

As a trip organizer,
I want to create a Group Trip and invite friends into one Shared Thread,
So that everyone collaborates in one place instead of a scattered group chat.

**Acceptance Criteria:**

**Given** a signed-in user
**When** they choose the group entry point and invite others
**Then** a Group Trip is created with the creator as `role: organizer` and invitees as `role: member` in `trip_members`, and one Shared Thread is created for it — FR-5
**And** all invited Members see the same thread content and history once they join — no private AI-mediated side-channel exists per Member
**And** RLS keyed off `trip_members` is the only authorization check for thread content (AD-4); Thread messages sync via Supabase Realtime Postgres Changes, not a broadcast-only channel (AD-5)
**And** Thread messages render as own/other/AI bubble variants (own: accent-tinted, right-aligned; other: bordered, left-aligned with name + avatar; AI: success-tinted, visually distinct) — no typing/presence indicators anywhere (UX-DR8)

### Story 2.2: Staged, Gated Group Q&A

As a Member of a Group Trip,
I want the AI to ask the group one question at a time and wait for everyone to answer,
So that no one's preferences get skipped.

**Acceptance Criteria:**

**Given** an open Stage Gate question
**When** any invited Member has not yet answered
**Then** the stage does not advance to the next question — FR-6
**And** each answer is recorded as an `answered` event in the append-only `stage_gate_events` table (AD-3); current stage status is always derived from the highest-sequence row, never a denormalized column

**Given** a bounded-answer question
**When** it is rendered to Members
**Then** it uses structured-choice buttons (`role="group"`, `aria-labelledby`); open-ended questions use free text instead (UX-DR6)
**And** Thread/Stage-Gate updates appear without manual refresh, targeting under 2 seconds end-to-end (NFR-2/AD-5), paired with an `aria-live="polite"` announcement (UX-DR13)

### Story 2.3: Non-Responder Nudge

As a Member who hasn't answered a Stage Gate question,
I want an automatic reminder,
So that I don't accidentally stall the group.

**Acceptance Criteria:**

**Given** a Member has not answered within the configured 48h window
**When** the window elapses
**Then** the system automatically sends a reminder without any other Member having to prompt them — FR-7
**And** a `nudge_sent` event is appended to `stage_gate_events` (AD-3), and the Stage Gate bar shows a visible, timestamped note ("Nudge sent to Marcus 18h ago") to the whole thread (UX-DR5) — this in-thread reminder is this story's complete, standalone delivery of FR-7; proactive email/in-app-inbox delivery of the same event is Epic 3's addition, not a prerequisite for this story
**And** the nudge sweep runs as a Supabase pg_cron/Edge Function job, not Vercel Cron

### Story 2.4: Organizer Override

As the trip Organizer,
I want to manually resolve a Stage Gate that's stalled past the Nudge window,
So that the group doesn't get stuck indefinitely.

**Acceptance Criteria:**

**Given** the 48h Nudge window has elapsed with no response
**When** the Organizer views the Stage Gate
**Then** an Override control becomes available and, when used, advances the stage without the missing Member's answer — FR-8
**And** an `overridden` event is appended to `stage_gate_events` (AD-3); the Stage Gate bar collapses to a compact resolved summary line that stays visible, never disappears (UX-DR5)

**Given** the missing Member submits their answer at the same moment the Organizer clicks Override
**When** both actions race
**Then** the Override action re-checks current Stage Gate status immediately before acting; if an `answered` event already landed first (by event sequence order, per AD-3), the answer wins and the Override becomes a no-op surfaced back to the Organizer ("Marcus answered — no override needed"), not silently applied on top of a stale view

**Given** the Override is used
**When** it completes
**Then** a plain-language system message posts to the whole thread ("Jordan advanced without Marcus's answer · just now") with no extra confirmation dialog required — transparency is the confirmation
**And** the Override control is a real focusable `<button>` with the same click behavior, not a `div` with `onclick` (UX-DR14)

### Story 2.5: Compromise Itinerary Generation

As a group with divergent preferences,
I want the AI to propose one itinerary blending what we each want,
So that we don't have to negotiate from scratch.

**Acceptance Criteria:**

**Given** two-way or N-way divergent preference sets among the group's Members
**When** the Stage Gate completes
**Then** the system proposes a single Compromise Itinerary referencing elements of each preference set — FR-9
**And** generation is a prompted `LLMProvider` call, never a separately trained ranking/embedding model (AD-7); on `{status:'unavailable'}` the UI shows a retry affordance, not a crash (AD-2)
**And** the accepted Compromise Itinerary is written only via `lib/domain/itinerary`'s `applyCompromise(...)` entry point (AD-12)

**Given** all Members' stated preferences turn out identical — no actual divergence
**When** the Stage Gate completes
**Then** the system builds the itinerary directly from that shared preference set rather than fabricating a "blend" framed as a compromise between preferences that never differed

### Story 2.6: In-Thread Poll for Itinerary Approval

As a Member,
I want to approve or request adjustments to the proposed itinerary via a poll in the thread,
So that the whole group's decision is visible to everyone.

**Acceptance Criteria:**

**Given** a posted Compromise Itinerary
**When** Members vote via the poll card
**Then** the approve/adjust result is visible to all Members in the thread — FR-10
**And** `poll_responses` is plain CRUD (one row per `(poll_id, member_id)`, upserted on vote change) — explicitly not part of the AD-3 event-log family
**And** the poll card is a named `role="group"` with `aria-labelledby` pointing at the question (UX-DR7), with tally changes announced via `aria-live` (UX-DR13)

## Epic 3: Notifications

Members receive a proactive alert — both an in-app Notifications-inbox entry and an email — the moment they're Nudged, so they don't have to have the app open to know. Establishes the one shared delivery path every later alert-producing epic reuses.

**FRs covered:** Cross-cutting; delivers the `nudge` kind now, reserves the `price_drop` and `disruption` kinds for Epics 5 and 6.

### Story 3.1: Shared Notification Delivery Function

As a developer building on this platform,
I want one shared `notify()` function that's the only writer of notifications and the only caller of the email sender,
So that every alert kind behaves consistently and nothing bypasses the timing policy.

**Acceptance Criteria:**

**Given** any call `notify(tripId, memberIds, kind, payload)`
**When** it executes
**Then** it writes one `notifications` row per recipient and is the only code path that calls `EmailSender` (AD-9)
**And** for v1, every `kind` sends its in-app row and email synchronously and immediately — no delayed/digest behavior, no per-kind or per-member timing variance
**And** `EmailSender` is implemented via the Resend adapter (`lib/adapters/resend`), reached only through `lib/ports/emailSender.ts` — no direct Resend SDK usage outside `lib/adapters` (AD-1)

**Given** the `EmailSender` call fails or the email bounces
**When** `notify()` handles the failure
**Then** the `notifications` row is still written regardless of email delivery outcome, so the recipient always has at least the in-app channel; the email failure itself does not roll back or block the in-app write

### Story 3.2: In-App Notifications Inbox

As a Member,
I want a Notifications screen showing my Nudges, price alerts, and disruption alerts,
So that I have one place to see what needs my attention.

**Acceptance Criteria:**

**Given** one or more `notifications` rows for the signed-in user
**When** they open the global Notifications nav item
**Then** they see each as an inbox entry

**Given** a user with no notifications yet
**When** they open the screen
**Then** it shows "No notifications yet" — never a fabricated sample entry (UX-DR10)
**And** RLS ensures a user only ever sees `notifications` rows where they are the recipient (AD-4)

### Story 3.3: Wire Nudge into notify()

As a Member who's about to be Nudged,
I want that reminder to also reach me by email and my in-app inbox,
So that I don't have to have the Shared Thread open to know.

**Acceptance Criteria:**

**Given** Epic 2's nudge sweep appends a `nudge_sent` event
**When** the sweep runs
**Then** it calls `notify(tripId, [memberId], 'nudge', payload)` in addition to (not instead of) the in-thread Stage Gate bar note already delivered in Story 2.3
**And** the Member receives both an in-app Notifications row and an email for the Nudge — FR-7's full "receives a reminder without any other Member having to prompt them" consequence, now via all three channels (in-thread, in-app, email)
**And** this story only wires the sweep's existing event into `notify()` — it does not modify Story 2.3's own event-log or UI behavior

## Epic 4: Confirmation Capture & Trip Tracker

A user (solo or group) logs a booked item by typing it, submitting a screenshot/photo, or forwarding a confirmation email; parsed results are shown for review before counting as booked, with a graceful fallback to typed entry on parse failure; one Trip Tracker view shows booked vs. pending items with overall progress.

**FRs covered:** FR-11, FR-12, FR-13, FR-14.

### Story 4.1: Typed Confirmation Entry + Trip Tracker View

As a user,
I want to manually type a booked item's details and see it in a Trip Tracker,
So that I have one place tracking what's actually booked.

**Acceptance Criteria:**

**Given** a Trip
**When** the user fills in a Confirmation's typed fields (item type, dates, provider, price, booked/pending status)
**Then** a complete Confirmation record is created with no dependency on parsing — FR-11
**And** a `confirmation_events` `marked_booked` event is appended (AD-3); current status is always derived from the event log, never a denormalized column

**Given** a new Confirmation is added
**When** the Trip Tracker is viewed
**Then** it shows all Confirmations for the Trip grouped booked vs. pending plus an overall progress indicator, updated immediately — FR-14
**And** same-item-type Confirmations (e.g. per-Member flights) group into one row with a chevron that expands/collapses only that row; shared Confirmations (Airbnb, rental car) always render as their own single non-expanding row (UX-DR4)
**And** the expandable row gets `tabindex`, Enter/Space keydown handling, and `aria-expanded` on a control within the row (the chevron) — not on the `<tr>` itself, since a table row cannot become a `<button>` (UX-DR14)

### Story 4.2: Screenshot/Photo Confirmation Parsing

As a user,
I want to submit a screenshot of a confirmation and have it parsed automatically,
So that I don't have to retype it.

**Acceptance Criteria:**

**Given** a submitted screenshot/photo
**When** `ConfirmationParser.parse()` runs
**Then** common formats (flight, hotel) parse into structured fields (dates, provider, price) without manual re-entry — FR-12
**And** the parsed result is shown to the user for review before being marked booked — no silent auto-confirmation (NFR-3/AD-8)

**Given** parsing fails outright
**When** the failure occurs
**Then** a `parse_failed` event is appended to `confirmation_events` (AD-8) and the UI falls back to prompting typed entry (Story 4.1) rather than silently discarding the submission
**And** the source screenshot is stored under the shared `source_material` convention (`trip_id`, `captured_at`, `linked_confirmation_id`) that Epic 4's retention story reads from (AD-6)

### Story 4.3: Forwarded Email Confirmation Parsing

As a user,
I want to forward a confirmation email to my Trip's own address and have it parsed the same way,
So that I don't have to screenshot or retype it either.

**Acceptance Criteria:**

**Given** a Trip
**When** it's created
**Then** it's assigned a unique Resend inbound address (e.g. `trip-{tripId}@inbound.tripcommand.app`) — AD-11

**Given** an inbound `email.received` webhook
**When** it arrives at `app/api/webhooks/resend-inbound`
**Then** the handler verifies the Resend signature before doing anything else, rejects unverified requests, routes by the `to` field to the matching Trip, then calls Resend's receiving-fetch API to retrieve body/attachments before parsing (AD-11) — no OAuth or standing mailbox connection exists
**And** parsing/review/fallback behavior mirrors Story 4.2 exactly (structured fields, review-before-booked, `parse_failed` fallback to typed entry) — FR-13
**And** parsing is triggered only by this user-initiated forward — no standing inbox connection

### Story 4.4: Source Material Retention

As a user,
I want my source screenshots and forwarded emails automatically deleted after my trip ends (or on my request),
So that I'm not keeping sensitive material around forever.

**Acceptance Criteria:**

**Given** a single shared `deleteSourceMaterial(criteria)` function
**When** it's called
**Then** it has exactly two callers: a Supabase pg_cron sweep (criteria: trip end date + 30 days elapsed) and a user-initiated "delete source material" action (criteria: explicit artifact/trip id, any time) — no third path deletes `source_material` rows/objects directly (AD-6)
**And** the retention sweep also prunes `cron.job_run_details` rows older than 30 days in the same run
**And** deleting source material never deletes the already-parsed structured Confirmation data — that persists as trip history until the user deletes the whole trip

**Given** a user deletes an entire Trip before its 30-day retention window would otherwise elapse
**When** the trip deletion completes
**Then** all of that Trip's `source_material` rows/objects are cascade-deleted immediately as part of the same deletion — the pg_cron sweep is not relied on to clean up a Trip that no longer exists

## Epic 5: Proactive Price Automation

Before booking a tracked item, a user sees more than one timestamped priced option; after booking, the system keeps watching for price drops, rebooking, or refund opportunities and proactively notifies the user without them re-searching.

**FRs covered:** FR-15, FR-16.

### Story 5.1: Best-Price Surfacing Before Booking

As a user about to book a tracked item,
I want to see more than one priced option,
So that I know I'm not overpaying before I commit.

**Acceptance Criteria:**

**Given** a tracked item not yet marked booked
**When** the user views pricing for it
**Then** the system calls `PriceShoppingProvider` and shows more than one priced option (e.g. multiple providers/fares) for the same item, each labeled with the timestamp it was checked — FR-15/NFR-1
**And** the port returns a discriminated result (`fresh`/`stale`/`unavailable`, AD-2); an `unavailable` result shows an explicit "unable to refresh" state, never stale data presented as current

**Given** the provider genuinely has only one priced option for this item (not a provider failure — the market itself has one option)
**When** results are returned
**Then** that single option is shown with its timestamp rather than the UI blocking display on an option count that may not exist for every item

**Given** any price check, including this on-demand one
**When** it completes
**Then** an append-only row is persisted in `price_checks` (`trip_id`, `confirmation_id`, `price`, `checked_at`, `trigger: 'manual'`) — AD-2
**And** this story only extends the `lib/ports/priceShoppingProvider.ts` interface and adapter stub already begun in Story 1.5 — no vendor is named

### Story 5.2: Post-Booking Price/Rebooking/Refund Monitoring

As a user with a booked item,
I want the system to keep watching for a better price, rebooking opportunity, or refund eligibility,
So that I don't have to keep checking myself.

**Acceptance Criteria:**

**Given** a Confirmation marked booked
**When** a scheduled Supabase pg_cron/Edge Function price-poll job runs
**Then** it checks the item via `PriceShoppingProvider` without the user re-initiating a search, and persists the result as a `trigger: 'scheduled'` row in `price_checks` — FR-16/AD-2
**And** the Price Watch sparkline (Trip Tracker) charts from the full `price_checks` history, not just the latest live read — history segment de-emphasized, current point emphasized, signed delta callout (UX-DR2)

**Given** a price drop, rebooking opportunity, or refund eligibility is detected
**When** the poll job finishes
**Then** it calls Epic 3's `notify(tripId, [memberId], 'price_drop', payload)` — reusing the shared delivery path, not a new one

## Epic 6: Mid-Trip Replanning

When a tracked flight is delayed or cancelled (auto-detected) or a user flags a venue/weather disruption, the system proposes a restructured remaining itinerary to accept or adjust, surfaced as both a persistent Overview banner and an AI Thread message, with a proactive alert through the same notification channel.

**FRs covered:** FR-17, FR-18.

### Story 6.1: Disruption Detection (Flight Poll + User-Flagged)

As a user,
I want the app to notice when my flight is delayed or cancelled, and to let me flag a closed venue or bad weather myself,
So that every disruption gets captured the same way.

**Acceptance Criteria:**

**Given** a tracked flight Confirmation
**When** a scheduled `FlightStatusProvider` poll job detects a delay or cancellation
**Then** a `disruptions` row is created with `source: 'flight_status_poll'`, `confirmation_id` set to the matching flight Confirmation (resolved by the poll job, never re-derived by a consumer), and `detail: {flightNumber, delayMinutes, originalDeparture, newDeparture}` — FR-17

**Given** a flight already has an open `disruptions` row from a prior poll and the next poll cycle detects the same ongoing delay
**When** the poll job runs again
**Then** it updates that existing open row's `detail` (e.g. a revised delay estimate) rather than inserting a new `disruptions` row — one open disruption per affected Confirmation, not one per poll cycle

**Given** a user notices a closed venue or bad weather
**When** they flag it
**Then** a `disruptions` row is created with `source: 'user_flagged'`, `confirmation_id` null unless linked to a specific booked item, and `detail: {description, category: 'venue'|'weather'|'other'}` — FR-17
**And** both paths converge on one `flagDisruption()` entry point in `lib/domain/disruption` (AD-10); a `disruption_events` `detected` event is appended for each (AD-3)
**And** the `FlightStatusProvider` port returns a discriminated result (AD-2); the vendor is not named in this story

### Story 6.2: Restructured Itinerary Proposal + Alert

As a user whose trip just got disrupted,
I want the app to propose an updated plan and tell me about it right away,
So that I'm not left re-planning manually.

**Acceptance Criteria:**

**Given** a detected or user-flagged disruption
**When** the system processes it
**Then** it proposes a restructured remaining itinerary for the user/group to accept or adjust — an actual revised plan, not only a text answer describing options — FR-18
**And** the accepted replan is written only via `lib/domain/itinerary`'s `applyReplan(tripId, disruptionId, proposedItinerary)` entry point (AD-12); `lib/domain/disruption` never writes itinerary rows directly
**And** `replan_proposed`/`accepted`/`adjusted`/`dismissed` events are appended to `disruption_events` as the flow progresses (AD-3)

**Given** a proposal is generated
**When** it's posted
**Then** a persistent alert banner appears atop Overview and, simultaneously, the AI posts the proposal as a Thread message (UX-DR12); both read from the same `disruptions` row so the banner has durable state on page load
**And** the system calls Epic 3's `notify(tripId, memberIds, 'disruption', payload)` for the alert — reusing the shared delivery path

## Epic 7: Group Expense Splitting

Any Member who fronts a shared or individual cost logs it against the Group Trip, and every Member sees a running per-Member balance and a final Split — calculation and tracking only, no payment movement — so no one person carries the coordination or the money.

**FRs covered:** FR-19, FR-20.

### Story 7.1: Expense Logging

As a Member who fronts a cost,
I want to log it against the Group Trip as shared or individual,
So that it's tracked without a separate manual step.

**Acceptance Criteria:**

**Given** a Group Trip
**When** a Member logs an expense (amount, payer, shared/individual tag)
**Then** it appears in the Expense Log with all three fields — FR-19
**And** a shared/individual-tagged expense immediately factors into the running Split (Story 7.2) without any separate manual recalculation step
**And** RLS keyed off `trip_members` is the only authorization check — only Members of the Group Trip can log or view its expenses (AD-4)
**And** a Group Trip with no expenses yet shows "No expenses logged yet · Split: $0 each" — never fabricated sample line items (UX-DR10)

### Story 7.2: Running Split Calculation

As a Member of a Group Trip,
I want to see my running balance and the final per-person Split,
So that I know where things stand without asking anyone.

**Acceptance Criteria:**

**Given** logged shared expenses
**When** the Expense Log is viewed
**Then** the system calculates and displays each Member's running balance and, at trip end, a final per-person Split — FR-20
**And** individual-tagged expenses are excluded from the shared Split calculation
**And** amounts are stored and computed as integer cents (USD-only assumption for v1, per SPEC.md Assumptions) — no floating-point money math
**And** this is calculation/tracking only — no payment initiation, transfer, or settlement UI exists anywhere in this story (non-goal)

**Given** a shared expense total that doesn't divide evenly across the Members it's split among (e.g. $10.00 across 3 Members)
**When** the Split is calculated
**Then** the leftover cent(s) are assigned by a fixed, deterministic rule (e.g. to the first N Members by trip-join order) so the sum of all Members' shares always exactly equals the logged total — no cent silently lost or invented to rounding

## Epic 8: Design System & Overview

The token set and core shared components (buttons, cards, pills, meter-ring, bar-chart, sparkline, avatar) are built once and consumed by every other epic; the Trip Overview screen synthesizes status across Thread, Itinerary, Tracker, and Expense Log into one glance-only landing hub — the surface that carries the command-center identity on every trip open.

**FRs covered:** Cross-cutting UX infrastructure (UX-DR1, UX-DR2, UX-DR3, UX-DR9 live dot, UX-DR13, UX-DR14 nav-card/poll-button remediation) — no FR of its own.

### Story 8.1: Design Token & Core Component Library

As a developer,
I want DESIGN.md's tokens and core components built once as a shared library,
So that every screen in every other epic renders consistently instead of reinventing buttons/cards per feature.

**Acceptance Criteria:**

**Given** DESIGN.md's token set (colors incl. dark/light pairs, `data`/`data-lg`/`eyebrow` typography, `rounded` scale, `panel-padding`/`nav-card-gap` spacing)
**When** implemented
**Then** it is the single source every component below consumes — no hardcoded hex/px values duplicated in component code (UX-DR1)

**Given** the core component set
**When** built
**Then** it matches DESIGN.md visual spec: button-primary, button-secondary (incl. selected/confirmed border state), card, pill (status word required, never color-alone), meter-ring, bar-chart, sparkline, avatar (incl. AI tint swap) (UX-DR2)
**And** status colors (success/warning/danger) and `text-faint` use the exact re-audited values from DESIGN.md (already corrected to clear 4.5:1 WCAG contrast) — not the original pre-audit hexes
**And** this story lands before, or alongside, Story 1.1, since Epic 1's UI is the first consumer of button/card

### Story 8.2: Trip Overview Synthesis Screen

As a user opening a Trip,
I want one glance-only Overview showing status across Thread, Itinerary, Tracker, and Expense Log,
So that I always land on the command-center view instead of hunting through sections.

**Acceptance Criteria:**

**Given** a Group Trip with any mix of Thread/Stage-Gate/Itinerary/Tracker/Expense-Log activity
**When** the user opens Overview
**Then** it renders a synthesis row (Confirmations ring, Stage Gate status, Itinerary status) plus four flat nav cards (Thread, Itinerary, Trip Tracker, Expense Log) — nav cards navigate to their own screen, they do not expand in place (UX-DR3)
**And** nav cards and poll/structured-choice buttons across the product get real interactive elements with click behavior, not the inert `cursor:pointer` divs carried forward from the source demo (UX-DR14)

**Given** a Solo Trip
**When** the user opens Overview
**Then** the Thread and Expense Log nav cards and the Stage Gate synthesis cell are omitted entirely (they are group-only surfaces per EXPERIENCE.md's Information Architecture) rather than rendered empty or disabled — Overview shows only the Itinerary and Trip Tracker nav cards plus a two-cell synthesis row (Confirmations ring, Itinerary status)
**And** the signature slow-pulsing "live" status dot (2.2s ease-in-out) renders as the "this is live" cue and respects `prefers-reduced-motion` with a static-dot fallback (UX-DR9)
**And** Overview's synthesis row, Stage Gate bar, and Compromise Itinerary card use real heading/landmark structure so assistive tech can navigate between them (UX-DR13)

**Given** a brand-new Trip
**When** Overview is viewed
**Then** it shows quieted real zero-values ("0/6 confirmed," "Itinerary: not started") — never fabricated sample data (UX-DR10)
**And** this story is necessarily last among the epics it summarizes — it depends on Thread (Epic 2), Tracker (Epic 4), and Expense Log (Epic 7) existing first

<!-- Epics and stories to be designed in step-02 -->
