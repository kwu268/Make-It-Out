# Story 7.2: Running Split Calculation

Status: ready-for-dev

## Story

As a Member of a Group Trip,
I want to see my running balance and the final per-person Split,
so that I know where things stand without asking anyone.

## Acceptance Criteria

1. Given logged shared expenses, when the Expense Log is viewed, then the system calculates and displays each Member's running balance and, at trip end, a final per-person Split (FR-20).
2. Individual-tagged expenses are excluded from the shared Split calculation — only expenses with `tag = 'shared'` contribute to any Member's balance or the final Split.
3. Amounts are stored and computed as integer cents (USD-only assumption for v1, per SPEC.md Assumptions) — no floating-point money math anywhere in the split calculation path.
4. This story is calculation/tracking only — no payment initiation, transfer, or settlement UI exists anywhere in this story (explicit non-goal, per PRD §5 Non-Goals and epics.md).
5. Given a shared expense total that doesn't divide evenly across the Members it's split among (e.g. $10.00 across 3 Members), when the Split is calculated, then the leftover cent(s) are assigned by a fixed, deterministic rule (e.g. to the first N Members by trip-join order) so the sum of all Members' shares always exactly equals the logged total — no cent silently lost or invented to rounding.
6. RLS keyed off `trip_members` remains the only authorization check for reading Split/balance data (AD-4, carried forward from Story 7.1) — no route/Server Action re-implements its own membership check when computing or displaying a Member's balance.
7. A Group Trip with no shared expenses yet shows "No expenses logged yet · Split: $0 each," consistent with Story 7.1's empty state (UX-DR10) — the Split view and the Expense Log view share this same empty-state contract, not two different empty states.

## Tasks / Subtasks

- [ ] Define the deterministic split-calculation algorithm in the domain layer (AC: #1, #2, #3, #5)
  - [ ] Create `lib/domain/expense/calculateSplit.ts` exposing a `calculateSplit(tripId)` (or `calculateSplit(expenseEntries, members)`) function that: (a) filters to `tag === 'shared'` entries only (AC #2), (b) sums `amount_cents` per relevant Member grouping, (c) computes each Member's even base share via integer division (`Math.floor(totalCents / memberCount)`), and (d) computes the remainder (`totalCents % memberCount`) in integer cents — never floating-point (AC #3).
  - [ ] Implement the deterministic leftover-cent assignment rule: assign the `remainder` leftover cents one-by-one, +1 cent each, to Members ordered by trip-join order (`trip_members.created_at` ascending, or an explicit join-sequence column if one exists — confirm against Epic 2's `trip_members` schema when it lands, since this story builds on Epic 2's Group Trip/Member model) starting from the first N Members where N = remainder. This must be a pure, stable function of (total shared cents, member count, member join order) — same inputs always produce the same per-Member cents, and `sum(perMemberShares) === totalSharedCents` exactly, verified by an invariant check/assertion in the function itself or its tests (AC #5).
  - [ ] Compute each Member's **running balance** = (sum of shared expenses that Member personally paid, i.e. fronted) minus (that Member's computed even/remainder-adjusted share of all shared expenses) — this yields a signed cents value per Member ("owed" vs. "owes") that the UI renders as the running balance. Document this net formula explicitly in code comments since epics.md specifies the Split output ("each Member's running balance and... a final per-person Split") but not the exact netting formula — this is an inferred implementation detail, not verbatim from a source doc, and should be flagged as such in review.
  - [ ] `calculateSplit` is a pure read-time aggregation over `expense_entries` (via `lib/ports`) — it does not write a denormalized "current split" value anywhere, consistent with Story 7.1's Dev Notes decision not to introduce a cached split column.
- [ ] Wire "trip end" for the final Split (AC: #1)
  - [ ] Determine trip-end criteria from the Trip entity established by Epic 1/2 (e.g. a trip end date field) to distinguish "running balance" (any point mid-trip) from "final per-person Split" (post trip-end) — both use the same `calculateSplit` function; only the display framing ("running" vs. "final") differs based on whether the trip's end date has passed. Flag if Epic 1/2's Trip schema does not yet expose a clear trip-end date field by the time this story is implemented — this story assumes one exists per the Structural Seed's Trip entity but does not itself define it.
- [ ] Build the Shell/UI (AC: #1, #6, #7)
  - [ ] Extend `app/trips/[tripId]/expenses/` (established in Story 7.1) to render each Member's running balance alongside the Expense Log list, and the final Split once the trip has ended.
  - [ ] Ensure the balance/Split view reads through the same RLS-protected query path as Story 7.1's Expense Log list — no new authorization mechanism introduced (AC #6).
  - [ ] Confirm the empty-state copy ("No expenses logged yet · Split: $0 each") is the single shared empty state for both the expense list and the Split/balance display within `app/trips/[tripId]/expenses/` — do not build a second, divergent empty state for the Split portion of the screen (AC #7, UX-DR10).
  - [ ] Money display formatting: convert integer cents to a `$X.XX` display string only at the UI/view-model boundary (e.g. in the Server Component/Server Action response), never inside `lib/domain/expense/*` — keep the domain layer's return values in integer cents so the AC #3 no-floating-point-money-math constraint holds all the way through the domain boundary.
- [ ] Tests
  - [ ] Unit tests for `calculateSplit` covering: even division (e.g. $9.00 / 3 Members = $3.00 each, no remainder), uneven division (e.g. $10.00 / 3 Members = $3.34/$3.33/$3.33, confirming the sum equals exactly 1000 cents and the extra cent goes to the first Member by join order), a trip with only individual-tagged expenses (Split is $0 each, all balances zero), a trip with a mix of shared and individual expenses (individual entries fully excluded from every Member's share and balance), and a single-Member "group" edge case if reachable (remainder logic degenerates cleanly, no divide-by-zero for zero Members — assert this is an unreachable/guarded state since a Group Trip has at least the Organizer as a Member).
  - [ ] Property/invariant test: for randomized (total cents, member count) inputs, assert `sum(perMemberShares) === totalSharedCents` always holds and the same inputs always produce the same per-Member output (determinism, AC #5).
  - [ ] Integration test (RLS): a non-Member of the trip cannot read balance/Split data for that trip, mirroring Story 7.1's RLS integration test.
  - [ ] UI test: empty-state trip shows "No expenses logged yet · Split: $0 each"; a trip with only individual expenses also renders a $0-each Split (since AC #2 excludes them entirely, this should visually match the empty-state numbers even though `expense_entries` is non-empty — worth an explicit test since it's a subtle distinction from AC #7's literal empty-log case).

## Dev Notes

- **AD-4** (RLS-only authorization keyed off `trip_members`): remains the sole binding Architecture Decision for this story, same as Story 7.1 — this story adds a calculation layer on top of the same RLS-protected `expense_entries` table, introducing no new tables or authorization surface.
- **Consistency Conventions** (Architecture Spine, "Data & formats" row): "Money as integer cents (currency: USD-only assumption for v1, not decided with user — flag if multi-currency needed)." This story is the one place in the codebase where money arithmetic (division, remainder distribution) actually happens, so the no-floating-point-math constraint is load-bearing here specifically — use integer division and modulo (`Math.floor`, `%` in TypeScript, or equivalent integer arithmetic) throughout `calculateSplit`, never `Number` division that could introduce a fractional cent.
- **Deterministic leftover-cent rule**: epics.md's Given/When/Then for this AC gives "e.g. to the first N Members by trip-join order" as an illustrative rule, not a mandated exact one — the binding requirement is only that the rule be *fixed and deterministic* and that `sum(shares) === total` exactly. This story adopts trip-join order (ascending) as the concrete rule per epics.md's own example, since no stronger alternative is specified anywhere in the source docs; flagging this as the story's chosen concrete instantiation of an otherwise-open "e.g." in the source.
- **UX-DR10** (empty/zero states): the Split view shares Story 7.1's exact empty-state copy — this story must not introduce a second/different empty-state string for the balance/Split portion of the same screen.
- No AD or UX-DR beyond AD-4 and UX-DR10 is bound to Group Expense Splitting per the Capability Coverage Map (`CAP-6 Group Expense Splitting | FR-19–FR-20 | AD-4 | UX-DR10`) — there is no AD-3 event-log requirement here (Expense Log/Split is plain CRUD/read-time aggregation, not an append-only event family) and no dedicated mockup or additional component spec beyond the general `{components.pill}`/`{components.avatar}` usage already covered in Story 7.1.
- **Netting formula for "running balance"**: neither epics.md nor the PRD specifies the exact signed-balance formula (fronted-minus-owed-share) — this is a reasonable, standard group-expense-splitting convention (net balance = what you paid in minus your fair share) inferred from general domain knowledge of expense-splitting apps (e.g. Splitwise-style netting), not sourced verbatim from a project doc. Flagged explicitly so a reviewer can confirm/adjust the formula against product intent before implementation locks it in.
- **Testing standards**: `calculateSplit`'s core arithmetic (even division, remainder distribution, exclusion of individual-tagged entries) should be exhaustively unit-tested with a fake/in-memory expense-entry list — no Supabase/RLS dependency needed for the pure-function tests. RLS/authorization behavior is tested at the integration level (real or local Supabase instance, two sessions), consistent with Story 7.1's testing approach and the codebase's general AD-4 verification pattern. The determinism/invariant property (`sum(shares) === total`) is a good candidate for a small property-based test (e.g. iterating many `(total, memberCount)` pairs) rather than a handful of hand-picked examples, since off-by-one-cent bugs in remainder distribution are easy to introduce and easy for a handful of examples to miss.

### Project Structure Notes

- Extends `lib/domain/expense/` (created in Story 7.1) with `calculateSplit.ts` — no new top-level directories. The route `app/trips/[tripId]/expenses/` (also created in Story 7.1) is extended, not duplicated, to render both the expense list and the balance/Split view on the same screen, consistent with EXPERIENCE.md's Information Architecture ("Expense Log — Shared/individual expense entries and running Split" as one surface, not two).
- No new `supabase/migrations/*` table is required for this story — `calculateSplit` reads `expense_entries` (Story 7.1) and `trip_members` (Epic 2) at query time; it does not persist a derived split/balance value, consistent with the read-time-derivation pattern AD-3 establishes for status elsewhere in the spine (even though Expense Log itself isn't part of the AD-3 event-log family, the same "derive at query time, don't denormalize" spirit is applied here by choice, not by an explicit AD-3 binding).
- No conflicts with the Architecture Spine identified. One judgment call worth flagging: the Structural Seed doesn't spell out whether `calculateSplit` belongs in `lib/domain/expense/` alongside `logExpense` (Story 7.1) or in a separate `lib/domain/split/` module — this story keeps it in `lib/domain/expense/` since the Capability → Architecture Map lists a single `lib/domain/expense` module for all of FR-19–FR-20, not two.

### Continuity Notes

- Story 7.1 establishes the `expense_entries` table (`trip_id`, `payer_member_id`, `amount_cents`, `tag`, `description`, `created_at`), its RLS policy keyed off `trip_members`, the `lib/domain/expense/logExpense` entry point, and the `app/trips/[tripId]/expenses/` route with its empty-state UI ("No expenses logged yet · Split: $0 each"). Story 7.2 must not duplicate or diverge from any of these: it reads from the same `expense_entries` table and RLS policy (no new table, no new authorization mechanism), extends the same route rather than creating a second one, and reuses the exact empty-state string rather than introducing a variant.
- Story 7.1 explicitly decided against writing any denormalized/cached "current split" value when an expense is logged (its Dev Notes: "no explicit 'recalculate' step or cached/denormalized split value is written by this story"). Story 7.2 must honor that decision by implementing `calculateSplit` as a pure read-time aggregation — introducing a cached split column at this stage would silently break Story 7.1's "immediately factors into the running Split without any separate manual recalculation step" guarantee (Story 7.1 AC #2) by creating a second source of truth that could drift from `expense_entries`.
- Both stories depend on Epic 2's Group Trip/Member model (`trip_members` — `user_id`, `trip_id`, `role: organizer | member`, and whatever join-order/timestamp field Epic 2 defines) per epics.md's wave table (Wave 3: Epic 7 unlocked by Epic 2). Story 7.2 additionally depends on Epic 2's `trip_members` exposing a usable "trip-join order" (e.g. `created_at` ascending) for the deterministic leftover-cent rule (AC #5) — confirm this field's exact name/shape against Epic 2's actual migration once implemented, since epics.md does not specify Epic 2's `trip_members` column list beyond `user_id`, `trip_id`, `role`.

### References

- [Source: epics.md#Story 7.2: Running Split Calculation]
- [Source: epics.md#Story 7.1: Expense Logging]
- [Source: epics.md#Epic 7: Group Expense Splitting]
- [Source: epics.md#Additional Requirements] (AD-4)
- [Source: epics.md#UX Design Requirements] (UX-DR10)
- [Source: epics.md#Capability Coverage Map] (CAP-6 Group Expense Splitting)
- [Source: epics.md#Epic Dependency Waves] (Wave 3 — Epic 7 unlocked by Epic 2)
- [Source: ARCHITECTURE-SPINE.md#Invariants & Rules] (AD-4)
- [Source: ARCHITECTURE-SPINE.md#Consistency Conventions] (Data & formats — integer cents)
- [Source: ARCHITECTURE-SPINE.md#Capability → Architecture Map] (Group Expense Splitting row)
- [Source: ARCHITECTURE-SPINE.md#Structural Seed]
- [Source: EXPERIENCE.md#Information Architecture] (Expense Log row)
- [Source: EXPERIENCE.md#State Patterns] (Empty — no expenses yet)
- [Source: prd.md#4.6 Group Expense Splitting] (FR-20)
- [Source: prd.md#Glossary] (Split definition)

## Dev Agent Record

### Agent Model Used

Not yet implemented

### Debug Log References

None yet

### Completion Notes List

None yet

### File List

None yet
