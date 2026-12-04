# SakugaForge Studio Web: Design Direction

## Design Read
Reading this as: 2D anime short-film and knowledge-video production studio web application for Thai creators and directors, in a Japanese cel-animation production desk and broadcast color-suite visual language (Darkroom + Animation Light-Table dual theme), dial ENERGY 2 / RHYTHM 3 / MOTION 1.

Dial: ENERGY 2 / RHYTHM 3 / MOTION 1

## Product Identity & Motif
- **Concept:** A real Japanese 2D anime studio desk (Genga / Timesheet / Color-Grading Suite). Not a generic SaaS dashboard.
- **Identity Motif:** Three-hole anime cel registration peg-bar mark (`○ ▭ ○`) in the studio brand header and storyboard cut headers, paired with crisp cut-sheet timecode index labels (`CUT 01`, `ACT 1`, `24 FPS`) and flat hairline structural rules.
- **Focal Point Per Screen:** Every view centers on one concrete production decision:
  - Overview: resume an active episode or watch live jobs.
  - Writers' Room / Knowledge Studio: configure and generate a screenplay, then inspect its dossier.
  - Series Bible: inspect and edit one selected universe without a full-page input wall.
  - Storyboard: preview and edit each cut alongside its live stage composition and audio table read.
  - Screening Room: watch rendered `9:16` / `16:9` outputs with TikTok safe-zone verification and copy distribution copy.
  - System & Assets: configure engine defaults and inspect painted sprites and sets.

## Dual Theme Palette (WCAG AA Verified via contrast-check.py)
Strict active palette cap (R-29): 1 neutral ramp + 1 signature accent (**Genga Vermilion**, inspired by red-orange key animation pencil markings on genga paper). Functional semantic colors appear only on real status states (pass, warning, error).

### 1. Darkroom Mode (`data-theme="dark"`, default for color-accurate video & sprite compositing)
- Canvas: `#111214`
- Sidebar / Recessed Stage: `#0C0D10` and `#15171B`
- Surface Panel: `#1C1E23`
- Surface Subtle Hover: `#24272E`
- Primary Ink: `#F3F1EC` (16.60:1 on canvas, 14.77:1 on surface)
- Secondary Ink: `#A6ABB6` (8.14:1 on canvas, 7.24:1 on surface)
- Structural Hairline: `#2D313A`
- Interactive Control Border: `#666D7B` (3.21:1 on surface, 3.55:1 on input)
- Accent Fill (Primary CTA): `#C93B14` with `#FFFFFF` ink (5.10:1)
- Accent Text / Focus Ring: `#FF7852` (6.40:1 on surface)
- Semantic OK: `#6EE7B7` on `#12261F` (10.42:1)
- Semantic Warn: `#F7C95C` on `#2A2210` (10.09:1)
- Semantic Error: `#FCA5A5` on `#2B1518` (9.05:1)

### 2. Animation Light-Table Mode (`data-theme="light"`, warm genga animation-paper workspace)
- Canvas: `#F5F3ED`
- Sidebar / Recessed Input: `#ECE9E0`
- Surface Panel: `#FFFFFF`
- Surface Subtle Hover: `#F1EFE8`
- Primary Ink: `#18191C` (15.84:1 on canvas, 17.58:1 on surface)
- Secondary Ink: `#545863` (6.41:1 on canvas, 7.11:1 on surface)
- Structural Hairline: `#D8D4C9`
- Interactive Control Border: `#828794` (3.24:1 on canvas, 3.60:1 on surface)
- Accent Fill (Primary CTA): `#B8320E` with `#FFFFFF` ink (6.00:1)
- Accent Text / Focus Ring: `#B8320E` (6.00:1 on surface)
- Semantic OK: `#0F5E45` on `#E4F5EE` (6.87:1)
- Semantic Warn: `#7D4E00` on `#FDF3D7` (6.41:1)
- Semantic Error: `#A61B1B` on `#FDECEC` (6.58:1)

## Typography (R-06)
- **Headings & Controls:** `Kanit` (clean Thai editorial display geometry suited for short Thai film titles, shot headers, and primary actions).
- **Body & Script Input:** `Sarabun` (high-legibility Thai humanist typeface for long Thai dialogue lines, World Lore, and scorecards).
- **Timecodes, Shot IDs, JSON:** `IBM Plex Mono` (compact technical tabular figures for cut numbers, durations, and raw CinemaProject JSON; never used for large decorative headings).
- **Fluid Scale:** Headings scale smoothly with `clamp()` so desktop and mobile hold distinct typographic registers and survive 200% zoom cleanly.

## Radius, Elevation, Glass & Motion Caps
- **Border Radius Scale (R-11):**
  - `4px`: technical registration tags (`CUT 01`, `ACT 1`, `24 FPS`, `kbd`)
  - `8px`: buttons, form inputs, selects, nav items
  - `10px`: content panels, shot cards, preview stages
  - `14px`: lifted modals and floating docks only
  - Never pill-shape every element (`999px` restricted solely to circular status dots and range sliders).
- **Shadows (R-12):** Workspace cards sit flat on crisp solid borders. Elevation shadow is reserved exclusively for lifted layers (modals, command palette, table-read dock, toast notifications).
- **Glassmorphism (R-10):** Maximum 1 surface (modal scrim overlay backdrop blur only). Topbar, sidebar, and cards remain crisp and opaque.
- **Glow (R-13):** Zero decorative glow on buttons, cards, status dots, or page background. Focus uses crisp solid 2px outline (`:focus-visible`).
- **Motion (Dial MOTION 1, R-19):** Hover/active transitions and essential progress bar width updates only. Zero endless pulsing animations; all transitions respect `@media (prefers-reduced-motion: reduce)`.
- **Icons & Copy (R-02, R-04, R-08, R-16):** Zero decorative emoji in UI chrome, headings, buttons, or badges. Zero em dashes. Zero decorative trailing arrows on buttons. Crisp uniform 1.75px square-cap studio SVG icons only where they aid scanning.

## Major Decisions (R-31 One-Line Reasons)
- **Why warm charcoal + warm paper instead of blue-slate:** Real color-grading darkrooms and Japanese animation light-tables use neutral warm-grey/ivory so painted anime colors and skin tones are judged accurately without blue color cast.
- **Why Genga Vermilion as the sole accent:** Mirrors the red-orange animation pencil used on physical Japanese key-animation sheets, anchoring the studio brand without multi-color rainbow clutter.
- **Why an asymmetric Overview workspace instead of 4 equal KPI cards:** Directors open the studio to resume a script, launch a new episode, or watch active renders; real numbers live cleanly in a compact telemetry rail above the active work rather than inflating four template boxes.
- **Why flat solid panels with shadow only on overlays:** Distinguishes ground workspace panels from floating dialogs and audio docks without artificial floating softness.
- **Why native `<button>` elements for episode and asset tiles:** Guarantees keyboard reachability (`Tab`/`Enter`/`Space`), accessible names, and pointer cursor consistency under WCAG 2.2.
