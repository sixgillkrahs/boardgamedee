# Phục Dựng (Restoration) — Game Cartridge Specification

**Status:** ready-for-agent

## Problem Statement

Players on the multi-board-game platform want to experience **Phục Dựng (Restoration)**—the Vietnamese Eurogame inspired by the historic restoration of Điện Kiến Trung in Huế—online across desktop and mobile devices with both friends and Smart Bot AI. Right now, there is no digital cartridge implementing its interconnected **Xưởng Gốm** rondels, worker-displacement **Hợp Tác Thi Công** gates, 24 multi-step **Thẻ Công Trình** blueprints, 30 **Thẻ Quản Lý** cards, 6 historical **Thẻ Sự Kiện** rounds, or 6-line **Điểm Thành Tựu** scoring, nor is the official artwork packaged for fast 2D canvas rendering.

## Solution

Build a complete, rule-faithful **Phục Dựng** **Game Cartridge** integrated with the **Platform Core**. A pure server-side state machine manages hidden **Thẻ Quản Lý** hands, deterministic round transitions across the three restoration eras (`2019–2020`, `2021–2022`, `2023–2024`), **Smart Bot AI** turns, and phase timeouts, while an interactive **Canvas Scene** and responsive **HUD Overlay** render the official Hue heritage artwork across **Desktop**, **Mobile Portrait**, and **Mobile Landscape**, complete with an interactive spotlight guided tour and rules/configuration modals.

## User Stories

1. As a **Host**, I want to select the **Phục Dựng** **Game Cartridge** when configuring a **Room** for 2 to 4 **Seats**, so that I can start a Match with human players and Smart Bot AI opponents.
2. As a **Host**, I want to toggle between **Bố cục Chuẩn** (Standard Setup) and **Bố cục Biến đổi** (Variable Setup) before starting a **Match**, so that new players get a consistent layout while experienced players can randomize the four auxiliary **Xưởng Gốm** orientations.
3. As an **Actor**, I want all official board, tile, card, and token illustrations preloaded cleanly with a progress indicator before entering the table, so that the **Canvas Scene** renders smoothly at 60fps without visual pop-in.
4. As an **Actor**, I want each **Match** to run through three chronological restoration rounds (`2019–2020`, `2021–2022`, `2023–2024`) with an active **Thẻ Sự Kiện** revealed at the start of every round, so that each round feels thematically distinct and mechanically dynamic.
5. As an **Actor**, I want the active **Thẻ Sự Kiện** to clearly display how many **Token Sản Xuất** movements (`X2` or `X3`) and how many **Thẻ Quản Lý** plays (`X0`, `X1`, or `X2`) are permitted per turn, along with round-specific bonuses or penalties.
6. As an **Actor**, I want to start a **Match** with 3 ready workers (plus 2 locked workers on the Administration board), 2 hidden **Thẻ Quản Lý** cards, and my initial position on the **Thanh Danh Tiếng** (`I=0`, `II=1`, `III=2`, `IV=3`), so that setup matches the official tabletop rules.
7. As an **Actor**, I want to place one of my available workers (or an **Nghệ Nhân** under my control) onto any of the six **Xưởng Gốm** intersection gates that has fewer than 5 workers total, so that I can trigger rondel production steps.
8. As an **Actor**, I want any workers standing at the gate entrance when I place a new worker there to be pushed into that gate's **Hợp Tác Thi Công** zone, so that gate timing creates strategic interaction.
9. As an **Actor**, I want the owner of each worker already in a gate's **Hợp Tác Thi Công** zone (excluding **Nghệ Nhân** tokens) to choose between advancing a **Token Sản Xuất** once on an adjacent **Xưởng Gốm** or gaining `+1` on the **Thanh Danh Tiếng**, so that crowding a gate triggers meaningful collaborative choices.
10. As an **Actor**, I want to place a worker onto my personal **Ban Điều Hành** circular track as an alternative to a **Xưởng Gốm** gate and advance along its 8 action spaces step-by-step, so that I have a guaranteed private action path.
11. As an **Actor**, I want to advance the **Token Sản Xuất** of an adjacent **Xưởng Gốm** clockwise one step at a time and resolve each landed space before taking the next step, so that sequencing my movement (`X2`/`X3` steps) matters.
12. As an **Actor**, I want landing on a ceramic color space (`Đỏ`, `Lam`, `Lục`, `Trắng`) to let me either start a matching open **Thẻ Công Trình** at its bottom slot or advance one of my workers on an in-progress **Thẻ Công Trình** whose next slot matches that ceramic color, so that I can progress restoration projects.
13. As an **Actor**, I want landing on or triggering **Đột Phá** (`Ô đen ↑`) to let me start or advance any **Thẻ Công Trình** by one slot regardless of ceramic color—including **Gốm Cổ** diamond slots—so that I can complete difficult or ancient mosaic sections.
14. As an **Actor**, I want to work on multiple **Thẻ Công Trình** tiles simultaneously and even assign two workers onto the same **Thẻ Công Trình**, in line with official FAQ rules.
15. As an **Actor**, I want every slot bonus printed beside a **Thẻ Công Trình** slot (**Khu Vực Phát Triển** advance, draw **Thẻ Quản Lý**, or **Đột Phá**) to trigger immediately when I fill that slot, so that combo turns are rewarding.
16. As an **Actor**, I want completing the final red top slot of a **Thẻ Công Trình** to award its **Điểm Thành Tựu**, grant a **Token Nâng Cấp** to assign to one of my five Achievement columns (`A–E`), send my completing worker to Rest (`Nghỉ ngơi`), and flip the blueprint to its full-color restored Điện Kiến Trung gallery view.
17. As an **Actor**, I want opponents who still have workers on a **Thẻ Công Trình** I just completed to optionally spend `1` Reputation on **Thanh Danh Tiếng** to recall their worker immediately instead of sending it to Rest, while preventing the completing player from paying Reputation to recall their own completing worker, matching official FAQ #3.
18. As an **Actor**, I want advancing on the **Khu Vực Phát Triển** (`Mái Điện ↑`) to let me choose between left and right branch rewards at each row, automatically unlock my 4th worker at row 3 and 5th worker at row 7, claim summit points (`7/4/2/1 AP`) upon reaching the top, and convert surplus advances into `+1` Reputation once at the summit.
19. As an **Actor**, I want my **Thẻ Quản Lý** hand to remain hidden from other **Seats** (who only see my card count) while allowing me to draw from the 3 face-up display cards or face-down deck with no hand-size limit.
20. As an **Actor**, I want to play **Thẻ Quản Lý** cards during my turn (after placing a worker, up to the round's **Thẻ Sự Kiện** limit) choosing either the card's unique ability (Reputation boost, Development advance, **Đột Phá**, move/recall worker, swap workers, adjust up to 2 **Token Sản Xuất**) or the universal `+1 Di chuyển & Hành động` bonus.
21. As an **Actor**, I want the round-end **ArtisanPhase** to total influence dots (`1` or `2` per worker/artisan) at each of the five **Xưởng Gốm**, award an **Nghệ Nhân** to the sole highest-influence Seat at each workshop (with ties awarding none, per FAQ #4), and award the First Player token (`3 AP`) to the sole winner of Main Workshop `A`.
22. As an **Actor**, I want the round-end **SalaryPhase** to require paying `1` Reputation per **Nghệ Nhân** I hold, returning unpaid **Nghệ Nhân** tokens back to the Administration board.
23. As an **Actor**, I want the round-end **ReturnPhase** to recover Resting workers and allow me (in Rounds 1 and 2) to optionally pay `1` Reputation per deployed worker to keep it stationed in place for the next round.
24. As an **Actor**, I want end-game scoring after Round 3 to tally all six official Scorepad lines—completed **Thẻ Công Trình**, **Nghệ Nhân** (`×3`), First Player (`×3`), red *Phóng viên Dự án* **Thẻ Quản Lý** cards held in hand, **Khu Vực Phát Triển** summit (`7/4/2/1`), and the five **Token Nâng Cấp**-multiplied Achievement columns (`A–E`, counting only returned workers per FAQ #5)—with an animated breakdown.
25. As a **Seat** playing with bots or AFK timers, I want **Smart Bot AI** to make legal, strategic placements and card choices, and **Phase Timer** expirations to resolve cleanly without stalling the **Match**.
26. As a mobile or desktop player, I want the **Canvas Scene** and **HUD Overlay** to adapt cleanly across **Desktop**, **Mobile Portrait**, and **Mobile Landscape** (`h <= 500px`), with `>= 40px` touch targets, zoom/inspect modals for cards and boards, and an interactive spotlight **Guided Tour** (`🎓 Hướng dẫn`) plus **Rules** and **Config** modals.

## Implementation Decisions

- **Cartridge Boundary & Purity:** Implement the entire rules engine as a pure TypeScript **Game Cartridge** conforming to the platform's `GameCartridge` interface (`createInitialState`, `reduce`, `onPhaseTimeout`, `autoActBots`, `projectView`, `resolveChannels`, `isMatchOver`, `getWinningFaction`), with zero database or DOM dependencies.
- **Hidden-Information Projection:** `projectView` will redact other Seats' **Thẻ Quản Lý** hands down to `handCount` and strip face-down deck order (exposing only counts and face-up display cards). Spectators receive public state only.
- **Channel Policy:** Expose a single room-wide **Channel** readable and writable by all seated Actors throughout the Match, and read-only for spectators.
- **Exact Artwork & Data Atlas:** Package the 141 official images into compressed WebP sprite sheets and board textures (sorted numerically for the 24 **Thẻ Công Trình** two-sided atlas, 30 **Thẻ Quản Lý** atlas, and 6 **Thẻ Sự Kiện** sheet; mapping Auxiliary `1/2/3/4` to workshops `B/D/E/C` respectively). Centralize every board track, gate dot weight, card ability, event rule, development row, and scoring table in a dedicated static data module verified by invariant tests.
- **Step-by-Step Turn Substates:** Model turns using explicit sub-steps (`place_worker` → `resolve_steps` / `resolve_collaborate` / `resolve_bonus` → `play_manager` or end turn; plus `construction_recall` prompt after a **Thẻ Công Trình** completes; and round-end `salary_choice` / `return_keep` prompts) so every `reduce` transition is atomic, deterministic, and easily driven by both human UI clicks and Smart Bot AI.
- **Anomalies & Official Rules Alignment:** Treat the top dark-grey square slot on `PD-08` consistently as **Gốm Cổ** (10 total **Gốm Cổ** slots alongside exact `24/24/24/24` standard ceramic balance). For the duplicate Event 1/2 artwork file, assign distinct balanced effects to Event 1 and Event 2 while preserving the printed `2019–2020`, `X2` moves, `X1` manager limit parameters.
- **Responsive Canvas Scene + HUD Overlay:** Render the central **Xưởng Gốm** cluster (supporting arbitrary 90° rotations in Variable Setup), Administration tracks, open **Thẻ Công Trình** gallery, and **Ban Điều Hành** inside a DPR-capped `ResizeObserver`-backed 2D `<canvas>`, paired with a compact Tailwind **HUD Overlay** for private **Thẻ Quản Lý** hand management, step prompts, Scorepad summary, chat drawer, and modals—explicitly branched across Desktop, Mobile Portrait, and Mobile Landscape (`h <= 500px`).

## Testing Decisions

- **Good Test Philosophy:** Test external cartridge behavior through the single public **Game Cartridge** seam (`createInitialState`, `reduce`, `onPhaseTimeout`, `autoActBots`, `projectView`, `resolveChannels`, `isMatchOver`, `getWinningFaction`) and verify data/asset integrity directly against packaged sprites—never test private helper internals.
- **Modules Under Test:**
  - Static data atlas & sprite manifest integrity (exact slot/ceramic/bonus/AP/card/workshop counts and presence of every packaged WebP asset).
  - Pure cartridge reducer, projection redaction, channel permissions, round-end phase resolution, Scorepad calculations, timeout fallbacks, and multi-round 2–4P Smart Bot AI simulations.
  - TypeScript type-checking and full Next.js production build verification.
- **Prior Art:** Follow the Vitest cartridge test structure established in the existing Carcassonne Hunters & Gatherers and Sky Team cartridge test suites.

## Out of Scope

- Database schema migrations (all Match state uses the Platform Core versioned JSONB store).
- Custom third-party expansions or house rules beyond the official 24 **Thẻ Công Trình**, 30 **Thẻ Quản Lý**, 6 **Thẻ Sự Kiện**, and Standard/Variable **Xưởng Gốm** setup options.
- User-uploaded custom card artwork or audio voiceovers.

## Further Notes

- All UI labels, match event logs, guided tour callouts, and `GLOSSARY.md` entries must use canonical Vietnamese **Phục Dựng** terminology.
- Guided tour, modals, and Canvas hitboxes must be verified across Desktop (`>= 1024×650`), Mobile Portrait (`360–430px`), and Mobile Landscape (`h <= 500px`).
