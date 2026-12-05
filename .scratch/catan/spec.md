# Catan — Spec & Design Blueprint

## 1. Scope & Modes
- **Players:** 2–4 seats (Bot AI supported on any seat).
- **Map:** Classic 19-hex Catan island (`54` vertices, `72` edges, `9` coastal harbors: 4× `3:1` generic + 5× `2:1` specialized).
  - `beginner`: Balanced fixed beginner map (Desert at center, spread red numbers).
  - `random`: Shuffled terrains, numbers, and harbors enforcing **no adjacent red numbers (6/8)**.
- **2-Player Official Variant (auto-enabled when `seatCount === 2`):**
  - Activates **2 Neutral Factions** (`neutral_a`, `neutral_b`), each starting with 2 pre-placed neutral settlements + roads on the island (or placed cleanly during setup) AND whenever a player builds a Road or Settlement during the main game, they also place **1 free Neutral Road or Neutral Settlement** (if a legal spot exists) to keep the 19-hex island tight and tactical!
- **Room Config:**
  - `targetVp`: `8 | 10 (default) | 12`
  - `mapMode`: `"random" | "beginner"`
  - `friendlyRobber`: `boolean` (when true, Robber cannot target hexes adjacent to a player with `<= 2` visible VP unless no other legal hex exists)
  - `turnSeconds`: `0 | 45 | 60 | 90` (optional turn timer)

## 2. Core Rules (100% Official Base Catan)
- **Resources (5):** `wood` (Gỗ), `brick` (Gạch), `sheep` (Cừu), `wheat` (Lúa), `ore` (Quặng).
- **Building Costs:**
  - Đường (*Road*): 1 Gỗ + 1 Gạch (max 15)
  - Làng (*Settlement*): 1 Gỗ + 1 Gạch + 1 Cừu + 1 Lúa (max 5, 1 VP each, distance rule >= 2 edges)
  - Thành phố (*City*): 2 Lúa + 3 Quặng (max 4, upgrades existing Settlement, 2 VP each)
  - Thẻ Phát triển (*Dev Card*): 1 Cừu + 1 Lúa + 1 Quặng (25-card deck)
- **Development Cards (25):**
  - 14× `knight` (Hiệp Sĩ — move Robber & steal, counts toward Largest Army)
  - 5× `vp` (Điểm Chiến Thắng — secret +1 VP immediately counted toward win)
  - 2× `road_building` (Xây Đường — place 2 free roads)
  - 2× `year_of_plenty` (Năm Được Mùa — take any 2 resources from bank)
  - 2× `monopoly` (Độc Quyền — name 1 resource, take all of it from every opponent)
  - Rule: Max 1 non-VP Dev Card played per turn; cards bought this turn cannot be played until next turn (except VP cards winning immediately).
- **Special Awards:**
  - **Con Đường Dài Nhất** (*Longest Road*, +2 VP): >= 5 continuous edges (backtracking DFS split by opponent settlements/cities); strictly greater length required to steal.
  - **Quân Đội Lớn Nhất** (*Largest Army*, +2 VP): >= 3 played Knights; strictly greater count required to steal.
- **Turn Structure:**
  1. `SetupSettlement` / `SetupRoad` (Snake Draft: `1..N`, then `N..1`; 2nd settlement yields 1 resource per adjacent non-desert hex).
  2. `RollPhase`: Active player may play a Knight before rolling, or roll 2d6.
  3. On Roll `7`: `DiscardPhase` (every player with `> 7` cards discards `floor(total / 2)` simultaneously) → `RobberMovePhase` (move Robber to a different hex) → `RobberStealPhase` (if multiple adjacent opponents have cards, pick victim to steal 1 random card).
  4. `MainPhase`: Trade (Maritime 4:1/3:1/2:1 + Domestic Offer / Accept / Decline / Counter-offer), Build (Road / Settlement / City / Dev Card), Play Dev Card, or End Turn.
  5. Optional sub-steps: `RoadBuildingStep` (place up to 2 free roads), `NeutralPlaceStep` (2P variant free neutral road/settlement).
  6. Immediate Victory check on active player's turn whenever `totalVp >= config.targetVp`.

## 3. Custom Art Hooks & UI Standards
- `CATAN_CUSTOM_ART` in `src/canvas/catan-art.ts` ready for drop-in official artwork from `images\catan\` without touching engine or layout code.
- Full Desktop + Mobile Portrait + Mobile Landscape (`h <= 500px`) compliance per `docs/agents/mobile-responsive.md`.
