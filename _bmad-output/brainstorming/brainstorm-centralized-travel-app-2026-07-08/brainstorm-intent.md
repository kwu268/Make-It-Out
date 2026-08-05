# Brainstorm Intent — Centralized AI-Powered Travel Planning App

## 1. Product Concept
A trusted, proactive command center (React + Tailwind web app) that centralizes vacation planning — flights, accommodations, attractions, transport — builds a trip from user preferences, and provides an AI travel-agent concierge throughout the trip. It is not a booking aggregator; it is the single source of truth that absorbs both individual travel-logistics anxiety and group decision/payment friction.

## 2. Core Problem / Why Now
Individual anxiety comes from four unmet needs: comparing prices across providers, sanity-checking timing/logistics, having no backup plan when something goes wrong, and uncertainty over whether bookings actually went through. The underlying job-to-be-done is "give me one source of truth I trust completely" so the user never has to double-check five providers themselves.

Group trips have a distinct failure mode: differing preferences force someone to be the "bad guy" making compromises, planning gets scattered across spreadsheets, tabs, and text threads, and — most critically — trips die not from lack of desire but from (a) difficulty getting everyone aligned/present to actually book, and (b) payment tension when one person has to front money for the group. Friends talk about a trip endlessly, but execution is slow and unoptimized — a talk-vs-action gap.

Why now: travelers already default to generic AI tools (e.g. ChatGPT) for trip planning, proving demand for AI-assisted planning — but generic AI starts from a blank prompt with no knowledge of the user's actual bookings, preferences, or context. A purpose-built concierge wins by having that context built in.

## 3. Target User Moments / Jobs-to-Be-Done
- **Price anxiety**: AI proactively surfaces the best price matching my preferences without being asked, and keeps monitoring after booking to flag price drops or rebooking/refund opportunities.
- **Confirmation uncertainty**: I can see, in one place, which bookings are confirmed vs. pending for this trip.
- **No destination in mind**: I input vibe/budget/other preferences and the app suggests or generates a vacation.
- **Group misalignment**: each friend submits their own preferences and the app surfaces a consensus/compromise itinerary, so no one person has to decide the compromises alone.
- **Scattered group coordination**: instead of spreadsheets + side text threads, the group plans together in one shared, real-time thread spanning discovery, planning, and in-trip stages — with the AI contributing directly (e.g. lightweight in-thread polls) rather than DMing people individually.
- **Payment friction**: the app determines which costs are shared vs. individual (e.g., one person fronts a rental/insurance cost that gets split among the group) so no single person is stuck fronting everything.
- **On-demand reassurance**: I can ask the agent "will I make my connection?" or "my flight got cancelled, what are my options?" whenever I need it, without it being pushed on me unprompted.
- **Something goes wrong mid-trip**: the AI actively restructures the remaining itinerary (missed flight, closed venue, weather) rather than only answering questions.
- **Unspoken worries**: best price, whether booked attractions are actually worth it, weather disrupting plans, forgetting something while packing, and whether the crafted agenda is actually feasible day-to-day.

## 4. Final MVP Scope (MoSCoW)

**Must**
- Unified tracking/centralization: one place replacing the spreadsheet + tab-hopping + text-thread combo, with a dedicated per-trip confirmation tracker for booked/pending items and an overall trip progress view with per-booking status.
- Destination discovery: solo mode (vibe/budget/preference input → generated suggestions) and group mode (each member's preferences → consensus/compromise itinerary).
- Group collaboration across the full lifecycle (discovery → planning → in-trip) in a single shared thread — not private per-person DMs — with the AI participating directly (e.g., lightweight in-thread polls) and producing a first-draft itinerary the group only needs to approve/adjust.
- Proactive AI automation: surfaces best-price matches before booking and continues monitoring afterward for price drops, rebooking, or refund opportunities.
- Mid-trip AI replanning: actively restructures the remaining itinerary when something goes wrong (missed flight, closed venue, weather), not just Q&A.
- Group payment/expense-splitting: determines which costs are shared vs. individual (e.g., one person fronts a cost that gets split among the group) to remove the "one person pays for everything" friction.

**Should**
- On-demand chat concierge for timing/logistics/backup-plan questions (e.g., "will I make my connection," "flight cancelled, what are my options") — reachable when the user asks, not pushed automatically.
- Confidence/peace-of-mind features: weather-aware proactive alerts/rescheduling prompts, auto-generated packing list from destination + weather + activities, a preference-fit score on booked attractions, and a feasibility/buffer check across the day-by-day agenda.

**Could**
- Multimodal concierge: unified chat + voice assistant, plus ability to snap a photo of a boarding pass/confirmation/menu for the agent to parse and act on directly.
- Drag-to-reorder day view (Uber-style live tracking + Amazon-style status timeline + Trello-style drag-and-drop) that auto-recalculates downstream timing and flags conflicts (insufficient travel time, venue closed at new time) when the user reorders.

**Won't (this time)**
- Full voice concierge.
- Automatic inbox/email parsing to auto-detect and populate confirmations.

## 5. Key Differentiators / Positioning
- **Not a booking aggregator** — a trusted, proactive command center that owns both sides of why trips fail: individual logistics anxiety (price, timing, backup plans, confirmation certainty) and group friction (decision paralysis, payment fronting).
- **Not generic AI** — beats tools like ChatGPT by actually knowing the user's real bookings, preferences, and trip context instead of starting from a blank prompt.
- **Group planning as a first-class, full-lifecycle experience**, not a bolt-on feature — collaboration spans discovery through in-trip, in one transparent shared thread (no private AI-mediated DMs).
- **Broader than any single mechanic** — value must read as an all-in-one, proactive travel command center; avoid letting the identity collapse into one gimmick (e.g., emoji-reaction polls).
