# components/ui — TripCommand design system

Single source every other epic's feature UI consumes for tokens and core
presentation components (Story 8.1, UX-DR1/UX-DR2). Presentation-only: no
data-fetching, no `lib/domain`/`lib/adapters` imports (AD-1).

## Token layer

Authored once in [`app/globals.css`](../app/globals.css) as CSS custom
properties, most exposed through a Tailwind v4 `@theme` block so components
consume them as ordinary utility classes (`bg-accent`, `border-line`,
`text-success`, …) rather than literal hex/px values.

| Token group | Where defined | How components consume it |
| --- | --- | --- |
| Colors (`surface-base/raised/2`, `line`, `line-soft`, `text-primary/secondary/faint`, `accent`, `success`, `warning`, `danger`) | `@theme` → `--color-*` (indirected through a bare `--name` custom property so `:root` vs. `:root[data-theme="light"]` can swap values) | Tailwind utilities: `bg-`, `text-`, `border-` + token name. Note the `text-*` color tokens whose own name starts with `text-` (`text-primary`, `text-secondary`, `text-faint`) produce a doubled utility, e.g. `text-text-primary` — this is expected, not a typo. |
| Typography roles (`data`, `data-lg`, `eyebrow`) | Hand-rolled classes `.text-data`, `.text-data-lg`, `.text-eyebrow` in `globals.css` (compound font-family/size/weight/letter-spacing values don't fit Tailwind's single-value theme namespaces) | `className="text-data"` etc. |
| `rounded` scale (`sm` 6px, `md` 14px, `lg` 16px, `full` 20px) | `:root` custom properties `--radius-sm/md/lg/full` | `rounded-[length:var(--radius-md)]` (arbitrary-value syntax referencing the var, not Tailwind's own `rounded-*` scale, so the DESIGN.md-specified pixel values are guaranteed regardless of Tailwind's built-in defaults). **Exception:** `Avatar` uses Tailwind's plain `rounded-full` utility (true 50% circle) — DESIGN.md calls avatars out as the one shape *not* on this named scale. |
| Named spacing overrides (`panel-padding`, `nav-card-gap`) | `--panel-padding`, `--nav-card-gap` + `.panel-padding`/`.nav-card-gap` utility classes | Apply only where DESIGN.md specifies (Story 8.2's Overview `.main` padding and nav-card grid gap) — not as generic defaults. |
| `focus` token (`ring: success`, `width: 2px`, `offset: 2px`) | Global `:focus-visible` rule in `globals.css` | Automatic on every focusable element — no per-component override needed. |

Dark is the default (`:root`), light is an override (`:root[data-theme="light"]`)
per DESIGN.md's dark-first direction. Toggle by setting `data-theme="light"` on
`<html>`.

**Guardrail:** `npm run check:tokens` (backed by `scripts/check-no-hardcoded-hex.mjs`,
tested in `test/token-guard.test.ts`) greps every `components/ui/*.tsx` file for
literal hex colors and fails if one is found — the operational mechanism behind
AC 1's "no hardcoded hex/px values duplicated in component code." Run it in CI
alongside `npm test`.

## Components

| Component | Variants / props | Notes |
| --- | --- | --- |
| `Button` | `variant: 'primary' \| 'secondary'`, `selected?: boolean` | primary = solid `accent` fill, reserved for singular top-level actions. secondary = bordered/ghost for high-frequency in-context choices (Stage Gate/poll options, Override); `selected` swaps its border to `success`. |
| `Card` | `interactive?: boolean` | Base container for nav cards, synthesis panel, Stage Gate bar, poll cards, Compromise Itinerary card. `interactive` adds `tabIndex`/`role="button"` for keyboard focus; hover/focus always shift the border to `success`. |
| `Pill` | `tone: 'success' \| 'warning' \| 'danger' \| 'neutral'`, `label: string` (required) | Background = tone hue at 16% opacity via `color-mix()`, text = same hue at full opacity. `label` is a required prop at the type level — a Pill cannot compile without a status word. `neutral` maps to `text-secondary`, not `accent` (accent must never imply status per DESIGN.md Do's/Don'ts). |
| `MeterRing` | `value`, `max`, `ariaLabel` (required), `tone?` | SVG ring; track at 18% opacity, fill at full opacity with a rounded stroke cap, center label in `data-lg`. `ariaLabel` (e.g. "3 of 5 confirmations") is required so the ring never conveys status by color/shape alone. |
| `BarChart` | `data: { label, value }[]` | Horizontal bars, always `accent` hue, sorted descending, `$` value in `data` typography, `rounded-sm` ends. No per-category color prop exists — DESIGN.md forbids a second axis here. |
| `Sparkline` | `history: number[]`, `current: number`, `state: 'fresh' \| 'stale' \| 'unavailable'` | History segment in faint/reduced-opacity `text-faint`, current segment in `success` with a filled dot, signed `↓/↑ $delta` callout colored by favorable (success) vs. unfavorable (danger) direction. `state` is accepted up front — `unavailable` renders an "Unable to refresh" message instead of the chart — even though no epic wires anything but `'fresh'` until Story 5.2. |
| `Avatar` | `initials`, `variant: 'member' \| 'ai'` | Circular (true 50%, not the `rounded.full` token), `surface-2` background, `line` border, initials in `data` typography. `ai` swaps to a `success`-tinted fill with no border. |

### Intentional gap: `message-bubble`

`message-bubble` is part of DESIGN.md's full component list and UX-DR2, but
epics.md scopes it **out** of Story 8.1's acceptance criteria — its first
consumer is the Shared Thread (Epic 2, Story 2.1). Build it there, against
these same tokens (`{colors.accent}`/`{colors.surface-raised}`/`{colors.success}`
backgrounds, `rounded.lg` with a tail-corner exception, per DESIGN.md
Components). **Do not assume it already exists in this directory.**
