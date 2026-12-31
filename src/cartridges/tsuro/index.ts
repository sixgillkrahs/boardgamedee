import type {
  CartridgeTransitionResult,
  ChannelPermission,
  GameCartridge,
  MatchEventRecord,
} from "@/cartridges/types";
import {
  getTsuroTile,
  normalizeRotation,
  rotatedPartner,
  TSURO_CROSS_PORT,
  TSURO_PORT_DELTA,
  TSURO_TILES,
} from "./tiles";
import type {
  TsuroCommand,
  TsuroConfig,
  TsuroLastMove,
  TsuroLegalTileView,
  TsuroMoveTrace,
  TsuroPawnState,
  TsuroPlayerView,
  TsuroSeatState,
  TsuroSeatView,
  TsuroState,
  TsuroTilePlacement,
} from "./types";

export * from "./types";
export * from "./tiles";

export const TSURO_BOARD_SIZE = 6;
export const TSURO_CELL_COUNT = TSURO_BOARD_SIZE * TSURO_BOARD_SIZE;
export const TSURO_HAND_SIZE = 3;
export const TSURO_MIN_SEATS = 2;
export const TSURO_MAX_SEATS = 8;
/** Short "thinking" pause before a bot places its tile (pacing) */
export const TSURO_BOT_THINK_MS = 1600;

/** 8 evenly-spaced start marks on the board edge (used as preferred auto-picks) */
export const TSURO_START_MARKS: readonly { row: number; col: number; port: number }[] = [
  { row: 0, col: 1, port: 0 },
  { row: 0, col: 4, port: 1 },
  { row: 1, col: 5, port: 2 },
  { row: 4, col: 5, port: 3 },
  { row: 5, col: 4, port: 4 },
  { row: 5, col: 1, port: 5 },
  { row: 4, col: 0, port: 6 },
  { row: 1, col: 0, port: 7 },
];

/** All 48 outer-edge start marks on the 6x6 Tsuro board */
export const TSURO_ALL_START_MARKS: readonly { row: number; col: number; port: number }[] = [
  // Top edge (row 0, ports 0 & 1)
  ...Array.from({ length: TSURO_BOARD_SIZE }, (_, col) => [
    { row: 0, col, port: 0 },
    { row: 0, col, port: 1 },
  ]).flat(),
  // Right edge (col 5, ports 2 & 3)
  ...Array.from({ length: TSURO_BOARD_SIZE }, (_, row) => [
    { row, col: TSURO_BOARD_SIZE - 1, port: 2 },
    { row, col: TSURO_BOARD_SIZE - 1, port: 3 },
  ]).flat(),
  // Bottom edge (row 5, ports 4 & 5)
  ...Array.from({ length: TSURO_BOARD_SIZE }, (_, i) => {
    const col = TSURO_BOARD_SIZE - 1 - i;
    return [
      { row: TSURO_BOARD_SIZE - 1, col, port: 4 },
      { row: TSURO_BOARD_SIZE - 1, col, port: 5 },
    ];
  }).flat(),
  // Left edge (col 0, ports 6 & 7)
  ...Array.from({ length: TSURO_BOARD_SIZE }, (_, i) => {
    const row = TSURO_BOARD_SIZE - 1 - i;
    return [
      { row, col: 0, port: 6 },
      { row, col: 0, port: 7 },
    ];
  }).flat(),
];

export function isValidStartMark(row: number, col: number, port: number): boolean {
  if (!Number.isInteger(row) || !Number.isInteger(col) || !Number.isInteger(port)) {
    return false;
  }
  if (row === 0 && (port === 0 || port === 1) && col >= 0 && col < TSURO_BOARD_SIZE) {
    return true;
  }
  if (
    col === TSURO_BOARD_SIZE - 1 &&
    (port === 2 || port === 3) &&
    row >= 0 &&
    row < TSURO_BOARD_SIZE
  ) {
    return true;
  }
  if (
    row === TSURO_BOARD_SIZE - 1 &&
    (port === 4 || port === 5) &&
    col >= 0 &&
    col < TSURO_BOARD_SIZE
  ) {
    return true;
  }
  if (col === 0 && (port === 6 || port === 7) && row >= 0 && row < TSURO_BOARD_SIZE) {
    return true;
  }
  return false;
}

function nextRng(seed: number): { value: number; nextSeed: number } {
  const nextSeed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return { value: nextSeed / 0x100000000, nextSeed };
}

function shuffleIds(ids: string[], seed: number): { shuffled: string[]; nextSeed: number } {
  const arr = [...ids];
  let s = seed || 1337;
  for (let i = arr.length - 1; i > 0; i--) {
    const r = nextRng(s);
    s = r.nextSeed;
    const j = Math.floor(r.value * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return { shuffled: arr, nextSeed: s };
}

function getTurnDeadline(config: TsuroConfig, nowMs: number): number {
  const sec = Math.max(15, Math.min(180, config.timers?.turnSeconds ?? 45));
  return nowMs + sec * 1000;
}

function cellIndex(row: number, col: number): number {
  return row * TSURO_BOARD_SIZE + col;
}

function inBoard(row: number, col: number): boolean {
  return row >= 0 && row < TSURO_BOARD_SIZE && col >= 0 && col < TSURO_BOARD_SIZE;
}

/** Cell the pawn must cover next, or null if the pawn is off the board */
export function getFrontCell(
  board: (TsuroTilePlacement | null)[],
  pawn: { row: number; col: number; port: number }
): { row: number; col: number } | null {
  if (!inBoard(pawn.row, pawn.col)) return null;
  const own = board[cellIndex(pawn.row, pawn.col)];
  if (!own) return { row: pawn.row, col: pawn.col };
  const [dr, dc] = TSURO_PORT_DELTA[pawn.port];
  const r = pawn.row + dr;
  const c = pawn.col + dc;
  if (!inBoard(r, c)) return null;
  return { row: r, col: c };
}

/** Port on cell (row, col) where a pawn enters when a tile is placed there */
export function getEntryPortForCell(
  board: (TsuroTilePlacement | null)[],
  pawn: { row: number; col: number; port: number },
  row: number,
  col: number
): number | null {
  if (!inBoard(pawn.row, pawn.col)) return null;
  const own = board[cellIndex(pawn.row, pawn.col)];
  if (!own) {
    return pawn.row === row && pawn.col === col ? pawn.port : null;
  }
  const [dr, dc] = TSURO_PORT_DELTA[pawn.port];
  if (pawn.row + dr === row && pawn.col + dc === col) {
    return TSURO_CROSS_PORT[pawn.port];
  }
  return null;
}

interface TraceResult {
  alive: boolean;
  path: { row: number; col: number; port: number }[];
  rest: { row: number; col: number; port: number } | null;
}

function tracePawn(
  board: (TsuroTilePlacement | null)[],
  startRow: number,
  startCol: number,
  entryPort: number
): TraceResult {
  let row = startRow;
  let col = startCol;
  let port = entryPort;
  const path: { row: number; col: number; port: number }[] = [
    { row, col, port },
  ];
  for (let guard = 0; guard < 400; guard++) {
    const placement = board[cellIndex(row, col)];
    if (!placement) {
      return { alive: true, path, rest: { row, col, port } };
    }
    const tile = getTsuroTile(placement.tileId);
    const partner = rotatedPartner(tile, placement.rotation, port);
    path.push({ row, col, port: partner });
    const [dr, dc] = TSURO_PORT_DELTA[partner];
    const nr = row + dr;
    const nc = col + dc;
    if (!inBoard(nr, nc)) {
      return { alive: false, path, rest: null };
    }
    if (!board[cellIndex(nr, nc)]) {
      return { alive: true, path, rest: { row, col, port: partner } };
    }
    row = nr;
    col = nc;
    port = TSURO_CROSS_PORT[partner];
    path.push({ row, col, port });
  }
  return { alive: false, path, rest: null };
}

interface PlacementOutcome {
  pawns: TsuroPawnState[];
  moves: TsuroMoveTrace[];
  eliminatedSeatNos: number[];
  activeSurvives: boolean;
}

function applyPlacement(
  boardBefore: (TsuroTilePlacement | null)[],
  boardAfter: (TsuroTilePlacement | null)[],
  pawns: TsuroPawnState[],
  activeSeatNo: number,
  row: number,
  col: number
): PlacementOutcome {
  const movers = pawns
    .filter((p) => p.alive)
    .map((p) => ({
      pawn: p,
      entry: getEntryPortForCell(boardBefore, p, row, col),
    }))
    .filter((m): m is { pawn: TsuroPawnState; entry: number } => m.entry !== null)
    .sort((a, b) => {
      if (a.pawn.seatNo === activeSeatNo) return -1;
      if (b.pawn.seatNo === activeSeatNo) return 1;
      return a.pawn.seatNo - b.pawn.seatNo;
    });

  const moverSeatNos = new Set(movers.map((m) => m.pawn.seatNo));
  const nextPawns: TsuroPawnState[] = pawns.map((p) => ({ ...p }));
  const moves: TsuroMoveTrace[] = [];
  const deadNow = new Set<number>();

  for (const mover of movers) {
    const res = tracePawn(boardAfter, row, col, mover.entry);
    moves.push({
      seatNo: mover.pawn.seatNo,
      alive: res.alive,
      path: res.path,
    });
    const target = nextPawns.find((p) => p.seatNo === mover.pawn.seatNo)!;
    if (res.alive && res.rest) {
      target.row = res.rest.row;
      target.col = res.rest.col;
      target.port = res.rest.port;
      target.alive = true;
    } else {
      target.alive = false;
      deadNow.add(mover.pawn.seatNo);
    }
  }

  // Collisions: two or more pawns resting on the same cell + port are all eliminated
  const groups = new Map<string, number[]>();
  for (const p of nextPawns) {
    if (!p.alive) continue;
    const key = `${p.row}:${p.col}:${p.port}`;
    const arr = groups.get(key) ?? [];
    arr.push(p.seatNo);
    groups.set(key, arr);
  }
  for (const seatNos of groups.values()) {
    if (seatNos.length > 1) {
      for (const sno of seatNos) {
        const p = nextPawns.find((x) => x.seatNo === sno)!;
        p.alive = false;
        deadNow.add(sno);
      }
    }
  }

  // Unused movers variable guard (moverSeatNos kept for clarity)
  void moverSeatNos;

  const active = nextPawns.find((p) => p.seatNo === activeSeatNo);
  return {
    pawns: nextPawns,
    moves,
    eliminatedSeatNos: [...deadNow],
    activeSurvives: !!(active && active.alive),
  };
}

export function listLegalMovesForSeat(
  state: TsuroState,
  seatNo: number
): TsuroLegalTileView[] {
  const seat = state.seats.find((s) => s.seatNo === seatNo);
  const pawn = state.pawns.find((p) => p.seatNo === seatNo);
  if (!seat || !seat.alive || !pawn || !pawn.alive) return [];
  const front = getFrontCell(state.board, pawn);
  if (!front) return [];
  if (state.board[cellIndex(front.row, front.col)]) return [];

  const all: { tileId: string; rotation: number; survives: boolean }[] = [];
  for (const tileId of seat.hand) {
    for (let rot = 0; rot < 4; rot++) {
      const boardAfter = [...state.board];
      boardAfter[cellIndex(front.row, front.col)] = {
        tileId,
        rotation: rot,
      };
      const outcome = applyPlacement(
        state.board,
        boardAfter,
        state.pawns,
        seatNo,
        front.row,
        front.col
      );
      all.push({ tileId, rotation: rot, survives: outcome.activeSurvives });
    }
  }
  const safe = all.filter((m) => m.survives);
  const chosen = safe.length > 0 ? safe : all;

  const byTile = new Map<string, number[]>();
  for (const m of chosen) {
    const arr = byTile.get(m.tileId) ?? [];
    arr.push(m.rotation);
    byTile.set(m.tileId, arr);
  }
  return seat.hand
    .filter((id) => byTile.has(id))
    .map((id) => ({ tileId: id, rotations: byTile.get(id)! }));
}

/** Helper: simulate placing a tile on the active pawn's front cell */
export function getPlacementOutcome(
  state: TsuroState,
  seatNo: number,
  tileId: string,
  rotation: number
): {
  activeSurvives: boolean;
  eliminatedSeatNos: number[];
  moves: TsuroMoveTrace[];
} | null {
  const pawn = state.pawns.find((p) => p.seatNo === seatNo);
  if (!pawn || !pawn.alive) return null;
  const front = getFrontCell(state.board, pawn);
  if (!front || state.board[cellIndex(front.row, front.col)]) return null;
  const boardAfter = [...state.board];
  boardAfter[cellIndex(front.row, front.col)] = {
    tileId,
    rotation: normalizeRotation(rotation),
  };
  return applyPlacement(
    state.board,
    boardAfter,
    state.pawns,
    seatNo,
    front.row,
    front.col
  );
}

function isSeatPlayable(state: TsuroState, seatNo: number): boolean {
  const pawn = state.pawns.find((p) => p.seatNo === seatNo);
  if (!pawn || !pawn.alive) return false;
  return listLegalMovesForSeat(state, seatNo).length > 0;
}

function returnHandToDeck(
  deck: string[],
  hand: string[],
  rngState: number
): { deck: string[]; rngState: number } {
  if (hand.length === 0) return { deck, rngState };
  const seeded = rngState || 1337;
  const sh = shuffleIds([...deck, ...hand], seeded);
  return { deck: sh.shuffled, rngState: sh.nextSeed };
}

function markFinished(
  state: TsuroState,
  winnerSeatNos: number[],
  events: MatchEventRecord[]
): TsuroState {
  const names = winnerSeatNos
    .map(
      (sno) =>
        state.seats.find((s) => s.seatNo === sno)?.displayName ?? `Ghế #${sno}`
    )
    .join(", ");
  const winReasonVi =
    winnerSeatNos.length > 1
      ? `${names} cùng rời bàn trong một lượt — đồng chiến thắng!`
      : `${names} là người trụ lại cuối cùng trên bàn Tsuro!`;
  events.push({
    eventType: "TSURO_FINISHED",
    message: winReasonVi,
    visibleToSeatNos: "all",
  });
  return {
    ...state,
    step: "Finished",
    winnerSeatNos,
    winReasonVi,
  };
}

function advanceTurn(
  input: TsuroState,
  events: MatchEventRecord[],
  nowMs: number,
  actingSeatNo: number,
  eliminatedThisTurn: number[]
): CartridgeTransitionResult<TsuroState> {
  let s = input;
  let elim = [...eliminatedThisTurn];

  for (let guard = 0; guard < 64; guard++) {
    const alive = s.seats.filter((x) => x.alive);
    if (alive.length <= 1) {
      const winners =
        alive.length === 1 ? [alive[0].seatNo] : elim.length > 0 ? elim : [];
      const finished = markFinished(s, winners, events);
      return { state: finished, events, phaseDeadlineMs: null };
    }

    const idx = s.seats.findIndex((x) => x.seatNo === actingSeatNo);
    let nextSeat: number | null = null;
    for (let step = 1; step <= s.seats.length; step++) {
      const cand = s.seats[(idx + step) % s.seats.length];
      if (!cand.alive) continue;
      if (isSeatPlayable(s, cand.seatNo)) {
        nextSeat = cand.seatNo;
        break;
      }
      const ret = returnHandToDeck(s.deck, cand.hand, s.rngState);
      s = {
        ...s,
        deck: ret.deck,
        rngState: ret.rngState,
        seats: s.seats.map((x) =>
          x.seatNo === cand.seatNo ? { ...x, alive: false, hand: [] } : x
        ),
        pawns: s.pawns.map((p) =>
          p.seatNo === cand.seatNo ? { ...p, alive: false } : p
        ),
      };
      elim = [...elim, cand.seatNo];
      events.push({
        eventType: "TSURO_ELIMINATED",
        message: `${cand.displayName} không còn mảnh đường hợp lệ và bị loại!`,
        visibleToSeatNos: "all",
      });
    }
    if (nextSeat === null) continue;

    return {
      state: { ...s, turnNumber: s.turnNumber + 1, activeSeatNo: nextSeat },
      events,
      phaseDeadlineMs: getTurnDeadline(s.config, nowMs),
    };
  }

  const emptyFinished = markFinished(s, [], events);
  return { state: emptyFinished, events, phaseDeadlineMs: null };
}

function performPlaceStart(
  state: TsuroState,
  actorSeatNo: number,
  row: number,
  col: number,
  port: number,
  nowMs: number
): CartridgeTransitionResult<TsuroState> {
  if (state.step !== "PlacingStart") {
    return {
      state,
      events: [],
      phaseDeadlineMs: state.step === "Finished" ? null : getTurnDeadline(state.config, nowMs),
    };
  }
  if (actorSeatNo !== state.activeSeatNo) {
    return {
      state,
      events: [],
      phaseDeadlineMs: getTurnDeadline(state.config, nowMs),
    };
  }
  if (!isValidStartMark(row, col, port)) {
    return {
      state,
      events: [],
      phaseDeadlineMs: getTurnDeadline(state.config, nowMs),
    };
  }
  const occupied = state.pawns.some(
    (p) => p.row === row && p.col === col && p.port === port
  );
  if (occupied) {
    return {
      state,
      events: [],
      phaseDeadlineMs: getTurnDeadline(state.config, nowMs),
    };
  }
  if (state.pawns.some((p) => p.seatNo === actorSeatNo)) {
    return {
      state,
      events: [],
      phaseDeadlineMs: getTurnDeadline(state.config, nowMs),
    };
  }

  const actor = state.seats.find((s) => s.seatNo === actorSeatNo);
  if (!actor) {
    return {
      state,
      events: [],
      phaseDeadlineMs: getTurnDeadline(state.config, nowMs),
    };
  }

  const nextPawns: TsuroPawnState[] = [
    ...state.pawns,
    { seatNo: actorSeatNo, row, col, port, alive: true },
  ];

  const placedSet = new Set(nextPawns.map((p) => p.seatNo));
  const actorIdx = Math.max(
    0,
    state.seats.findIndex((s) => s.seatNo === actorSeatNo)
  );
  let nextUnplaced: TsuroSeatState | undefined;
  for (let step = 1; step <= state.seats.length; step++) {
    const cand = state.seats[(actorIdx + step) % state.seats.length];
    if (!placedSet.has(cand.seatNo)) {
      nextUnplaced = cand;
      break;
    }
  }

  if (nextUnplaced) {
    const events: MatchEventRecord[] = [
      {
        eventType: "TSURO_START_PLACED",
        message: `${actor.displayName} đã chọn vị trí xuất phát.`,
        visibleToSeatNos: "all",
      },
    ];
    return {
      state: {
        ...state,
        pawns: nextPawns,
        activeSeatNo: nextUnplaced.seatNo,
      },
      events,
      phaseDeadlineMs: getTurnDeadline(state.config, nowMs),
    };
  }

  // All seats placed -> transition to Playing starting with whoever placed first
  const firstSeat = nextPawns[0]?.seatNo ?? state.seats[0]?.seatNo ?? actorSeatNo;
  const events: MatchEventRecord[] = [
    {
      eventType: "TSURO_START_PLACED",
      message: `${actor.displayName} đã chọn vị trí xuất phát. Bắt đầu đặt mảnh đường!`,
      visibleToSeatNos: "all",
    },
  ];
  return {
    state: {
      ...state,
      step: "Playing",
      turnNumber: 1,
      activeSeatNo: firstSeat,
      pawns: nextPawns,
    },
    events,
    phaseDeadlineMs: getTurnDeadline(state.config, nowMs),
  };
}

function chooseAutoStartMark(state: TsuroState): { row: number; col: number; port: number } {
  const isFree = (m: { row: number; col: number; port: number }) =>
    !state.pawns.some((p) => p.row === m.row && p.col === m.col && p.port === m.port);
  // Prefer evenly spaced marks first, otherwise any unoccupied edge mark
  const freePreferred = TSURO_START_MARKS.filter(isFree);
  if (freePreferred.length > 0) {
    const r = nextRng(state.rngState || 1337);
    return freePreferred[Math.floor(r.value * freePreferred.length)];
  }
  const freeAll = TSURO_ALL_START_MARKS.filter(isFree);
  return freeAll[0] ?? TSURO_START_MARKS[0];
}

function performPlace(
  state: TsuroState,
  actorSeatNo: number,
  tileId: string,
  rawRotation: number,
  nowMs: number
): CartridgeTransitionResult<TsuroState> {
  if (state.step !== "Playing") {
    return {
      state,
      events: [],
      phaseDeadlineMs: state.step === "Finished" ? null : getTurnDeadline(state.config, nowMs),
    };
  }
  if (actorSeatNo !== state.activeSeatNo) {
    return {
      state,
      events: [],
      phaseDeadlineMs: getTurnDeadline(state.config, nowMs),
    };
  }
  const actor = state.seats.find((s) => s.seatNo === actorSeatNo);
  const pawn = state.pawns.find((p) => p.seatNo === actorSeatNo);
  if (!actor || !actor.alive || !pawn || !pawn.alive) {
    return {
      state,
      events: [],
      phaseDeadlineMs: getTurnDeadline(state.config, nowMs),
    };
  }
  if (!actor.hand.includes(tileId)) {
    return {
      state,
      events: [],
      phaseDeadlineMs: getTurnDeadline(state.config, nowMs),
    };
  }
  const rotation = normalizeRotation(rawRotation);
  const legal = listLegalMovesForSeat(state, actorSeatNo);
  const legalForTile = legal.find((m) => m.tileId === tileId);
  if (!legalForTile || !legalForTile.rotations.includes(rotation)) {
    return {
      state,
      events: [],
      phaseDeadlineMs: getTurnDeadline(state.config, nowMs),
    };
  }
  const front = getFrontCell(state.board, pawn);
  if (!front) {
    return {
      state,
      events: [],
      phaseDeadlineMs: getTurnDeadline(state.config, nowMs),
    };
  }

  const boardAfter = [...state.board];
  boardAfter[cellIndex(front.row, front.col)] = { tileId, rotation };
  const outcome = applyPlacement(
    state.board,
    boardAfter,
    state.pawns,
    actorSeatNo,
    front.row,
    front.col
  );

  const deadSet = new Set(outcome.eliminatedSeatNos);
  let deck = [...state.deck];
  let rngState = state.rngState;
  let seats: TsuroSeatState[] = state.seats.map((s) => {
    let next = s;
    if (s.seatNo === actorSeatNo) {
      next = { ...next, hand: next.hand.filter((id) => id !== tileId) };
    }
    if (deadSet.has(s.seatNo)) {
      const ret = returnHandToDeck(deck, next.hand, rngState);
      deck = ret.deck;
      rngState = ret.rngState;
      next = { ...next, alive: false, hand: [] };
    }
    return next;
  });

  const pawns = outcome.pawns.map((p) =>
    deadSet.has(p.seatNo) ? { ...p, alive: false } : p
  );

  // Round-robin draw starting from the acting seat until every alive hand has 3 (or deck empty)
  const startIdx = Math.max(
    0,
    seats.findIndex((s) => s.seatNo === actorSeatNo)
  );
  let progress = true;
  while (deck.length > 0 && progress) {
    progress = false;
    for (let step = 0; step < seats.length && deck.length > 0; step++) {
      const idx = (startIdx + step) % seats.length;
      const seat = seats[idx];
      if (!seat.alive || seat.hand.length >= TSURO_HAND_SIZE) continue;
      const drawn = deck.shift()!;
      seats = seats.map((s) =>
        s.seatNo === seat.seatNo ? { ...s, hand: [...s.hand, drawn] } : s
      );
      progress = true;
    }
  }

  const eliminatedThisTurn = outcome.eliminatedSeatNos.filter((sno) =>
    deadSet.has(sno)
  );
  const eliminatedNames = eliminatedThisTurn
    .map((sno) => seats.find((s) => s.seatNo === sno)?.displayName ?? `#${sno}`)
    .join(", ");
  let textVi = `${actor.displayName} đặt mảnh đường tại ô ${front.row + 1}-${front.col + 1}.`;
  if (eliminatedNames) {
    textVi += ` Bị loại: ${eliminatedNames}!`;
  }

  const moveSeq = state.moveSeq + 1;
  const lastMove: TsuroLastMove = {
    seq: moveSeq,
    seatNo: actorSeatNo,
    tileId,
    rotation,
    row: front.row,
    col: front.col,
    textVi,
    moves: outcome.moves,
    eliminatedSeatNos: eliminatedThisTurn,
  };

  const events: MatchEventRecord[] = [
    {
      eventType: "TSURO_MOVE",
      message: textVi,
      visibleToSeatNos: "all",
    },
  ];

  const nextState: TsuroState = {
    ...state,
    board: boardAfter,
    deck,
    seats,
    pawns,
    lastMove,
    moveSeq,
    rngState,
  };

  return advanceTurn(nextState, events, nowMs, actorSeatNo, eliminatedThisTurn);
}

function chooseAutoMove(
  state: TsuroState,
  seatNo: number
): { tileId: string; rotation: number } | null {
  const legal = listLegalMovesForSeat(state, seatNo);
  if (legal.length === 0) return null;
  const pawn = state.pawns.find((p) => p.seatNo === seatNo);
  if (!pawn) return null;
  const front = getFrontCell(state.board, pawn);
  if (!front) return null;

  let best: { tileId: string; rotation: number; score: number } | null = null;
  for (const move of legal) {
    for (const rotation of move.rotations) {
      const boardAfter = [...state.board];
      boardAfter[cellIndex(front.row, front.col)] = {
        tileId: move.tileId,
        rotation,
      };
      const outcome = applyPlacement(
        state.board,
        boardAfter,
        state.pawns,
        seatNo,
        front.row,
        front.col
      );
      const trace = outcome.moves.find((m) => m.seatNo === seatNo);
      const pathLen = trace?.path.length ?? 0;
      const score = outcome.activeSurvives ? 100 + pathLen : -100 + pathLen;
      if (!best || score > best.score) {
        best = { tileId: move.tileId, rotation, score };
      }
    }
  }
  return best ? { tileId: best.tileId, rotation: best.rotation } : null;
}

export const tsuroCartridge: GameCartridge<
  TsuroConfig,
  TsuroState,
  TsuroCommand,
  TsuroPlayerView
> = {
  cartridgeId: "tsuro",
  title: "Tsuro: Đường Đi",
  subtitle: "6×6 • 35 Mảnh Đường • 2–8 Người Chơi",
  description:
    "Trải mảnh đường cong để dẫn quân của bạn đi vòng trên bàn 6×6. Đẩy quân đối thủ ra khỏi bàn hoặc va chạm để loại họ. Người trụ lại cuối cùng chiến thắng!",
  minSeats: TSURO_MIN_SEATS,
  maxSeats: TSURO_MAX_SEATS,
  available: true,

  defaultConfig(): TsuroConfig {
    return { timers: { turnSeconds: 45 } };
  },

  validateConfig(config, seatCount) {
    if (seatCount < TSURO_MIN_SEATS || seatCount > TSURO_MAX_SEATS) {
      return { valid: false, error: "Tsuro hỗ trợ từ 2 đến 8 người chơi." };
    }
    const sec = config?.timers?.turnSeconds ?? 45;
    if (typeof sec !== "number" || Number.isNaN(sec)) {
      return { valid: false, error: "Thời gian mỗi lượt không hợp lệ." };
    }
    return { valid: true };
  },

  createInitialState({ config, seats, nowMs, rng }) {
    const safeConfig: TsuroConfig = {
      timers: {
        turnSeconds: Math.max(
          15,
          Math.min(180, config?.timers?.turnSeconds ?? 45)
        ),
      },
    };
    const allIds = TSURO_TILES.map((t) => t.id);
    const initialSeed = rng
      ? Math.floor(rng() * 0xffffffff) >>> 0
      : (nowMs ^ 0x7a3b1c9d) >>> 0;
    const { shuffled, nextSeed } = shuffleIds(allIds, initialSeed || 1337);
    const deck = [...shuffled];

    const seatCount = seats.length;
    const totalSeats = seats.map((s) => s.seatNo);
    const seatStates: TsuroSeatState[] = seats.map((s) => ({
      seatNo: s.seatNo,
      actorId: s.actorId,
      displayName: s.displayName,
      hand: [],
      alive: true,
    }));

    // Deal 3 tiles round-robin
    for (let round = 0; round < TSURO_HAND_SIZE; round++) {
      for (const seatNo of totalSeats) {
        if (deck.length === 0) break;
        const drawn = deck.shift()!;
        const seat = seatStates.find((s) => s.seatNo === seatNo)!;
        seat.hand.push(drawn);
      }
    }

    const firstPick = nextRng(nextSeed || 1337);
    const firstIdx = Math.floor(firstPick.value * Math.max(1, seatStates.length));
    const firstSeat = seatStates[firstIdx]?.seatNo ?? seatStates[0]?.seatNo ?? 1;
    const firstName = seatStates[firstIdx]?.displayName ?? "Người chơi 1";
    const state: TsuroState = {
      config: safeConfig,
      step: "PlacingStart",
      turnNumber: 1,
      activeSeatNo: firstSeat,
      board: new Array<TsuroTilePlacement | null>(TSURO_CELL_COUNT).fill(null),
      deck,
      seats: seatStates,
      pawns: [],
      winnerSeatNos: [],
      winReasonVi: "",
      lastMove: null,
      moveSeq: 0,
      rngState: firstPick.nextSeed,
    };

    return {
      state,
      events: [
        {
          eventType: "TSURO_STARTED",
          message: `Ván Tsuro bắt đầu với ${seatCount} người chơi! ${firstName} đi đầu — hãy lần lượt chọn vị trí xuất phát trên viền bàn.`,
          visibleToSeatNos: "all",
        },
      ],
      phaseDeadlineMs: getTurnDeadline(safeConfig, nowMs),
    };
  },

  reduce({ state, command, actorSeatNo, nowMs }) {
    if (state.step === "Finished") {
      return { state, events: [], phaseDeadlineMs: null };
    }
    if (command.type === "PLACE_START") {
      return performPlaceStart(
        state,
        actorSeatNo,
        command.row,
        command.col,
        command.port,
        nowMs
      );
    }
    if (command.type === "PLACE_TILE") {
      return performPlace(
        state,
        actorSeatNo,
        command.tileId,
        command.rotation,
        nowMs
      );
    }
    return {
      state,
      events: [],
      phaseDeadlineMs: getTurnDeadline(state.config, nowMs),
    };
  },

  onPhaseTimeout({ state, nowMs }) {
    if (state.step === "Finished") {
      return { state, events: [], phaseDeadlineMs: null };
    }
    if (state.step === "PlacingStart") {
      const mark = chooseAutoStartMark(state);
      return performPlaceStart(
        state,
        state.activeSeatNo,
        mark.row,
        mark.col,
        mark.port,
        nowMs
      );
    }
    const move = chooseAutoMove(state, state.activeSeatNo);
    if (move) {
      return performPlace(
        state,
        state.activeSeatNo,
        move.tileId,
        move.rotation,
        nowMs
      );
    }
    return advanceTurn(state, [], nowMs, state.activeSeatNo, []);
  },

  autoActBots({ current, botSeatNos, nowMs }) {
    // Pace bots: instead of moving instantly, give the active bot a short
    // think deadline. The room stream calls onPhaseTimeout when it passes,
    // which places exactly one bot tile, so players can follow each move.
    const state = current.state;
    if (state.step === "Finished") return current;
    if (!botSeatNos.includes(state.activeSeatNo)) return current;
    return {
      state,
      events: current.events,
      phaseDeadlineMs: nowMs + TSURO_BOT_THINK_MS,
    };
  },

  projectView({ state, viewerSeatNo }): TsuroPlayerView {
    const seats: TsuroSeatView[] = state.seats.map((s) => ({
      seatNo: s.seatNo,
      actorId: s.actorId,
      displayName: s.displayName,
      alive: s.alive,
      handCount: s.hand.length,
      hand: s.seatNo === viewerSeatNo ? [...s.hand] : null,
    }));

    const activePawn = state.pawns.find((p) => p.seatNo === state.activeSeatNo);
    const activeFrontCell =
      state.step === "Playing" && activePawn && activePawn.alive
        ? getFrontCell(state.board, activePawn)
        : null;

    const legalMoves =
      state.step === "Playing" &&
      viewerSeatNo !== null &&
      viewerSeatNo === state.activeSeatNo
        ? listLegalMovesForSeat(state, viewerSeatNo)
        : [];

    return {
      step: state.step,
      turnNumber: state.turnNumber,
      activeSeatNo: state.activeSeatNo,
      viewerSeatNo,
      board: state.board,
      seats,
      pawns: state.pawns,
      deckCount: state.deck.length,
      activeFrontCell,
      legalMoves,
      winnerSeatNos: state.winnerSeatNos,
      winReasonVi: state.winReasonVi,
      lastMove: state.lastMove,
    };
  },

  resolveChannels(): ChannelPermission[] {
    return [
      {
        channelId: "table",
        label: "Bàn chơi",
        canRead: true,
        canWrite: true,
      },
    ];
  },

  isMatchOver(state) {
    return state.step === "Finished";
  },

  getWinningFaction(state) {
    if (state.step !== "Finished" || state.winnerSeatNos.length === 0) {
      return null;
    }
    return state.winnerSeatNos
      .map(
        (sno) =>
          state.seats.find((s) => s.seatNo === sno)?.displayName ?? `Ghế #${sno}`
      )
      .join(", ");
  },
};
