# PRD Quality Review — Centralized AI-Powered Travel Planning App

## Overall verdict

This PRD holds up well on thesis, honesty, and traceability: it has a genuine two-part thesis (individual trust vs. group talk-to-action), scope decisions are surfaced rather than assumed, and the Glossary/FR-ID scaffolding is clean enough for UX and architecture to source-extract from directly. The two real risks are downstream-facing rather than cosmetic: about a third of FRs — including four MVP Must-haves (FR-11, FR-15, FR-17, FR-19) — have no testable consequence, and the Success Metrics never validate Mid-Trip Replanning even though the Vision names it as one of the product's two defining differentiators. Neither is a rewrite-level problem, but both are exactly the kind of gap that surfaces as ambiguity once epics/stories are drafted.

## Decision-readiness — strong

Trade-offs are named with what was given up, not just what was chosen: §5 Non-Goals states plainly that the app "never books directly," that expense splitting is "calculation and tracking only," and that mobile is deferred "per the brief's vision." FR-8's Notes ("Nudge window is 48h; Organizer Override becomes available once that window has elapsed") state a real decision rather than burying it as a consideration. The two Open Questions in §8 are genuinely open — Q1 (Organizer Override UX: confirm/edit vs. unilateral pick) has no answer smuggled into the next sentence, and Q2 (API vendor selection) is honestly deferred to a future addendum. The single `[NOTE FOR PM]` (§11, Cost) sits at a real unresolved tension — no budget ceiling despite LLM/API calls being the primary variable cost — rather than at a safe checkpoint.

No findings.

## Substance over theater — strong

Both personas (Maya in UJ-1; Jordan/Priya/Marcus/Elena in UJ-2) each drive a distinct FR grouping (UJ-1 → FR-1–FR-4; UJ-2 → FR-5–FR-10, FR-19–FR-20) — not persona theater. There is no standalone "Differentiation" or "Innovation" section written to satisfy a template; the differentiation claims in §1 Vision ("closes two gaps most tools treat as separate") are cashed out into specific mechanics (AI in a Shared Thread rather than DMs, active Replanning rather than Q&A) rather than asserted abstractly. The Cross-Cutting NFRs (§10) avoid boilerplate: "Reliability" specifies a timestamp behavior and an explicit "unable to refresh" state instead of "must be reliable," and "Data integrity" specifies exactly where human review sits (§4.3, FR-12/13) rather than saying "system must be robust."

No findings.

## Strategic coherence — adequate

The thesis is stated plainly (§1: the individual's "one source of truth" gap and the group's "talk-vs-action gap"), and MVP prioritization follows it — Should-have items (Concierge §4.7, Peace-of-Mind Add-ons §4.8) are deferred to v1.1 even though some (e.g., FR-24 packing list) are likely easier to build than what's kept in Must-have. Success Metrics mostly validate the thesis rather than measuring activity (SM-1 is an outcome — a full trip run without reverting to spreadsheets — not a usage count).

### Findings
- **high** Success Metrics never validate Mid-Trip Replanning (§7 vs §4.5) — SM-1 validates FR-1–FR-4, FR-11–FR-14; SM-2 validates FR-6–FR-10, FR-19–FR-20; SM-3 validates FR-12–FR-13; SM-4 validates FR-2, FR-9, FR-15–FR-16. FR-17 (Disruption detection) and FR-18 (Active itinerary restructuring) are covered by no SM at all, despite §1 Vision naming active mid-trip restructuring as one of the two behaviors that "closes gaps most tools treat as separate," and §6.1 listing Mid-Trip Replanning as MVP Must-have. A thesis-validating metrics set that skips one of the two stated differentiators is a real gap, not a rounding error. *Fix:* add an SM (or extend SM-2) that measures whether a disrupted trip actually gets a restructured itinerary rather than reverting to the group re-planning manually.

## Done-ness clarity — thin

Most FRs carry a `**Consequences (testable):**` block (FR-1–FR-10, FR-12–FR-14, FR-16, FR-18, FR-20), and those are genuinely testable — e.g. FR-2's "Every suggestion shown includes a distinct, answer-grounded reason (not a generic blurb)" is a real bar, not an adjective. But the pattern is inconsistent, and the gaps land on MVP-critical FRs.

### Findings
- **high** Four MVP Must-have FRs have no testable consequence at all: FR-11 (Typed confirmation entry, §4.3), FR-15 (Best-price surfacing before booking, §4.4), FR-17 (Disruption detection, §4.5), FR-19 (Expense logging, §4.6) are each a single description sentence with no `Consequences` block. FR-15 in particular has no bound on what "comparable pricing" means (how many options, what freshness) and FR-17 has no explicit acceptance condition for "identifies a disruption" beyond the inline note that flight disruptions are polled and venue/weather are user-flagged. *Fix:* add a Consequences bullet to each, even one sentence, so an engineer has a verifiable condition to build against.
- **medium** All six Should-have FRs (FR-21–FR-26, §4.7–§4.8) lack Consequences blocks — lower severity since deferred to v1.1, but FR-25's "preference-fit score" in particular has no defined scale or computation basis, which will need resolving before that FR is buildable. *Fix:* defer the fix alongside the feature, but flag in the v1.1 kickoff that these need Consequences before dev.
- **low** §10 Performance NFR — "Shared Thread interactions... should feel real-time" — is a bound-free adjective ("feel"). The surrounding sentence gives useful framing (compared to a live group chat) but no measurable threshold (e.g. target latency). *Fix:* add a rough numeric target (even "sub-second" or "under 2s") so it's falsifiable.

## Scope honesty — adequate

§5 Non-Goals does real work — seven explicit, reasoned exclusions (no booking engine, no standing inbox access, no payment settlement, no mobile, no monetization, no full voice) — and §6.2 labels every deferred item with a priority tag (Should-have / Could-have / Won't) rather than silently dropping it. The one `[ASSUMPTION]` (§9, persona names) is correctly indexed. But a few real ambiguities that a user didn't confirm are presented as settled rather than tagged, and a couple of realistic failure paths go unaddressed anywhere in the document.

### Findings
- **medium** FR-9 (Compromise Itinerary generation, §4.2) is scoped to "two divergent preference sets" and its Consequence explicitly says "given two divergent preference sets" — but UJ-2's own group is four people, and real friend groups of 4+ are unlikely to reliably split into exactly two camps. What the system does with three- or four-way divergence is not addressed as an FR, a Non-Goal, or an Open Question — it's silently out of frame. *Fix:* either extend FR-9's Consequence to state the N-way behavior, or add an explicit `[NON-GOAL for MVP]` limiting Compromise Itinerary to two-faction divergence.
- **medium** FR-12/FR-13 (screenshot and forwarded-email confirmation parsing, §4.3) specify the success path (structured fields extracted, shown for review before booking) but not the failure path — what happens when parsing fails outright (illegible screenshot, non-confirmation email). Not covered by an FR, Non-Goal, or Open Question. *Fix:* add a Consequence or Non-Goal for the parse-failure case (e.g., falls back to manual typed entry, FR-11).
- **low** Two specific numeric parameters are stated as settled fact without an `[ASSUMPTION]` or `[NOTE FOR PM]` tag: the 48h Nudge window (FR-8 Notes, §4.2) and the 30-day post-trip retention period (§11 Privacy). Both read as PM-chosen values rather than user-confirmed ones, and neither is tagged the way the rubric's inference-tracking convention would expect. Given the low stakes, this is a minor gap, not a blocker. *Fix:* tag both as `[ASSUMPTION]` (or confirm them with the user and drop the concern).

## Downstream usability — strong

The Glossary (§3) is used consistently — "Stage Gate," "Nudge," "Organizer Override," "Compromise Itinerary," and "Confirmation" all appear with identical capitalization and meaning everywhere they're used in Features, UJs, and NFRs. FR IDs run FR-1 through FR-26 with no gaps or duplicates; UJ-1/UJ-2 and SM-1–SM-4/SM-C1–SM-C2 are likewise contiguous. Cross-references resolve: UJ-1 claims "Realizes FR-1–FR-4" and §4.1 does contain exactly FR-1–FR-4; UJ-2 claims "Realizes FR-5–FR-10, FR-19–FR-20" and both ranges check out. Both UJs have named protagonists carrying context inline (Maya, 25, budget saved but no destination; Jordan/Priya/Marcus/Elena, annual travelers) rather than floating unnamed journeys.

No findings (see Mechanical notes for a minor inline-citation inconsistency).

## Shape fit — strong

This is a consumer product with meaningful multi-user UX (group discovery, shared thread, expense splitting), so UJs with named protagonists are correctly load-bearing here — and the PRD uses exactly two, each tied to a distinct FR cluster, rather than either an under-formalized pure capability list or an over-formalized persona set. Given the stated stakes ("internal tool, real users" — a solo-built app for real friend groups, not an enterprise launch), the PRD correctly omits SLAs, compliance matrices, and sign-off chains while still carrying product-specific NFRs (§10) and a real retention policy (§11) — rigor calibrated to the actual product, not stripped down to hobby-grade or inflated to enterprise-grade.

No findings.

## Mechanical notes

- **Assumptions Index roundtrip is broken.** §9 indexes `[ASSUMPTION] §2.3 — UJ-1/UJ-2 persona names...` but §2.3 itself contains no inline `[ASSUMPTION]` marker next to Maya or Jordan/Priya/Marcus/Elena — the tag exists only in the index, not inline. Minor since the index entry is still findable, but breaks the stated inline-tag convention.
- **Inconsistent inline "Realizes UJ-X" citation.** Some FRs restate "Realizes UJ-X" inline (FR-1, FR-2, FR-6–FR-10, FR-18), others rely solely on the section-level "Realizes UJ-X" statement in the Feature description (FR-3, FR-4, FR-11, FR-14–FR-16, FR-19, FR-20). Traceability still resolves either way (via the section heading or the UJ's own FR-range), so this doesn't break anything, but it's an avoidable inconsistency if another editor extends the FR list later.
- **Minor glossary casing drift.** Glossary (§3) defines "Trip Tracker" (capitalized, two words); FR-14's own title reads "Per-trip tracker view" (lowercase). Cosmetic only.
- **ID continuity is otherwise clean.** FR-1–FR-26 contiguous with no gaps or duplicates; UJ-1/UJ-2 and SM-1–SM-4/SM-C1–SM-C2 likewise. No other broken cross-references found.
