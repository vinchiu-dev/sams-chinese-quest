# DESIGN.md — Sam's Learning Quest Design System

> **Enforceable source of truth.** Read this file and `design-tokens.css` before creating or modifying any UI in `vinchiu-dev/sams-chinese-quest`. Every spacing, corner radius, typography, color, elevation, and layout value must come from `design-tokens.css` and be traceable to the selected official sources below.

---

## 1. Selected System(s) + Justification

- **Primary System:** **Google Material Design 3 (M3)** — governs concrete numeric tokens: 4dp/8dp spacing rhythm, 5 adaptive window-size breakpoints, corner radius scale, Web `rem` type scale conversion (`sp / 16 = rem`), and `48px` minimum touch targets.
- **Secondary System:** **Apple Human Interface Guidelines (HIG)** — governs qualitative visual hierarchy, generous whitespace, deference to content, progressive disclosure, safe-area awareness, Dynamic Type / text-scaling resilience, and `44px` compact-chrome touch fallback.
- **Discarded for this project:** Microsoft Fluent 2, IBM Carbon, Atlassian Design System, and Ant Design. *(Global note: Ant Design's 24-column grid is reserved exclusively for separate dense admin/analytics dashboards and must never be mixed into Sam's consumer/learning screens.)*

### Justification (3 bullets)
- **Fit to users (age 7–9 learner + parent):** M3's `48×48dp` minimum touch targets and playful, rounded corner-radius scale (`8px–28px`, `pill`) pair with Apple HIG's clarity, deference to content, and progressive disclosure so Sam sees one calm, tactile focus per screen while parent tools stay quiet.
- **Cross-platform & responsiveness:** Sam uses iPad, phone, and desktop; M3's 5 opinionated window size classes (`<600`, `600–839`, `840–1199`, `1200–1599`, `≥1600px`) and HIG's size-class mindset (design for available space, never device names) adapt cleanly across portrait/landscape and split-screen without a CSS framework.
- **Density & maintainability:** M3's 4dp/8dp grid and Web `rem` type tokens eliminate one-off magic numbers across static HTML/CSS/JS pages while preserving spacious, low-density learning layouts.

### Conflict Resolution (Primary Wins)
When M3 (primary) and Apple HIG (secondary) overlap on a numeric primitive, **M3 wins**:
1. **Minimum touch target:** Primary is M3 **`48px`** (`--touch-min`); Apple HIG's **`44px`** (`--touch-min-compact`) is permitted *only* for dense secondary/parent chrome (e.g., compact tree controls or footer links).
2. **Breakpoints:** M3's 5 numeric window size classes govern all `@media` queries; HIG's compact/regular size-class principle guides *what* changes (pane count, navigation placement, progressive disclosure).
3. **Typography units:** M3 Web `rem` conversion (`16px` root = `1rem`) governs all font sizes; HIG's legibility and text-resizing guidance ensures containers grow vertically without clipping.

### Official Source Traceability
- **Material Design 3 — Breakpoints:** https://m3.material.io/foundations/layout/applying-layout
- **Material Design 3 — Grids & Spacing:** https://m3.material.io/foundations/layout/understanding-layout/spacing
- **Material Design 3 — Density & 48dp Targets:** https://m3.material.io/foundations/layout/understanding-layout/density
- **Material Design 3 — Accessibility & Target Sizes (48dp / iOS 44dp):** https://m3.material.io/foundations/designing/structure
- **Material Design 3 — Corner Radius Scale:** https://m3.material.io/styles/shape/corner-radius-scale
- **Material Design 3 — Type Scale & Web `rem` Units:** https://m3.material.io/styles/typography/type-scale-tokens
- **Apple HIG — Layout (Hierarchy, Alignment, Grouping, Progressive Disclosure, Size Classes, Safe Areas):** https://developer.apple.com/design/human-interface-guidelines/layout
- **Apple HIG — Typography (Legibility, Dynamic Type, 17pt default / 11pt min iOS):** https://developer.apple.com/design/human-interface-guidelines/typography
- **Apple HIG — Accessibility (44×44pt minimum target):** https://developer.apple.com/design/human-interface-guidelines/accessibility

---

## 2. Spacing Scale

Rooted in Material Design 3's **4dp / 8dp spatial grid** (4px fine step for component density adjustments; 8px primary layout rhythm). Every spacing value is an exact multiple of 4px.

| Token | Value | M3 Role / Typical Use |
| --- | --- | --- |
| `--space-0` | `0` | Flush alignment, reset |
| `--space-050` | `4px` | Fine component step (4dp M3 density step, micro-gap between icon & badge) |
| `--space-100` | `8px` | Base rhythm unit (compact padding, tight inline gaps) |
| `--space-150` | `12px` | Compact control padding, chip/list gaps |
| `--space-200` | `16px` | Compact-screen page margin/gutter, default card internal padding |
| `--space-250` | `20px` | Label-to-input / comfortable card padding (M3 20dp density spec) |
| `--space-300` | `24px` | Medium+ page margin/gutter, section-to-section inner spacing |
| `--space-400` | `32px` | Major component group separation |
| `--space-500` | `40px` | Large section rhythm |
| `--space-600` | `48px` | Touch-target height / generous vertical section break |
| `--space-800` | `64px` | Hero & page-level breathing room |
| `--space-1000` | `80px` | Extra-large top/bottom canvas breathing room |

---

## 3. Grid & Breakpoints

Directly from Material Design 3's five official window size classes (`dp` maps 1:1 to CSS `px` at standard scale). Because CSS custom properties cannot be used inside `@media` conditions, use these exact literal pixel boundaries:

| M3 Size Class | Viewport Width | Panes | Page Margin / Gutter | Typical Layout Behavior |
| --- | --- | --- | --- | --- |
| **Compact** | `< 600px` | 1 pane | `16px` (`--space-200`) | Stacked single column, full-width primary cards, bottom nav/sheets |
| **Medium** | `600px – 839px` | 1 pane (2 only for low-density) | `24px` (`--space-300`) | Portrait tablet; generous reading measure; single focus |
| **Expanded** | `840px – 1199px` | 1–2 panes | `24px` (`--space-300`) | Landscape tablet / small laptop; list-detail or supporting pane |
| **Large** | `1200px – 1599px` | 2 panes | `24px` (`--space-300`) | Desktop; centered container (`--content-max` / `--content-max-wide`) |
| **Extra-large** | `>= 1600px` | 1–3 panes | `24px` (`--space-300`) | Wide desktop; cap content width and center with generous outer whitespace |

---

## 4. Alignment & Visual Hierarchy Rules

1. **Reading-order priority (HIG):** Place the most important task/content at the top and leading edge. Keep one primary focal point per screen for Sam.
2. **Alignment & indentation (HIG):** Align related items to shared vertical edges and baselines so pages scan cleanly; use deliberate indentation to show subordinate relationships.
3. **Grouping — implicit before explicit (M3 + HIG):** Group related items first with close proximity and open negative space (implicit grouping). Use containers, outlines, or dividers (explicit grouping) only when items need a clear interactive boundary (e.g., clickable storybook cards).
4. **Rhythm, similarity & continuity (M3):** Use identical spacing and sizing for sibling cards, thumbnails, and chips so users recognize them as a unified set. Place action buttons directly next to the content they affect.
5. **Progressive disclosure (HIG):** Never dump all options on screen at once. Keep parent/agent tools (Knowledge Trees, Activity Log) as quiet footer links rather than competing with Sam's primary learning cards.
6. **Differentiate controls from content (HIG) & target sizes (M3/HIG):** Interactive buttons and cards must look tactile and clickable, meet `>= 48px` (`--touch-min`) for primary targets (`>= 44px` `--touch-min-compact` only for compact secondary chrome), and expose visible focus rings (`--color-focus-ring`).
7. **Typography hierarchy (M3):** Pair the playful brand font (`--font-sans`) for display/headings with clean readable sizing (`--text-md` `1rem / 16px` body minimum for reading; never below `--text-xs` `0.75rem / 12px`). Allow containers to expand vertically when text scales up without clipping.

---

## 5. Whitespace Principles

1. **Negative space creates emphasis (M3):** Frame focal points (lesson titles, hero prompts, primary action buttons) with generous negative space rather than heavy borders or extra chrome.
2. **Calm, spacious personality (M3 + HIG):** Learning screens favor low density and generous breathing room over packing information above the fold.
3. **Safe areas & readable line length (HIG + M3):** Respect viewport edges and device safe areas (`env(safe-area-inset-*)` where applicable). Constrain long-form reading containers (`--content-max`) so reading lines remain comfortable and uncrowded.
4. **Proximity ratio:** Outer section spacing (`--space-400` to `--space-600`) must always be larger than inner group gaps (`--space-150` to `--space-200`), which in turn must be larger than micro-element gaps (`--space-050` to `--space-100`).

---

## 6. Forbidden Practices

- **No magic numbers:** Never hard-code raw `px`, `rem`, or `em` values for `padding`, `margin`, `gap`, `border-radius`, `font-size`, or component dimensions in page CSS or `<style>` blocks. Always use `var(--...)` tokens from `design-tokens.css`.
- **No off-scale values:** Never invent arbitrary radii (e.g. `9px`, `14px`, `22px`), off-grid spacing (e.g. `5px`, `10px`, `14px`, `18px`), or arbitrary font sizes. Every value must come from the M3 scales in `design-tokens.css`.
- **No undefined tokens:** Every `var(--token)` referenced in CSS must be declared in `design-tokens.css` (undefined variables silently drop the CSS declaration).
- **No design-system mixing:** Do not mix Ant Design dense 24-column tables/grids or Carbon/Fluent scales into Sam's learning screens.
- **No undersized touch targets or clipped text:** Never ship interactive controls under `44px` (target `48px` primary), horizontal page overflow on mobile (`390px`), or `overflow: hidden` text clipping.

---

## 7. Token Map (`design-tokens.css`)

### Spacing Tokens (M3 4dp/8dp scale)
- `--space-0` (`0`), `--space-050` (`4px`), `--space-100` (`8px`), `--space-150` (`12px`), `--space-200` (`16px`), `--space-250` (`20px`), `--space-300` (`24px`), `--space-400` (`32px`), `--space-500` (`40px`), `--space-600` (`48px`), `--space-800` (`64px`), `--space-1000` (`80px`)

### Corner Radius Tokens (M3 Corner Radius Scale)
- `--radius-none` (`0`), `--radius-xs` (`4px`), `--radius-sm` (`8px`), `--radius-md` (`12px`), `--radius-lg` (`16px`), `--radius-xl` (`20px`), `--radius-2xl` (`28px`), `--radius-3xl` (`32px`), `--radius-4xl` (`48px`), `--radius-pill` (`9999px`)

### Typography Tokens (M3 Web `rem` conversion: `sp / 16`)
- Families: `--font-sans`, `--font-serif`, `--font-mono`
- Sizes: `--text-xs` (`0.75rem` / 12px), `--text-sm` (`0.875rem` / 14px), `--text-md` (`1rem` / 16px), `--text-lg` (`1.125rem` / 18px), `--text-xl` (`1.25rem` / 20px), `--text-2xl` (`1.5rem` / 24px), `--text-3xl` (`2rem` / 32px), `--text-display` (`2.5rem` / 40px)
- Line heights: `--leading-tight` (`1.2`), `--leading-snug` (`1.35`), `--leading-normal` (`1.5`), `--leading-relaxed` (`1.65`)

### Layout, Touch & Elevation Tokens
- Touch targets: `--touch-min` (`48px` — M3 primary), `--touch-min-compact` (`44px` — HIG secondary fallback)
- Layout bounds: `--content-max` (`1040px`), `--content-max-wide` (`1280px`), `--page-gutter` (`var(--space-200)`), `--page-gutter-md` (`var(--space-300)`)
- Borders: `--border-hairline` (`1px`), `--border-card` (`3px`)
- Shadows: `--shadow-sm`, `--shadow-md`, `--shadow-lg`, `--shadow-card`, `--shadow-drawer`
- Stacking: `--z-stage-controls`, `--z-sticky`, `--z-scrim`, `--z-drawer`, `--z-toast`

### Color & Surface Tokens (Storybook Palette + Knowledge-Tree Ramp)
- Surfaces & text: `--color-bg`, `--color-surface`, `--color-surface-sunken`, `--color-text`, `--color-muted`, `--color-quiet`, `--color-border`
- Brand & semantic: `--color-accent`, `--color-accent-warm`, `--color-success`, `--color-highlight`, `--color-focus-ring`, `--color-sky-tint`
- Knowledge-tree progress ramp: `--tree-none-*`, `--tree-grow-*`, `--tree-solid-*`, `--tree-trunk-*`, `--tree-root-bark`, `--tree-focus`

### Enforcement
Run `node validate-design-tokens.mjs` before committing any UI change. The validator exits non-zero on any hard-coded spacing, radius, font-size, or arbitrary dimension outside `design-tokens.css`, or on any undefined `var(--...)` reference.
