# Story 3.2: In-App Notifications Inbox

Status: ready-for-dev

## Story

As a Member,
I want a Notifications screen showing my Nudges, price alerts, and disruption alerts,
so that I have one place to see what needs my attention.

## Acceptance Criteria

1. Given one or more `notifications` rows for the signed-in user, when they open the global Notifications nav item, then they see each as an inbox entry.
2. Given a user with no notifications yet, when they open the screen, then it shows "No notifications yet" — never a fabricated sample entry (UX-DR10).
3. Given the Notifications screen is rendered for any signed-in user, then RLS ensures a user only ever sees `notifications` rows where they are the recipient (AD-4) — no route-level or Server Action re-implementation of a "is this my notification" check.

## Tasks / Subtasks

- [ ] Build the Notifications route (AC: #1, #2)
  - [ ] Create `app/notifications/` (global nav-level route, per ARCHITECTURE-SPINE.md's Structural Seed convention of app-level routes for global surfaces like the Trips list and Trip entry/creation selector — Notifications is a global nav item per EXPERIENCE.md's Information Architecture, not nested under `app/trips/[tripId]/`, since a user's notifications span all of their Trips).
  - [ ] Route reads `notifications` rows for the signed-in user via the Supabase adapter, ordered newest-first (`created_at desc`), relying entirely on the RLS policy shipped in Story 3.1's migration for scoping to the current recipient (AC #3) — the query itself just selects from `notifications` with no manual `WHERE recipient_id = ...` re-check layered on top (RLS already enforces it; adding a redundant app-level filter is fine defensively but must never be the *only* enforcement mechanism).
  - [ ] Render each row as an inbox entry: `kind` (nudge / price_drop / disruption), a human-readable summary derived from `payload`, and a relative timestamp ("18h ago") consistent with the mono `data`/`eyebrow` typography roles used elsewhere for timestamps (UX-DR1).
- [ ] Empty state (AC: #2)
  - [ ] When the query returns zero rows, render "No notifications yet" exactly, matching the EXPERIENCE.md State Patterns / UX-DR10 empty-inbox convention — no placeholder/sample notification card.
- [ ] Global nav entry point
  - [ ] Add a "Notifications" item to the global nav (alongside Trips list and Settings, per EXPERIENCE.md's Information Architecture "Global" tier) linking to `app/notifications/`.
  - [ ] Nav item and inbox entries are real focusable interactive elements (links/buttons), not inert `cursor:pointer` `div`s, consistent with the UX-DR14 remediation pattern applied product-wide (this screen wasn't one of the demo mockups explicitly named in UX-DR14's per-element list, but the same "no inert div" standard applies to all new interactive elements built in this codebase).
- [ ] Read/unread handling (supporting AC #1)
  - [ ] Use the `read_at` column already present on `notifications` from Story 3.1's migration: mark a notification read (set `read_at`) when the user views/opens it, via a Server Action scoped by RLS (no separate authorization check). This is a reasonable minimal-viable read-tracking behavior inferred from "inbox" semantics — epics.md's AC text for this story does not explicitly require read/unread UI, so keep this minimal (e.g. no unread-count badge is required by any AC) and do not over-build beyond what AC #1–#3 ask for.
- [ ] Accessibility (cross-cutting per NFR-8/UX-DR13)
  - [ ] Use semantic list/landmark structure for the inbox entries (e.g. an `<ol>`/`<ul>` of entries or a table with proper headers) so assistive tech can navigate the list, consistent with the Accessibility Floor's semantic-structure requirement.
- [ ] Tests
  - [ ] Integration/RLS test: a user querying `notifications` only ever receives rows where they are the recipient, verified against Supabase's RLS policy directly (e.g. via a test using two different authenticated test users, confirming cross-user isolation) rather than only unit-testing the route's query-building code.
  - [ ] Component/unit test for the empty state rendering "No notifications yet" when zero rows are returned.

## Dev Notes

- **AD-4** is the primary governing constraint: RLS keyed off the recipient's identity (via `trip_members`/the `notifications.member_id`/`recipient_id` column) is the *only* authorization check for who can see a `notifications` row. `app/notifications/*` connects only with the anon/authenticated Supabase client — never `service_role` — and must not re-implement a manual ownership check in application code (that would be a redundant, easily-drifting second authorization mechanism, which AD-4 exists to prevent).
- **UX-DR10** governs the empty state: "No notifications yet" with no fabricated Nudge/price-drop/disruption sample entries, matching the same quieted-zero-state principle already applied to Overview/Tracker/Thread/Expense Log/Trips-list empty states elsewhere in the product.
- **UX-DR1** (token layer): timestamps and any numeric/label content in inbox entries use the `data`/`eyebrow` monospace typography roles per DESIGN.md's established convention for timestamps ("Nudge sent 18h ago") — no hardcoded font values.
- **NFR-8 / UX-DR13** (accessibility floor): while this story's ACs don't call out a live-region requirement (the inbox is a static list users navigate to, not a silently-updating surface like the Thread), still apply the general semantic-structure requirement (headings/landmarks) so the screen is navigable by assistive tech, and avoid color-alone signaling if a `kind`-specific visual treatment (e.g. an icon or pill per kind) is added — pair any such visual cue with a text word.
- This story only reads from the `notifications` table shipped in Story 3.1's migration — it does not create any new tables or call `notify()` itself. There is nothing to populate the inbox with yet until Story 3.3 wires the nudge sweep into `notify()`; this story can and should be built/tested against manually-inserted or test-seeded `notifications` rows in the interim (e.g. via a test fixture that inserts a row directly, bypassing `notify()`, purely for this story's own test/dev purposes — that is not a violation of AD-9's "only writer" rule, which governs application code paths, not test fixtures).
- **Testing standard**: prefer an RLS-level integration test (two distinct authenticated test users, confirm cross-user row isolation) over a unit test that only exercises the route's query-building logic in isolation — RLS bugs are exactly the kind of thing that a mocked-out unit test would miss, and AD-4's whole premise is that RLS itself is the enforcement point.

### Project Structure Notes

- Aligns with the Structural Seed's `app/*` global-route convention. ARCHITECTURE-SPINE.md's Structural Seed tree shows `app/(auth)/`, `app/trips/[tripId]/*`, and `app/trips/new/` explicitly, but does not spell out a top-level `app/notifications/` path — this is a reasonable, minimal extension of the same tree for a global (non-Trip-scoped) nav surface, consistent with how EXPERIENCE.md's Information Architecture lists Notifications as a "Global" tier surface alongside Trips list and Settings (which also aren't spelled out in the Structural Seed's abbreviated tree, but are clearly implied as global routes). Flagging this as an inferred structural detail rather than one explicitly named in the architecture doc.

### Continuity Notes

- Story 3.1 establishes the `notifications` table (with its RLS policy already in place from that story's migration) and the `notify()` domain function. This story is a pure read/UI layer on top of that table — it must not modify Story 3.1's migration, `notify()`'s signature, or its "only writer" invariant (AD-9). If this story's read/unread feature needs an `UPDATE` on `read_at`, that update must still go through RLS-scoped access (the recipient updating their own row), not a new code path that reads/writes `notifications` outside the established RLS/AD-4 pattern.
- Do not assume any `notifications` rows exist yet from real production flows — Story 3.3 (next in this epic) is what first causes `notify()` to actually be called from a real trigger (the nudge sweep). This story's empty-state path (AC #2) is in fact the *only* path that will render correctly until Story 3.3 lands, so verify the empty state carefully.

### References

- [Source: epics.md#Story 3.2: In-App Notifications Inbox]
- [Source: epics.md#AD-4]
- [Source: epics.md#UX-DR10]
- [Source: ARCHITECTURE-SPINE.md#AD-4 — Authorization is RLS-only for user-facing code; service-role jobs are a named, scoped exception]
- [Source: ARCHITECTURE-SPINE.md#Structural Seed]
- [Source: EXPERIENCE.md#Information Architecture — Global | Notifications row]
- [Source: EXPERIENCE.md#State Patterns — Empty (inbox) row]

## Dev Agent Record

### Agent Model Used

Not yet implemented

### Debug Log References

None yet

### Completion Notes List

None yet

### File List

None yet
