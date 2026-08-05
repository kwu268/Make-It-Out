# Addendum: Centralized AI-Powered Travel Planning App

Supplementary detail from the brief conversation that informs downstream work (PRD, architecture) but doesn't belong in the brief itself.

## Booking-data integration: three categories, not one

"API integration" for booking/travel data collapses three genuinely different things, with different feasibility profiles:

1. **Price-shopping APIs** (Amadeus, Skyscanner, Google Flights, hotel aggregators) — commercially available today. Powers the Must-tier proactive price surfacing and monitoring. Not a scope risk.
2. **Flight-status APIs** (FlightAware-type) — publicly available, low cost. Powers the on-demand concierge use case ("will I make my connection"). Not a scope risk.
3. **Direct provider booking-status retrieval** (pulling PNR/reservation status straight from the airline or hotel's own system) — typically gated behind partnership agreements or provider-granted OAuth — not something an independent or early-stage build can access by default. This is why the brief scopes confirmation tracking around user-supplied input (typed, screenshot, forwarded email) rather than automatic retrieval, and defers direct provider integration to a later, partnership-contingent phase (see Vision in the brief).

## Confirmation entry: why "forward an email" is in scope but "inbox access" is not

Two designs, both described as "email parsing," have very different privacy and build profiles:

- **Forward-to-parse** (in scope, Must): the user manually forwards one specific confirmation email. Single artifact, single user-initiated action — same trust model as the screenshot/photo entry method already in scope. No standing access to the account.
- **Full inbox OAuth scanning** (out of scope): the app requests standing read access to the entire mailbox and scans it in the background for relevant messages. Beyond the privacy exposure of always-on access to someone's full inbox, major providers (e.g., Gmail) require apps requesting this class of scope to pass a formal third-party security assessment (Google's CASA review) before they'll allow it in production — a compliance and engineering burden disproportionate to this project's current stage. If the product later justifies it, this can be revisited as its own initiative, not folded quietly into MVP scope.
