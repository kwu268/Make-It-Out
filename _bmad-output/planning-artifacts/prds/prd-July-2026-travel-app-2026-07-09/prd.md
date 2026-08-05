---
title: Centralized AI-Powered Travel Planning App
status: final
created: 2026-07-09
updated: 2026-07-09
---

# PRD: Centralized AI-Powered Travel Planning App

*Working title — confirm.*

## 0. Document Purpose

This PRD is for Kelvi (PM/builder) and downstream workflow owners (UX, architecture, epics/stories). It builds on the finalized Product Brief (`_bmad-output/planning-artifacts/briefs/brief-July-2026-travel-app-2026-07-08/brief.md`) and does not restate it — see that document for problem framing, competitive positioning, and long-term vision. Vocabulary is Glossary-anchored (§3); features are grouped with Functional Requirements (FRs) nested and globally numbered (FR-1 through FR-26) so downstream artifacts have stable references; inferred details are tagged `[ASSUMPTION]` inline and indexed in §9.

## 1. Vision

A proactive AI command center for trip planning — not a booking engine, and not another blank-prompt AI chat. It centralizes flights, accommodations, attractions, and transport into one tracked view, turns stated preferences (solo or group) into a first-draft itinerary, and stays engaged as a concierge from discovery through the trip itself.

It closes two gaps most tools treat as separate: the individual's need for one source of truth they trust completely instead of five browser tabs, and the group's talk-vs-action gap — the reason trips die in a group chat instead of getting booked. The AI participates directly in a shared thread (gated Q&A, compromise itineraries, in-thread polls) rather than DMing people individually, and it actively restructures plans when something breaks mid-trip instead of just answering questions about it.

Users still book through the airline, hotel, or provider's own site — the app's job is everything around that booking: tracking it, trusting it, and adjusting it when things change.

**Identity guardrail:** none of this is a technical moat — the differentiation is product integration and trust, not proprietary technology. The real risk is scope-collapse: it would be easy for this to read as "the app with the group polls" or "the app with the packing list" instead of an all-in-one command center. Every feature in §4 is one mechanic in service of that identity, not the identity itself — downstream naming, UX framing, and epic sequencing should keep the command-center framing foregrounded over any single mechanic.

## 2. Target User

This is meant to be broadly accessible: no assumption of frequent-flyer experience or a particular budget tier. First-time trip planners and seasoned travelers should get the same value.

### 2.1 Jobs To Be Done

- **Solo:** "Give me one place I trust completely instead of cross-checking prices and logistics across five tabs by hand."
- **Group:** "Let everyone contribute their own preferences directly so no one person carries the coordination load, plays the 'bad guy,' or fronts the money."
- **Both:** "Tell me automatically when something changes (price, timing, a cancellation) instead of making me ask."

### 2.2 Non-Users (v1)

- Travelers who want to book *directly through the app* — the app hands off to the provider's own site; it doesn't compete with Kayak/Expedia on search-and-compare or process bookings itself.
- Anyone expecting standing, automatic inbox scanning — confirmation entry is always something the user hands over (type, screenshot, forward), never passive background access.
- Groups wanting in-app payment settlement — expense splitting is calculation and tracking only in v1 (see §4.6, §5).

### 2.3 Key User Journeys

- **UJ-1. Maya plans a trip with no destination in mind.** `[ASSUMPTION: "Maya" is a placeholder name for narrative clarity, not a confirmed real name — see §9.]`
  - **Persona + context:** Maya, 25, has time and budget saved up but no idea where to go.
  - **Entry state:** opens the app, selects the "no destination" solo entry point.
  - **Path:** (1) App asks a guided sequence of questions to learn vibe, budget, and preferences. (2) App presents a set of destination suggestions, each with a stated reason it thinks she'd like it. (3) She picks one; app builds a first-draft itinerary around it. (4) She specifies a travel window. (5) App searches and surfaces flight options via price-shopping APIs.
  - **Climax:** destinations reasoned specifically from her answers, not a blank search box.
  - **Resolution:** she has a draft itinerary and real flight options to act on — she books on the provider's site and forwards the confirmation back into the tracker.
  - **Edge case:** if none of the suggestions land, she can answer further questions and get a refreshed set. Realizes FR-1–FR-4.

- **UJ-2. Jordan, Priya, Marcus, and Elena get their annual trip out of the group chat.** `[ASSUMPTION: names are placeholders for narrative clarity, not confirmed real names — see §9.]`
  - **Persona + context:** four friends who travel together every year.
  - **Entry state:** Jordan creates a group trip and invites the other three into one shared, real-time thread.
  - **Path:** (1) AI asks a question the whole group must answer before advancing to the next stage. (2) Preferences split — Jordan and Priya want Location X, Marcus and Elena want Location Y. (3) AI looks for overlap between the two goals and proposes a compromise itinerary blending both. (4) Group approves or adjusts via an in-thread poll. (5) As costs come up, whoever fronts a shared expense (e.g. Jordan books the Airbnb) logs it; app tracks the running per-person split. (6) Group books each component directly on the provider's own site, then forwards or screenshots each confirmation back into the tracker.
  - **Climax:** the compromise itinerary lands well enough that all four actually commit and move to booking.
  - **Resolution:** a fully tracked trip — confirmed bookings and a running expense log everyone can see without asking.
  - **Edge case — stalled response:** if a member doesn't answer within a nudge window, the AI reminds them; if they still don't respond, the trip organizer (Jordan) can manually choose the outcome to unblock the stage rather than the plan stalling indefinitely. Realizes FR-5–FR-10, FR-19–FR-20.

## 3. Glossary

- **Trip** — the top-level object a user or group is planning; solo or group.
- **Solo Trip / Group Trip** — a Trip with one Member or multiple Members.
- **Member** — a person participating in a Group Trip.
- **Organizer** — the Member who created the Group Trip and can override a stalled Stage Gate.
- **Shared Thread** — the single real-time collaboration space spanning discovery through in-trip for a Group Trip; the AI participates directly in it (questions, polls) rather than messaging Members individually.
- **Stage Gate** — a point in the group discovery flow where the AI will not advance to the next question/stage until every Member has answered, subject to Nudge and Organizer Override.
- **Nudge** — an automatic reminder sent to a Member who hasn't answered at a Stage Gate.
- **Organizer Override** — the Organizer's ability to manually resolve a stalled Stage Gate after a Nudge has gone unanswered.
- **Compromise Itinerary** — an itinerary the AI proposes when Members' stated preferences diverge, built by finding overlap between the differing goals.
- **First-Draft Itinerary** — the initial day-by-day plan the app generates from stated preferences (solo or group), before user/group adjustment.
- **Confirmation** — a record of a booked item (flight, hotel, attraction, transport) entered via typed text, screenshot/photo parsing, or forwarded email parsing.
- **Trip Tracker** — the per-trip view showing each Confirmation as booked vs. pending, plus overall trip progress.
- **Concierge** — the on-demand chat through which the AI answers logistics/backup-plan questions when asked (e.g. "will I make my connection").
- **Replanning** — the AI actively restructuring the remaining itinerary in response to a disruption (missed flight, closed venue, weather), as opposed to only answering questions about it.
- **Expense Log** — the record of shared and individual costs logged against a Group Trip.
- **Split** — the calculated per-Member share of logged shared expenses; calculation/tracking only, no payment movement.
- **Price-Shopping API** — third-party data source used to surface best-price options before booking and monitor for price drops/rebooking/refund opportunities after.
- **Flight-Status API** — third-party data source powering on-demand Concierge questions and disruption detection for flights.

## 4. Features

### 4.1 Solo Discovery

**Description:** Realizes UJ-1. A guided intake replaces a blank prompt: the app asks about vibe, budget, and preferences, then returns destination suggestions with a stated reason for each, before building a First-Draft Itinerary and surfacing flights for a chosen window.

**Functional Requirements:**

#### FR-1: Guided preference intake (solo)

A user with no destination in mind can answer a guided sequence of questions covering vibe, budget, and preferences. Realizes UJ-1.

**Consequences (testable):**

- User can complete the intake without typing free-form destination ideas.
- User can revisit/answer additional questions to refine results if initial suggestions don't land.

#### FR-2: Destination suggestion generation with rationale

The system generates a set of destination suggestions from the user's intake answers, each accompanied by a stated reason it fits their answers. Realizes UJ-1.

**Consequences (testable):**

- Every suggestion shown includes a distinct, answer-grounded reason (not a generic blurb).

#### FR-3: First-draft itinerary generation (solo)

Once a user selects a destination, the system builds a First-Draft Itinerary around it.

**Consequences (testable):**

- Itinerary is generated without additional manual input beyond destination selection and the original intake answers.

#### FR-4: Flight search for chosen travel window

A user can specify a travel window and the system searches and surfaces flight options via a Price-Shopping API.

**Consequences (testable):**

- Returned options reflect the specified window and are sourced from the Price-Shopping API, not a static/mock list.

### 4.2 Group Discovery & Alignment

**Description:** Realizes UJ-2. Members join one Shared Thread; the AI runs a Stage-Gated Q&A that will not advance until every Member answers, subject to a Nudge and Organizer Override so the process can't stall indefinitely — the exact failure mode the product exists to prevent. When preferences diverge, the AI proposes a Compromise Itinerary rather than leaving the group to negotiate from scratch.

**Functional Requirements:**

#### FR-5: Shared real-time group thread

Members of a Group Trip collaborate in one Shared Thread spanning discovery, planning, and in-trip. Realizes UJ-2.

**Consequences (testable):**

- All Members see the same thread content and history; no private AI-mediated side-channel exists per Member.

#### FR-6: Staged, gated group Q&A

The AI asks the group a question at each discovery stage and does not advance to the next stage until every Member has answered. Realizes UJ-2.

**Consequences (testable):**

- Stage does not advance while any invited Member's answer is outstanding, absent a Nudge/Override resolution (FR-7, FR-8).

#### FR-7: Non-responder nudge

The system automatically reminds a Member who has not answered at a Stage Gate after a configured window. Realizes UJ-2 edge case.

**Consequences (testable):**

- Non-responding Member receives a reminder without any other Member having to prompt them manually.

#### FR-8: Organizer override

If a Nudge goes unanswered, the trip Organizer can manually resolve the Stage Gate to unblock the group's progress. Realizes UJ-2 edge case.

**Consequences (testable):**

- Organizer can advance the stage without the missing Member's answer once the Nudge window has passed.

**Out of Scope:** automatic (non-Organizer-initiated) resolution after Nudge — MVP requires Organizer action, no silent auto-advance.

**Notes:** Nudge window is 48h; Organizer Override becomes available once that window has elapsed without a response.

#### FR-9: Compromise itinerary generation

When Members' stated preferences diverge, the system finds overlap across however many distinct preference sets exist among the group and proposes a Compromise Itinerary blending them. Realizes UJ-2.

**Consequences (testable):**

- Given divergent preference sets — two-way or N-way among the group's Members — system produces a single proposed itinerary referencing elements of each rather than requiring Members to negotiate unassisted.

#### FR-10: In-thread poll for itinerary approval

The group can approve or request adjustments to a proposed itinerary via a lightweight poll inside the Shared Thread. Realizes UJ-2.

**Consequences (testable):**

- Poll result (approve/adjust) is visible to all Members in the thread.

### 4.3 Confirmation Capture & Trip Tracker

**Description:** Realizes UJ-1, UJ-2. Low-friction entry for anything already booked — typed, screenshot/photo, or forwarded email — feeding a single per-trip Tracker of booked vs. pending items.

**Functional Requirements:**

#### FR-11: Typed confirmation entry

A user can manually type a Confirmation's details into the Trip Tracker.

**Consequences (testable):**

- User can create a complete Confirmation record (item type, dates, provider, price, booked/pending status) through typed fields alone, with no dependency on FR-12/FR-13.

#### FR-12: Screenshot/photo confirmation parsing

A user can submit a screenshot or photo of a confirmation and the system parses it into a Confirmation record without manual retyping for the common case.

**Consequences (testable):**

- Common confirmation formats (flight, hotel) are parsed into structured fields (dates, provider, price) without the user re-entering them.
- Parsed result is shown to the user for review before being marked booked (see §10 data integrity NFR).
- If parsing fails outright (illegible image, unrecognized format), the system falls back to prompting typed entry (FR-11) rather than silently discarding the submission.

#### FR-13: Forwarded email confirmation parsing

A user can forward a confirmation email and the system parses it into a Confirmation record the same way as FR-12.

**Consequences (testable):**

- Parsing is triggered only by a user-initiated forward — no standing inbox connection is created (see §5, §11 Privacy).
- If parsing fails outright (unrecognized email format, non-confirmation email), the system falls back to prompting typed entry (FR-11) rather than silently discarding the submission.

#### FR-14: Trip Tracker view

The system shows, for a given Trip, all Confirmations grouped as booked vs. pending, plus an overall trip progress indicator.

**Consequences (testable):**

- View updates when a new Confirmation is added via any of FR-11–FR-13.

### 4.4 Proactive Price Automation

**Description:** Realizes UJ-1, UJ-2. Automation for the anxieties users shouldn't have to ask about — is this the best price, and does that stay true after booking.

**Functional Requirements:**

#### FR-15: Best-price surfacing before booking

Before a user books a tracked item, the system surfaces comparable pricing via a Price-Shopping API.

**Consequences (testable):**

- User sees more than one priced option for the same item (e.g. multiple providers/fares) before marking it booked, each labeled with the timestamp it was checked (§10 Reliability).

#### FR-16: Post-booking price/rebooking/refund monitoring

After an item is marked booked, the system continues monitoring for price drops, rebooking opportunities, or refund eligibility and notifies the user.

**Consequences (testable):**

- Monitoring continues without the user re-initiating a search.

### 4.5 Mid-Trip Replanning

**Description:** Realizes UJ-1, UJ-2. When something actually breaks mid-trip, the system restructures the remaining itinerary rather than only answering questions about the disruption.

**Functional Requirements:**

#### FR-17: Disruption detection

The system identifies a disruption to a tracked Trip. Flight disruptions are auto-detected via Flight-Status API polling; venue closures and weather disruptions are user-flagged rather than auto-detected in v1.

**Consequences (testable):**

- A flight-status change (delay, cancellation) on a tracked flight surfaces to the user without them having to check manually.
- A user can manually flag a non-flight disruption (closed venue, weather) and have it recognized as a disruption input to FR-18.

#### FR-18: Active itinerary restructuring

On a detected or reported disruption, the system proposes a restructured remaining itinerary for the user/group to accept or adjust. Realizes UJ-1, UJ-2.

**Consequences (testable):**

- Output is a revised itinerary proposal, not solely a text answer describing options.

### 4.6 Group Expense Splitting

**Description:** Realizes UJ-2. Determines shared vs. individual costs so no one Member is stuck fronting everything — calculation and tracking only; no payment processing or money movement in v1 (§5).

**Functional Requirements:**

#### FR-19: Expense logging

A Member who fronts a shared or individual cost can log it against the Group Trip (amount, payer, shared vs. individual).

**Consequences (testable):**

- A logged expense appears in the Expense Log with amount, payer, and shared/individual tag, and factors into the running Split (FR-20) without a separate manual step.

#### FR-20: Running split calculation

The system calculates and displays each Member's running balance and a final per-person Split at the end of the trip.

**Consequences (testable):**

- Split reflects all logged shared expenses; individual expenses are excluded from the shared Split.

**Out of Scope:** in-app payment settlement (§5 Non-Goals).

### 4.7 On-Demand Concierge *(Should have)*

**Description:** Realizes UJ-1, UJ-2. Reachable on request, not pushed — for logistics and backup-plan questions.

**Functional Requirements:**

#### FR-21: On-demand logistics query

A user can ask the Concierge a logistics question (e.g. "will I make my connection") and receive an answer grounded in Flight-Status API data.

#### FR-22: On-demand disruption query

A user can ask the Concierge what their options are after a disruption (e.g. "my flight got cancelled") and receive a response distinct from the proactive Replanning of FR-18.

### 4.8 Peace-of-Mind Add-ons *(Should have)*

**Functional Requirements:**

#### FR-23: Weather-aware alerts

The system alerts the user and prompts a reschedule when weather threatens a planned activity.

#### FR-24: Auto-generated packing list

The system generates a packing list from the trip's itinerary, destination, and duration.

#### FR-25: Preference-fit score

The system shows a preference-fit score on booked attractions relative to the user's or group's stated preferences.

#### FR-26: Agenda feasibility/buffer check

The system flags day-by-day agenda items that are infeasible or lack adequate transition buffer.

## 5. Non-Goals (Explicit)

- Not a booking aggregator and not a booking engine — the app never books directly; every booking happens on the provider's own site, and the user/group forwards or screenshots the confirmation back in.
- No standing, passive, or always-on inbox access — confirmation entry (email, screenshot, typed) is always a discrete action the user initiates.
- No direct provider booking-status API integration in v1 — gated behind partnership agreements not available at this stage. Named in the brief's Vision as a later-growth item to revisit once such partnerships exist.
- No in-app payment settlement for group expenses — Split (FR-20) is calculation and tracking only; Members settle up outside the app.
- No native mobile app or mobile web PWA in v1 — web only, responsive (React + Tailwind). Mobile is an explicit later-growth item.
- No monetization in v1 — free, focused on proving the product works for real trips before any monetization question.
- No full voice-native concierge in v1 — Concierge is chat-based only. Named in the brief's Vision as a later-growth item to revisit as the product matures.

## 6. MVP Scope

### 6.1 In Scope

- Solo Discovery (§4.1) and Group Discovery & Alignment (§4.2), including Stage Gate, Nudge, and Organizer Override.
- Confirmation Capture & Trip Tracker across all three entry modes (§4.3).
- Proactive Price Automation, pre- and post-booking (§4.4).
- Mid-Trip Replanning (§4.5).
- Group Expense Splitting, calculation/tracking only (§4.6).

### 6.2 Out of Scope for MVP

- On-Demand Concierge (§4.7) and Peace-of-Mind Add-ons (§4.8) — Should-have; explicitly deferred to v1.1. Build v1.0 (the Must-have MVP) first, add these afterward.
- Voice assistant alongside chat; photo-parsing extended beyond confirmations to other artifacts (e.g. menus) — deferred, Could-have.
- Drag-to-reorder day view with auto-recalculating timing/conflict flags — deferred, Could-have.
- Full voice concierge, automatic inbox/email parsing, direct provider booking-status API integration — Won't this time; see §5 for rationale.

## 7. Success Metrics

*This project also carries a process-success criterion (completing the BMAD method end-to-end with a working project) — tracked separately from product metrics below since it doesn't validate specific FRs.*

**Primary**

- **SM-1**: At least one full trip (solo or group) is run start-to-finish through the app — discovery through in-trip — without reverting to spreadsheets/tabs/text threads. Validates FR-1–FR-4, FR-11–FR-14.
- **SM-2**: For a group trip, the group reaches an actual booked trip with no Stage Gate stall exceeding the 48h Nudge/Override window. Validates FR-6–FR-10, FR-19–FR-20.
- **SM-3**: When a tracked trip experiences a real disruption, the app produces a restructured itinerary the user/group can act on, rather than the trip reverting to manual re-planning outside the app. Validates FR-17–FR-18.

**Secondary**

- **SM-4**: Confirmation parsing accuracy — proportion of screenshot/email confirmations parsed correctly without manual user correction. Validates FR-12–FR-13.
- **SM-5**: Self-reported trust — user no longer feels the need to double-check providers manually after seeing app-surfaced price/preference matches. Validates FR-2, FR-9, FR-15–FR-16.

**Counter-metrics (do not optimize)**

- **SM-C1**: Organizer Override usage rate should stay low. A high override rate signals the Compromise Itinerary (FR-9) isn't actually resolving misalignment, not that the override mechanism is succeeding. Counterbalances SM-2.
- **SM-C2**: Suggestion/itinerary generation speed should not be optimized at the expense of match quality — a fast but poorly-matched suggestion increases manual double-checking, the opposite of SM-5's intent. Counterbalances SM-1, SM-5.

## 8. Open Questions

1. Organizer Override UX — does the Organizer confirm/edit the group's partial answers, or pick an outcome unilaterally? Timing (48h) is confirmed; the interaction itself is not yet specced.
2. Which Price-Shopping and Flight-Status API vendors will be integrated, and what are their cost/rate-limit implications? Candidate for `addendum.md` once vendor research happens.
3. `[NOTE FOR PM]` Carry forward to the architecture step: per the brief and §1's Identity guardrail, differentiation is product integration and trust, not proprietary technology — architecture should favor straightforward data integration over investing in a proprietary matching/recommendation model.

## 9. Assumptions Index

- `[ASSUMPTION]` §2.3 — UJ-1/UJ-2 persona names (Maya; Jordan, Priya, Marcus, Elena) are placeholders for narrative clarity, not confirmed real names.

## 10. Cross-Cutting NFRs

- **Reliability:** price and flight-status data surfaced to the user must be clearly timestamped ("checked at HH:MM") since third-party APIs can lag; if a provider API is unavailable, the system shows a clear "unable to refresh" state rather than presenting stale data as current.
- **Performance:** Shared Thread interactions (messages, polls, Stage Gate advances) should feel real-time — target under 2 seconds end-to-end — since the product is replacing a live group chat; lag reads as a regression, not a rounding error.
- **Data integrity:** parsed Confirmations (screenshot/email, FR-12–FR-13) are shown to the user for review before being marked booked in the Tracker — no silent auto-confirmation of a possibly-misparsed record.

## 11. Constraints and Guardrails

**Safety**

- No automatic booking, rebooking, or cancellation action is ever taken on the user's behalf — the AI proposes (suggestions, Compromise Itineraries, Replanning) and a human always executes the actual booking or change.

**Privacy**

- Confirmation ingestion (screenshot, forwarded email) is always a discrete, user-initiated action per FR-12/FR-13 — no standing OAuth or background inbox scanning exists anywhere in the product (§5).
- Shared Thread visibility is limited to invited Trip Members; no AI-mediated private side-channel to individual Members exists.
- **Retention policy:** source screenshots and forwarded confirmation emails are retained for the trip's duration plus 30 days after trip end, then automatically deleted. Parsed structured Confirmation data (dates, provider, price) persists as trip history until the user deletes the trip. A user can request deletion of source material at any time.

**Cost**

- Primary variable cost drivers are LLM calls (discovery Q&A, Compromise Itinerary generation, Replanning, parsing) and third-party Price-Shopping/Flight-Status API calls. `[NOTE FOR PM]` No budget ceiling defined yet given hobby/friend-group-scale usage; revisit if usage grows beyond initial testing.

## 12. Information Architecture

Top-level surfaces implied by the two journeys — first pass only; detailed navigation belongs to a UX spec (`bmad-ux`):

- Trip entry/creation (solo vs. group entry point selector)
- Solo Discovery Q&A flow
- Shared Trip Thread (group discovery, ongoing collaboration, in-trip)
- Itinerary view (First-Draft → adjusted)
- Trip Tracker (booked vs. pending, overall progress)
- Expense Log / Split view (group only)
- On-Demand Concierge chat *(Should-have)*

## 13. Platform

Web only, responsive (React + Tailwind) for v1. No native or mobile-web-PWA work in v1; mobile is an explicit later-growth item per the brief's vision, revisited once the core loop is proven.

## 14. Monetization

None in v1. The build is free and focused on proving the product works for real trips (solo and group) before any monetization question is addressed.
