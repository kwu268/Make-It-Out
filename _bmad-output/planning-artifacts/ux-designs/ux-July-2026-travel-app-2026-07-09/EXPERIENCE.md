---
name: TripCommand
status: final
sources:
  - _bmad-output/planning-artifacts/prds/prd-July-2026-travel-app-2026-07-09/prd.md
  - _bmad-output/planning-artifacts/briefs/brief-July-2026-travel-app-2026-07-08/brief.md
  - _bmad-output/planning-artifacts/briefs/brief-July-2026-travel-app-2026-07-08/addendum.md
updated: 2026-07-10
---

# TripCommand — Experience Spine

`[ASSUMPTION: product name "TripCommand" — see DESIGN.md Brand & Style for the full note.]`

## Foundation

Web-only, responsive, single-surface (PRD §13, brief Non-Goals — no native app or mobile-web PWA in v1; mobile is an explicit later-growth item). Built on React + Tailwind + shadcn/ui; `DESIGN.md` is the visual identity reference for every token and component named below. Stakes level is consumer-leaning internal: solo-built, but real friend groups planning real trips with real money and dates — closer to consumer rigor than a throwaway internal tool, without enterprise compliance overhead. Dark-first with full light-mode support.

## Information Architecture

| Tier | Surface | Reached from | Notes |
|---|---|---|---|
| Global | Trips list | App entry | All of a user's Solo and Group Trips. |
| Global | Trip entry/creation | Trips list | Solo vs. group entry-point selector (PRD §12). |
| Global | Notifications | Global nav | In-app inbox for Nudges, price-drop alerts, disruption alerts — email is the fallback channel, no push/PWA in v1. |
| Global | Settings | Global nav | Account, dark/light mode. |
| Per-Trip | Overview | Trip entry / trips list | Landing hub for every Trip open — synthesizes status across Thread/Itinerary/Tracker/Expense Log in one glance (e.g. "3/5 confirmed, Stage Gate awaiting Marcus, next: approve compromise itinerary"). This is the surface that carries the command-center identity on every open. |
| Per-Trip | Solo Discovery Q&A | Overview (solo trips only) | Guided vibe/budget/preference intake (FR-1–FR-4). |
| Per-Trip | Shared Thread | Overview nav card (group trips only) | Group-only; discovery Q&A, Compromise Itinerary, polls, Stage Gate, in-trip. |
| Per-Trip | Itinerary | Overview nav card | First-draft → adjusted day-by-day plan. |
| Per-Trip | Trip Tracker | Overview nav card | Confirmations table, spend-by-category chart, price-watch sparkline. |
| Per-Trip | Expense Log | Overview nav card (group trips only) | Shared/individual expense entries and running Split. |
| Per-Trip | Concierge | Persistent affordance, gated to v1.1 | On-demand logistics/backup-plan chat (FR-21–FR-22) — visible as an affordance but not functional in the Must-have MVP. |

Overview renders as a synthesis row (three cells: Confirmations ring, Stage Gate status, Itinerary status) plus four **flat nav cards** (Thread, Itinerary, Trip Tracker, Expense Log) — not an accordion. This was an explicit correction: an earlier iteration rendered those four sections as collapsed accordion cards with inline expand, and a later iteration also inlined the spend chart, price-watch sparkline, and full Confirmation table directly on Overview. Both were reverted — the combination read as too much on one screen. Overview's job is a fast glance; a nav card's whole surface is a click target that **navigates to that section's own screen** — it does not expand in place. Detail (charts, tables, full history) lives one click away on the dedicated Tracker/Thread/Itinerary/Expense Log screens.

→ Composition reference: `mockups/demo-overview-v2.html` (lean Overview), `mockups/demo-tracker.html` (Tracker screen), `mockups/demo-thread.html` (Shared Thread). Spine wins on conflict — in particular, ignore `.working/demo-overview.html` (v1, accordion) and `.working/final-blend-preview.html`, both superseded and left un-promoted.

## Voice and Tone

Brand voice and aesthetic posture live in `DESIGN.md`; this is microcopy only — calm and competent, informational rather than exclamatory, never mascot-y.

| Do | Don't |
|---|---|
| "Awaiting Marcus" | "Marcus hasn't responded yet!" |
| "Jordan advanced without Marcus's answer · just now" (Override system message — states what happened and who was skipped, plainly) | "Jordan took control!" or hiding what happened |
| "↓ $12" with "Refund-eligible since booking" | "You saved money! 🎉" |
| "Nudge sent to Marcus 18h ago · Override available after 48h" | "Still waiting on Marcus... 😬" |
| "Approve Day 4–5 compromise itinerary?" | "Time to vote! Let's lock this in!" |
| "3/5 confirmed" / "1 item awaiting Marcus" | "Almost there, keep going!" |
| A quieted early-state line describing the actual zero state (e.g. "0/6 confirmed · Itinerary: not started") | Fabricated sample data, or "Nothing here yet, get started!" filler |

## Component Patterns

Behavioral only — visual specs live in `DESIGN.md.components`.

| Component | Use | Behavioral rules |
|---|---|---|
| Nav card (`{components.card}`) | Overview | Whole card is a click target that **navigates** to the section's own screen (Thread/Itinerary/Tracker/Expense Log). Does not expand in place — this was an explicit correction after an accordion version felt like too much combined with the synthesis row and inline charts. Hover shifts border to `{colors.success}` per `DESIGN.md` Elevation & Depth. |
| Tracker grouped flight row (`{components.card}` row + `{components.pill}`) | Trip Tracker | Individual Confirmations of the same item type (e.g. four Members' flights) group into one row ("Flights — 3/4 confirmed") with a chevron. Click **expands/collapses that single row only** (not the whole page or table) to reveal per-Member detail (name, dates, price, status). Shared Confirmations (Airbnb, rental car) always render as their own single row and never expand — they have only one owner already. |
| Stage Gate bar (`{components.card}`) | Shared Thread | Shows a chip per Member: done (`{colors.success}`) or waiting (`{colors.warning}`), a Nudge note ("Nudge sent to Marcus 18h ago"), and an Override control that appears once the 48h Nudge window has elapsed (FR-7, FR-8). Once resolved (all-answered or Override), the bar **collapses to a compact resolved summary line** ("✓ Stage advanced") — it does not disappear, preserving a visible record, consistent with the transparency principle set for Override. |
| Structured choice buttons (`{components.button-secondary}`) | Stage Gate questions with a bounded answer set | Reuses the poll/vote button pattern (2–4 options, one tap to answer) whenever a Stage Gate question has a bounded answer set (e.g. "Blue Lagoon: AM or PM?"). Reduces AI misinterpretation risk versus parsing free text. Free text is reserved for genuinely open-ended questions (e.g. Solo Discovery's vibe description) — see Key Flows gap note on Solo Discovery's exact question sequence. Rendered as a `role="group"` (or native `fieldset`/`legend`) with `aria-labelledby` pointing at the question text, not a bare wall of buttons. |
| Poll/vote card (`{components.card}` + pill tally, option buttons in `{components.button-secondary}`) | Shared Thread, itinerary approval (FR-10) | Question text, 2 option buttons (e.g. "Approve" / "Request adjustment") in `{components.button-secondary}`, and a live tally of per-Member responses (name + approved/pending pill) visible to every Member — no private ballot. The card is a named `role="group"` with `aria-labelledby` pointing at the question, so assistive tech announces the question-plus-tally as one unit rather than an undifferentiated set of `div`s. |
| Message bubble (`{components.message-bubble}`) | Shared Thread | Own messages right-aligned, `{colors.accent}`-tinted. Other Members' messages left-aligned with name + `{components.avatar}` on the left. AI messages visually distinct: `{colors.success}`-tinted bubble and avatar. No typing/online presence anywhere in the thread — history plus Stage Gate answered/outstanding status is the only "presence" signal, by design. |
| Avatar (`{components.avatar}`) | Message bubble (Shared Thread), Tracker per-Member rows | Circular initials chip, no independent interactive behavior — always paired with a name label, never the sole identifier of who sent a message or owns a Confirmation. AI avatar uses the `{colors.success}`-tinted swap defined in DESIGN.md. |
| Ring meter (`{components.meter-ring}`) | Overview synthesis row, Tracker | Fill = the relevant status color (success for Confirmations), track = the same hue at low opacity. Center label is the raw fraction ("3/5"), always paired with an aria-equivalent announcing the full sentence. |
| Bar chart (`{components.bar-chart}`) | Trip Tracker | "Confirmed spend by category" — single accent hue for every bar, sorted descending, direct `$` labels at each bar's end. Not interactive beyond a hover value tooltip. |
| Sparkline stat tile (`{components.sparkline}`) | Trip Tracker | "Price watch" — one tracked flight's price history (FR-16), history de-emphasized, current point emphasized, signed delta callout. |

## State Patterns

| State | Surface | Treatment |
|---|---|---|
| Empty (new trip) | Overview, Tracker, Thread | Same layout as a populated trip, with zero/quieted values ("0/6 confirmed," no Stage Gate open, "Itinerary: not started") — never fabricated sample data standing in for real content. |
| Empty (no expenses yet) | Expense Log | "No expenses logged yet · Split: $0 each" — same quieted-zero-state principle as Overview/Tracker/Thread, not fabricated sample line items. |
| Empty (first trip) | Trips list | "No trips yet" plus the Trip entry/creation CTA — never a placeholder/sample trip card. |
| Empty (inbox) | Notifications | "No notifications yet" — no fabricated Nudge/price-drop/disruption entries. |
| Loading | Shared Thread, Itinerary, Solo Discovery Q&A | Inline "thinking" indicator as a subtle pulse on the AI's `{components.avatar}` during itinerary/suggestion generation (also covers Solo Discovery's destination-suggestion and First-Draft Itinerary generation, FR-2/FR-3) — no blocking spinner or full-page loader. Respects `prefers-reduced-motion`: falls back to a static "generating…" label instead of a pulsing animation when reduced motion is requested. |
| Error — parsing failure | Confirmation entry (FR-12/FR-13) | A screenshot/email that fails to parse surfaces as an inline system message in context, falling back to typed entry (FR-11). Never a dead-end modal or a silently discarded submission. |
| Error — provider unavailable | Trip Tracker (price-watch sparkline, pre-booking price surfacing) | PRD §10 Reliability NFR: when the Price-Shopping/Flight-Status provider API is unavailable, the sparkline/price surface shows an explicit "unable to refresh — last checked [timestamp]" state rather than silently continuing to display the last-fetched price as if it were current. |
| Disruption / alert | Overview, Shared Thread | FR-17/FR-18: a persistent alert banner at the top of Overview, **and** the AI posts the proposed restructured itinerary as a message in the Shared Thread — prominent and part of the group's permanent record, consistent with the in-app + email notification channel already set for Nudges and price alerts. |
| Resolved Stage Gate | Shared Thread | Collapses to a compact resolved summary line and **stays visible** rather than disappearing — a visible record, same transparency principle as Override. |

## Interaction Primitives

- Thread messages, Stage Gate status changes, and poll updates appear **without manual refresh**, targeting under 2 seconds end-to-end (PRD §10 Performance NFR — Shared Thread interactions are replacing a live group chat; lag reads as a regression, not a rounding error). See Accessibility Floor for how these silent updates are announced to screen-reader users.
- **No presence or typing indicators** anywhere in the product, by design — Shared Thread presence is history plus Stage Gate answered/outstanding status only (no online/last-seen, no "Marcus is typing…").
- **No optimistic-UI complexity** beyond a standard send-then-confirm for MVP.
- **Confirm-before-action** is reserved for genuinely hard-to-reverse operations: deleting a trip, deleting source confirmation material (PRD §11 Retention policy). The Organizer Override needs **no** extra confirmation dialog — it is already a deliberate, transparently-logged action (the system message *is* the confirmation, visible to the whole group after the fact).
- The signature slow-pulsing status dot (2.2s ease-in-out, the "this is live" cue) and the AI "thinking" avatar pulse are the only two continuously-animated elements in the product; both **must** respect `prefers-reduced-motion: reduce` with a static fallback (a solid dot; a static "generating…" label) rather than running unconditionally.

## Accessibility Floor

- Every status or data-viz element carries a text or `aria-label` equivalent and is **never color-alone**: the Confirmations ring meter announces "3 of 5 confirmations," not just a colored arc; every `{components.pill}` carries a status word (CONFIRMED, PENDING) alongside its color.
- Full keyboard operability, with visible focus states, for: nav cards, structured-choice/poll buttons, the Override control, and the expandable Tracker flight row. The focus indicator is `DESIGN.md`'s `{focus.ring}` token — a 2px `{colors.success}` outline with a 2px offset, mirroring the hover border-color-shift convention already defined for these same elements — not a bare assertion of "visible focus states" with no mechanism.
- **Live-region announcements for silent updates:** because Thread messages, Stage Gate resolution, and poll tally changes all appear without manual refresh (see Interaction Primitives), each is paired with an `aria-live="polite"` region (or an equivalent visually-hidden status element) so a screen-reader user is told the update happened instead of it landing as a silent DOM change: a new Thread message, a Stage Gate collapsing to its resolved summary line, a poll tally shifting, and the Override system message all announce. Updates are throttled/coalesced (e.g. batched into a single announcement per short window) so simultaneous updates — several Members answering a poll at once — don't flood the screen-reader announcement queue.
- **Semantic structure:** heading hierarchy and landmark regions are required for Overview's synthesis row, the Stage Gate bar, and the Compromise Itinerary card, so assistive tech can navigate between them rather than reading one undifferentiated stream. Poll cards (and structured-choice button groups) are exposed as a named group — `role="group"` with `aria-labelledby` pointing at the question text, or a native `fieldset`/`legend` — rather than a bare set of `div`s, per the Component Patterns rows above.
- **Load-bearing build note (per-element remediation, corrected against the actual demo markup):**
  - The Override control (`mockups/demo-thread.html`'s `override-btn`) already has a real `onclick` handler on a `div` — it needs to become a real, focusable `<button>` element carrying that same handler.
  - The `.poll-btn` divs and `mockups/demo-overview-v2.html`'s `.navcard` divs have **no `onclick` at all** in the demos — they are currently inert, styled only with `cursor:pointer`. These need both a real interactive element (`<button>`) **and** the click behavior added; they are not "broken interactive" — they are not yet interactive.
  - The expandable Tracker row (`mockups/demo-tracker.html`) is a `<tr onclick="toggleFlights()">`, not a `div` — a table row cannot simply become a `<button>`. It needs `tabindex`, keydown handling (Enter/Space), and `aria-expanded` placed on a control within the row (e.g. the chevron), rather than the row itself becoming a button.
  - In every case, div/tr-onclick is not acceptable for anything a keyboard or screen-reader user needs to activate, and none of these shortcuts may carry forward from the demo HTML into production code.
- Status colors (`{colors.success}`, `{colors.warning}`, `{colors.danger}`) and `{colors.text-faint}` were each computed against every surface they render text on and cleared 4.5:1 WCAG text contrast (light-mode `warning` and both `text-faint` values were darkened/lightened and re-verified after the original hexes failed) — see `DESIGN.md` Colors for the corrected values, computed ratios, and why the chroma-floor check doesn't apply here.

## Responsive & Platform

Single responsive web surface — no native app, no mobile-web PWA in v1 (brief Non-Goals, PRD §13); mobile is an explicit later-growth item revisited once the core loop is proven. **Gap:** no breakpoint values or mobile-stacking/collapse behavior were decided in this design session — all mockups were rendered at a fixed illustrative browser-frame width (~640–1080px). Responsive behavior below desktop/laptop width is undecided and should not be inferred from the demo files' fixed widths. This same gap extends to 200% browser zoom and OS-level text-size scaling: the compact monospace stat tiles (12.5px data, 9.5px eyebrow labels) and the 3-column synthesis row have no defined reflow behavior at zoom either, and should not be assumed to degrade gracefully until breakpoint/reflow behavior is designed.

## Key Flows

### Flow 1 — UJ-1: Maya plans a trip with no destination in mind (solo)

1. Maya opens the app and selects the "no destination" solo entry point (Trip entry/creation).
2. A guided sequence of questions asks about vibe, budget, and preferences (FR-1) — free-text answers, since this is a genuinely open-ended intake, not a bounded Stage Gate question.
3. The app returns a set of destination suggestions, each with a distinct, answer-grounded reason (FR-2).
4. **Climax:** the destinations are reasoned specifically from her answers, not a blank search box — this is the moment that proves the app isn't generic AI starting from zero.
5. She picks one; the app builds a First-Draft Itinerary around it (FR-3).
6. She specifies a travel window; the app searches and surfaces flight options via a Price-Shopping API (FR-4), each timestamped per the Reliability NFR.
7. **Resolution:** she has a draft itinerary and real flight options to act on. She books on the provider's own site and forwards the confirmation back into the Trip Tracker (FR-11–FR-13).
8. **Edge case:** if none of the suggestions land, she answers further questions and gets a refreshed set (FR-1 consequence).

**Gap:** Solo Discovery's exact question sequence and screen-by-screen UI were not designed or mocked in this session — no `mockups/demo-solo-discovery.html` exists, and the memlog does not specify the question flow beyond "vibe, budget, preferences." This Key Flow follows the PRD's UJ-1 narrative; the actual intake screens remain undesigned.

### Flow 2 — UJ-2: Jordan, Priya, Marcus, and Elena get their annual trip out of the group chat

Jordan creates the Group Trip and invites Priya, Marcus, and Elena into one Shared Thread. *(Mapping note: the approved Shared Thread mockup, `mockups/demo-thread.html`, renders this scenario from Jordan's first-person view — labeled "You" — with "Sam" standing in for Elena as an illustrative name. The flow below uses the PRD's actual UJ-2 names throughout.)*

1. The AI runs the Stage-Gated Q&A (FR-6): a question at each stage, no advance until every Member answers.
2. Preferences split: Jordan and Priya want the Golden Circle detour; Marcus and Elena want the South Coast hike.
3. The AI finds overlap and proposes a **Compromise Itinerary** blending both (FR-9): Golden Circle in the morning, South Coast waterfalls into the evening, back on the Ring Road by evening.
4. The group approves via an in-thread poll (FR-10) — Jordan, Priya, and Elena approve quickly; **climax:** the compromise lands well enough that the group actually commits, rather than the plan dying in negotiation.
5. Later, a new Stage Gate opens (Blue Lagoon slot: AM or PM) using structured choice buttons. Jordan, Priya, and Elena answer; **Marcus goes quiet.**
6. The system sends Marcus an automatic Nudge after the configured window (FR-7).
7. 48 hours pass with no response. Jordan, as Organizer, sees the Override control appear and clicks "Advance without Marcus" (FR-8).
8. The Stage Gate collapses to a resolved summary line, and a system message posts transparently to the whole thread: "Jordan advanced without Marcus's answer · just now" — visible to every Member, reinforcing trust and discouraging override overuse (PRD SM-C1).
9. **Resolution:** Overview and Trip Tracker now show a fully tracked trip in progress — confirmations rolling in (3/5), a running expense Split building as Jordan books the shared Airbnb and each Member logs their own flight, and no Stage Gate stalled past the 48h window (PRD SM-2). Realizes FR-5–FR-10, FR-19–FR-20.

### Disruption mini-flow — FR-17/FR-18 (Mid-Trip Replanning)

No dedicated mockup exists for this flow (no `mockups/demo-disruption.html`); this synthesizes the memlog's disruption-surfacing decision faithfully. `[ASSUMPTION: the specific fictional disruption scenario below — a delayed connecting flight — is invented for narrative concreteness; the memlog specifies only the general banner + Thread mechanism, not a scenario.]`

1. Mid-trip, `[ASSUMPTION]` Marcus's connecting flight is delayed past his layover window; the Flight-Status API polling detects it (FR-17).
2. A persistent alert banner appears at the top of Overview, and simultaneously the AI posts a message in the Shared Thread — both channels, consistent with the in-app + email notification decision already made for Nudges and price alerts.
3. **Climax:** the AI's Thread message includes a **proposed restructured itinerary** for the remaining days (FR-18) — a revised plan to accept or adjust, not just a text description of options.
4. The group reviews and approves/adjusts via the same poll pattern used for the original Compromise Itinerary.
5. **Resolution:** the trip continues with an updated itinerary the group actually acted on, rather than reverting to manual re-planning outside the app (PRD SM-3).
