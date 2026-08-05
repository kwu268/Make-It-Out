# Story 8.2: Trip Overview Synthesis Screen

Status: ready-for-dev

## Story

As a user opening a Trip,
I want one glance-only Overview showing status across Thread, Itinerary, Tracker, and Expense Log,
so that I always land on the command-center view instead of hunting through sections.

## Acceptance Criteria

1. Given a Group Trip with any mix of Thread/Stage-Gate/Itinerary/Tracker/Expense-Log activity, when the user opens Overview, then it renders a synthesis row (Confirmations ring, Stage Gate status, Itinerary status) plus four flat nav cards (Thread, Itinerary, Trip Tracker, Expense Log) — nav cards navigate to their own screen, they do not expand in place (UX-DR3).
2. Nav cards and poll/structured-choice buttons across the product get real interactive elements with click behavior, not the inert `cursor:pointer` divs carried forward from the source demo (UX-DR14).
3. Given a Solo Trip, when the user opens Overview, then the Thread and Expense Log nav cards and the Stage Gate synthesis cell are omitted entirely — they are group-only surfaces per EXPERIENCE.md's Information Architecture — rather than rendered empty or disabled: Overview shows only the Itinerary and Trip Tracker nav cards plus a two-cell synthesis row (Confirmations ring, Itinerary status).
4. The signature slow-pulsing "live" status dot (2.2s ease-in-out) renders as the "this is live" cue and respects `prefers-reduced-motion` with a static-dot fallback (UX-DR9).
5. Overview's synthesis row, Stage Gate bar, and Compromise Itinerary card use real heading/landmark structure so assistive tech can navigate between them (UX-DR13).
6. Given a brand-new Trip, when Overview is viewed, then it shows quieted real zero-values ("0/6 confirmed," "Itinerary: not started") — never fabricated sample data (UX-DR10).
7. This story is necessarily last among the epics it summarizes — it depends on Thread (Epic 2), Tracker (Epic 4), and Expense Log (Epic 7) existing first.

## Tasks / Subtasks

- [ ] Build the Overview route and page shell (AC: 1, 3, 6)
  - [ ] Implement `app/trips/[tripId]/overview/page.tsx` as a Server Component: fetch the Trip, its type (solo/group), and the synthesis data described below; RLS (keyed off `trip_members`) is the only authorization check — no route-level membership re-check (AD-4), consistent with Story 1.1's established pattern
  - [ ] Determine Solo vs. Group by reading whatever discriminator Story 1.1 (solo creation) / Story 2.1 (group creation, which additionally creates one Shared Thread) actually established — epics.md does not fix an exact column/table name for this; confirm against the real migrations before writing the query (candidates: an explicit `trips.trip_type` enum column, or inferring "group" from the existence of a Thread row for the Trip). Do not invent a new discriminator if one already exists from Epic 1/2
  - [ ] Panel padding and nav-card grid gap use the `panel-padding`/`nav-card-gap` tokens from Story 8.1 (not a bespoke layout) per DESIGN.md Layout & Spacing's density-reduction rationale
- [ ] Compose the synthesis row from each owning domain's existing read/status logic (AC: 1, 3, 6)
  - [ ] Add a thin, read-only composition function (e.g. `lib/domain/trip/getTripOverview.ts`) that calls into each feature domain's own status-derivation logic rather than re-deriving status itself: `lib/domain/confirmation` for the Confirmations ring fraction (derived from `confirmation_events`, AD-3 — never a denormalized column), `lib/domain/stageGate` for current Stage Gate status (derived from `stage_gate_events`, AD-3), `lib/domain/itinerary` for itinerary status (First-Draft / Compromise / Replanned / not started) — Overview must never read raw event tables directly and recompute status in a second, potentially divergent way; it composes, it does not duplicate
  - [ ] Render the Confirmations ring using Story 8.1's `meter-ring` component with an `ariaLabel` announcing the full fraction ("3 of 5 confirmations"), never color/arc alone (NFR-8)
  - [ ] Render the Stage Gate status cell (Group Trips only) and Itinerary status cell using Story 8.1's `pill`/typography components — each carries a status word, never color-alone
  - [ ] Zero-state: a brand-new Trip renders real computed zero values ("0/6 confirmed," "Itinerary: not started") from the same composition function above, not a hardcoded/fabricated placeholder string (UX-DR10) — the zero state is just what the real query returns for an empty Trip, not a separate code path
- [ ] Build the four nav cards as real interactive elements (AC: 1, 2, 3)
  - [ ] Build a `NavCard` composed from Story 8.1's `card` component wrapping a real Next.js `<Link>` (or a `<button>` with `router.push`, if a non-link interaction is ever needed) — the whole card surface is the click target and it **navigates** to `app/trips/[tripId]/thread`, `/itinerary`, `/tracker`, `/expenses` respectively; it must not expand in place. This directly remediates the inert `cursor:pointer`-only `.navcard` divs called out in UX-DR14/EXPERIENCE.md's Accessibility Floor load-bearing remediation list
  - [ ] Group Trip: render all four nav cards (Thread, Itinerary, Trip Tracker, Expense Log)
  - [ ] Solo Trip: render only Itinerary and Trip Tracker nav cards — omit Thread and Expense Log entirely (not disabled/greyed, not present in the DOM) per EXPERIENCE.md's Information Architecture (Thread and Expense Log are explicitly group-trip-only surfaces)
  - [ ] Hover shifts card border to `success` per DESIGN.md Elevation & Depth; keyboard focus uses the Story 8.1 `focus` token (visible 2px `success` outline, 2px offset) since these are now real focusable elements
  - [ ] Note on the "poll/structured-choice buttons" half of AC 2: those buttons physically live on the Shared Thread screen (Epic 2, Stories 2.2/2.6), not on Overview. This story's own deliverable is the nav-card remediation; treat the poll/structured-choice-button remediation as something to verify is already satisfied by Epic 2's implementation (it should be, since Epic 2 landed UX-DR14 for the Override control and structured-choice buttons directly), not something to re-implement here. Flag it if Epic 2's build did not in fact remediate those elements
- [ ] Build the live status dot (AC: 4)
  - [ ] Add `components/ui/live-dot.tsx` to the Story 8.1 shared library (not delivered by Story 8.1 itself — epics.md scopes the live-dot build specifically to this story, unlike the AI "thinking" pulse half of UX-DR9, which Epic 1 already implemented for suggestion/itinerary generation, Stories 1.3/1.4) — a small `success`-colored dot with a 2.2s `ease-in-out` opacity/scale pulse as the signature "this is live" cue
  - [ ] Respect `prefers-reduced-motion: reduce` — render a static solid dot (no animation) instead of the pulse when the media query matches; this is one of only two continuously-animated elements allowed in the product (the other is the AI thinking pulse), and both must degrade the same way
  - [ ] Place the dot as Overview's "this is live" cue (e.g. adjacent to the synthesis row heading) signaling the data on screen reflects current derived status, not a stale snapshot
- [ ] Apply semantic landmark/heading structure (AC: 5)
  - [ ] Give Overview's synthesis row a real heading (`<h2>` or equivalent) and landmark region (`<section aria-labelledby="...">`) so assistive tech can navigate directly to it, per EXPERIENCE.md's Accessibility Floor semantic-structure requirement
  - [ ] Audit — do not rebuild — the Stage Gate bar (Epic 2, Story 2.2/2.3/2.4) and the Compromise Itinerary card (Epic 2, Story 2.5) for the same heading/landmark treatment, since UX-DR13's semantic-structure requirement names all three surfaces together even though the latter two live on the Thread screen, not Overview. If either is missing proper heading/landmark structure by the time this story runs, fix it in place rather than treating it as out of scope because it's "someone else's epic"
- [ ] Verify the Epic 6 disruption-banner interaction point is not broken (AC: 1)
  - [ ] Story 6.2 (Mid-Trip Replanning, Wave 4) posts "a persistent alert banner atop Overview" — reserve a banner-anchor slot atop the synthesis row (before/above it in DOM order) that Epic 6's banner component slots into without a layout rework, whether Epic 6 landed before or after this story in the actual build order (see Continuity Notes)

## Dev Notes

- **AD-3** (append-only event logs, status always derived, never denormalized): Overview's synthesis row is the clearest cross-cutting consumer of this rule — the Confirmations ring and Stage Gate status cell must call the same derivation logic Epic 4/Epic 2 already built (highest-sequence-row-wins), not a second ad hoc query against `confirmation_events`/`stage_gate_events`. Two different derivations of "current status" existing in the codebase — one for the detail screen, one for Overview — is exactly the drift AD-3 exists to prevent.
- **AD-12** (`lib/domain/itinerary` is the sole writer of itinerary content): Overview only *reads* itinerary status; `getTripOverview.ts` must call a read-only query exposed by `lib/domain/itinerary`, never write to it, and never let `lib/domain/discovery`/`lib/domain/disruption` be the thing Overview asks for itinerary status (those domains don't own itinerary state — `lib/domain/itinerary` does).
- **AD-4** (RLS-only authorization): Overview's data fetch is Trip-scoped like every other screen — no bespoke membership check in `app/trips/[tripId]/overview/page.tsx`, RLS via `trip_members` is the only gate.
- **UX-DR3**: the full behavioral contract for this story — synthesis row (three cells for Group, two for Solo) plus flat, non-expanding nav cards. This is an *explicit reversal* of an earlier accordion iteration (per DESIGN.md Layout & Spacing and EXPERIENCE.md Information Architecture) — do not reintroduce inline expand/accordion behavior on the nav cards; that combination was tried and reverted for feeling like "too much on screen."
- **UX-DR9**: two distinct animated elements are governed by this UX-DR — the AI thinking pulse (already built in Epic 1) and the live status dot (built here, in this story). Both share the same `prefers-reduced-motion` static-fallback obligation; do not treat this story's dot as a new, independent animation pattern — reuse the same reduced-motion detection approach (e.g. a shared `usePrefersReducedMotion` hook or CSS `@media (prefers-reduced-motion: reduce)` block) Epic 1 already established, rather than inventing a second mechanism.
- **UX-DR13**: covers three surfaces together — Overview's synthesis row (built here), the Stage Gate bar and Compromise Itinerary card (built in Epic 2, audited here). See the Tasks list above and Continuity Notes below for why this story is where the cross-epic accessibility audit closes out, even though two of the three surfaces aren't physically on the Overview screen.
- **UX-DR14**: this story's nav cards are one of the three concrete remediation targets named in EXPERIENCE.md's load-bearing per-element list (Override `<button>`, poll/nav-card real interactive elements, Tracker row `tabindex`/`aria-expanded`) — the nav-card half is this story's to close; the Override control (Story 2.4) and Tracker row (Story 4.1) halves were already closed by their owning stories.
- Also relevant, not directly cited in this story's AC but worth flagging: **UX-DR15** (open gap) — no responsive breakpoints or 200%-zoom/OS-text-scaling reflow behavior were decided for Overview's 3-cell synthesis row / 4-card grid. Build against the fixed-width desktop/laptop assumption the mockups used and do not invent breakpoint values; flag this as still-open rather than silently deciding it inside this story.
- Testing standards: component/integration test the synthesis row against each of the Group/Solo/zero-state AC scenarios (3 distinct render paths: Group with activity, Solo, brand-new empty Trip) rather than only the happy path. Accessibility test: automated contrast/aria checks (`jest-axe` or equivalent) on the synthesis row and nav cards; a keyboard-only pass confirming every nav card is reachable via Tab and activates via Enter/Space; a manual or `prefers-reduced-motion`-emulated test confirming the live dot renders static under reduced motion.

### Project Structure Notes

- Continues the `app/trips/[tripId]/overview/` route already reserved in ARCHITECTURE-SPINE.md's Structural Seed (`overview/ # synthesis row + nav cards`) — this story is what actually fills that reserved slot in, rather than introducing a new route.
- Consumes `components/ui/*` from Story 8.1 (`card`, `pill`, `meter-ring`, `avatar`, `button`) and adds one new shared component this story is responsible for (`components/ui/live-dot.tsx`) back into that same shared library — do not create a one-off, Overview-only copy of the dot; other screens (e.g. a future "live" indicator on Tracker) may reuse it.
- `lib/domain/trip/getTripOverview.ts` is new composition logic, not a new domain area — it must import only from the other domain modules' own exported read functions (`lib/domain/confirmation`, `lib/domain/stageGate`, `lib/domain/itinerary`), never reach past them into raw tables, consistent with each of those domains' own AD-3/AD-12 ownership of their status derivation.

### Continuity Notes

This story sits in Wave 5, the only story-level wave in the entire plan that isn't a same-epic successor to the wave before it — its prerequisite set is far larger than "the previous story in Epic 8" (Story 8.1). Specifically, per epics.md's Epic Dependency Waves table, Story 8.2 is unlocked only after:

- **Story 8.1** (Wave 1) — the token/component library this story consumes directly (`card`, `pill`, `meter-ring`, `avatar`, `button`, focus ring).
- **Epic 2 — Group Discovery & Stage Gate** (Wave 2) — establishes the Shared Thread route, the Stage Gate event log and its derived-status logic, the Compromise Itinerary card, and (critically for this story's Solo/Group branching) whatever discriminator marks a Trip as "Group" (a Group Trip is the one that gets a Shared Thread created for it, per Story 2.1). Overview's Stage Gate synthesis cell and Thread nav card do not make sense — and cannot be correctly tested — until Epic 2 is real, not stubbed.
- **Epic 4 — Confirmation Capture & Trip Tracker** (Wave 2) — establishes the Confirmations event log and its derived booked/pending status, which the synthesis row's meter-ring reads directly. The Trip Tracker nav card destination (`app/trips/[tripId]/tracker`) must exist and be populated, not a stub route.
- **Epic 7 — Group Expense Splitting** (Wave 3) — establishes `app/trips/[tripId]/expenses` as the Expense Log nav card's destination. Note Expense Log has **no** synthesis-row cell of its own (the row is only ever Confirmations/Stage Gate/Itinerary) — it's represented on Overview solely via its nav card, so this dependency is narrower than Epic 2/4's (routing only, not a synthesis-row data read).

Practically, by the time this story is implemented, Epics 1 through 4 and 7 (and, per the wave table, likely Epics 3, 5, and 6 too, since Wave 5 only requires Waves 1–3 to be *unlocked* but real build order will typically have finished the intervening waves) are stable, already-built surfaces — not draft/in-progress features to design around. Treat their screens and domain read functions as a fixed contract to compose against, not something this story has license to redesign.

**Specific ordering tension worth flagging to the team:** Story 6.2 (Epic 6, Wave 4 — i.e., scheduled *before* this story) requires "a persistent alert banner atop Overview." That implies some minimal `app/trips/[tripId]/overview/` route already exists by Wave 4, even though this story (Wave 5) is nominally the one that builds Overview out. In practice this means either (a) an earlier story (most likely Story 1.1, which references an Overview-adjacent route in the Structural Seed scaffold) already stubs a bare Overview page that Epic 6 anchors its banner to and this story fleshes out, or (b) Epic 6's banner work must itself land after this story despite the wave table's nominal ordering. This story must not assume a green field: check whether a disruption banner already renders atop Overview before laying out the synthesis row, and reserve the banner-anchor slot (see Tasks) so neither build order breaks the other's layout.

**What must not break:** Epic 2/4/7's own screens and their status-derivation logic. Overview is a read-only aggregator; a bug in this story's composition function must never be "fixed" by changing how `lib/domain/stageGate`, `lib/domain/confirmation`, or `lib/domain/itinerary` derive status internally — those are owned by their respective epics' invariants (AD-3, AD-12), and Overview conforms to them, not the other way around.

### References

- [Source: epics.md#Story 8.2: Trip Overview Synthesis Screen]
- [Source: epics.md#Epic 8: Design System & Overview]
- [Source: epics.md#Epic Dependency Waves] (Wave 5 row and its "Unlocked by" column)
- [Source: epics.md#Story 6.2: Restructured Itinerary Proposal + Alert] (disruption banner "atop Overview")
- [Source: epics.md#Story 2.1: Create a Group Trip and Shared Thread] (Group Trip creates a Shared Thread — solo/group discriminator basis)
- [Source: epics.md#UX Design Requirements] (UX-DR3, UX-DR9, UX-DR10, UX-DR13, UX-DR14, UX-DR15)
- [Source: DESIGN.md#Layout & Spacing] (accordion-to-flat-nav-card correction, `panel-padding`/`nav-card-gap`)
- [Source: EXPERIENCE.md#Information Architecture] (Overview description; Thread/Expense Log as group-only surfaces)
- [Source: EXPERIENCE.md#Component Patterns] (Nav card, ring meter behavioral rules)
- [Source: EXPERIENCE.md#State Patterns] (Empty — new trip; Disruption/alert)
- [Source: EXPERIENCE.md#Interaction Primitives] (live status dot, `prefers-reduced-motion`)
- [Source: EXPERIENCE.md#Accessibility Floor] (semantic structure requirement naming synthesis row + Stage Gate bar + Compromise Itinerary card together; load-bearing nav-card remediation)
- [Source: ARCHITECTURE-SPINE.md#AD-3 — StageGate, Confirmation-review, and Disruption are append-only event logs, not mutable-field state]
- [Source: ARCHITECTURE-SPINE.md#AD-4 — Authorization is RLS-only for user-facing code; service-role jobs are a named, scoped exception]
- [Source: ARCHITECTURE-SPINE.md#AD-12 — Post-replan itinerary content has exactly one writer]
- [Source: ARCHITECTURE-SPINE.md#Structural Seed] (`overview/` route reservation)

## Dev Agent Record

### Agent Model Used

Not yet implemented

### Debug Log References

None yet

### Completion Notes List

None yet

### File List

None yet
