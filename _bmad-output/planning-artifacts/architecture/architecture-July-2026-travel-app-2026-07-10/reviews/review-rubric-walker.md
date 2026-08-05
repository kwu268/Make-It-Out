# Review: ARCHITECTURE-SPINE.md — Rubric Walk

**Target:** `_bmad-output/planning-artifacts/architecture/architecture-July-2026-travel-app-2026-07-10/ARCHITECTURE-SPINE.md`
**Method:** checklist walk against the 6 questions given, cross-checked against the PRD (`prd-July-2026-travel-app-2026-07-09/prd.md`), DESIGN.md/EXPERIENCE.md, addendum.md, and live web verification of the named tech (Next.js, Vercel Cron, Resend Inbound, Supabase Cron, Anthropic model ID).

**Verdict:** Solid, well-evidenced spine for the domain/data layer — AD-1 through AD-10 are genuinely enforceable and each fixes a real divergence point, and the Capability Map / Structural Seed / ERD are internally consistent with each other for the entities they cover. It has two real holes: (1) it says almost nothing about the operational envelope (deploy environments, logging, error tracking, backups, CI/CD) — the exact gap the checklist warns is commonly skipped — and (2) AD-11, the one AD that reaches furthest into a live vendor's actual wire format, gets that wire format factually wrong in a way that would make two independent builds diverge on day one.

---

## 1. Does it fix the real divergence points for the level below?

Mostly yes, for the domain/persistence layer:

- **AD-1** (no vendor SDK in domain) is the load-bearing decision that makes AD-2 possible and is exactly the kind of thing two builders would otherwise diverge on (one importing `@anthropic-ai/sdk` straight into a discovery-flow function, another routing through a port).
- **AD-2** (discriminated freshness result, `price_checks` persistence) correctly anticipates that "price monitoring" and "flight-status polling" are two different features that would otherwise invent two different "vendor is down" behaviors — this is the single best AD in the document because it also catches the easy-to-miss detail that the Price Watch sparkline (DESIGN.md) has nothing to draw from without a persisted series, not just a live read.
- **AD-4** (RLS-only authz) is a strong, correctly-scoped call for a solo-built app with real friend-group data — it removes an entire class of "did every route remember the membership check" divergence by construction.
- **AD-6** (single `deleteSourceMaterial()`) correctly catches that the retention policy (§11) has *two* callers (cron sweep + user-initiated) that could otherwise drift.

**Two real divergence points are missed:**

- **LLMProvider has no failure contract.** AD-2 gives `PriceShoppingProvider`/`FlightStatusProvider` a `fresh | stale | unavailable` contract, and AD-8 gives `ConfirmationParser` a `parsed | failed` contract. But `LLMProvider` itself — the port behind destination suggestions (FR-2), Compromise Itinerary generation (FR-9), and Replanning proposals (FR-18) — has no equivalent rule. Three separate features call through the same port with nothing governing "Claude is slow / rate-limited / erroring." This is precisely the shape of divergence AD-2 exists to prevent for the other two vendor categories; it's just not applied to the third.
- **Inbound-webhook mechanics (AD-11) are underspecified in a way that *will* cause two builders to diverge** — see §4 below; this is severe enough to also be a correctness bug in the spine, not just a gap.

## 2. Is every AD's Rule actually enforceable and does it prevent what it names?

| AD | Enforceable? | Notes |
|---|---|---|
| AD-1 | Yes | Import-boundary rule, checkable by lint (e.g. `eslint-plugin-boundaries`) or CI grep. |
| AD-2 | Yes | Discriminated union is a TypeScript-checkable contract. |
| AD-3 | **Partially** | The rule ("current status is always a derived read... never a column mutated directly by feature code outside the domain function") is stated as a code convention with no technical backstop named — no `REVOKE UPDATE`, no DB trigger, no lint rule. For the AD explicitly protecting the product's transparency/audit guarantees (Override's system message, resolved-gate visibility), relying on reviewer discipline alone is the weakest enforcement mechanism in the document. Worth at least a one-line note on how this gets backstopped (e.g., RLS `UPDATE`/`DELETE` policies that simply don't exist on these tables). |
| AD-4 | Yes | Postgres RLS is a real, DB-enforced mechanism — strongest AD in the doc. |
| AD-5 | Yes, mostly | "No broadcast-only channel for anything durable" is a checkable convention. |
| AD-6 | Yes | "Exactly two callers" is a greppable invariant. |
| AD-7 | Yes | Scope-guardrail, enforceable by review (no training/embedding code should exist at all). |
| AD-8 | Yes | Mirrors AD-2's enforceable shape. |
| AD-9 | Yes | "Nudge sweep / price-poll / disruption detector each call `notify()`" is greppable (no other caller of `EmailSender` or writer of `notifications`). |
| AD-10 | Yes | Single entry point (`flagDisruption()`) for both sources is a checkable convention. |
| AD-11 | **No — see §4** | The rule describes a mechanism that doesn't match Resend's actual inbound payload; as written it would mislead an implementer, not guide them. |

## 3. Is anything in Deferred actually risky to leave deferred?

Most of the Deferred list is genuinely low-risk to leave deferred (vendor selection, breakpoints, Override UX detail, multi-currency) — each item correctly notes *why* it's safe (ports fixed, event log accommodates either resolution, etc.).

One item is under-flagged relative to its risk:

- **"Cost ceiling / usage caps on Claude and vendor API calls"** is noted but left with zero provisional guardrail — not even a placeholder convention like "each LLM-calling domain function takes a per-call timeout and no automatic retry-on-failure." Combined with the missing LLMProvider failure contract (§1) and the complete absence of monitoring/alerting (§5), a runaway retry loop in any one of the three LLM-calling features could run up real cost before anyone notices, since there's also no operational surface (logging/alerting) that would catch it. Low probability at "friend-group testing" scale, but the spine itself calls out cost as a named risk (PRD §11) and then defers it with no backstop at all — this is the one Deferred item that should have gotten at least a placeholder rule rather than a bare flag.

## 4. Is all named tech verified-current?

Checked live (web search, 2026-07-10) rather than trusted from training data:

- **Next.js 16.2.10** — confirmed current stable/LTS as of 2026-07-01. Accurate.
- **claude-sonnet-5** — confirmed as a real, current Anthropic model ID. Accurate.
- **Resend inbound email (`email.received` webhook)** — the feature and event name are real and current. **However, the spine's description of it is factually incomplete in a load-bearing way:** Resend's own docs state the `email.received` payload contains **metadata only** — sender, recipient, subject, and an attachment list — and explicitly **not** the email body; retrieving the actual content requires a separate follow-up call (`resend.emails.receiving.get(email_id)`). AD-11's Rule says the webhook "routes by the `to` field to the matching Trip and calls `ConfirmationParser`" as if the webhook delivery itself carries parseable content. It doesn't. Any implementer following AD-11 literally would wire the webhook straight into `ConfirmationParser` and get nothing to parse. **This is exactly the kind of divergence-inducing gap the spine otherwise catches well elsewhere (see AD-2's parallel care about persisted history) — it's a miss on the one AD that touches the most unusual vendor integration in the system.**
  - Compounding this: Resend also exposes `resend.webhooks.verify()` for signature verification, which AD-11 never mentions requiring. `app/api/webhooks/resend-inbound` as specified has no stated authenticity check, meaning anyone who discovers or guesses a trip's receiving address could POST a spoofed payload to it. Given this route is also the template the Structural Seed anticipates reusing ("+ any inbound provider webhooks, if a price/flight vendor offers push over poll"), an unenforced signature-verification omission here would likely propagate.
- **Vercel Hobby-tier Cron** — confirmed: Hobby-plan cron jobs are capped at **once-per-day execution**. The spine correctly avoids this by routing scheduled jobs (flight-status poll, price poll, 48h nudge sweep, 30-day retention sweep) through **Supabase pg_cron/Edge Functions instead** — this is the right call, since a once-daily nudge sweep would blow the PRD's 48h SLA. Good instinct, verified correct. (See §6 for a paperwork problem with how this decision is cited.)
- **Supabase pg_cron + Edge Functions scheduling** — confirmed real and current, matches how the Structural Seed describes it.

**Process note:** only one line in the whole document (the Resend adapter bullet in Design Paradigm) carries an explicit "verified current" tag. The Stack table's other five rows (Next.js, React, Tailwind, Supabase, Vercel) assert specific version numbers and dates with the same confidence but no visible verification trail. In this case independent verification confirmed them, but as authored the table gives the reader no way to distinguish a checked fact from a plausible-sounding extrapolation — worth normalizing the "verified current" annotation across the whole Stack table, not just the one row that happened to get it.

## 5. Operational/environmental envelope

**This is the single biggest gap in the document.** Scanning the entire spine for deployment/environments, infra strategy, and day-2 operations turns up exactly one line: `Hosting | Vercel (Hobby/free tier for app hosting; scheduled jobs run on Supabase, not Vercel Cron, per AD below)`. Beyond that:

- **No environments story** — nothing on dev/staging/prod, Supabase project-per-environment vs. single project, or how migrations get promoted.
- **No CI/CD mention** — not even "Vercel's git-integration deploy on push," which would be the free, zero-effort default for this stack.
- **No logging or error-tracking convention** — when a Server Action throws, a scheduled Edge Function fails, or `ConfirmationParser` errors, there is no stated destination for that signal (no Sentry/Vercel-log/Supabase-log convention). For a solo builder, this is the difference between finding out about a broken price-poll job from the architecture's own tooling vs. from a friend saying "the app never told me my flight got cancelled."
- **No backup/DR mention for Supabase Postgres** — this matters concretely here: Supabase's free tier does not include point-in-time recovery, and this database is the sole source of truth for real trip dates, confirmations, and shared-expense money math for real friend groups. A retention-policy AD (AD-6) exists for *source material* deletion, but nothing exists for *protecting* the structured data (confirmations, expense entries, splits) that AD-6 itself says "persists as trip history until the user deletes the trip."
- **No secrets/env-var convention** — minor, but adapters (`claude.ts`, `resend.ts`, `supabase/*`) all need API keys; no stated convention (even "Vercel env vars, never committed") exists.

None of this needs to be heavily decided at initiative altitude — a single paragraph ("Vercel git-push deploys, one Supabase project for now, Vercel's built-in function logs + Supabase's dashboard logs are the day-1 observability surface, revisit if usage grows") would have closed most of the gap and been consistent with the doc's own "flag rather than silently bake in" pattern used elsewhere (e.g. the multi-currency and cost-ceiling Deferred entries). As it stands, this dimension isn't decided, deferred, *or* flagged as an open question — it's just absent, which is the exact failure mode the checklist calls out.

## 6. Internal consistency (ADs ↔ Structural Seed ↔ ERD ↔ Capability Map)

Mostly consistent — a few concrete breaks:

- **Every AD referenced in the Capability → Architecture Map exists** (AD-1 through AD-11, all present, all referenced correctly against their bound FRs at the row level).
- **Ports and adapters named in prose match the Structural Seed exactly** — `llmProvider.ts / priceShoppingProvider.ts / flightStatusProvider.ts / confirmationParser.ts / emailSender.ts / emailReceiver.ts` under `lib/ports/`, and `claude/ priceShopping/ flightStatus/ resend/ supabase/` under `lib/adapters/` — both line up one-to-one with the Design Paradigm bullet list. No orphaned port or adapter.
- **Domain folders match the Capability Map's `lib/domain/X` references** one-to-one (`trip/ discovery/ stageGate/ itinerary/ confirmation/ priceWatch/ disruption/ expense/ notification/`).
- **Dangling cross-reference:** the Stack table's hosting row cites "per AD below," but no AD in the document actually states the Vercel-vs-Supabase-cron placement decision — it only appears as a Stack-table parenthetical and a Structural Seed comment. Either promote this to a real AD (it's a good, verifiable decision — see §4 — and it deserves to be more than a footnote) or drop the "per AD below" pointer.
- **ERD entities without a clear governing convention:** `POLL` and `POLL_RESPONSE` appear in the ERD and are functionally load-bearing (FR-9/FR-10, itinerary approval, Override's parallel transparency concerns) but aren't clearly assigned to either bucket the rest of the schema uses — AD-3's append-only convention (whose Rule only names `stage_gate_events`, `confirmation_events`, `disruption_events`) or the Consistency Conventions table's "plain CRUD" bucket. This is sharpened by a direct inconsistency inside AD-3 itself: its **Binds** line lists FR-9 (Compromise Itinerary) and FR-10 (Poll), but its **Rule** defines no event table for either, and its **Prevents** line doesn't mention polls or compromise itineraries at all. A builder implementing poll voting can't tell from this document whether a member's vote is a mutable row or an audit-logged event — the same ambiguity AD-3 exists to close for Stage Gate answers.

---

## Summary of Findings (ranked)

1. **[High] Operational envelope is absent, not deferred.** No environments/CI-CD, logging, error-tracking, or backup story anywhere in the document — not even flagged as an open question, despite Supabase free tier lacking PITR and this being the system of record for real trip/money data. (§5)
2. **[High] AD-11 misdescribes Resend's actual inbound payload.** `email.received` delivers metadata only (no body/attachment content) — a follow-up `resend.emails.receiving.get()` call is required before `ConfirmationParser` has anything to parse. AD-11 as written would lead an implementer to wire the webhook directly into the parser and get nothing. Also omits `resend.webhooks.verify()`, leaving the inbound route without stated authenticity checking. (§4)
3. **[Medium-High] LLMProvider has no failure/timeout contract**, unlike the other two external-data ports (AD-2) and the Claude-backed parser (AD-8) — despite backing three separate features (destination suggestions, Compromise Itinerary, Replanning) that can each invent their own "Claude is down" behavior. (§1, §2)
4. **[Medium] AD-3's Binds/Rule/Prevents are internally inconsistent** — it binds FR-9/FR-10 (Compromise Itinerary, Poll) but defines no event table for either and doesn't mention them in Prevents; the ERD's POLL/POLL_RESPONSE entities are left without a clear governing convention (event-log vs. plain CRUD). (§6)
5. **[Low] Dangling "per AD below" cross-reference** for the Vercel-vs-Supabase-cron decision — no such AD exists; the decision itself is correct (verified: Vercel Hobby cron is capped at once/day, which would break the 48h nudge SLA) but should be promoted to a real AD rather than left as an unlinked footnote. (§4, §6)
6. **[Low] AD-3's core enforcement mechanism is convention-only** — no stated DB-level backstop (e.g., no `UPDATE`/`DELETE` RLS policy on event tables) for the single most safety-critical invariant in the document. (§2)
7. **[Low/Informational] Stack table versions lack verification citations** — accurate on independent check, but only one line in the document (Resend) carries an explicit "verified current" annotation; worth normalizing across the table so future readers can tell checked facts from plausible-sounding assertions. (§4)
