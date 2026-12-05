# Mobile Portrait & Landscape Standards

Design and verify every page, game room, Canvas board, modal, and guided tour for three first-class viewport modes: **Desktop**, **Mobile Portrait**, and **Mobile Landscape**.

## 1. Three Required Layout Modes

| Mode | Typical Dimensions | Detection Rule |
| :--- | :--- | :--- |
| **Desktop** | `>= 1024×650` | Wide width and generous height (`h > 500px`) |
| **Mobile Portrait** | `360×640` – `430×932` | Narrow width (`w < 640px`, `h >= w`) |
| **Mobile Landscape** | `667×375` – `932×430` | Short height (`h <= 500px` and `w > h`) |

Always detect mobile landscape using **viewport height** (`h <= 500px` / `max-h` media query or container height in Canvas), because Tailwind width breakpoints (`sm:`, `md:`, `lg:`) match mobile landscape widths (667–932px) even though vertical space is severely constrained.

## 2. Container Sizing & Viewport Safety

- Size full-screen game rooms with `dvh` (`h-[calc(100dvh-52px)]` or `min-h-[100dvh]`) and `min-h-0` on flex children so mobile browser chrome never pushes action docks off-screen.
- Keep headers, status bars, and action bars compact in **mobile landscape** (`py-1`, tighter gaps, inline pills) so the main play board gets the majority of the 320–430px height.
- In **mobile landscape**, arrange board zones and controls **side-by-side** (multi-column) so the board, hand/dice dock, and primary actions fit together without forcing awkward vertical scrolling.
- In **mobile portrait**, stack vertically with the active play zone on top and thumb-friendly controls/hand dock anchored at the bottom; convert tall vertical side strips (tracks, radars, player lists) into compact horizontal bars.

## 3. Canvas 2D Boards

- Measure the Canvas container with `ResizeObserver` and cap pixel density at `Math.min(window.devicePixelRatio || 1, 2)`.
- Branch Canvas geometry explicitly across `desktop`, `landscape` (`w > h && h <= 500`), and `portrait` (`w < 640 && h >= w`) so cards, dice, tokens, and labels stay legible and overlap-free.
- Draw painted board backgrounds using aspect-preserving `cover` cropping so 16:9 / 4:3 artwork fills portrait and ultrawide viewports cleanly without stretching.
- Scale hitboxes with the rendered sprite bounds so touch taps match visuals accurately at every aspect ratio.

## 4. Touch Ergonomics, Modals & Guided Tours

- Provide comfortable touch targets (`>= 40px` interactive hit area where space allows) with clear gaps between adjacent controls.
- Keep all overlays, modals, and drawers bounded by `max-h-[90dvh] overflow-y-auto` with compact padding on short viewports so confirmation buttons stay reachable in mobile landscape.
- Position spotlight/tutorial tooltips using live anchor bounds: place tooltips to the left or right of the highlighted region in short landscape viewports, and above or below in portrait, clamping within viewport margins.

## Completion Criterion

Before considering any UI, room, or Canvas change complete, confirm that layout, controls, text legibility, overlays, and touch interaction hold up in **Desktop**, **Mobile Portrait**, and **Mobile Landscape**.
