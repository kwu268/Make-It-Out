# Story 7.1: Expense Logging

Status: ready-for-dev

## Story

As a Member who fronts a cost,
I want to log it against the Group Trip as shared or individual,
so that it's tracked without a separate manual step.

## Acceptance Criteria

1. Given a Group Trip, when a Member logs an expense with amount, payer, and a shared/individual tag, then it appears in the Expense Log with all three fields recorded (FR-19).
2. A shared-tagged expense immediately factors into the running Split (Story 7.2's calculation) without any separate manual recalculation step — no "recalculate" action exists, the Split reflects the new expense the moment it's logged.
3. An individual-tagged expense is logged and appears in the Expense Log, but (per Story 7.2) is excluded from the shared Split calculation.
4. RLS keyed off `trip_members` is the only authorization check on expense data — only Members of the Group Trip can log or view its expenses (AD-4); no route/Server Action re-implements its own membership check.
5. A Group Trip with no expenses yet shows "No expenses logged yet · Split: $0 each" — never fabricated sample line items (UX-DR10).
6. Expense Log is a Group-Trip-only surface: this story's UI/entry points apply only within a Group Trip context (Solo Trips have no Expense Log nav card, consistent with Epic 8/Story 8.2's Overview omission of group-only surfaces for Solo Trips).

## Tasks / Subtasks

- [ ] Define the `ExpenseEntry` domain model and persistence (AC: #1, #3)
  - [ ] Add `supabase/migrations/*` migration creating an `expense_entries` table: `id` (uuid), `trip_id` (uuid FK to `trips`), `payer_member_id` (uuid FK to `trip_members`), `amount_cents` (integer, not null), `tag` (`'shared' | 'individual'`), `description` (text, nullable), `created_at` (timestamptz, UTC ISO-8601). This is plain CRUD with `updated_at` per the Consistency Conventions table (Expense Log is not part of the AD-3 append-only event-log family — only StageGate/Confirmation-review/Disruption are).
  - [ ] Add an RLS policy on `expense_entries` keyed off `trip_members` (`user_id`, `trip_id`) so only Members of the Group Trip can `SELECT`/`INSERT` rows for that trip (AD-4).
  - [ ] Store `amount_cents` as an integer (no floating-point money math) — this table is the write path both Story 7.1 (logging) and Story 7.2 (split calculation) read from.
- [ ] Build the domain layer entry point (AC: #1, #2, #3)
  - [ ] Create `lib/domain/expense/logExpense.ts` (or equivalent module under `lib/domain/expense/`) exposing a `logExpense(tripId, payerMemberId, amountCents, tag, description?)` function that validates inputs (amount is a positive integer, tag is `'shared'|'individual'`, payer is a Member of the trip) and writes the row via `lib/ports` (never a direct `@supabase/supabase-js` import — AD-1).
  - [ ] Ensure `lib/domain/expense/*` imports only from `lib/ports/*`, consistent with AD-1 — no `@supabase/supabase-js` or other vendor SDK import inside the domain module.
  - [ ] Domain function returns the created `ExpenseEntry` (or a typed error) so the calling Server Action can render/refresh the Expense Log and Split without a second round trip.
- [ ] Build the Shell/UI (AC: #1, #4, #5, #6)
  - [ ] Add `app/trips/[tripId]/expenses/` route (per the Structural Seed) rendering the Expense Log list and a log-expense form/action.
  - [ ] Implement a Server Action (e.g. `app/trips/[tripId]/expenses/actions.ts`) that parses form input, calls `lib/domain/expense/logExpense`, and returns/revalidates the view — thin shell, no business rules or vendor calls in `app/*` (Architecture Spine: Shell layer).
  - [ ] Render the Expense Log list showing amount, payer (name + `{components.avatar}`), and shared/individual tag (`{components.pill}` — status/tag word required, never color-alone per UX-DR2).
  - [ ] Implement the empty state: when `expense_entries` for the trip is empty, render "No expenses logged yet · Split: $0 each" verbatim (UX-DR10) — no fabricated sample rows.
  - [ ] Ensure the Expense Log nav entry/route is reachable only for Group Trips (Solo Trips omit this surface entirely, per EXPERIENCE.md's Information Architecture and Story 8.2's Overview behavior) — this story does not build the Overview nav card itself (that's Story 8.2) but must not assume a Solo Trip context when reading `trip_members`.
- [ ] Wire the Split recalculation trigger (AC: #2)
  - [ ] Ensure logging a shared expense makes it immediately visible to Story 7.2's running-split read path — since this is plain CRUD (not an event log), the simplest correct approach is: Story 7.2's split calculation is a read-time aggregation over `expense_entries` (`tag = 'shared'`), so no explicit "recalculate" step or cached/denormalized split value is written by this story. Confirm no denormalized "current split" column is introduced on `trips` or `trip_members` — that would violate the read-time-derivation pattern this story sets up for Story 7.2.
- [ ] Tests
  - [ ] Unit tests for `lib/domain/expense/logExpense` covering: valid shared log, valid individual log, invalid amount (zero/negative/non-integer), payer not a Member of the trip.
  - [ ] Integration test (RLS): a non-Member of the trip cannot `SELECT` or `INSERT` into `expense_entries` for that trip; a Member can do both for their own trip only.
  - [ ] UI/empty-state test: a trip with zero `expense_entries` renders the exact empty-state copy from AC #5.

## Dev Notes

- **AD-1** (`lib/domain/*` never imports a vendor SDK directly): `lib/domain/expense/*` must only import from `lib/ports/*`; the actual Supabase write happens inside `lib/adapters/supabase/*`, reached through a port. There is no external vendor call in this story (no LLM, no price/flight/email provider) — the only "port" surface here is the Supabase persistence adapter, which the Architecture Spine treats as the primary data port (not a swappable vendor), so this is mainly about not importing `@supabase/supabase-js` directly inside `lib/domain/expense/*`.
- **AD-4** (RLS-only authorization keyed off `trip_members`): this is the only Architecture Decision explicitly bound to Group Expense Splitting per the Capability → Architecture Map (`lib/domain/expense`, `app/trips/[id]/expenses` — governed by AD-4). No route or Server Action in `app/trips/[tripId]/expenses/*` may re-implement its own "is this user a Member" check — the RLS policy on `expense_entries` is the sole enforcement point.
- **Consistency Conventions** (Architecture Spine): money is stored/computed as integer cents (USD-only assumption for v1, not yet confirmed with the user — flagged in the spine's Deferred section as multi-currency support). `expense_entries` is plain CRUD with `updated_at`, not an AD-3 event log — AD-3 explicitly scopes the append-only event-log family to `stage_gate_events`, `confirmation_events`, and `disruption_events`; Expense Log is not named there, so this story treats it as ordinary CRUD, consistent with "everything else... is plain CRUD with `updated_at`."
- **UX-DR10** (empty/zero states with quieted real values, never fabricated sample data): the Expense Log empty state is explicitly specified in EXPERIENCE.md's State Patterns table as `"No expenses logged yet · Split: $0 each"` — this exact copy must be used, not a paraphrase.
- **UX-DR2** (core component library): the payer should render via `{components.avatar}` (paired with a name label, never the sole identifier per EXPERIENCE.md's Avatar behavioral rule) and the shared/individual tag via `{components.pill}` (status word required, never color-alone). This story consumes Story 8.1's component library rather than building new components.
- No dedicated mockup exists for the Expense Log screen (unlike Overview/Tracker/Thread, which have `mockups/demo-*.html` references) — EXPERIENCE.md's Information Architecture table and State Patterns table are the only UX source for this surface beyond the general component specs in DESIGN.md. Layout/visual-hierarchy decisions beyond "list of entries + empty state + amount/payer/tag fields" rely on general Next.js/shadcn form-and-list conventions, not a specific mockup — flagged as relying on general engineering judgment rather than a documented UX source.
- **Testing standards**: unit-test the domain function (`lib/domain/expense/logExpense`) in isolation with a fake/in-memory port implementation (no real Supabase call). RLS behavior itself is an integration-level concern — test it against a real (or locally-run) Supabase instance with two distinct authenticated sessions (Member vs. non-Member) rather than trying to unit-test Postgres policies in isolation, consistent with how RLS is exercised elsewhere in this codebase (AD-4 pattern).

### Project Structure Notes

- Follows the Structural Seed exactly: `app/trips/[tripId]/expenses/` for the route, `lib/domain/expense/` for domain logic, `supabase/migrations/*` for the `expense_entries` table. No new top-level directories are introduced.
- `lib/ports/*` gains no new port file for this story — there is no external vendor integration point being introduced (unlike, say, `priceShoppingProvider.ts`). If a future story needs to abstract the persistence call further, that would be an `lib/adapters/supabase/*` concern, not a new port.
- No conflicts with the Architecture Spine identified for this story — Group Expense Splitting is architecturally the simplest capability in the spine (only AD-4 bound to it, no AD-1/AD-2/AD-3 event-log/AD-7/AD-8 concerns apply since there's no LLM, vendor-price, or parsing involved).

### References

- [Source: epics.md#Story 7.1: Expense Logging]
- [Source: epics.md#Epic 7: Group Expense Splitting]
- [Source: epics.md#Additional Requirements] (AD-1, AD-4)
- [Source: epics.md#UX Design Requirements] (UX-DR10)
- [Source: epics.md#Capability Coverage Map] (CAP-6 Group Expense Splitting)
- [Source: ARCHITECTURE-SPINE.md#Invariants & Rules] (AD-1, AD-4)
- [Source: ARCHITECTURE-SPINE.md#Consistency Conventions]
- [Source: ARCHITECTURE-SPINE.md#Capability → Architecture Map] (Group Expense Splitting row)
- [Source: ARCHITECTURE-SPINE.md#Structural Seed]
- [Source: EXPERIENCE.md#Information Architecture] (Expense Log row)
- [Source: EXPERIENCE.md#State Patterns] (Empty — no expenses yet)
- [Source: prd.md#4.6 Group Expense Splitting] (FR-19)

## Dev Agent Record

### Agent Model Used

Not yet implemented

### Debug Log References

None yet

### Completion Notes List

None yet

### File List

None yet
