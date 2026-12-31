export interface TsuroConfig {
  timers: {
    turnSeconds: number;
  };
}

export interface TsuroTilePlacement {
  tileId: string;
  /** 0..3, each step rotates the tile 90 degrees clockwise */
  rotation: number;
}

export type TsuroStep = "PlacingStart" | "Playing" | "Finished";

export interface TsuroSeatState {
  seatNo: number;
  actorId: string;
  displayName: string;
  hand: string[];
  alive: boolean;
}

export interface TsuroPawnState {
  seatNo: number;
  /** Tile cell the pawn currently touches */
  row: number;
  col: number;
  /** Physical port (0..7) of that cell where the pawn rests */
  port: number;
  alive: boolean;
}

export interface TsuroMoveTrace {
  seatNo: number;
  alive: boolean;
  path: { row: number; col: number; port: number }[];
}

export interface TsuroLastMove {
  seq: number;
  seatNo: number;
  tileId: string;
  rotation: number;
  row: number;
  col: number;
  textVi: string;
  moves: TsuroMoveTrace[];
  eliminatedSeatNos: number[];
}

export interface TsuroState {
  config: TsuroConfig;
  step: TsuroStep;
  turnNumber: number;
  activeSeatNo: number;
  /** 36 cells (row * 6 + col), null = empty */
  board: (TsuroTilePlacement | null)[];
  deck: string[];
  seats: TsuroSeatState[];
  pawns: TsuroPawnState[];
  winnerSeatNos: number[];
  winReasonVi: string;
  lastMove: TsuroLastMove | null;
  moveSeq: number;
  rngState: number;
}

export type TsuroCommand =
  | { type: "PLACE_START"; row: number; col: number; port: number }
  | { type: "PLACE_TILE"; tileId: string; rotation: number };

export interface TsuroSeatView {
  seatNo: number;
  actorId: string;
  displayName: string;
  alive: boolean;
  handCount: number;
  /** Only filled for the viewer's own seat */
  hand: string[] | null;
}

export interface TsuroLegalTileView {
  tileId: string;
  /** Legal rotations (0..3) for this tile on the active front cell */
  rotations: number[];
}

export interface TsuroPlayerView {
  step: TsuroStep;
  turnNumber: number;
  activeSeatNo: number;
  viewerSeatNo: number | null;
  board: (TsuroTilePlacement | null)[];
  seats: TsuroSeatView[];
  pawns: TsuroPawnState[];
  deckCount: number;
  /** Cell the active pawn must cover next (public info) */
  activeFrontCell: { row: number; col: number } | null;
  /** Legal moves for the viewer when it is the viewer's turn */
  legalMoves: TsuroLegalTileView[];
  winnerSeatNos: number[];
  winReasonVi: string;
  lastMove: TsuroLastMove | null;
}
