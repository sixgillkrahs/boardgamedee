/**
 * Tsuro path tile geometry.
 *
 * Each tile has 8 physical ports (two per side) in clockwise order:
 *   0 = N-left, 1 = N-right, 2 = E-top, 3 = E-bottom,
 *   4 = S-right, 5 = S-left, 6 = W-bottom, 7 = W-top.
 *
 * A tile is 4 pairs of ports. Rotating 90 degrees clockwise moves a physical
 * port p to (p + 2) mod 8.
 */

export interface TsuroTileDef {
  id: string;
  /** pair[p] = partner physical port of port p (original rotation) */
  pair: number[];
}

/** Neighbour cell offset across each physical port */
export const TSURO_PORT_DELTA: readonly [number, number][] = [
  [-1, 0], // 0 N-left
  [-1, 0], // 1 N-right
  [0, 1], // 2 E-top
  [0, 1], // 3 E-bottom
  [1, 0], // 4 S-right
  [1, 0], // 5 S-left
  [0, -1], // 6 W-bottom
  [0, -1], // 7 W-top
];

/** Port on the neighbour tile that faces back across a physical port */
export const TSURO_CROSS_PORT: readonly number[] = [5, 4, 7, 6, 1, 0, 3, 2];

/**
 * Port pairings read from the tile art sheet (public/sprites/tsuro-tiles.webp).
 * Entry i is the tile "ts-0(i+1)" in the same row-major order as the sheet,
 * and pair[p] is the partner physical port of port p in the unrotated art.
 */
const TSURO_TILE_PAIRS: readonly number[][] = [
  [4, 3, 5, 1, 0, 2, 7, 6], // ts-01
  [1, 0, 4, 6, 2, 7, 3, 5], // ts-02
  [4, 7, 3, 2, 0, 6, 5, 1], // ts-03
  [4, 3, 6, 1, 0, 7, 2, 5], // ts-04
  [6, 5, 7, 4, 3, 1, 0, 2], // ts-05
  [5, 4, 3, 2, 1, 0, 7, 6], // ts-06
  [3, 2, 1, 0, 7, 6, 5, 4], // ts-07
  [4, 6, 7, 5, 0, 3, 1, 2], // ts-08
  [6, 2, 1, 5, 7, 3, 0, 4], // ts-09
  [5, 2, 1, 6, 7, 0, 3, 4], // ts-10
  [2, 5, 0, 4, 3, 1, 7, 6], // ts-11
  [1, 0, 3, 2, 5, 4, 7, 6], // ts-12
  [1, 0, 7, 6, 5, 4, 3, 2], // ts-13
  [5, 4, 7, 6, 1, 0, 3, 2], // ts-14
  [6, 7, 5, 4, 3, 2, 0, 1], // ts-15
  [1, 0, 3, 2, 7, 6, 5, 4], // ts-16
  [1, 0, 4, 5, 2, 3, 7, 6], // ts-17
  [6, 4, 5, 7, 1, 2, 0, 3], // ts-18
  [2, 4, 0, 6, 1, 7, 3, 5], // ts-19
  [2, 7, 0, 6, 5, 4, 3, 1], // ts-20
  [6, 2, 1, 4, 3, 7, 0, 5], // ts-21
  [6, 7, 4, 5, 2, 3, 0, 1], // ts-22
  [1, 0, 3, 2, 5, 4, 7, 6], // ts-23
  [3, 5, 6, 0, 7, 1, 2, 4], // ts-24
  [7, 5, 6, 4, 3, 1, 2, 0], // ts-25
  [3, 7, 4, 0, 2, 6, 5, 1], // ts-26
  [6, 3, 5, 1, 7, 2, 0, 4], // ts-27
  [6, 5, 4, 7, 2, 1, 0, 3], // ts-28
  [7, 4, 6, 5, 1, 3, 2, 0], // ts-29
  [2, 7, 0, 5, 6, 3, 4, 1], // ts-30
  [1, 0, 5, 7, 6, 2, 4, 3], // ts-31
  [5, 2, 1, 4, 3, 0, 7, 6], // ts-32
  [3, 4, 5, 0, 1, 2, 7, 6], // ts-33
  [7, 2, 1, 4, 3, 6, 5, 0], // ts-34
  [6, 2, 1, 5, 7, 3, 0, 4], // ts-35
];

export const TSURO_TILES: readonly TsuroTileDef[] = TSURO_TILE_PAIRS.map(
  (pair, i) => ({
    id: `ts-${String(i + 1).padStart(2, "0")}`,
    pair: [...pair],
  })
);

const TILE_BY_ID = new Map(TSURO_TILES.map((t) => [t.id, t]));

export function getTsuroTile(id: string): TsuroTileDef {
  const t = TILE_BY_ID.get(id);
  if (!t) return TSURO_TILES[0];
  return t;
}

export function normalizeRotation(rotation: number): number {
  return ((Math.trunc(rotation) % 4) + 4) % 4;
}

/** Partner physical port of physical port `port` for a tile placed at `rotation` */
export function rotatedPartner(
  tile: TsuroTileDef,
  rotation: number,
  port: number
): number {
  const shift = normalizeRotation(rotation) * 2;
  const originalPort = (port - shift + 8) % 8;
  return (tile.pair[originalPort] + shift) % 8;
}
