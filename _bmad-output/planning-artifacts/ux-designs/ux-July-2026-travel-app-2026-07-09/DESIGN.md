---
name: TripCommand
description: Trip command center for solo travelers and friend groups — calm, competent, dark-first instrument panel built on React + Tailwind + shadcn/ui.
colors:
  # Warm Stone (Direction 05) pulled back toward Minimal Neutral (Direction 03) restraint —
  # see Colors section for the blend story. Base/raised/2 give three surface tiers (deeper
  # than shadcn's default background/card split) to support panel-in-panel density
  # (synthesis row, nav cards, table rows) under the Quiet Operator direction.
  surface-base: '#F5F3EE'
  surface-base-dark: '#171512'
  surface-raised: '#FFFFFF'
  surface-raised-dark: '#201E1A'
  surface-2: '#EFECE4'
  surface-2-dark: '#262219'
  line: '#E1DCD1'
  line-dark: '#332E24'
  line-soft: '#EAE6DC'
  line-soft-dark: '#2A2620'
  text-primary: '#232019'
  text-primary-dark: '#EEEAE3'
  text-secondary: '#7A7368'
  text-secondary-dark: '#A39B8C'
  text-faint: '#6E6656'
  text-faint-dark: '#948B76'
  accent: '#574F47'
  accent-dark: '#AC9F8E'
  success: '#447A57'
  success-dark: '#75A986'
  warning: '#8A631F'
  warning-dark: '#C99D59'
  danger: '#9A4439'
  danger-dark: '#C97366'
typography:
  # Headings and body inherit shadcn/ui's default system-sans stack unchanged — no override.
  # Only the data/label roles are brand-layer additions, per the Quiet Operator direction's
  # monospace-for-numbers convention.
  data:
    fontFamily: 'ui-monospace, "SF Mono", "Cascadia Mono", Consolas, monospace'
    fontSize: 12.5px
    fontWeight: '500'
  data-lg:
    fontFamily: 'ui-monospace, "SF Mono", "Cascadia Mono", Consolas, monospace'
    fontSize: 20px
    fontWeight: '600'
    letterSpacing: -0.01em
  eyebrow:
    fontFamily: 'ui-monospace, "SF Mono", "Cascadia Mono", Consolas, monospace'
    fontSize: 9.5px
    fontWeight: '500'
    letterSpacing: 0.08em
rounded:
  # Rounder than the original mocks — see Shapes section for why.
  sm: 6px
  md: 14px
  lg: 16px
  full: 20px
spacing:
  # Tailwind default scale (4px base: 4/8/12/16/20/24/32/40/48/64) inherited as-is for
  # everything except the two product-specific overrides below, which fall outside that
  # scale and are captured here as named tokens rather than bare pixel values — see
  # Layout & Spacing for the density-correction story that produced them.
  panel-padding: 32px 30px 36px
  nav-card-gap: 14px
components:
  button-primary:
    background: '{colors.accent}'
    foreground: '{colors.surface-base}'
    radius: '{rounded.full}'
  button-secondary:
    background: 'transparent'
    border: '1px solid {colors.line}'
    foreground: '{colors.text-primary}'
    radius: '{rounded.full}'
    selected-border: '{colors.success}'
  card:
    background: '{colors.surface-raised}'
    border: '{colors.line}'
    radius: '{rounded.md}'
  pill:
    radius: '{rounded.full}'
    fontFamily: '{typography.eyebrow.fontFamily}'
    fontSize: '{typography.eyebrow.fontSize}'
  meter-ring:
    track: '{colors.success}'
    fill: '{colors.success}'
    radius: '{rounded.full}'
    label: '{typography.data-lg}'
  bar-chart:
    fill: '{colors.accent}'
    radius: '{rounded.sm}'
    label: '{typography.data}'
  sparkline:
    history: '{colors.text-faint}'
    current: '{colors.success}'
    delta: '{typography.data}'
  message-bubble:
    self-background: '{colors.accent}'
    other-background: '{colors.surface-raised}'
    ai-background: '{colors.success}'
    radius: '{rounded.lg}'
  avatar:
    background: '{colors.surface-2}'
    border: '{colors.line}'
    radius: '{rounded.full}'
    label: '{typography.data}'
focus:
  # Keyboard-focus-visible ring, mirroring the existing hover border-color-shift
  # convention — see Elevation & Depth.
  ring: '{colors.success}'
  width: 2px
  offset: 2px
---

## Brand & Style

TripCommand `[ASSUMPTION: no confirmed product name exists in PRD/brief — "Centralized AI-Powered Travel Planning App" is the working title, explicitly marked "confirm" in the PRD. "TripCommand" is inferred from the demo mockups' own consistent URL convention (app.tripcommand.co, used across demo-overview-v2.html, demo-tracker.html, demo-thread.html) rather than invented fresh — flagging for confirmation.]` is a trusted command center for a trip, not a booking engine and not another blank-prompt AI chat (PRD §1, brief Executive Summary). The brand has to carry that identity on every open, because the PRD names an explicit **identity guardrail**: none of this is a technical moat, and the real risk is scope-collapse — reading as "the app with the group polls" or "the app with the packing list" instead of an all-in-one command center (PRD §1, brief "Honest caveat"). Every visual and interaction decision below serves the command-center read over any single mechanic.

Brand tone is **calm and competent** — quiet confidence, not hype. Explicitly **not** playful, energetic, or mascot-driven; no celebratory animation, no gamified progress bars, no exclamation-point copy. This reinforces the trust half of the identity guardrail: a product handling real trips with real friends' money and dates earns trust by being unshowy and precise, the way a flight-status board or an instrument panel is trusted — not by being delightful.

The chosen design direction is **Quiet Operator**: a dark, instrument-panel read for people who check this the way they check a flight-status board — dense-but-spaced data, monospace numerals for anything quantitative, hairline dividers, a single slow-pulsing dot as the only ambient motion cue (implying "this is live" without ever feeling busy or gamified). Two separate exploration rounds fed this decision, and they should not be conflated:

- **Full-page design-direction round (4 options)** — `mockups/direction-quiet-operator.html`, `mockups/direction-warm-editorial.html`, `mockups/direction-precision-grid.html`, `mockups/direction-soft-command.html`. Each rendered a complete illustrative screen (layout, density, personality), not just a palette. Quiet Operator won this round outright as the register.
- **Color-only palette round (5 options)** — `mockups/color-themes-1.html`, covering Directions 01–05: Editorial Slate, Technical Trust, Minimal Neutral, Confident Ink, Warm Stone. None used mascots, neon, or a playful register; each expressed "calm" through a different material metaphor (print journal, flight-ops dashboard, restrained office neutral, private bank, terrain/earth). This round fed the palette only, not the layout — see Colors for how Quiet Operator's chosen register was then colored using this round's output.

## Colors

The palette is a deliberate blend: **Warm Stone (Direction 05)** hues pulled back toward **Minimal Neutral (Direction 03)** restraint — both from the 5-option color-only round, `mockups/color-themes-1.html` (see Brand & Style for how this round differs from the separate full-page direction round). Warm Stone alone read as "grounded, earthy calm — terrain and materials" but risked feeling too warm/decorative for an instrument-panel product; Minimal Neutral alone read as "the interface gets out of the way" but its cooler graphite-blue accent didn't match the day-to-day warmth of a friend-group product. The shipped blend keeps Warm Stone's warm-neutral surface tones (`#171512` dark base, not Minimal Neutral's cooler `#141413`) while pulling text and accent hues toward Minimal Neutral's lower-saturation restraint (e.g. accent `#AC9F8E` dark sits between Warm Stone's `#B08F68` clay and Minimal Neutral's `#B9AE9C` taupe, but closer to neutral than either source).

Three surface tiers — `{colors.surface-base}` (page backdrop), `{colors.surface-raised}` (cards, panels, bubbles), `{colors.surface-2}` (nested/recessed fills: avatar backgrounds, pill backgrounds, the alt row tone) — support the panel-in-panel density the Quiet Operator direction calls for (synthesis row inside Overview, nav cards inside that, table rows inside Tracker). `{colors.line}` and the softer `{colors.line-soft}` are hairline dividers, not borders-as-decoration — this UI has no decorative borders.

`{colors.accent}` (muted taupe) is the single brand accent: own-message bubble tint, the confirmed-spend bar chart fill, brand-layer CTA fill. It is not a status color and never carries pass/fail meaning.

**Status roles** — `{colors.success}`, `{colors.warning}`, `{colors.danger}` — are fixed semantic roles (confirmed/awaiting/disrupted), not a categorical color set. This distinction matters for accessibility: each status color was computed and re-darkened where needed until it cleared 4.5:1 WCAG text contrast individually against every surface it renders text on (`surface-base`, `surface-raised`, `surface-2` in light mode; the `-dark` equivalents in dark mode) — light-mode `warning` was darkened from an earlier `#9E752E` to `#8A631F` after recompute showed the original failing at 3.53–4.17:1. The dataviz skill's palette validator's categorical chroma-floor check (which exists to keep an arbitrary N-way category set visually distinguishable) does not apply here, because these three roles are never used to distinguish among an open-ended list of categories — they always pair with a text label (a status pill's word, a ring meter's announced fraction) so no one is asked to distinguish "confirmed" from "disrupted" by hue alone.

`{colors.text-faint}` was audited the same way, since it isn't decorative — it carries real content (timestamps like "Nudge sent 18h ago" and every uppercase eyebrow label). The original values (`#A39B8C` light, `#6E6656` dark) failed badly (2.75:1 / 3.21:1); both were recomputed and replaced (`#6E6656` light, `#948B76` dark) to clear 4.5:1 against every surface each mode actually renders it on. Because the light-mode fix required darkening `text-faint` substantially, it now sits close in contrast to `{colors.text-secondary}` (`#7A7368`) — the two remain distinct tokens because they signal different things (faint = de-emphasized metadata like timestamps/eyebrows; secondary = a step down from primary body/heading text), not different contrast tiers, so treat them as a semantic distinction rather than a strict lightness ladder.

See Do's and Don'ts and Accessibility Floor in EXPERIENCE.md.

## Typography

TripCommand inherits shadcn/ui's default system-sans stack wholesale for headings, body copy, and message text — no override. The brand-layer addition is a **monospace role** (`{typography.data}`, `{typography.data-lg}`, `{typography.eyebrow}`) reserved for anything quantitative or structural: nav-card stat numbers, the ring-meter center label, Tracker table numeric columns, timestamps ("Nudge sent 18h ago"), member-initial avatars, and uppercase eyebrow/section labels ("CONFIRMATIONS", "STAGE GATE", "TRIP SECTIONS"). This is the Quiet Operator direction's signature move — numbers read as instrumentation, prose reads as conversation. Message bubbles, itinerary text, and all conversational copy stay in the default sans; mono is never used for paragraph-length text.

## Layout & Spacing

Dark-first (both light and dark fully supported; dark is the default and the primary design target). Spacing inherits the Tailwind default scale as-is for everything except the two named overrides below, which fall outside that scale and are captured as tokens rather than bare pixel values.

An early iteration of the Overview screen (accordion sections + inline charts + synthesis row, all at once) drew explicit user feedback that it felt like "too much on screen" and read as "less confusing" when spread out more. The fix was density reduction, not more tokens: Overview's `.main` padding grew to `{spacing.panel-padding}`, the nav-card grid uses a `{spacing.nav-card-gap}` gap instead of tight packing, and — more structurally — the accordion detail, the spend-by-category chart, and the price-watch sparkline were moved entirely off Overview onto their own Tracker screen (see Information Architecture in EXPERIENCE.md). Overview's job became a fast glance at four flat nav cards plus one synthesis row; detail lives one click away with room to breathe.

## Elevation & Depth

This UI is almost entirely flat and hairline-bordered. Cards, panels, message bubbles, and table rows carry a single `1px solid {colors.line}` border and no shadow. The only shadow in any demo artifact is on the illustrative browser-frame chrome used to stage the mockups (`0 24px 60px rgba(0,0,0,0.4)`) — that is presentation scaffolding for the demo files, not a real app surface, and should not be carried into the build.

In place of shadow-based elevation, the interactive cue is a **border-color shift on hover** — nav cards and interactive rows shift their border from `{colors.line}` to `{colors.success}` on hover, signaling "this is clickable" without adding a layer of visual depth. Depth hierarchy across the three surface tiers (`surface-base` → `surface-raised` → `surface-2`) is communicated by subtle luminance/warmth stepping, not shadow.

The keyboard-focus equivalent of that hover cue is `{focus.ring}`: a `{focus.width}` solid outline in `{colors.success}`, offset `{focus.offset}` from the element's edge. It applies to every focusable interactive element (nav cards, `{components.button-primary}`/`{components.button-secondary}`, the Override control, the expandable Tracker flight row) and must remain visible against both light and dark surfaces — the browser default focus ring is not sufficient on this flat, hairline-bordered UI.

## Shapes

The shape language was explicitly rounded up during this session, correcting an earlier, tighter mock (8px cards, sharper buttons) that read as colder than intended once seen alongside real content. The corrected scale:

- `{rounded.sm}` (6px) — small fills: bar-chart bars, thin progress fills.
- `{rounded.md}` (14px) — cards, panels, table containers, message bubbles' non-tail corners.
- `{rounded.lg}` (16px) — the outer app-frame-equivalent container (e.g. modals/sheets, once built) — matches the demo browser-frame radius as the intended outer-container radius for the real app shell.
- `{rounded.full}` (20px) — pills, badges, buttons, inputs, and the composer field. At the control heights used throughout (~34–40px), 20px reads as fully rounded/stadium rather than a soft rectangle — a deliberate fixed value rather than a `9999px` token, since control heights are consistent across the product.

Avatars are true circles (50% / effectively beyond `{rounded.full}`), the one shape in the system that isn't on the named scale, reserved exclusively for member/AI identity.

## Components

Visual specs only — see Component Patterns in EXPERIENCE.md for behavior.

- **`{components.button-primary}`** — solid `{colors.accent}` fill, `{colors.surface-base}` text, `{rounded.full}` corners. Reserved for singular top-level actions (Create Trip, an enabled Send). Most in-context actions (poll options, structured-choice answers, the Override control) use `{components.button-secondary}` instead — see below.
- **`{components.button-secondary}`** — transparent (or `{colors.surface-raised}`) background, `1px solid {colors.line}` border, `{colors.text-primary}` text, `{rounded.full}` corners — a lower-emphasis, bordered/ghost treatment for high-frequency in-context choices rather than singular top-level actions. Once an option is selected/approved, its border switches to `1px solid {colors.success}` to show the chosen/confirmed state. Used for every Stage Gate/poll option button and the Organizer Override control.
- **`{components.card}`** — `{colors.surface-raised}` background, `1px solid {colors.line}` border, `{rounded.md}` corners, no shadow. The base container for nav cards, the synthesis panel, viz cards, the Stage Gate bar, poll cards, and the Compromise Itinerary card.
- **`{components.pill}`** (status badge / tag / chip) — `{rounded.full}`, `{typography.eyebrow}` type, background is the relevant status or neutral color at low opacity (~16%) with the same hue at full opacity for the text. Always paired with a text word (CONFIRMED, PENDING, 3/4 confirmed) — never a bare color dot standing in for status.
- **`{components.meter-ring}`** — an SVG ring: track is the status hue at ~18% opacity, fill is the same hue at full opacity with a rounded stroke cap, center label in `{typography.data-lg}`. Ships as the Confirmations ring on the Tracker/Overview synthesis row (fill = `{colors.success}`); the pattern generalizes to other status hues if a future ring needs one.
- **`{components.bar-chart}`** — horizontal bars, single `{colors.accent}` hue for every bar regardless of category (not per-category color), sorted descending by value, direct `$` value label in `{typography.data}` at the bar's end, `{rounded.sm}` bar ends. Used for "Confirmed spend by category."
- **`{components.sparkline}`** — a thin polyline: history segment in `{colors.text-faint}` at reduced opacity, the current/most-recent segment in `{colors.success}` with a filled endpoint dot, plus a signed delta callout (`↓ $12`) in `{typography.data}` colored by whether the change is favorable. Used for the Price Watch stat tile (FR-16).
- **`{components.message-bubble}`** — `{rounded.lg}` corners with one corner reduced to a small "tail" radius on the speaking side. Own messages: `{colors.accent}` tint background, tail bottom-right, right-aligned. Others: `{colors.surface-raised}` background, `1px solid {colors.line}` border, tail bottom-left, left-aligned with name + avatar. AI: `{colors.success}` tint background and border, tail bottom-left, visually distinct from any Member.
- **`{components.avatar}`** — circular, `{colors.surface-2}` background, `1px solid {colors.line}` border, initials in `{typography.data}`. AI avatar swaps to a `{colors.success}`-tinted fill with no border, matching the AI message bubble.

## Do's and Don'ts

| Do | Don't |
|---|---|
| Use the muted Warm-Stone-toward-Minimal-Neutral blend for every surface and accent | Use neon, highly saturated, or "confident bold" colors (rejected registers from Confident Ink / Technical Trust explorations) |
| Pair every status color with a text label or aria-equivalent (pill word, ring-meter announced fraction) | Indicate status by color alone anywhere — ring meters, pills, and chips all fail this if the color is removed |
| Use `{colors.accent}` only for brand/CTA/own-message emphasis | Use `{colors.accent}` to mean a status (confirmed/pending/disrupted) — that's `success`/`warning`/`danger`'s job |
| Use `{colors.success}` for its three distinct, non-conflicting jobs: (1) the "confirmed" status role, (2) the AI's permanent message-bubble/avatar identity tint, (3) the generic hover/focus interactive-affordance shift — each reads correctly in its own context (a status pill's word, the AI's own bubble position/name, a hovered/focused element) | Introduce a fourth meaning for `{colors.success}`, or use it to imply "confirmed" on something that isn't a real Confirmation (e.g. don't tint a nav card `success` on hover in a way that could be misread as a status claim) |
| Keep the bar chart and sparkline single-metric, single-hue | Add a second axis or per-category color set to either chart — there is no categorical series in this product's data, only fixed status roles and one accent hue |
| Reserve monospace type for numbers, timestamps, and labels | Set conversational copy (messages, itinerary text) in monospace |
| Use flat surfaces with hairline borders and a hover border-color shift for interactivity | Add drop shadows to cards/panels, or use shadow as a hierarchy device |
| Round cards to 14px, pills/buttons/inputs to 20px, per the corrected rounder scale | Ship the original tighter 8px card radius — that mock was explicitly superseded after user feedback |
| Keep the Confirmations/Stage Gate/Itinerary synthesis row to a glance-only summary | Recreate the earlier accordion-plus-charts-plus-synthesis Overview — that combination was tried and reverted for feeling like too much at once |
