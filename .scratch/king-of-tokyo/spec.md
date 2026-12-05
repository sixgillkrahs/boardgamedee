# King of Tokyo (2nd Edition, 2–6 Players) — Technical & Game Design Spec

## 1. Overview
- **Cartridge ID**: `king-of-tokyo`
- **Title**: `King of Tokyo`
- **Players**: 2–6 (`minSeats: 2`, `maxSeats: 6`), supports mixed Human + Bot AI seats.
- **Win Conditions**:
  - First living monster to reach `targetVp` (**20★** standard or **15★** fast mode), OR
  - Last surviving monster standing.
  - Per 2nd Edition rules, a monster eliminated during the same resolution cannot win on VP (unless saved before death by *It Has a Child* or *Rapid Healing*).

## 2. Core Rules & Tokyo Zones
- **6 Iconic 2nd Edition Kaiju**:
  1. `gigazaur` — Gigazaur
  2. `cyber_kitty` — Cyber Kitty
  3. `the_king` — The King
  4. `space_penguin` — Space Penguin
  5. `alienoid` — Alienoid
  6. `meka_dragon` — Meka Dragon
- **Starting Stats**: `10 HP` (`maxHp: 10`, expandable to `12` by *Even Bigger*), `0 VP`, `0 Energy`.
- **Tokyo Arena**:
  - **Tokyo City** (always active): entering grants `+1 VP`; starting your turn inside grants `+2 VP`; cannot heal via Heart dice (Power Card healing works!).
  - **Tokyo Bay** (active when `5–6` players start; closes permanently once `<= 4` monsters survive — occupant is evicted cleanly to Outside).
  - Attacking from **Outside Tokyo** hits **all occupants inside Tokyo** (City + Bay). Attacking from **Inside Tokyo** hits **all monsters Outside Tokyo**.
- **Dice**:
  - `6` black dice (`1, 2, 3, claw, heart, energy`), up to `+2` green extra dice (*Extra Head* ×2), reduced by `-1` per **Shrink Ray** token (minimum 1 die).
  - Default `3` rolls per turn (initial roll + `2` rerolls), `+1` reroll with *Giant Brain*, free reroll of `3`s with *Background Dweller*, optional die modifications via *Stretchy*, *Plot Twist*, *Herd Culler*, *Psychic Probe*.

## 3. State Machine & Smart Auto-Skip Interrupts
1. `MonsterPickStep`: Every player picks 1 of the 6 Kaiju simultaneously (no duplicates; bots auto-pick). Once all pick (or timeout), transitions to `StartTurn` -> `RollStep`.
2. `RollStep`:
   - Active monster rolls dice (auto-rolled at start of turn), toggles `lock` on individual dice, rerolls up to `rollsLeft`, or uses Keep/Discard dice modifiers (*Stretchy*, *Plot Twist*, *Herd Culler*, *Background Dweller*, *Mimic* move at turn start).
   - Clicking **Chốt xúc xắc** triggers optional `PsychicProbeStep` (ONLY if an opponent holds *Psychic Probe* and hasn't used it this turn!).
3. `ResolveDiceStep` (automatic with smart interrupts):
   - Computes VP (`1/2/3` triples + extras + *Complete Destruction* + *Gourmet* + *Poison Quills* + *Nova Breath* + *Alpha Monster* + *Herbivore* + *Friend of Children* + *Solar Powered* + *Rooting for the Underdog*).
   - Computes Energy (dice + *Friend of Children* + *We're Only Making It Stronger*).
   - Computes Healing (Heart dice outside Tokyo + *Regeneration* + *Healing Ray* + cure Poison/Shrink tokens on Hearts!).
   - Computes Damage (Claws + *Acid Attack* + *Burrowing* + *Fire Breathing* + *Spiked Tail* + *Urbavore* + *Poison Spit* + *Shrink Ray*).
   - **Smart Interrupt A — `DamageReactStep`**: Pauses ONLY for damaged monsters who hold applicable active defense cards (*Wings*, *Camouflage*, *Rapid Healing* when fatal/low HP, *Jets* when yielding) with optional `reactionSeconds` timer (default `15s`). Auto-skips if no defender has a reaction card!
   - **Smart Interrupt B — `YieldTokyoStep`**: Pauses ONLY for living Tokyo occupants who took `>= 1` damage from an Outside attacker. Choosing **Rút khỏi Tokyo** vacates the slot (and triggers *Jets* damage prevention if held, or *Burrowing* extra damage). Attacker automatically enters vacated Tokyo slot (`+1 VP`).
   - Elimination check: handles *It Has a Child* revival (10 HP, 0 VP, discard all cards) and *Eater of the Dead* (`+3 VP` per death).
4. `BuyStep`:
   - Active monster may buy any of the 3 open Market cards (with *Alien Metabolism* `-1` cost discount), Sweep Market for `2 Energy` (triggers *Dedicated News Team*?), peek/buy top deck card (*Made in a Lab*), sell Keep cards (*Metamorph*), spend `2 Energy` to heal (*Rapid Healing*), or end turn!
   - **Smart Interrupt C — `OpportunistStep`**: When a new card is revealed in the Market, pauses ONLY if another player holds *Opportunist* and has enough Energy to buy the newly revealed card!
   - At End of Turn: applies *Poison* token damage (`-1 HP` per token), *Solar Powered* (`+1 Energy` if `0 Energy`), *Herbivore* (`+1 VP` if dealt 0 damage), *Frenzy* extra turn, then advances to next living monster!
5. `MatchOver`: Displays winner, victory type (`20★` / `Last Monster Standing`), full final standings, and Rematch.

## 4. Complete 66 Power Cards (2nd Edition)
All 66 official 2nd Edition Power Cards implemented in `src/cartridges/king-of-tokyo/cards.ts`:
- **39 Keep Cards** (including 2× *Extra Head* and all iconic abilities & 4 token types: Poison, Shrink, Smoke, Mimic).
- **27 Discard Cards** (instant VP, Energy, Healing, AOE Damage, *Frenzy*, *National Guard*, *Nuclear Power Plant*, *Tanks*, *Evacuation Orders* ×2, *Fire Blast*, *High Altitude Bombing*, *Gas Refinery*, *Vast Storm*, *Apartment Building*, *Commuter Train*, *Corner Store*, *Skyscraper*, *Death From Above*, *Energize*, *Heal*, *Jet Fighters*, *Smoke Cloud* [Keep], etc. — verified exact 66-card count!).

## 5. Custom Art Plug-In Hooks (Ready for User Artwork)
Defined in `src/canvas/king-of-tokyo-art.ts` (`KOT_CUSTOM_ART`):
- `coverUrl`: `/covers/king-of-tokyo-cover.webp` (3:4 cover art)
- `arenaBoardUrl`: `/sprites/kot-arena-cel.webp` (16:9 Tokyo City + Tokyo Bay board)
- `monstersSheetUrl`: `/sprites/kot-monsters-cel.webp` (3×2 grid, 6 Kaiju portraits)
- `diceSheetUrl`: `/sprites/kot-dice-cel.webp` (6×2 grid: row 0 black faces `1,2,3,claw,heart,energy`, row 1 green faces)
- `tokensSheetUrl`: `/sprites/kot-tokens-cel.webp` (4×1 grid: Poison, Shrink, Smoke, Mimic)
- `energyCubeUrl`: `/sprites/kot-energy-cel.webp` (1×1 green energy cube)
- `cardBackUrl`: `/sprites/kot-card-back-cel.webp` (Power Card back)

Until artwork is dropped in, crisp procedural 2D Cel-Shaded placeholders render every element cleanly at 60 FPS.
