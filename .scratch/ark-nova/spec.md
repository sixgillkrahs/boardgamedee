# Ark Nova Cartridge Specification (`ark-nova`)

Status: approved
Owner: BoardGameDee
Scope: v1 Base Game (Core Rules + ~100 Representative Cards + 4 Zoo Maps + Official Solo + Heuristic Bot AI + 2D Pixel Art Atlases)

## 1. Design Decisions (Confirmed)

- **Edition & Data Scope**: Full official Ark Nova Base Game rules with a curated, well-balanced **~100-card deck** (Animals, Sponsors, Conservation Projects, Final Scoring) representing every continent, animal category, icon, keyword, and ability family so the deck can expand smoothly to all 212 official cards without schema changes.
- **Zoo Maps (4 Maps in v1)**:
  - `map_a`: **Map A (Nhập Môn)** — Beginner layout with friendly placement bonuses & guided starter setup.
  - `map_0`: **Map 0 (Tiêu Chuẩn)** — Balanced symmetric standard map (no asymmetric power).
  - `map_1`: **Map 1 — Tháp Quan Sát (Observation Tower)** — +2 Appeal for building next to the Observation Tower zone / rock overlooks.
  - `map_3`: **Map 3 — Hồ Bạc (Silver Lake)** — Central Silver Lake water hexes granting immediate +2 Money & extra water adjacency flexibility.
- **Player Count & Modes**:
  - **1–4 players** (`minSeats: 1`, `maxSeats: 4`).
  - **Official Solo Mode (1P)**: Fixed **27-turn countdown** (7 break-cycle segments: 7, 6, 5, 4, 3, 2 turns -> triggers automatic Break at each segment end, total 27 turns), supporting both official difficulty levels:
    - `standard`: Start Appeal at **20** (Conservation at 0).
    - `hard`: Start Appeal at **10** (Conservation at 0).
    - Victory if final score `>= 0` (`Appeal >= AppealTarget(Conservation)`).
  - **Multiplayer (2–4P) + Heuristic Bot AI**: Bots evaluate Conservation Projects, matching enclosures, best Appeal/Conservation plays, Partner Zoos/Universities, and Action Card upgrades.
- **Opening Setup & Config**:
  - `setupMode`: `"standard"` (deal 8 Zoo cards, keep 4) or `"draft"` (BGA-style 4+4 pass draft).
  - Each player receives **2 Final Scoring cards**; upon reaching **10 Conservation**, they discard 1 and keep 1.
  - `interactiveEffects`: `true` (default in 2–4P) or `false` (Friendly mode; automatically `false` in Solo). When `false`, interactive attack cards (`venom`, `constriction`, `pilfering`, `hypnosis`) automatically trigger their official non-interactive / Solo alternate effect.
  - `turnTimerSeconds`: `null` (Off by default), `90`, or `180`.
  - `mapSelection`: `"map_a" | "map_0" | "map_1" | "map_3" | "random_asymmetric"`.
- **Advanced Base Mechanics (All Included in v1)**:
  - **5 Double-Sided Action Cards** (`cards`, `build`, `animals`, `sponsors`, `association`) in slots 1–5; playing a card resolves at slot strength (+ optional X-tokens) and moves it to slot 1 while shifting cards to its left right by 1.
  - **Action Upgrades (Side I → Side II)**: Up to 4 upgrades via Reputation 5, Conservation 2/5/8 bonus, or Map/University/Card rewards.
  - **Special Enclosures**:
    - `reptile_house` (5-hex shared enclosure, holds reptiles with size slots tracked cleanly).
    - `large_bird_aviary` (5-hex shared enclosure, holds birds with size slots tracked cleanly).
    - `petting_zoo` (3-hex shared enclosure, holds petting zoo animals).
  - **Release into the Wild**: Release an animal from an occupied enclosure to gain Conservation points & free the enclosure.
  - **Interactive Animal Abilities**:
    - `venom`: Place Venom token on opponent's Action Card (must pay 2 Money when played or suffer penalty, cleared on Break).
    - `constriction`: Place Constriction token on opponent's Action Card (-2 strength when played, cleared on Break).
    - `pilfering`: Steal 2–5 Money or random card from a higher-Appeal opponent.
    - `hypnosis`: Use an opponent's Action Card slot strength (1–5) as your own!
  - **Coffee Break**:
    - Triggered when Break Token reaches 0 on the Break Track (9 for 2P, 12 for 3P, 15 for 4P; or countdown milestones in Solo).
    - **Simultaneous hand-limit discard**: All players exceeding their Hand Limit (3, or 5 with Hand-Limit University) submit discards in parallel.
    - Clears Venom/Constriction tokens, returns Association workers, slides Display by 2 cards and refills from deck, awards Appeal income + Kiosk income ($1 per adjacent occupied building/enclosure) + Sponsor Break income.
- **Step-by-Step Undo within Current Turn**:
  - State stores `turnUndoStack` (capped snapshots of mutable game state before each command within the active player's turn).
  - Any action revealing hidden information (drawing from face-down Zoo deck, random card theft) sets `undoLocked = true` and clears `turnUndoStack`.
  - Moving to the next turn clears `turnUndoStack`.
- **Visual Direction & Language**:
  - **2D Pixel Art** matching Imploding Kittens & Splendor aesthetic.
  - ~24–32 representative pixel art illustrations (by animal/sponsor/project archetype) + pixel icons, enclosures, kiosks, pavilions, action cards, and terrain packed into 2–3 lightweight WebP sprite atlases + 3:4 game cover.
  - Full **Vietnamese** UI & card text with subtle original English card titles for easy rule cross-reference.
- **UI/UX Architecture (Desktop & Mobile)**:
  - Full-viewport 2D Canvas for the player's **Hex Zoo Map** (smooth zoom/pan, direct Ghost Preview placement with floating `Xoay 60°` / `Lật gương` / `Đổi hình` / `Đặt` bar, green valid highlight & red water/rock/bounds warnings).
  - Docked bottom **5 Action Cards + Hand** bar.
  - Fast Tabs/Drawer for **Shared Board** (6-card Display Row, Association Board, Appeal/Conservation/Reputation/Break tracks) and **Opponent Zoo Inspector** (Desktop also supports live top Display/Track strip alongside the Hex Map).

## 2. Scoring Formula (Official Ark Nova)

- Conservation track maps `conservation` (`0..41`) to an **Appeal Target** threshold:
  - `0..10`: `target = 100 - conservation * 2` (so Conservation 10 → Appeal Target 80, Conservation 0 → 100)
  - `> 10`: `target = 80 - (conservation - 10) * 3` (so Conservation 20 → 50, Conservation 30 → 20, Conservation 37 → -1)
- **End-Game Trigger**: Immediately when `player.appeal >= getAppealTarget(player.conservation)` (markers cross or meet on the opposing track).
- **Final Score**: `player.appeal - getAppealTarget(player.conservation)` (plus Final Scoring card bonuses & end-game sponsor bonuses evaluated at match end).
- Every **other** player receives 1 final turn (triggering player does NOT get another turn).

## 3. Module Layout

### Milestone 1 — Pure Engine, Data & Tests
- `src/cartridges/ark-nova/types.ts`: All strongly typed domain models (`ArkConfig`, `ArkState`, `ArkCommand`, `ArkPlayerView`, hex coordinates, polyhex shapes, cards, maps, pending sub-steps).
- `src/cartridges/ark-nova/hex.ts`: Axial hex math `(q, r)`, 60° rotation, mirroring, polyhex templates (sizes 1–5, Kiosk, Pavilion, Reptile House, Aviary, Petting Zoo), adjacency (water/rock/occupied/kiosk), valid placement solver, and 4 official-style Zoo Map definitions (`map_a`, `map_0`, `map_1`, `map_3`).
- `src/cartridges/ark-nova/cards.ts`: Curated ~100-card database (60 Animals across all 5 continents & 7 species categories, 24 Sponsors, 12 Conservation Projects — 8 Base + 4 Hand, 8 Final Scoring cards) with Vietnamese names/descriptions + English subtitles, sprite keys, requirements, tags, and abilities.
- `src/cartridges/ark-nova/bot.ts`: Heuristic Bot AI capable of setup keeping/drafting, break discarding, conservation bonus selection, and full turn planning.
- `src/cartridges/ark-nova/index.ts`: Complete `arkNovaCartridge` implementing `GameCartridge` (state transitions, multi-step pending queues, interactive/non-interactive abilities, Solo 27-turn mode, step-by-step Undo, view projection with hidden info redaction).
- `src/cartridges/ark-nova/ark-nova.test.ts`: Comprehensive Vitest suite covering hex placement/rotation/adjacency, all 5 Action Cards (Side I & II), X-tokens, Special Enclosures, Release into the Wild, Interactive vs Friendly abilities, Coffee Break simultaneous discard, step-by-step Undo & lock-on-reveal, Solo 27-turn mode, BGA Draft setup, Conservation crossing end-game & Final Scoring, and Bot AI playthrough.

### Milestone 2 — 2D Pixel Art Assets
- `public/covers/ark-nova-cover.webp`: 3:4 pixel art cover for catalog.
- `public/sprites/ark-nova-cards-pixel.webp`: Packed WebP atlas of 28–32 representative pixel art illustrations (Animals, Sponsors, Projects, Action Cards).
- `public/sprites/ark-nova-tiles-pixel.webp`: Packed WebP atlas of hex terrain, enclosures, kiosk, pavilion, reptile house, aviary, petting zoo, tokens & icons.
- `src/canvas/ark-nova-atlas.ts`: Preloader & UV sprite map.

### Milestone 3 — 2D Canvas Tabletop, UI & Platform Integration
- `src/canvas/ark-nova-art.ts` & `src/canvas/ark-nova-fx.ts`: Hex tabletop rendering, pixel art card rendering, floating score/money/appeal/conservation popups, build dust/sparkle VFX, break banner VFX.
- `src/components/ark-nova-canvas.tsx`: Interactive pan/zoom Hex Zoo Canvas + Ghost Preview + Touch/Mouse controls.
- `src/components/rooms/ark-nova-room.tsx`: Responsive Desktop & Mobile room module (Action Bar, Hand Dock, Shared Board Display/Association/Track Drawer, Opponent Zoo Inspector, Pending Action Modals, Undo button, Lobby config & Rules modal).
- Integration into `src/cartridges/registry.ts`, `src/app/rooms/[code]/page.tsx`, and `src/components/rooms/game-asset-loader.tsx`.
