# DESIGN.md — Sam's Learning Quest design guidelines

Read this file **before** creating or changing any frontend page in this project, and run the visual inspection workflow at the end **after** every change.

## 1. Project positioning, users & tech stack

- **What it is:** Sam's Learning Quest (`vinchiu-dev/sams-chinese-quest`) — a homeschool learning web app for Sam (about 8–9 years old): Chinese, English, Math games, a Reading library with audio, plus quiet parent/agent tools (Knowledge Trees, Activity Log).
- **Primary user:** a child on an iPad, phone, or desktop. Big, friendly, tactile targets; clear single focus per screen; playful "storybook" look (Grandstander display font, warm paper background, sticker-style cards).
- **Secondary users:** Vin (parent) and AI agents who occasionally open the Knowledge Trees and Activity Log. Those tools stay **quiet and optional** — small "Parent tools" links in the home-screen footer, never prominent cards or tabs.
- **Tech stack:** static GitHub Pages. `index.html` is a single-file React 18 app compiled in the browser by Babel (inline style objects); `readings/`, `knowledge-trees/`, `activity.html` are plain HTML/CSS/JS. No build step, no CSS framework. Progress syncs through the `progress` branch.

## 2. Chosen design system

Vin's preference: *"almost all the time, I'll want Apple or Google's design. Maybe the Ant design one is useful for dashboards."*

| Use | System | Why |
| --- | --- | --- |
| **Primary — all learning pages, games, readings, trees** | **Apple Human Interface Guidelines** (clarity, deference to content, generous whitespace, 44×44 pt minimum controls, alignment-driven hierarchy) **+ Google Material Design 3** (responsive breakpoints / window size classes, canonical layouts, adaptive margins, surface grouping) | Best fit for a touch-first consumer/kid app used across phone, iPad and desktop. |
| **Token discipline** | **Atlassian spacing** — 8px base unit, named space tokens, group-by-proximity | Keeps dozens of pages on one spacing scale. |
| **Dense dashboards only** | **Ant Design 24-column grid** | For data-heavy parent/analytics views (Activity Log tables, future business dashboards) on desktop. Not for Sam's game screens. |

Sources read: Apple HIG *Layout* (+ HIG *Accessibility*/*Buttons* for the 44×44 pt control minimum); Material 3 *Canonical layout examples*, *Breakpoints*, *Grids & spacing*; Atlassian *Spacing*; Ant Design *Layout*.

## 3. Unified Design Tokens

All tokens live in **`design-tokens.css`** (repo root), linked before each page's own `<style>`:

- `index.html`, `activity.html`: `<link rel="stylesheet" href="design-tokens.css" />`
- `knowledge-trees/index.html`, `readings/index.html`: `<link rel="stylesheet" href="../design-tokens.css" />`

**Rule: never hard-code spacing, corner radius, font size, surface colour, shadow, or control size.** Use a token. If a needed value doesn't exist, add it to `design-tokens.css` (on the scale) rather than inventing a one-off.

### Spacing (4px base, 8px rhythm — Atlassian naming: `space.100` = 8px)
| Token | px | Typical use |
| --- | --- | --- |
| `--space-012` | 1 | chip vertical padding |
| `--space-025` | 2 | hairline gaps, tree-node padding |
| `--space-050` | 4 | icon-to-label gaps |
| `--space-075` | 6 | compact chip padding |
| `--space-100` | 8 | base unit; gaps between related controls |
| `--space-125` / `--space-150` / `--space-175` | 10 / 12 / 14 | component padding, gaps in cards |
| `--space-200` | 16 | phone page gutter; card padding |
| `--space-225` / `--space-250` | 18 / 20 | roomy card padding |
| `--space-300` / `--space-350` | 24 / 28 | gaps between groups / sections |
| `--space-400` … `--space-1000` | 32 … 80 | page-level separation |

Half-steps (1, 2, 6, 10, 14, 18) exist only for compact components; prefer 8-multiples for layout.

### Radii
`--radius-xs` 4 · `--radius-sm` 8 · `--radius-node` 9 / `--radius-node-lg` 10 (compact tree nodes) · `--radius-md` 12 · `--radius-md-lg` 14 · `--radius-lg` 16 · `--radius-xl` 20 · `--radius-card` 22 (storybook cards) · `--radius-2xl` 24 · `--radius-pill` 999 (buttons, chips).

### Typography
`--font-sans` (Grandstander — UI, headings, buttons) · `--font-serif` (Georgia — reading text) · `--font-mono`.
Scale: `--text-xs` 12 · `--text-sm` 14 · `--text-md` 16 (body) · `--text-lg` 18 · `--text-xl` 20 · `--text-2xl` 24 · `--text-3xl` 32 · `--text-display` 40. Body text for a child should not go below 14px; 12px only for captions and quiet parent links.

### Colour & surfaces
`--color-bg` #FFFDF7 paper · `--color-surface` #FFF · `--color-surface-sunken` · `--color-text` #1E2433 · `--color-muted` #5B6275 · `--color-quiet` #8A90A0 (parent links) · `--color-border` #E6E1D6 · `--color-accent` #2F7DE1 · `--color-accent-warm` #E8703A · `--color-success` #3FA34D · `--color-highlight` #FFD23F · `--color-focus-ring` #FF8A1F.
Knowledge-tree progress ramp (colour alone shows progress): `--tree-none-*` muted grey-green = not yet · `--tree-grow-*` yellow-green = budding · `--tree-solid-*` dark green = proficient; `--tree-trunk-*` is the same ramp with a bark edge; `--tree-focus` orange outline = this week.
Legacy aliases (`--ink`, `--muted`, `--paper`, `--line`, `--display`, `--sky`, `--sun`, `--leaf`, `--fox`) point at the tokens above.

In `index.html`, the shared constants `C`, `DISPLAY_FONT`, `STORY_SHADOW` and `storyCard()` read these tokens (`var(--color-…)` works inside React inline styles).

### Elevation, touch, stacking
`--shadow-sm/md/lg/card` (storybook sticker shadows) · `--shadow-drawer` · `--touch-min: 44px` · `--border-card: 3px` · `--content-max` 1040px · `--content-max-wide` 1280px · `--z-sticky` 40, `--z-scrim` 50, `--z-drawer` 60, `--z-toast` 80.

## 4. Grid layouts & responsive breakpoints

Material 3 breakpoints (design for available window width, not device names — same idea as Apple size classes):

| Breakpoint | Width | Page gutter | Layout |
| --- | --- | --- | --- |
| Compact | < 600px | 16px (`--space-200`) | 1 column; cards stack; toolbars wrap |
| Medium | 600–839px | 24px (`--space-300`) | 1–2 columns |
| Expanded | 840–1199px | 24px | up to 2 panes; trees overview 2–4 cards |
| Large | 1200–1599px | 24px | wide content, max 1040–1280px centred |
| Extra-large | ≥ 1600px | 24px+ | keep content centred; don't stretch text lines |

- M3 canonical layouts: **feed** (card grids — readings, game tiles), **list-detail** (tree + node drawer), **supporting pane** (primary ~2/3 + secondary panel). Keep reading text around 40–60 characters per line.
- Apple: respect safe areas (`viewport-fit=cover` + `env(safe-area-inset-*)` for fixed bars), layout guides/margins, and support larger text without clipping.
- **Ant Design 24-column grid (dashboards only):** content divided into 24 columns with a fixed gutter (8/16/24px); blocks start and end on column boundaries; prefer even spans (e.g. 6+6+6+6 KPI tiles, 8+16). Activity Log KPI tiles use an auto-fit grid equivalent (min 130px).
- Existing page breakpoints kept: 460px (reading cards stack), 640/1080px (trees overview), 700px (tree drawer becomes bottom sheet), 760px, 820px, 860px.

## 5. Component alignment, visual hierarchy & whitespace

1. **Hierarchy (Apple):** most important content top/leading; one clear primary action per screen. Align edges so the eye can scan; indentation signals subordination.
2. **Group by proximity (Atlassian/M3):** related items close (4–12px), groups separated more (16–32px), sections separated most (32px+). Similar items get identical spacing and sizing (rhythm).
3. **Progressive disclosure (Apple):** hide secondary content behind disclosure/scroll (e.g. "More games", "This week's trunk focus", quiet Parent tools footer).
4. **Touch targets:** interactive controls ≥ `--touch-min` (44px) — Apple 44×44 pt; M3 recommends 48×48dp. Exceptions: quiet parent-only footer links, and knowledge-tree nodes drawn inside the zoomable canvas (the canvas supports pan/zoom and nodes open a 44px+ drawer).
5. **Whitespace:** don't crowd; use negative space to emphasise the main action. Optical adjustments are allowed only by moving to a neighbouring token.
6. **Knowledge Trees:** keep the compact colour-coded nodes so the whole Science & World tree fits on a 1366×900 screen; no status text on nodes.
7. **Never** introduce horizontal page scrolling; wide tables scroll inside their own container (`.scroll`).

## 6. Mandatory workflow for every frontend change

**Before editing**
1. Read this `DESIGN.md` and `design-tokens.css`.
2. Plan the change using tokens only.

**After editing**
1. Serve the repo locally and render the changed page(s) in a real browser (headless Chrome is fine).
2. Screenshot at **desktop 1366×900** and **mobile 390×844** (add iPad 820×1180 when layout differs).
3. Check programmatically: `document.documentElement.scrollWidth <= clientWidth`; no element extends past the viewport unless inside a horizontal scroller; no console errors; interactive controls ≥ 44px tall on mobile.
4. Check visually (look at the screenshots): alignment of edges and baselines, consistent gaps/padding, clear hierarchy, no overlap or clipped text, sensible wrapping on mobile, touch targets.
5. **Fix any defect found, then re-screenshot and re-check** until clean.
6. Confirm scripts still compile/run (`node --check` for plain scripts, Babel compile for the React `index.html`, page renders with no console errors).
7. Save before/after screenshots with the change notes.
