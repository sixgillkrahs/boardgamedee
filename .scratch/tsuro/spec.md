# Tsuro: Đường Đi

## Summary
Add the Tsuro board game to the platform: 2–8 players, 6×6 board, 35 unique path tiles, 3 tiles per hand.

## Rules (simplified, no Dragon tile)
- Each player has a pawn on an edge start mark and a hand of 3 path tiles.
- On a turn the active player places 1 tile (any rotation) on the empty cell in front of their pawn.
- The active pawn moves along the path on the new tile, then any other pawn adjacent to that tile moves too.
- Pawns that leave the board are eliminated. Pawns resting on the same cell+port are all eliminated.
- Eliminated players' hand tiles return to a shuffled draw pile.
- After each turn, alive hands refill round-robin starting from the acting seat, up to 3 tiles (or until the deck is empty).
- Self-elimination placement is forbidden while any safe placement exists.
- Last pawn alive wins. If all remaining pawns die in the same turn they share the win.

## Implementation
- Cartridge: `src/cartridges/tsuro/{types,tiles,index}.ts`
- Canvas: `src/components/tsuro-canvas.tsx` (procedural board, path tiles, pawns, hand; hit regions `tsuro-hand-<tileId>` and `tsuro-front`)
- Room: `src/components/rooms/tsuro-room.tsx` (`TsuroRoom`, `TsuroConfigContent`, `TsuroRulesContent`)
- Registry + `src/app/rooms/[code]/page.tsx` integration, cover `public/covers/tsuro-cover.svg`
- Tests: `src/cartridges/tsuro/tsuro.test.ts`
