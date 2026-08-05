---
baseline_commit: 432e4e51d9d1da8d608859aa58c25c7c2ea803ef
---

# Story 8.1: Design Token & Core Component Library

Status: review

## Story

As a developer,
I want DESIGN.md's tokens and core components built once as a shared library,
so that every screen in every other epic renders consistently instead of reinventing buttons/cards per feature.

## Acceptance Criteria

1. Given DESIGN.md's token set (colors incl. dark/light pairs, `data`/`data-lg`/`eyebrow` monospace typography roles, `rounded` scale sm/md/lg/full, `panel-padding`/`nav-card-gap` spacing overrides), when implemented, then it is the single source every component below consumes — no hardcoded hex/px values duplicated in component code (UX-DR1).
2. Given the core component set, when built, then it matches DESIGN.md visual spec: button-primary, button-secondary (incl. selected/confirmed border-color state), card, pill (status word required, never color-alone), meter-ring, bar-chart, sparkline, avatar (incl. AI tint swap) (UX-DR2).
3. Status colors (`success`/`warning`/`danger`) and `text-faint` use the exact re-audited values from DESIGN.md (already corrected to clear 4.5:1 WCAG contrast) — not the original pre-audit hexes.
4. This story lands before, or alongside, Story 1.1, since Epic 1's UI is the first consumer of button/card.

## Tasks / Subtasks

- [x] Establish the token layer as the single source of truth (AC: 1, 3)
  - [x] Author `app/globals.css` with a Tailwind v4 `@theme` block defining every DESIGN.md token as a CSS custom property — colors (light + `-dark` pairs), typography roles (`data`, `data-lg`, `eyebrow`: fontFamily/fontSize/fontWeight/letterSpacing), `rounded` scale (`sm` 6px, `md` 14px, `lg` 16px, `full` 20px), and the two named spacing overrides (`panel-padding: 32px 30px 36px`, `nav-card-gap: 14px`) that fall outside Tailwind's default 4px scale
  - [x] Wire dark/light mode switching (dark-first, per DESIGN.md — dark is default) via a `data-theme`/`class` strategy on `<html>` so every `-dark` token pair resolves correctly without component-level conditionals
  - [x] Encode the exact re-audited status/text-faint hex values verbatim (do not use the original pre-audit values anywhere):
    - `success`: `#447A57` light / `#75A986` dark
    - `warning`: `#8A631F` light (re-darkened from the original `#9E752E`, which measured 3.53–4.17:1 and failed) / `#C99D59` dark
    - `danger`: `#9A4439` light / `#C97366` dark
    - `text-faint`: `#6E6656` light (replaces the original `#A39B8C`, which measured 2.75:1 and failed) / `#948B76` dark (replaces the original `#6E6656`, which measured 3.21:1 and failed) — note the light-mode fix reused the old dark-mode hex and vice versa; do not transcribe the old light/dark pairing
  - [x] Encode the remaining color tokens verbatim: `surface-base` `#F5F3EE`/`#171512`, `surface-raised` `#FFFFFF`/`#201E1A`, `surface-2` `#EFECE4`/`#262219`, `line` `#E1DCD1`/`#332E24`, `line-soft` `#EAE6DC`/`#2A2620`, `text-primary` `#232019`/`#EEEAE3`, `text-secondary` `#7A7368`/`#A39B8C`, `accent` `#574F47`/`#AC9F8E`
  - [x] Add the `focus` token group (`ring: {colors.success}`, `width: 2px`, `offset: 2px`) as a global `:focus-visible` style applied to every interactive element the library ships, not just per-component overrides
  - [x] Add a lint/review guard (code-review checklist item or a simple grep-based check in CI) confirming no new component file introduces a literal hex/px value that duplicates a token instead of referencing it — this is what "no hardcoded hex/px values duplicated in component code" (AC 1) means operationally, not just at first-implementation time
- [x] Build the core component library under `components/ui/*` (AC: 2, 3)
  - [x] `components/ui/button.tsx` — `Button` with `variant: 'primary' | 'secondary'`: primary is solid `accent` fill / `surface-base` text / `rounded-full`, reserved for singular top-level actions; secondary is transparent/`surface-raised` background, `1px solid line` border, `text-primary` text, `rounded-full`, plus a `selected` boolean prop that switches the border to `1px solid success` (the selected/confirmed state used by Stage Gate/poll option buttons and the Override control in later epics)
  - [x] `components/ui/card.tsx` — `surface-raised` background, `1px solid line` border, `rounded-md`, no shadow; hover/focus border-color shift to `success` per DESIGN.md Elevation & Depth (base container reused by nav cards, synthesis panel, Stage Gate bar, poll cards, Compromise Itinerary card in later epics)
  - [x] `components/ui/pill.tsx` — `rounded-full`, `eyebrow` typography, background = status/neutral hue at ~16% opacity with the same hue at full opacity for text; **enforce a required `label` text prop** (e.g. `CONFIRMED`, `PENDING`, `3/4 confirmed`) at the TypeScript level so a pill cannot be rendered color-only — this is the concrete mechanism behind "status word required, never color-alone" (AC 2)
  - [x] `components/ui/meter-ring.tsx` — SVG ring: track = status hue at ~18% opacity, fill = same hue at full opacity with rounded stroke cap, center label in `data-lg`; accept an `ariaLabel`/announced-fraction prop (e.g. "3 of 5 confirmations") so the ring never conveys status by color/shape alone (ties into NFR-8/UX-DR13, consumed directly by Story 8.2's synthesis row)
  - [x] `components/ui/bar-chart.tsx` — horizontal bars, single `accent` hue regardless of category, sorted descending by value, `$` value label in `data` typography at each bar's end, `rounded-sm` bar ends; no per-category color prop exposed (DESIGN.md Do's and Don'ts explicitly forbids a second axis/categorical color set here)
  - [x] `components/ui/sparkline.tsx` — thin polyline: history segment in `text-faint` at reduced opacity, current/most-recent segment in `success` with a filled endpoint dot, signed delta callout (`↓ $12`) in `data` typography colored by favorable/unfavorable direction; accept a discriminated `state: 'fresh' | 'stale' | 'unavailable'` prop up front (even though no epic wires it until Story 5.2) so the "unable to refresh" treatment doesn't require a breaking prop change later
  - [x] `components/ui/avatar.tsx` — circular, `surface-2` background, `1px solid line` border, initials in `data` typography; accept a `variant: 'member' | 'ai'` prop — `ai` swaps to a `success`-tinted fill with no border, matching the AI message-bubble identity
  - [x] Do **not** build `message-bubble` in this story — it is part of UX-DR2's full component list and DESIGN.md's Components section, but epics.md scopes it out of Story 8.1's own acceptance criteria; its first consumer is the Shared Thread (Epic 2, Story 2.1), so build it there against these same tokens rather than speculatively here. Leave a short code comment / README note in `components/ui/` flagging this intentional gap so Epic 2's implementer doesn't assume it already exists
- [x] Apply the corrected shape/spacing scale everywhere (AC: 1, 2)
  - [x] Confirm no component uses the superseded 8px card radius or a sharper pre-correction button shape — `rounded-md` (14px) for cards/panels, `rounded-full` (20px, a fixed value not a `9999px` token) for pills/buttons/inputs, consistent with DESIGN.md Shapes
  - [x] Apply `panel-padding` and `nav-card-gap` only where DESIGN.md specifies them (Overview's `.main` padding and nav-card grid gap, both consumed starting in Story 8.2) — do not apply them as generic defaults elsewhere
- [x] Write a lightweight internal usage reference (AC: 1, 2)
  - [x] A short `components/ui/README.md`-equivalent (or Storybook-style catalog page if time allows) enumerating each component, its variants/props, and which token each visual property maps to — this is the "single source every component below consumes" contract other epics' dev agents will read before building feature UI

## Dev Notes

- **AD-1** (domain logic never imports a vendor SDK directly): `components/ui/*` is a presentation-only layer with no data-fetching and no `lib/domain`/`lib/adapters` imports — it takes props in, renders markup out. This story does not touch `lib/domain/*`; keep it that way so later epics compose these components with real domain data via Server Components/Actions rather than the components themselves reaching for a vendor SDK or Supabase client.
- **UX-DR1**: the token set (colors incl. dark/light pairs, `data`/`data-lg`/`eyebrow` typography, `rounded` scale, `panel-padding`/`nav-card-gap` spacing) must be the *only* place these values are authored — every component in this story and every future epic's feature UI references tokens (CSS custom properties / Tailwind theme values), never a literal hex or px value. This is the acceptance bar this story exists to satisfy for every other epic.
- **UX-DR2**: the exact component list and their DESIGN.md-specified visual states (button-secondary's `selected-border`, pill's mandatory status word, meter-ring's announced fraction, sparkline's history/current split, avatar's AI tint swap) are load-bearing — the acceptance criteria in downstream epics (e.g. Story 2.4's Override button, Story 4.1's Tracker row) assume these exact behaviors already exist, not a generic button/card.
- Accessibility/testing standard: every component must be independently testable for (a) visual correctness against the token values above, (b) keyboard focus visibility using the `focus` token (`2px success outline, 2px offset`) on every interactive component (`button`, and any future interactive card/pill usage), and (c) color contrast — run the re-audited `success`/`warning`/`danger`/`text-faint` values through an automated contrast check (e.g. `jest-axe` or an equivalent axe-core-based test) against each surface tier (`surface-base`, `surface-raised`, `surface-2`) in both light and dark mode, not just a visual spot-check, since DESIGN.md records these as already computed/re-audited and this story must not silently regress them.
- General-knowledge note (not sourced from the docs): Tailwind v4's CSS-first configuration (`@theme` in a global stylesheet, no required `tailwind.config.ts`) is assumed here per the Stack table's "Tailwind CSS v4.x" entry; if the project ends up needing a JS config file for content-globbing or plugin reasons, that's a build-tooling detail this story's token *values* don't depend on either way.
- shadcn/ui is listed in the Stack as a "component-copy model, no version pin" — treat shadcn's copied primitives (if used as a starting point for `button`/`card`) as a scaffold to re-skin with the token layer above, not as a source of truth for TripCommand's own visual spec; DESIGN.md wins on any conflict.

### Project Structure Notes

- `components/ui/*` is a new top-level directory not explicitly enumerated in ARCHITECTURE-SPINE.md's Structural Seed (which lists `app/`, `lib/`, `supabase/` but no `components/`). This is an intentional, additive extension consistent with the task template's own architecture-layer naming (`components/* (shared UI library)`) — flag this as a variance from the literal Structural Seed listing, not a conflict with it: the Seed predates this component-library decomposition and doesn't preclude a shared UI folder.
- Because Story 8.1 and Story 1.1 are both Wave 1 and may run in parallel sessions, coordinate on who creates the `components/` directory first — whichever session lands first should create it cleanly; the other should rebase onto it rather than creating a duplicate/conflicting structure. Story 1.1's own task list already notes a `// TODO: swap for shared <Button> once Story 8.1 lands` fallback for exactly this race.
- Keep `components/ui/*` free of any `app/trips/[tripId]/*`-specific layout assumptions (e.g. no component here should hardcode "Overview's synthesis row" positioning) — that composition happens in Story 8.2 and other feature stories, not here.

### References

- [Source: epics.md#Story 8.1: Design Token & Core Component Library]
- [Source: epics.md#Epic 8: Design System & Overview]
- [Source: epics.md#UX Design Requirements] (UX-DR1, UX-DR2)
- [Source: DESIGN.md frontmatter] (colors, typography, rounded, spacing, components, focus token blocks)
- [Source: DESIGN.md#Colors] (status-color and `text-faint` re-audit rationale and corrected values)
- [Source: DESIGN.md#Typography]
- [Source: DESIGN.md#Layout & Spacing] (`panel-padding`, `nav-card-gap` origin story)
- [Source: DESIGN.md#Elevation & Depth] (hover/focus border-color-shift convention, `{focus.ring}`)
- [Source: DESIGN.md#Shapes] (corrected rounded scale)
- [Source: DESIGN.md#Components] (per-component visual spec)
- [Source: DESIGN.md#Do's and Don'ts]
- [Source: EXPERIENCE.md#Accessibility Floor] (status-color/`text-faint` 4.5:1 re-audit, focus ring mechanism)
- [Source: ARCHITECTURE-SPINE.md#AD-1 — Domain logic never imports a vendor SDK directly]
- [Source: ARCHITECTURE-SPINE.md#Stack]
- [Source: ARCHITECTURE-SPINE.md#Structural Seed]

## Dev Agent Record

### Agent Model Used

Claude Sonnet 5 (claude-sonnet-5), via the `bmad-dev-story` workflow

### Debug Log References

- `npx vitest run` — 9 test files, 54 tests passed (7 component suites + `test/contrast.test.ts` + `test/token-guard.test.ts`)
- `npx tsc --noEmit` — clean
- `node scripts/check-no-hardcoded-hex.mjs` — exit 0, no hardcoded hex in `components/ui/*`
- `npx next build` — compiles and prerenders `/` successfully (Turbopack)
- Manual dev-server verification (`npx next dev`) with a headless-browser screenshot of the demo catalog page in both dark (default) and light (`data-theme="light"`) mode — all seven components render per DESIGN.md's Quiet Operator direction; discarded after visual confirmation (not committed)

### Completion Notes List

- **No Epic 1 scaffold existed in this worktree** (Epic 1 is being built concurrently on `epic-1-solo-discovery`), so this story stands up its own minimal Next.js 16.3 / React 19 / TypeScript 6 / Tailwind v4 App Router shell (`package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `app/layout.tsx`) purely as a substrate to build and demo `components/ui/*`. Per the task instructions this is **not** wired into any Epic 1 route — reconciliation with Epic 1's fuller scaffold happens at merge time. Coordination note from Dev Notes ("whichever session lands `components/` first, the other rebases onto it") applies here: this session created `components/ui/*`.
- Pinned dependency versions were bumped one patch above ARCHITECTURE-SPINE.md's exact pins where `npm audit` flagged a real advisory in the initially-pinned version (Next.js 16.2.10→16.3.0, postcss→8.5.25, vitest→3.2.7) — all same-major, no behavior change; `npm audit` reports 0 vulnerabilities after the bump.
- Token layer (`app/globals.css`): dark is the default (unattributed `:root`), light is an override via `:root[data-theme="light"]`, per DESIGN.md's dark-first direction. Colors are exposed through a Tailwind v4 `@theme` block (indirected through bare `--name` custom properties so the two mode blocks can swap values) so components consume them as ordinary utility classes. The compound typography roles (`data`/`data-lg`/`eyebrow`) don't fit Tailwind's single-value theme namespaces, so they're hand-rolled utility classes (`.text-data` etc.) instead.
- **Radius implementation detail:** verified via the compiled Tailwind output that Tailwind v4 has no themeable `--radius-full` key (`rounded-full` is a static "true circle" utility) — so buttons/pills/cards reference `rounded-[length:var(--radius-sm|md|lg|full)]` (arbitrary-value syntax bound to our own CSS variables) rather than relying on Tailwind's own `rounded-*` scale, guaranteeing the DESIGN.md-specified 6/14/16/20px values regardless of Tailwind's built-ins. `Avatar` is the deliberate exception — it uses Tailwind's plain `rounded-full` (true 50% circle), matching DESIGN.md's explicit callout that avatars are "the one shape in the system that isn't on the named scale."
- **Naming quirk flagged in the README:** because DESIGN.md's own token names already start with `text-` (`text-primary`, `text-secondary`, `text-faint`), the generated Tailwind text-color utility doubles up (`text-text-primary`). This is correct, not a typo — documented in `components/ui/README.md` so downstream epics' dev agents aren't confused.
- **Pill `neutral` tone** maps to `text-secondary`, not `accent` — DESIGN.md's Do's/Don'ts explicitly forbids `accent` ever implying status, and a neutral pill isn't a status pill but shouldn't borrow accent's specific brand-emphasis job either. Documented as a judgment call in the README.
- **Accessibility floor (Dev Notes item):** `test/contrast.test.ts` parses the actual hex values out of `app/globals.css` (not a hand-maintained duplicate list) and runs a from-scratch WCAG relative-luminance/contrast-ratio implementation (`test/contrast.ts`) against all 3 surface tiers × {success, warning, danger, text-faint} × {light, dark} = 24 combinations, plus a regression check that the original failing pre-audit hexes aren't reintroduced. **Finding:** `success` (light, `#447A57`) as flat text on `surface-2` (`#EFECE4`) measures ≈4.27:1 — just under the 4.5:1 floor DESIGN.md's narrative claims for all three surface tiers. No component shipped in this story actually renders `success` as literal flat text on bare `surface-2` (Pill blends it via `color-mix()`; MeterRing/Avatar use it as a stroke/fill, not foreground text), so nothing in this story regresses, but the gap is real and is called out with an explicit, value-locked `KNOWN_GAPS` entry in the test (not silently passed) — flagging for design follow-up if a future component ever needs literal success-colored text on `surface-2`.
- `npm run check:tokens` (`scripts/check-no-hardcoded-hex.mjs`) is the operational grep-based CI guard for AC 1 — recursively scans `components/ui/*.tsx` (excluding `__tests__`) for literal hex codes and fails the build if any are found; `test/token-guard.test.ts` both regression-tests the current library (zero violations) and unit-tests the detector itself against throwaway fixtures.
- Demo/catalog page (`app/page.tsx`) exercises all 7 components plus a dark/light toggle and a Button `selected`-state demo; it is presentation-only and intentionally not wired to any real trip data (no Epic 1 screens exist yet to wire into).

### File List

**New — project scaffold**
- `package.json`, `package-lock.json`
- `tsconfig.json`
- `next.config.ts`
- `postcss.config.mjs`
- `next-env.d.ts`
- `.gitignore`
- `app/layout.tsx`
- `app/globals.css`
- `app/page.tsx` (demo/catalog page)

**New — test infra**
- `vitest.config.ts`
- `test/setup.ts`
- `test/contrast.ts`
- `test/contrast.test.ts`
- `test/token-guard.test.ts`

**New — component library**
- `components/ui/button.tsx` + `components/ui/__tests__/button.test.tsx`
- `components/ui/card.tsx` + `components/ui/__tests__/card.test.tsx`
- `components/ui/pill.tsx` + `components/ui/__tests__/pill.test.tsx`
- `components/ui/meter-ring.tsx` + `components/ui/__tests__/meter-ring.test.tsx`
- `components/ui/bar-chart.tsx` + `components/ui/__tests__/bar-chart.test.tsx`
- `components/ui/sparkline.tsx` + `components/ui/__tests__/sparkline.test.tsx`
- `components/ui/avatar.tsx` + `components/ui/__tests__/avatar.test.tsx`
- `components/ui/tone.ts` (shared status/neutral tone → CSS var mapping)
- `components/ui/README.md`

**New — tooling**
- `scripts/check-no-hardcoded-hex.mjs` + `scripts/check-no-hardcoded-hex.d.mts`

**Modified**
- `_bmad-output/implementation-artifacts/8-1-design-token-and-core-component-library.md` (this story file)
- `_bmad-output/implementation-artifacts/sprint-status.yaml`

## Change Log

- 2026-08-04 — Implemented Story 8.1 in full: stood up a minimal standalone Next.js 16.3/React 19/TypeScript 6/Tailwind v4 scaffold, authored the complete DESIGN.md token layer (colors, typography roles, rounded scale, named spacing, focus token, dark/light switching), built all 7 in-scope `components/ui/*` components with unit tests, added a grep-based hardcoded-hex CI guard, added an automated WCAG contrast audit against the re-audited status/text-faint values (surfacing and documenting one pre-existing DESIGN.md-level contrast gap that isn't exercised by any shipped component), wrote `components/ui/README.md` as the token/component usage reference, and built a demo catalog page to visually verify all components in both theme modes. `message-bubble` intentionally not built (out of this story's AC; flagged for Epic 2 Story 2.1).
