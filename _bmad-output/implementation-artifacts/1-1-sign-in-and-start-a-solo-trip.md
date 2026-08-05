# Story 1.1: Sign In and Start a Solo Trip

Status: ready-for-dev

## Story

As a user,
I want to sign in and create a new Solo Trip,
so that I have a place for the app to build my plan around.

## Acceptance Criteria

1. Given a new visitor with an email address, when they request a magic link and click it, then they are signed in via Supabase Auth with no password required.
2. Given a signed-in user with no trips, when they choose the "no destination" solo entry point, then a new Trip is created with them as its sole Member and they land on that Trip's Solo Discovery screen.
3. Double-submitting the create action (e.g. a double-click) creates exactly one Trip, not two — the create action is idempotent per user interaction.
4. Given a signed-in user, when they load any Trip they belong to, then RLS (keyed off `trip_members`) is the only authorization check — no route/action re-implements its own membership check (AD-4).
5. The Trips list shows "No trips yet" plus the entry-point CTA when the user has none (UX-DR10).

## Tasks / Subtasks

- [ ] Scaffold the Next.js App Router shell (AC: 1, 2, 4, 5)
  - [ ] Initialize Next.js 16.2.10 (App Router) + React 19 + TypeScript 6.x + Tailwind v4 project per ARCHITECTURE-SPINE.md Stack table
  - [ ] Create the Structural Seed directory layout under `app/`: `app/(auth)/`, `app/trips/[tripId]/overview/`, `app/trips/[tripId]/discovery/`, `app/trips/[tripId]/thread/`, `app/trips/[tripId]/itinerary/`, `app/trips/[tripId]/tracker/`, `app/trips/[tripId]/expenses/`, `app/trips/new/`, `app/api/webhooks/resend-inbound/` (empty/stub route handler acceptable for now — implemented fully in Epic 4)
  - [ ] Create `lib/domain/*` module folders per Structural Seed: `trip/`, `discovery/`, `stageGate/`, `itinerary/`, `confirmation/`, `priceWatch/`, `disruption/`, `expense/`, `notification/` (stub `index.ts` files where no logic exists yet this story, so later epics have a landing spot without restructuring)
  - [ ] Create `lib/ports/*` stub interface files: `llmProvider.ts`, `priceShoppingProvider.ts`, `flightStatusProvider.ts`, `confirmationParser.ts`, `emailSender.ts`, `emailReceiver.ts` (types only where not yet consumed this story)
  - [ ] Create `lib/adapters/*` module folders: `claude/`, `priceShopping/`, `flightStatus/`, `resend/`, `supabase/` (populate `supabase/` this story since Auth is needed now; others stubbed for later epics)
- [ ] Stand up the Supabase project and base schema (AC: 1, 2, 3, 4)
  - [ ] Create the Supabase project (single project for v1, per ARCHITECTURE-SPINE.md Deployment & Operations)
  - [ ] Author `supabase/migrations/*`: `trips` table, `trip_members` table (`user_id`, `trip_id`, `role: organizer | member`), plus forward-declared empty-but-present tables this story's later siblings depend on structurally where cheap to add now: `stage_gate_events`, `confirmation_events`, `disruption_events`, `price_checks`, `notifications`, `source_material` (schema only, per ARCHITECTURE-SPINE.md Structural Seed note — these tables belong to Epic 1's foundational migration even though their consuming features arrive in later epics/stories)
  - [ ] Write RLS policies keyed off `trip_members` for `trips` and `trip_members` (a user can only read/write rows for trips where they are a member) — this is the only authorization mechanism; no Server Action/route re-checks membership itself (AD-4)
  - [ ] Configure `supabase/functions/*` scheduled-job scaffold directory (empty stubs acceptable this story; flight-status poll, price poll, nudge sweep, retention sweep land in their owning epics/stories) — note in code comments that these jobs use the `service_role` key exclusively and never run inside `app/*` (AD-4)
- [ ] Implement Supabase Auth magic-link sign-in (AC: 1)
  - [ ] Configure Supabase Auth for email magic-link only (no password flow) per ARCHITECTURE-SPINE.md Consistency Conventions ("Auth" row)
  - [ ] Build `app/(auth)/` sign-in page: email input, "send magic link" action calling the Supabase Auth adapter (`lib/adapters/supabase/auth.ts`) — never call `@supabase/supabase-js` directly from `app/*` business logic; route through a thin adapter wrapper consistent with AD-1's spirit for consistency, even though Supabase itself is treated as the primary data port per ARCHITECTURE-SPINE.md's adapters note
  - [ ] Build the magic-link callback route (`app/(auth)/callback` or Supabase's default callback handling) that completes the session
- [ ] Implement Trip creation domain logic (AC: 2, 3)
  - [ ] Add `lib/domain/trip/createSoloTrip.ts` (or equivalent entry point) that creates a `trips` row plus a `trip_members` row (role: organizer/sole member) in one transaction, called only from a Server Action — this is the domain layer's first real logic, importing only from `lib/ports`/`lib/adapters/supabase`, never a raw vendor SDK call inline in a route (AD-1)
  - [ ] Make the create action idempotent per user interaction: guard against a double-click producing two Trips (e.g. client-side action disabling on submit AND a server-side idempotency check/transaction-level guard) — verify with a test that double-submission yields exactly one `trips` row (AC 3)
  - [ ] Wire `app/trips/new/` as the solo vs. group entry-point selector; solo choice calls the create-Trip Server Action and redirects to `app/trips/[tripId]/discovery` (the Trip's Solo Discovery screen — the Solo Discovery Q&A itself is Story 1.2's scope, this story only needs to land the user there)
- [ ] Implement the Trips list screen (AC: 5)
  - [ ] Build a Trips list screen (global tier, per EXPERIENCE.md Information Architecture) querying trips the signed-in user belongs to via `trip_members` (RLS-scoped, no manual filter duplicating the RLS check)
  - [ ] Empty state: "No trips yet" plus the entry-point CTA, per UX-DR10 and EXPERIENCE.md State Patterns ("Empty (first trip)") — never a placeholder/sample trip card
- [ ] Apply baseline component/token usage from Story 8.1 (AC: 2, 5)
  - [ ] Use the shared button-primary/card/pill components and design tokens from Story 8.1's library for the entry-point CTA and Trips list — if Story 8.1 has not yet landed in this parallel-session context, note the dependency inline (`// TODO: swap for shared <Button> once Story 8.1 lands`) rather than hardcoding one-off styles that later need replacing

## Dev Notes

- **AD-1** (domain never imports vendor SDK directly): establishes the layering this entire codebase follows from story 1 onward. `lib/domain/trip/*` must only import from `lib/ports/*` or call into `lib/adapters/supabase/*` through a thin wrapper — do not `import { createClient } from '@supabase/supabase-js'` inside `lib/domain`.
- **AD-4** (RLS-only authorization): this story is where the RLS pattern is established for every later Trip-scoped table. Every Trip-scoped migration from here forward must carry a `trip_members`-keyed policy. `app/*` connects only with the anon/authenticated Supabase client — never `service_role` — per AC 4.
- Structural setup note from epics.md: this story is explicitly where the Next.js App Router shell, `lib/domain/*`, `lib/ports/*`, `lib/adapters/*`, Supabase project/migrations, and Supabase Auth magic-link setup are stood up — treat this as foundational infrastructure work, not just the narrow "sign in and create a trip" feature slice. Later epics assume this scaffold already exists.
- Scheduled jobs (flight-status poll, price poll, nudge sweep 48h, retention sweep 30d) run on Supabase pg_cron/Edge Functions, not Vercel Cron, because Vercel Hobby caps cron to once/day — too coarse. This story only needs to create the `supabase/functions/*` directory scaffold; the jobs themselves are implemented in their owning stories (2.3, 4.4, 5.2, 6.1).
- UX-DR10 (empty states with quieted real values, never fabricated sample data) applies to the Trips list "No trips yet" state in this story.
- General-knowledge note (not sourced from the docs): Supabase magic-link auth typically uses `supabase.auth.signInWithOtp({ email })` and a `/auth/callback` route handler that exchanges the code for a session — this is standard Supabase Auth Helpers/SSR usage, not something epics.md specifies at the API level, so implement per current Supabase Next.js App Router auth-helper conventions.
- Testing standards: unit-test `lib/domain/trip/createSoloTrip.ts` in isolation (mock the Supabase adapter port) for the idempotency guarantee (AC 3). Integration-test the RLS policies directly against a test Supabase instance (a user cannot read another user's trip; a user can read/write their own) rather than only testing through the UI, since RLS is the *only* authorization layer per AD-4 — an app-level test alone would not catch a missing/misconfigured policy.

### Project Structure Notes

- This story's task list intentionally covers more ground than "sign in and create a trip" alone because it is epics.md's designated foundational story — see the "Structural setup" bullet in epics.md's Additional Requirements section. Do not defer the App Router shell / lib layering / Supabase scaffold to a later story; every other Epic 1–8 story assumes it exists.
- Forward-declaring `stage_gate_events`, `confirmation_events`, `disruption_events`, `price_checks`, `notifications`, `source_material` table schemas in this story's migration (even though they're unused until later epics) is a deliberate choice to keep the foundational migration consistent with ARCHITECTURE-SPINE.md's Structural Seed, which lists them as part of the initial `supabase/migrations/*` scope. If this creates merge friction with parallel epic-owning agents also authoring migrations for these tables, flag it — this migration should be treated as append-only/additive from here, with later epics adding columns/policies rather than re-creating tables.

### References

- [Source: epics.md#Story 1.1: Sign In and Start a Solo Trip]
- [Source: epics.md#Additional Requirements] (Structural setup bullet; AD-1, AD-4)
- [Source: ARCHITECTURE-SPINE.md#AD-1 — Domain logic never imports a vendor SDK directly]
- [Source: ARCHITECTURE-SPINE.md#AD-4 — Authorization is RLS-only for user-facing code; service-role jobs are a named, scoped exception]
- [Source: ARCHITECTURE-SPINE.md#Structural Seed]
- [Source: ARCHITECTURE-SPINE.md#Consistency Conventions] (Auth row)
- [Source: EXPERIENCE.md#Information Architecture] (Trips list, Trip entry/creation)
- [Source: EXPERIENCE.md#State Patterns] (Empty — first trip)
- [Source: DESIGN.md#Do's and Don'ts]

## Dev Agent Record

### Agent Model Used

Not yet implemented

### Debug Log References

None yet

### Completion Notes List

None yet

### File List

None yet
