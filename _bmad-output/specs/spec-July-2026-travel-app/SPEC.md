---
id: SPEC-July-2026-travel-app
companions:
  - ../../planning-artifacts/architecture/architecture-July-2026-travel-app-2026-07-10/ARCHITECTURE-SPINE.md
  - ../../planning-artifacts/prds/prd-July-2026-travel-app-2026-07-09/prd.md
  - ../../planning-artifacts/ux-designs/ux-July-2026-travel-app-2026-07-09/DESIGN.md
  - ../../planning-artifacts/ux-designs/ux-July-2026-travel-app-2026-07-09/EXPERIENCE.md
sources: []
---

> **Canonical contract.** This SPEC and the files in `companions:` are the complete, preservation-validated contract for what to build, test, and validate. The four companions are adopted, not duplicated — each still holds load-bearing line-item detail (FR consequences, glossary, user journeys, the 12 architecture decisions AD-1–AD-12, design tokens, component/state patterns) too extensive to fold into this kernel without violating lean prose. Consult them directly; this kernel is the map, not a paraphrase.

# TripCommand v1 — AI-Powered Trip Planning App

## Why

Solo travelers plan by cross-checking five browser tabs with no single source they trust completely; friend groups plan in a group chat where preferences diverge, no one wants to be the "bad guy" forcing a decision or the one fronting the money, and the trip often dies in talk instead of getting booked. TripCommand is a vision to realize: a proactive AI command center — not a booking engine, not a blank-prompt AI chat — that centralizes flights, accommodations, attractions, and transport into one tracked view, turns stated preferences into a first-draft itinerary, participates directly in a shared group thread (gated Q&A, compromise itineraries, in-thread polls) rather than DMing members individually, and actively restructures plans when something breaks mid-trip. Users still book on the provider's own site; the app's job is everything around that booking — tracking it, trusting it, adjusting it. This is a solo-built, friend-group-scale product (moderate rigor, not enterprise), so every downstream decision should favor straightforward data integration and product trust over proprietary technology or premature scale investment.

## Capabilities

- **CAP-1 — Solo Discovery**
  - **intent:** A solo user with no destination in mind can complete a guided vibe/budget/preference intake, receive destination suggestions each with a distinct grounded reason, get a First-Draft Itinerary once they pick one, and see flight options for a stated travel window.
  - **success:** User finishes intake with no free-text destination entry required; sees suggestions each carrying a distinct answer-grounded reason; obtains a First-Draft Itinerary from destination selection alone; sees Price-Shopping-API flight options timestamped "checked at HH:MM" for the given window.
  - Binds FR-1–FR-4. Governed by AD-1, AD-7 (architecture spine).

- **CAP-2 — Group Discovery & Stage Gate**
  - **intent:** Members of a Group Trip collaborate in one Shared Thread where the AI runs a Stage-Gated Q&A that only advances once every Member answers, subject to a 48h Nudge then Organizer Override, and proposes a Compromise Itinerary when preferences diverge, approved via an in-thread poll.
  - **success:** No stage advances while any invited Member's answer is outstanding, absent Nudge/Override; a non-responder is auto-nudged after the configured window and the Organizer can override after 48h with a transparent system message visible to the whole thread; divergent preferences (two-way or N-way) produce one Compromise Itinerary the group approves/adjusts via a poll visible to all Members.
  - Binds FR-5–FR-10. Governed by AD-3, AD-4, AD-5, AD-9.

- **CAP-3 — Confirmation Capture & Trip Tracker**
  - **intent:** A user can create a Confirmation record via typed entry, screenshot/photo parsing, or forwarded-email parsing, review parsed results before they're marked booked, and see all Confirmations for a Trip grouped booked vs. pending with overall progress.
  - **success:** A Confirmation can be created through typed fields alone; a screenshot/email submission parses into structured fields shown for review before "booked," or on parse failure falls back to typed entry rather than being silently discarded; the Tracker view updates when any entry mode adds a Confirmation.
  - Binds FR-11–FR-14. Governed by AD-3, AD-6, AD-8, AD-11.

- **CAP-4 — Proactive Price Automation**
  - **intent:** Before a tracked item is booked, the system surfaces more than one priced, timestamped option via the Price-Shopping API; after booking, it keeps monitoring for price drops, rebooking, or refund opportunities without the user re-initiating a search.
  - **success:** Pre-booking, the user sees more than one timestamped priced option for the same item before marking it booked; post-booking, monitoring continues unattended and a price-drop/rebooking/refund event notifies the user.
  - Binds FR-15–FR-16. Governed by AD-2, AD-9.

- **CAP-5 — Mid-Trip Replanning**
  - **intent:** The system detects a disruption — auto-detected via Flight-Status API polling for flights, user-flagged for venue/weather — and proposes a restructured remaining itinerary for the user/group to accept or adjust.
  - **success:** A flight delay/cancellation on a tracked flight surfaces without manual checking; a user-flagged non-flight disruption is recognized as a disruption input; every detected/flagged disruption yields a revised itinerary proposal, not only a text answer describing options.
  - Binds FR-17–FR-18. Governed by AD-2, AD-3, AD-7, AD-9, AD-10, AD-12.

- **CAP-6 — Group Expense Splitting**
  - **intent:** A Member who fronts a shared or individual cost can log it against the Group Trip, and the system calculates and displays each Member's running balance and a final per-person Split — calculation/tracking only, no payment movement.
  - **success:** A logged expense appears in the Expense Log with amount/payer/shared-or-individual tag and immediately factors into the running Split; individual expenses are excluded from the shared Split.
  - Binds FR-19–FR-20. Governed by AD-4.

- **CAP-7 — Notifications** *(cross-cutting)*
  - **intent:** Nudges, price-drop/rebooking/refund alerts, and disruption alerts each reach the affected Member(s) through both an in-app notification and email, on one uniform immediate-send policy.
  - **success:** Every Nudge, price alert, and disruption alert produces both an in-app Notifications-inbox row and a synchronous email to each affected Member, with no per-kind or per-member timing variance in v1.
  - Binds Nudge (FR-7), price alerts (FR-16), disruption alerts (FR-17/18). Governed by AD-9.

## Constraints

- No automatic booking, rebooking, or cancellation action is ever taken on the user's behalf — the AI proposes, a human always executes.
- No standing, passive, or OAuth inbox access anywhere — confirmation ingestion (screenshot, forwarded email, typed) is always a discrete user-initiated action (AD-11).
- Price/flight-status data shown to the user must be timestamped ("checked at HH:MM"); an unavailable provider shows an explicit "unable to refresh" state, never stale data presented as current (AD-2).
- Shared Thread interactions (messages, polls, Stage Gate advances) target under 2 seconds end-to-end (AD-5).
- Parsed Confirmations are shown to the user for review before being marked booked — no silent auto-confirmation of a possibly-misparsed record (AD-8).
- Source screenshots and forwarded confirmation emails are retained for trip duration + 30 days, then auto-deleted via one shared deletion path; a user can request deletion at any time (AD-6).
- Authorization is RLS-only for all user-facing code; the `service_role` key is used only inside scheduled jobs (flight-status poll, price poll, nudge sweep, retention sweep), never in app-request-serving code (AD-4).
- Domain logic never imports a vendor SDK directly — `lib/domain` depends only on `lib/ports` interfaces; vendor SDKs live only in `lib/adapters` (AD-1).
- No proprietary matching/recommendation model — destination suggestions, Compromise Itinerary, and any future preference-fit scoring are LLM-prompted, never a separately trained ranking/embedding model (AD-7).
- StageGate, Confirmation-review, and Disruption status are append-only event logs; current status is always derived by querying the event table, never a denormalized status column (AD-3).
- Web only, responsive (React + Tailwind) for v1 — no native app or mobile-web PWA.
- Price-Shopping and Flight-Status vendors are intentionally unpicked — port interfaces (discriminated-result contract, AD-1/AD-2) are fixed now, the concrete vendor is chosen later without touching domain code. **Do not invent or name a specific vendor in downstream epics/stories.**

## Non-goals

- Not a booking aggregator or booking engine — the app never books directly; every booking happens on the provider's own site, and the user/group forwards or screenshots the confirmation back in.
- No direct provider booking-status API integration in v1 — gated behind partnership agreements not available at this stage.
- No in-app payment settlement for group expenses — Split is calculation and tracking only; Members settle up outside the app.
- No native mobile app or mobile-web PWA in v1.
- No monetization in v1.
- No full voice-native concierge in v1 — Concierge is chat-based only.
- On-Demand Concierge (FR-21–FR-22) and Peace-of-Mind Add-ons (FR-23–FR-26) — Should/Could-have, explicitly deferred to v1.1; not among this spec's 7 capabilities.
- Drag-to-reorder day view with auto-recalculating timing/conflict flags; photo-parsing extended beyond confirmations to other artifacts; voice assistant alongside chat — deferred, Could-have.
- Concrete Price-Shopping/Flight-Status vendor selection — deferred; the port/adapter shape is fixed, the vendor is not.

## Success signal

At least one full trip (solo or group) runs start-to-finish through the app — discovery through in-trip — without the user/group reverting to spreadsheets, browser tabs, or a text thread. For a group trip, no Stage Gate stall exceeds the 48h Nudge/Override window before the group reaches an actual booked trip. When a tracked trip experiences a real disruption, the app produces a restructured itinerary the user/group can act on rather than the trip reverting to manual re-planning outside the app.

## Assumptions

- Product name "TripCommand" is inferred from the demo mockups' consistent URL convention (`app.tripcommand.co`), not confirmed — the PRD's working title is still marked "confirm."
- Money is USD-only cents for v1 — an architecture-layer assumption, not explicitly decided with the user; multi-currency is out of scope until raised.

## Open Questions

- Which Price-Shopping and Flight-Status API vendors will be integrated, and what are the cost/rate-limit implications? Port interfaces are fixed; vendor choice is open.
- Organizer Override UX — does the Organizer confirm/edit the group's partial answers, or pick an outcome unilaterally? Timing (48h) is confirmed; the interaction itself is not yet specced.
- Responsive breakpoints and 200%-zoom/reflow behavior are undecided — no breakpoint values exist yet in the UX design.
