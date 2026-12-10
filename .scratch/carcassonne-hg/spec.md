# Carcassonne: Hunters & Gatherers — Game Spec

## Overview
Standalone prehistoric Stone Age board game in the Carcassonne family (**2–5 players**, Human + Smart Bot AI), using the 2nd Edition (2020) ruleset + official **95-tile** atlas (79 Land Tiles incl. Start Tile + 16 Menhir Bonus Tiles), 6 Tribe Members + 3 Fishing Huts per player, and full animated end-game tallying matching Base Carcassonne.

## Game Components
- **79 Base Land Tiles**: `1` Start Tile + `78` regular land tiles featuring Forests (some with Menhirs), Rivers, Lakes (with Fish), and Meadows (with Deer `1pt`, Aurochs `2pts`, Mammoths `3pts`, Saber-toothed Tigers `-1 Deer` each).
- **16 Menhir Bonus Tiles** (drawn immediately as an extra turn when completing a Forest containing at least 1 Menhir; no chain reaction from placing a Menhir tile):
  - **Mushrooms (Nấm rừng)**: `+3` extra pts per Mushroom tile when that Forest completes.
  - **Logboat / Canoe (Thuyền độc mộc)**: Immediately score `2` pts per Lake in that connected river system.
  - **Raft (Bè gỗ)**: End-game river modifier (`+1` extra pt per Lake in that river system for Hut owners).
  - **Hunting Trap (Bẫy thú ăn ngay)**: Immediately triggers minor meadow scoring across the 8 surrounding tiles in that meadow; scored animals are covered/marked and excluded at end-game.
  - **Pit Trap (Hố bẫy ×2 cuối trận)**: End-game meadow modifier doubling all animal points on the 8 surrounding tiles in that meadow.
  - **Wildfire (Lửa rừng)**: Scares away all Saber-toothed Tigers in that connected meadow so they do not cancel Deer.
  - **Shaman (Pháp sư)**: Immediately allows returning 1 of your deployed Tribe Members (or Hut, optionally? No: per rules, any meeple / tribe member from the board to supply without scoring).
  - **Rich Resource Bonus Tiles**: Extra Mammoths, Aurochs, Deer, Lakes/Fish.
- **Pieces per Player (2–5P)**: `6` Tribe Members (Gatherer in Forest, Fisher on River segment, Hunter lying flat on Meadow) + `3` Fishing Huts (placed only on Lakes/Springs/River intersections or river systems with no existing Hut).

## Turn & Rule Fidelity
1. **DrawTileStep** -> Draw 1 Land Tile (or auto-drawn / click draw pile).
2. **PlaceTileStep** -> Place tile orthogonally matching Forest-Forest, River-River, Meadow-Meadow edges (any rotation `0..3`; discards unplaceable tile automatically if 0 valid spots exist).
3. **PlaceMeepleStep** -> Optionally deploy:
   - `1 Tribe Member` onto Forest (Gatherer), River segment (Fisher), or Meadow (Hunter, lying flat) if that connected feature has no existing Tribe Member; OR
   - `1 Fishing Hut` onto a connected **River System** (placed visually on a Lake/River/Spring anchor) if that entire connected river system (flowing past lakes) has no existing Fishing Hut!
   - *(Note: On Shaman Menhir tile, optional Shaman recall of 1 own meeple before or instead of normal deployment!)*
4. **Scoring Completed Features**:
   - **Completed Forest**: Closed on all sides with no open forest edges -> `2 pts` per tile + `3 pts` per Mushroom tile in forest. Majority Gatherers score full pts (ties share). If Forest contains >=1 Menhir AND Menhir bonus deck is non-empty AND this wasn't already a Menhir bonus turn -> active player earns a `BonusMenhirTurn`!
   - **Completed River Segment**: Closed at both ends (by Lakes, Springs, or ending in forest/meadow caps) -> `1 pt` per tile in segment + `1 pt` per Fish in Lakes capping its ends. Majority Fishers score full pts; return Fishers.
5. **Final End-Game Scoring** (Animated step-by-step on Canvas, matching `carcassonne-endgame-fx.ts`):
   - **Fishing Huts**: On every connected River System (flowing continuously through Lakes), owner(s) with most Huts score `1 pt` per Fish across all Lakes & Rivers in that connected system (+`1 pt` per Lake if a Raft is in the system).
   - **Hunters on Meadows**: Majority Hunter owner(s) score `3` per Mammoth + `2` per Aurochs + `1` per Deer (uncovered animals on connected meadow; each Tiger cancels 1 Deer unless Wildfire is in that meadow; Pit Trap doubles animals on its 8 surrounding tiles).
   - **Incomplete Forests & Rivers?**: In Carcassonne: Hunters & Gatherers, **incomplete Forests and Rivers score ZERO points at the end of the game!** Only Fishing Huts and Hunters score at end of game!

## Responsive & UI Standard
- Must work cleanly across **Desktop** (`>= 1024×650`), **Mobile Portrait** (`360–430px`), and **Mobile Landscape** (`h <= 500px`), following `docs/agents/mobile-responsive.md`.
- Includes Canvas Lobby + Interactive Spotlight Guided Tour (`🎓 Hướng dẫn`) + Full Rules/Config Modals + End-game Animated Tally HUD.
