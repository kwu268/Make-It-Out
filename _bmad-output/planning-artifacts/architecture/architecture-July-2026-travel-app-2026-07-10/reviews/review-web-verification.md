---
name: review-web-verification
type: review
target: ARCHITECTURE-SPINE.md (architecture-July-2026-travel-app-2026-07-10)
purpose: independently web-verify every named technology/capability the spine's decisions rest on
reviewed-on: '2026-07-10'
---

# Web-Verification Review — ARCHITECTURE-SPINE.md

## Method

Read the spine in full. For each named technology/capability, ran independent WebSearch/WebFetch
queries (not the spine's own inline claims) against vendor docs, changelogs, and third-party
trackers, using the correct "current date" frame of 2026-07-10. Findings below are grouped by
technology, each with a verdict and sources. Severity-ranked findings are at the end.

## What was checked, and what was found

### Next.js 16.2.10
**Verdict: confirmed, accurate.** Next.js 16.2.10 is a real, current release — republished
`@next/swc-wasm-web` fix on top of the 16.2 branch, released 2026-07-01, matching the spine's
"(stable, 2026-07-01)" annotation exactly. Next.js 16 is the current LTS line as of July 2026.
Sources: [Next.js 16.2 blog](https://nextjs.org/blog/next-16-2), [GitHub release
v16.2.10](https://github.com/vercel/next.js/releases/tag/v16.2.10),
[endoflife.date/nextjs](https://endoflife.date/nextjs).

### React 19.x
**Verdict: confirmed.** Next.js 16.x (including 16.0.6+) is compatible with React 19.2.x;
this is the correct peer version for the Next.js 16 line. Third-party library peer-dep lag
(e.g. better-auth) exists but doesn't affect the framework-level claim in the spine.
Source: [vercel/next.js issue #6439 discussion](https://github.com/better-auth/better-auth/issues/6439).

### Tailwind CSS v4.x
**Verdict: confirmed, current.** Latest is v4.3.1 (published 2026-06-12); v4.2 shipped
2026-02-18, v4.3 2026-05-08. Actively maintained, not superseded.
Source: [Tailwind CSS blog](https://tailwindcss.com/blog), [InfoQ Tailwind 4.2
coverage](https://www.infoq.com/news/2026/04/tailwind-css-4-2-webpack/).

### shadcn/ui
**Verdict: confirmed, actively maintained.** July 2026 changelog entry ("Base UI as the
Default") exists; Radix support is explicitly continued (not deprecated) alongside the new
Base UI default. "latest, no version pin" is a reasonable characterization since shadcn/ui
is a component-copy CLI, not a versioned dependency.
Source: [shadcn/ui changelog](https://ui.shadcn.com/docs/changelog),
[2026-07 Base UI Default entry](https://ui.shadcn.com/docs/changelog/2026-07-base-ui-default).

### TypeScript 5.x
**Verdict: confirmed to exist and work, but stale relative to what's current.** TypeScript
5.9 (Q1 2026) is the last 5.x release. **TypeScript 6.0 shipped GA on 2026-03-23** — over
three months before this spine was written — and is now the standard current major version;
TypeScript 7.0 (Go-based compiler) was at RC as of 2026-06-18. The spine pins "TypeScript
5.x" without any indication this was checked against the current state; 5.x is not broken,
but it is one major version behind what "current" means as of 2026-07-10, and the spine
gives no rationale for staying on 5.x (e.g. Next.js 16 tooling compatibility) — it reads as
carried over from training-data defaults rather than checked.
Sources: [TypeScript 5.9 announcement](https://devblogs.microsoft.com/typescript/announcing-typescript-5-9/),
[TypeScript 6.0 announcement](https://devblogs.microsoft.com/typescript/announcing-typescript-6-0/),
[Visual Studio Magazine on TS 6.0](https://visualstudiomagazine.com/articles/2026/03/23/typescript-6-0-ships-as-final-javascript-based-release-clears-path-for-go-native-7-0.aspx).

### Supabase pg_cron / scheduled Edge Functions (load-bearing: AD-6, Deferred rationale vs. Vercel Cron)
**Verdict: confirmed, works as the spine assumes, sub-daily and on the free tier.**
- pg_cron is enabled by default on every Supabase project on **every tier including Free**
  as of 2026 — it's not a paid add-on.
- pg_cron (v1.5+, which Supabase runs) supports schedules down to a **1–59 second** interval
  syntax, and trivially supports minute/hourly schedules — comfortably sub-daily, satisfying
  the spine's implicit requirement (30-day retention sweep, 48h nudge sweep, price/flight
  polls presumably more frequent than daily).
- pg_cron + pg_net can invoke Edge Functions or arbitrary HTTP endpoints on that schedule;
  Supabase also ships a "Supabase Cron" dashboard UI wrapping the same mechanism.
- Caveat not mentioned in the spine: `cron.job_run_details` (job execution history) grows
  unbounded and needs periodic cleanup, or it consumes free-tier's 500MB storage budget.
  Minor operational gap, not a correctness problem with the architectural decision.
Sources: [Supabase pg_cron discussion #37405](https://github.com/orgs/supabase/discussions/37405),
[crontap.com Supabase cron guide](https://crontap.com/guides/supabase-cron-jobs),
[pg_cron GitHub / seconds syntax](https://github.com/citusdata/pg_cron/issues/6),
[Supabase Scheduling Edge Functions docs](https://supabase.com/docs/guides/functions/schedule-functions).

### Vercel Hobby tier cron cap (the reason given for not using Vercel Cron)
**Verdict: confirmed, accurate.** Hobby-tier Vercel accounts are hard-capped to daily cron
schedules; any more-frequent cron expression fails at deploy time with an explicit error.
This directly validates the spine's stated reason for routing scheduled jobs through
Supabase instead of Vercel Cron.
Source: [Vercel Cron Jobs usage & pricing docs](https://vercel.com/docs/cron-jobs/usage-and-pricing),
[crontap.com Vercel Hobby limit writeup](https://crontap.com/blog/vercel-cron-hourly-limit-and-how-to-beat-it).

### Anthropic Claude API — model ID "claude-sonnet-5"
**Verdict: confirmed, exact and current.** Claude Sonnet 5 is a real, GA model (released
2026-06-30, ~10 days before this spine), and `claude-sonnet-5` is confirmed as both the
**exact Claude API model ID and the API alias** — a dateless pinned snapshot, per Anthropic's
naming convention starting with the Claude 4.6 generation (no dated-suffix requirement, unlike
older models such as `claude-sonnet-4-5-20250929`). Effort defaults to `high` on the API for
this model; manual extended-thinking now 400s (adaptive thinking replaces it) — doesn't affect
the spine's usage since it only names the model, not thinking-budget config.
Source: [Claude Platform docs — Models overview](https://platform.claude.com/docs/en/docs/about-claude/models/overview),
[Anthropic — Introducing Claude Sonnet 5](https://www.anthropic.com/news/claude-sonnet-5).

### Resend inbound-email webhook (`email.received`) — load-bearing: entire AD-11 / FR-13
**Verdict: confirmed, works as the spine describes, including the privacy-critical property.**
- Per-address routing: Resend's inbound receiving is catch-all on a verified receiving domain
  or subdomain (e.g. `inbound.tripcommand.app`) — "any address at that domain" is received, and
  the webhook payload's `to`/`received_for` field identifies which specific address the mail
  arrived at. This exactly matches the spine's "unique per-trip address, routed by the `to`
  field" design (AD-11).
- Trigger mechanism: Resend POSTs `email.received` to a configured webhook endpoint per
  incoming mail; the body/attachments require a follow-up API call
  (`resend.emails.receiving.get(email_id)` / Attachments API) rather than being inlined in the
  webhook payload itself — a real but minor implementation detail the spine doesn't mention
  (not wrong, just underspecified for whoever implements `app/api/webhooks/resend-inbound`).
- No OAuth / standing mailbox access: confirmed. The mechanism is entirely "mail delivered to a
  domain you (the app) control via DNS/MX record," triggered solely by the end user's own
  forward action — there is no grant of access to the user's own inbox at any point. This
  directly satisfies AD-11's "no OAuth grant or standing mailbox connection" claim and the
  PRD's out-of-scope guardrail.
- Free tier: inbound receiving is included on Resend's free plan (3,000 emails/mo, 100/day cap,
  received emails count against the same quota as sent) — matches the spine's Stack-table line
  exactly.
- Infra prerequisite not mentioned in the spine: this requires the app to own and verify a
  domain (or subdomain) with an MX record pointed at Resend, and that MX record must be the
  **lowest-priority** MX record on that domain/subdomain — a real setup dependency, not a risk
  to the architecture, but worth flagging as an implementation prerequisite the spine assumes
  without stating.
Sources: [Resend — Receiving Emails](https://resend.com/docs/dashboard/receiving/introduction),
[Resend — Custom Receiving Domains](https://resend.com/docs/dashboard/receiving/custom-domains),
[Resend — Inbound Emails blog](https://resend.com/blog/inbound-emails),
[Resend account quotas/limits](https://resend.com/docs/knowledge-base/account-quotas-and-limits).

### Supabase Realtime — Postgres Changes (CDC), load-bearing: AD-5
**Verdict: confirmed current and supported, not deprecated — but the spine's framing
("Broadcast-only would be wrong for anything durable") is directionally right while
under-describing real scaling caveats that don't currently bite but are worth knowing.**
- Postgres Changes is a live, documented, first-class Realtime feature in 2026, not deprecated.
  Supabase's own docs say it's "plenty" for most applications.
- Real caveats the spine doesn't mention: Postgres Changes authorizes every event against
  every subscriber (throughput scales with subscriber count, not write rate), processes
  changes on a single thread (bigger compute doesn't help), can't filter Delete events, and
  Supabase's own docs recommend switching to Broadcast above ~3,000 concurrent subscribers on
  the same change stream. With RLS enabled, published throughput drops from ~64 changes/sec
  (no RLS, 500 clients) to ~6 changes/sec per client. None of this threatens TripCommand's
  actual scale (small friend-group trips, not 500+ concurrent subscribers per table), so the
  architectural choice is sound — but the spine asserts durability/auditability as the reason
  for choosing Postgres Changes over Broadcast without ever noting the scale ceiling exists,
  so if usage assumptions change later this is a design point that would need revisiting, and
  right now it reads as unverified rather than deliberately-scoped-around.
- Free tier ceiling: 200 concurrent Realtime connections, 2M messages/month — comfortably
  sufficient for the stated "friend-group testing" scale, not mentioned in the spine.
Sources: [Supabase — Postgres Changes docs](https://supabase.com/docs/guides/realtime/postgres-changes),
[Supabase — Realtime Limits](https://supabase.com/docs/guides/realtime/limits),
[Supabase pricing/free tier realtime connections](https://supabase.com/pricing).

### Supabase (overall platform, Auth magic-link, Storage)
**Verdict: confirmed current, no deprecation signals found.** Supabase Auth magic-link and
Storage are stable, long-standing features; nothing in the research surfaced a
deprecation/rename. Not independently deep-dived beyond the above since nothing in the spine
hinges on a specific edge-case behavior of Auth/Storage the way AD-11/AD-5/AD-6 hinge on
inbound email, Realtime CDC, and pg_cron.

## Findings (severity-ranked)

1. **[Low-Medium] TypeScript pinned at "5.x" is stale relative to current state.** TypeScript
   6.0 has been GA since 2026-03-23 (over 3 months before this spine), with 7.0 at RC. The
   spine gives no indication "5.x" was checked against what's actually current — it reads as
   an untouched training-data default. Not a functional problem (5.x still works fine with
   Next.js 16/React 19), but it's exactly the kind of unverified assertion this review was
   asked to catch.

2. **[Low] Supabase Realtime Postgres Changes' real scaling ceiling is un-stated in the
   spine's own rationale for AD-5.** The feature is correctly current and non-deprecated (main
   claim holds), but the spine justifies choosing it purely on durability/auditability grounds
   without ever noting Supabase's own documented ~3,000-concurrent-subscriber ceiling and
   single-threaded processing model. Irrelevant at TripCommand's scale today, but the omission
   means the choice wasn't checked against its own stated limits — only asserted.

3. **[Low] AD-11/Resend implementation detail gap.** The spine's `email.received` webhook
   design is directionally correct and privacy-property-correct (no OAuth, per-address
   routing by `to` field, catch-all subdomain), but doesn't mention that (a) the webhook
   payload is metadata-only and requires a follow-up API call to fetch the email body, and
   (b) receiving requires verifying a domain/subdomain with an MX record that must be the
   lowest-priority MX for that domain — real setup/implementation prerequisites, not
   architecture risks.

4. **[Low] pg_cron operational footnote missing.** `cron.job_run_details` grows unbounded on
   Supabase's free tier and needs a cleanup job or it eats into the 500MB storage budget
   shared with the rest of the app's data. AD-6's retention-sweep design should probably
   itself be pg_cron-adjacent-aware of this, but it's an operational detail, not a structural
   flaw.

5. **[Informational] No inline citations or research trail exist anywhere in the spine.**
   The spine states things like "verified current, no second vendor needed" (Resend line,
   AD adapters section) with no link, date-checked note, or source — this review had to
   independently re-derive every claim from scratch rather than being able to check the
   spine's own citation against a source. All load-bearing claims investigated in this review
   (pg_cron sub-daily/free-tier, Resend inbound mechanics, Realtime Postgres Changes currency,
   Vercel Hobby cron cap, claude-sonnet-5 model ID) turned out to be **accurate**, but that
   accuracy was not verifiable from the document itself before this review.

## Overall Assessment

Every load-bearing technical claim the spine depends on — Supabase pg_cron sub-daily
scheduling on the free tier, Resend's inbound-email webhook mechanics and its
no-OAuth/no-standing-access property, Supabase Realtime Postgres Changes still being current
and non-deprecated, Vercel Hobby's daily-only cron cap, and the `claude-sonnet-5` model ID —
**checked out as accurate** against independent web research as of 2026-07-10. The one
genuine staleness finding is the TypeScript 5.x pin (6.0 has been GA for over three months).
The rest are minor omissions (real operational/implementation details the spine doesn't
mention) rather than errors, plus the structural observation that the spine carries no
citation trail of its own.
