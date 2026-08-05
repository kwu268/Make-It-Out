---
title: Brief-vs-PRD Reconciliation
source_brief: _bmad-output/planning-artifacts/briefs/brief-July-2026-travel-app-2026-07-08/brief.md
target_prd: _bmad-output/planning-artifacts/prds/prd-July-2026-travel-app-2026-07-09/prd.md
generated: 2026-07-09
---

# Reconciliation: PRD vs Brief

Method: read both documents in full; checked every brief section (Executive Summary, Problem, Solution, What Makes This Different, Who This Serves, Success Criteria, Scope Must/Should/Could/Won't, Vision) against the PRD's corresponding structures (§1 Vision, §2 Target User, §4 FRs, §5 Non-Goals, §6 MVP Scope, §7 Success Metrics, §13 Platform, §14 Monetization).

**Scope-mapping check (positive finding, not a gap):** every concrete Must/Should/Could/Won't line item in the brief maps to an explicit FR, Non-Goal, or MVP Scope line in the PRD. No orphaned scope items found. The gaps below are about dropped *nuance/intent*, not dropped *scope items*.

## Gaps

### 1. The "Honest caveat" / scope-collapse risk has no home in the PRD — REAL GAP
The brief names this explicitly and calls it "the risk worth naming": *"none of this is a technical moat... it would be easy for this to read as 'the app with the group polls' or 'the app with the packing list' instead of an all-in-one command center. The identity has to stay broader than any single mechanic."* This is a first-class strategic concern in the brief, not a throwaway line.

The PRD has no equivalent. It has an Open Questions section (§8) and a Constraints and Guardrails section (§11, covering Safety/Privacy/Cost) — either would be a natural home — but neither mentions scope-collapse, identity dilution, or the "not a technical moat" framing. Once content is FR-shaped and grouped into features (§4.1–§4.8), the risk becomes structurally invisible: each feature reads as its own bolted-on mechanic (polls, packing list, preference-fit score...) with nothing anywhere warning downstream readers (UX, epics/stories) not to let any single feature become the product's public identity.

**Verdict: real gap worth fixing.** This is exactly the kind of intent that FR-structuring silently drops, and it has direct downstream consequences (naming, marketing copy, UX framing, which epic gets foregrounded). Recommend adding a short guardrail line to §11 or a flagged item in §8.

### 2. Asymmetric treatment of the brief's two "deeper automation" growth items — LIKELY OVERSIGHT
The brief's Vision section names two forward-looking growth fronts together: mobile, and "deeper automation... a true voice-native concierge, direct provider integrations for automatic booking-status sync — [that] become viable through partnerships and further build-out."

The PRD carries mobile forward with an explicit forward-pointing annotation in two places: §5 Non-Goals ("Mobile is an explicit later-growth item") and §13 Platform ("Mobile is an explicit later-growth item per the brief's vision, revisited once the core loop is proven"). But the other two items from the *same brief sentence* — full voice concierge and direct provider booking-status API integration — are stated as flat Non-Goals in §5 with only a present-tense justification ("gated behind partnership agreements not available at this stage" / "Concierge is chat-based only") and no equivalent "this is the brief's named future-growth path, revisit via partnership" framing.

**Verdict: real but minor gap.** Not a contradiction — the underlying scope decision (excluded from v1) is consistent with the brief. But the differential treatment (mobile gets its future explicitly flagged; voice/provider-integration don't) looks like an inconsistency rather than a deliberate choice, and it matters because a reader of §5 alone would reasonably conclude voice/provider-integration are just "not going to happen" rather than "deferred, revisit if a partnership emerges" — which is what the brief actually says. Easy fix: mirror the mobile annotation onto those two Non-Goal lines.

### 3. Brief's "broadly accessible" framing of the target audience is thin in the PRD — MINOR GAP
The brief's "Who This Serves" section states directly: *"This is meant to be broadly accessible — no assumption of frequent-flyer experience or a particular budget tier. First-time trip planners and seasoned travelers should both find the same value."*

The PRD's §2 Target User section covers JTBD (§2.1) and Non-Users (§2.2) but has no equivalent accessibility/audience-breadth statement. This isn't contradicted anywhere, it's just absent — a reader of the PRD alone wouldn't know the product is explicitly meant to work equally for a novice and a seasoned traveler, which has real implications for UX tone (e.g., FR-1 guided intake shouldn't assume travel-jargon literacy).

**Verdict: minor gap, judgment call.** Arguably this is positioning content the PRD's §0 already defers to the brief for ("does not restate... see that document for problem framing, competitive positioning"). But target-user breadth is usually core §2 content in a PRD, not just brief-level positioning, so it's a defensible one to backfill — low cost, and directly useful to whoever writes the UX spec.

### 4. Brief's informal timeline target ("within a month or so") is absent from the PRD — ACCEPTABLE OMISSION
The brief's Success Criteria section states a soft target: *"informal target of within a month or so — no hard external deadline, but a real target rather than open-ended."* The PRD has no timeline/schedule section anywhere (checked §7 Success Metrics and the whole document — no date or duration target appears).

**Verdict: acceptable omission for PRD altitude.** A one-month build target is a project-management/scheduling detail, not a product requirement — it doesn't belong in FRs, Non-Goals, or Success Metrics, and it's reasonably left to sprint planning (`bmad-sprint-planning`) rather than the PRD. Flagging only so it isn't lost entirely — if it's meant to constrain scope trade-offs (e.g., justifying the Must/Should split), it might deserve one line in §0 or §8, but its absence is not a defect.

### 5. The brief's explicit "not a technical moat" strategic framing doesn't surface anywhere — ACCEPTABLE OMISSION (related to #1, called out separately)
Beyond the scope-collapse risk itself (#1), the brief also makes a distinct claim: differentiation is "product integration and trust, not proprietary technology." This has downstream relevance for architecture (e.g., don't over-invest in building a proprietary matching model when the value is data integration) but is arguably an architecture-stage concern rather than a PRD-stage one.

**Verdict: acceptable omission for PRD altitude, but worth carrying into the architecture step.** No PRD change needed; noting it here so it isn't lost between brief and architecture handoff.

## Not flagged as gaps (checked and found consistent)

- Emotional/qualitative register (anxiety, "bad guy," trust) — PRD §1 Vision and §2.1 JTBD directly preserve key phrases ("bad guy," "trust completely," "talk-vs-action gap," "command center"). Reasonable compression for PRD altitude given §0's explicit deferral to the brief for tone/positioning.
- ChatGPT / Kayak-Expedia competitive contrast — condensed into §2.2 Non-Users and §1 Vision ("not a booking engine, and not another blank-prompt AI chat"); brief's fuller argument is intentionally left in the brief per §0.
- All Must/Should/Could/Won't scope lines — each maps to an FR, Non-Goal, or MVP Scope entry (detailed mapping done during this pass; no orphans found).
