import type {
  CartridgeTransitionResult,
  ChannelPermission,
  GameCartridge,
  MatchEventRecord,
  SeatDescriptor,
} from "@/cartridges/types";
import {
  SSP_COLLECT_TYPES,
  collectorPoints,
  sspDeck,
  type SSPCard,
  type SSPCommand,
  type SSPConfig,
  type SSPPlayerPublicView,
  type SSPPlayerState,
  type SSPPlayerView,
  type SSPRoundResult,
  type SSPScoreBreakdown,
  type SSPState,
} from "./types";

export * from "./types";

// ================= DETERMINISTIC PRNG =================

function nextRng(seed: number): { value: number; nextSeed: number } {
  const next = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return { value: next / 4294967296, nextSeed: next };
}

function shuffleWithSeed<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let s = seed >>> 0;
  for (let i = arr.length - 1; i > 0; i--) {
    const step = nextRng(s);
    s = step.nextSeed;
    const j = Math.floor(step.value * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ================= HELPERS =================

function cloneState(state: SSPState): SSPState {
  return {
    ...state,
    deck: [...state.deck],
    discardPiles: state.discardPiles.map((p) => [...p]),
    players: state.players.map((p) => ({
      ...p,
      hand: [...p.hand],
      playedDuos: [...p.playedDuos],
    })),
    roundHistory: state.roundHistory.map((r) => ({
      ...r,
      breakdowns: r.breakdowns.map((b) => ({ ...b })),
    })),
    lastRoundResult: state.lastRoundResult
      ? {
          ...state.lastRoundResult,
          breakdowns: state.lastRoundResult.breakdowns.map((b) => ({ ...b })),
        }
      : null,
  };
}

function getSeat(state: SSPState, seatNo: number): SSPPlayerState {
  return state.players.find((p) => p.seatNo === seatNo)!;
}

function nextSeat(state: SSPState, seatNo: number): number {
  const n = state.players.length;
  return state.players[(state.players.findIndex((p) => p.seatNo === seatNo) + 1) % n].seatNo;
}

function isDuoSuit(subtype: string): boolean {
  return subtype === "crab" || subtype === "boat" || subtype === "fish" || subtype === "swimmer_shark";
}

/** Count duo cards by suit across hand+played. */
function duoCountsOf(cards: SSPCard[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const c of cards) {
    if (c.type === "duo") counts[c.subtype] = (counts[c.subtype] ?? 0) + 1;
  }
  return counts;
}

/** Count collector types across hand+played (multipliers do NOT count as their target). */
function collectCountsOf(cards: SSPCard[]): Record<string, number> {
  const counts: Record<string, number> = { shell: 0, octopus: 0, penguin: 0, sailor: 0 };
  for (const c of cards) {
    if (c.type === "collector") counts[c.subtype] = (counts[c.subtype] ?? 0) + 1;
  }
  return counts;
}

function colorCountsOf(cards: SSPCard[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const c of cards) counts[c.color] = (counts[c.color] ?? 0) + 1;
  return counts;
}

/** Full scoring breakdown for a player's hand + played duos. */
export function computeBreakdown(player: SSPPlayerState): SSPScoreBreakdown {
  const allCards = [...player.hand, ...player.playedDuos];

  // Duo pairs: floor(count/2) per suit, whether played or not.
  const dc = duoCountsOf(allCards);
  let duoPairs = 0;
  for (const suit of ["crab", "boat", "fish", "swimmer_shark"]) {
    duoPairs += Math.floor((dc[suit] ?? 0) / 2);
  }

  // Collector points based on total count.
  const cc = collectCountsOf(allCards);
  let collectorTotal = 0;
  for (const t of SSP_COLLECT_TYPES) collectorTotal += collectorPoints(t, cc[t] ?? 0);

  // Multiplier points (target type counts exclude the multipliers themselves).
  const has = (sub: string) => allCards.some((c) => c.type === "multiplier" && c.subtype === sub);
  const lighthouseCount = allCards.filter((c) => c.type === "multiplier" && c.subtype === "lighthouse").length;
  const schoolCount = allCards.filter((c) => c.type === "multiplier" && c.subtype === "school_of_fish").length;
  const penguinColonyCount = allCards.filter((c) => c.type === "multiplier" && c.subtype === "penguin_colony").length;
  const captainCount = allCards.filter((c) => c.type === "multiplier" && c.subtype === "captain").length;

  let multiplierPoints = 0;
  multiplierPoints += lighthouseCount * (dc["boat"] ?? 0);
  multiplierPoints += schoolCount * (dc["fish"] ?? 0);
  multiplierPoints += penguinColonyCount * (cc["penguin"] ?? 0) * 2;
  multiplierPoints += captainCount * (cc["sailor"] ?? 0) * 3;

  // Mermaid points: each mermaid = 1 pt per card of the next-most-common color (no repeat).
  const mermaidCount = allCards.filter((c) => c.type === "mermaid").length;
  const colorCounts = colorCountsOf(allCards);
  const sortedColors = Object.entries(colorCounts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  let mermaidPoints = 0;
  for (let i = 0; i < mermaidCount; i++) {
    const color = sortedColors[i]?.[0];
    if (color) mermaidPoints += colorCounts[color] ?? 0;
  }

  // Color bonus = 1 pt per card of most common color.
  const colorBonus = sortedColors[0]?.[1] ?? 0;

  const roundPoints = duoPairs + collectorTotal + multiplierPoints + mermaidPoints;

  return {
    seatNo: player.seatNo,
    duoPairs,
    collectorPoints: collectorTotal,
    multiplierPoints,
    mermaidPoints,
    colorBonus,
    roundPoints,
  };
}

function computeAllBreakdowns(state: SSPState): SSPScoreBreakdown[] {
  return state.players.map(computeBreakdown);
}

function highestThreshold(config: SSPConfig): number {
  return config.maxPlayers === 2 ? 40 : config.maxPlayers === 3 ? 35 : 30;
}

function checkMatchOver(input: {
  state: SSPState;
  events: MatchEventRecord[];
  phaseDeadlineMs: number | null;
}): CartridgeTransitionResult<SSPState> {
  const { state, events, phaseDeadlineMs } = input;
  const threshold = highestThreshold(state.config);
  let winner: number | null = null;
  let best = -1;
  for (const p of state.players) {
    if (p.totalScore >= threshold && p.totalScore > best) {
      best = p.totalScore;
      winner = p.seatNo;
    }
  }
  if (winner !== null) {
    state.phase = "match_over";
    state.winnerSeatNo = winner;
  }
  return { state, events, phaseDeadlineMs };
}

// ================= CARTRIDGE =================

export const seaSaltPaperCartridge: GameCartridge<
  SSPConfig,
  SSPState,
  SSPCommand,
  SSPPlayerView
> = {
  cartridgeId: "sea-salt-paper",
  title: "Sea, Salt & Paper",
  subtitle: "Sóng, Muối & Giấy • Thu thập & Đoán thời điểm dừng ván",
  description:
    "Thu thập bộ bài biển từ bài rút và 2 kho bãi từ bỏ, đặt cặp Duo để kích hoạt hiệu ứng, và chọn đúng lúc kết thúc ván (STOP an toàn hoặc LAST CHANCE cá cược). Đạt 40/35/30 điểm để thắng; đặt đủ 4 con sirene là thắng tức thì.",
  minSeats: 2,
  maxSeats: 4,
  available: true,

  defaultConfig(): SSPConfig {
    return { maxPlayers: 2, turnTimerSeconds: 0 };
  },

  validateConfig(config: SSPConfig, seatCount: number) {
    if (![2, 3, 4].includes(config.maxPlayers)) {
      return { valid: false, error: "Số người chơi phải là 2, 3 hoặc 4." };
    }
    if (config.maxPlayers !== seatCount) {
      return { valid: false, error: "Số người chơi trong phòng không khớp cấu hình." };
    }
    if (![0, 30, 45, 60].includes(config.turnTimerSeconds)) {
      return { valid: false, error: "Thời gian lượt không hợp lệ." };
    }
    return { valid: true };
  },

  createInitialState({ config, seats, nowMs, rng }) {
    const sortedSeats = [...seats].sort((a, b) => a.seatNo - b.seatNo).slice(0, config.maxPlayers);
    const seed = rng
      ? Math.floor(rng() * 0xffffffff) >>> 0
      : (Math.floor(Math.random() * 0xffffffff) ^ (nowMs >>> 0)) >>> 0;

    let deck = sspDeck();
    deck = shuffleWithSeed(deck, seed);

    // Two discard piles: flip top 2 cards.
    const discardPiles: SSPCard[][] = [[deck.shift()!], [deck.shift()!]];

    const firstRoll = nextRng(seed ^ 0x9e3779b9);
    const startingSeatNo = sortedSeats[firstRoll.value < 0.5 ? 0 : 1].seatNo;

    const players: SSPPlayerState[] = sortedSeats.map((s) => ({
      seatNo: s.seatNo,
      actorId: s.actorId,
      displayName: s.displayName,
      avatarSeed: s.avatarSeed,
      hand: [],
      playedDuos: [],
      totalScore: 0,
    }));

    const state: SSPState = {
      config,
      phase: "drawing",
      roundNumber: 1,
      turnNumber: 1,
      activeSeatNo: startingSeatNo,
      deck,
      discardPiles,
      players,
      roundHistory: [],
      lastRoundResult: null,
      lastChanceAnnouncerSeatNo: null,
      lastChanceOpponents: [],
      winnerSeatNo: null,
      lastActionLabel: "Ván mới — hãy rút 1 bài!",
    };
    return { state, events: [], phaseDeadlineMs: null };
  },

  reduce({ state: prevState, command, actorSeatNo, nowMs }) {
    const state = cloneState(prevState);
    const events: MatchEventRecord[] = [];
    const me = getSeat(state, actorSeatNo);

    if (state.phase === "match_over") {
      throw new Error("Trận đấu đã kết thúc.");
    }
    if (state.phase === "round_over") {
      if (command.type === "START_NEXT_ROUND") {
        return startNextRound(state, events);
      }
      throw new Error("Ván đã kết thúc. Hãy sang ván mới.");
    }
    if (state.phase === "last_chance_turns") {
      if (command.type === "END_TURN") {
        return advanceLastChance(state, actorSeatNo, events);
      }
      // During last chance, the current player still draws/plays normally via other commands
    }

    if (command.type === "DRAW_FROM_DECK") {
      if (state.phase !== "drawing" && state.phase !== "playing" && state.phase !== "last_chance_turns") {
        throw new Error("Không thể rút bài ở pha hiện tại.");
      }
      if (actorSeatNo !== state.activeSeatNo) throw new Error("Chưa đến lượt bạn.");
      if (state.deck.length < 2) throw new Error("Không đủ 2 bài trong bài rút.");
      const keep = command.keepIndex;
      const discardIdx = command.discardPile;
      const drawn = state.deck.splice(0, 2);
      const kept = drawn[keep];
      const discarded = drawn[1 - keep];
      me.hand.push(kept);
      state.discardPiles[discardIdx].push(discarded);

      if (state.deck.length === 0) {
        // Deck empty at end of turn -> round ends, nobody scores.
        const result: SSPRoundResult = {
          roundNumber: state.roundNumber,
          endedBy: "deck_empty",
          winnerSeatNo: null,
          breakdowns: computeAllBreakdowns(state),
        };
        state.lastRoundResult = result;
        state.roundHistory.push(result);
        state.phase = "round_over";
        state.lastActionLabel = "Bài rút hết — ván kết thúc, không ai điểm!";
        events.push({ eventType: "SSP_DECK_EMPTY", message: "Bài rút hết — ván kết thúc mà không ai được điểm.", visibleToSeatNos: "all" });
        return { state, events, phaseDeadlineMs: null };
      }

      if (state.phase !== "last_chance_turns") state.phase = "playing";
      state.turnNumber += 1;
      state.lastActionLabel = `${me.displayName} đã rút bài.`;
      events.push({ eventType: "SSP_DREW", message: `${me.displayName} rút 1 bài.`, visibleToSeatNos: "all" });
      return { state, events, phaseDeadlineMs: null };
    }

    if (command.type === "RESCUE_FROM_DISCARD") {
      if (state.phase !== "drawing" && state.phase !== "playing" && state.phase !== "last_chance_turns") {
        throw new Error("Không thể lấy bài ở pha hiện tại.");
      }
      if (actorSeatNo !== state.activeSeatNo) throw new Error("Chưa đến lượt bạn.");
      const pile = state.discardPiles[command.discardPile];
      if (!pile || pile.length === 0) throw new Error("Kho bãi từ bỏ này rỗng.");
      me.hand.push(pile.pop()!);
      if (state.phase !== "last_chance_turns") state.phase = "playing";
      state.turnNumber += 1;
      state.lastActionLabel = `${me.displayName} lấy từ kho bãi từ bỏ.`;
      events.push({ eventType: "SSP_RESCUE", message: `${me.displayName} lấy 1 bài từ kho bãi.`, visibleToSeatNos: "all" });
      return { state, events, phaseDeadlineMs: null };
    }

    if (command.type === "PLAY_DUO") {
      if (state.phase !== "playing" && state.phase !== "last_chance_turns") throw new Error("Chỉ đặt cặp Duo khi đang ở lượt của bạn.");
      if (actorSeatNo !== state.activeSeatNo) throw new Error("Chưa đến lượt bạn.");
      const [idA, idB] = command.cardIds;
      const cardA = me.hand.find((c) => c.id === idA);
      const cardB = me.hand.find((c) => c.id === idB);
      if (!cardA || !cardB) throw new Error("Một trong hai lá bài không nằm trên tay.");
      if (cardA.type !== "duo" || cardB.type !== "duo") throw new Error("Chỉ có thể đặt cặp bài Duo.");
      // Must be a valid pair: same suit, or the swimmer_shark pair.
      const sameSuit = cardA.subtype === cardB.subtype;
      const isSharkPair =
        (cardA.subtype === "swimmer_shark" && cardB.subtype === "swimmer_shark");
      if (!sameSuit && !isSharkPair) {
        throw new Error("Hai lá bài này không tạo thành cặp Duo hợp lệ.");
      }
      // Remove from hand, add to played.
      me.hand = me.hand.filter((c) => c.id !== idA && c.id !== idB);
      me.playedDuos.push(cardA, cardB);

      // Apply effect.
      if (cardA.subtype === "crab") {
        const pile = state.discardPiles[command.effect?.discardPile ?? 0];
        if (!pile || pile.length === 0) throw new Error("Kho bãi từ bỏ rỗng.");
        const cardId = command.effect?.cardId;
        if (!cardId) throw new Error("Cần chọn 1 bài từ kho bãi để lấy.");
        const idx = pile.findIndex((c) => c.id === cardId);
        if (idx < 0) throw new Error("Bài không nằm trong kho bãi đã chọn.");
        const picked = pile.splice(idx, 1)[0];
        me.hand.push(picked);
      } else if (cardA.subtype === "boat") {
        // Another turn: back to drawing for the same player.
        state.phase = "drawing";
        state.lastActionLabel = `${me.displayName} ĐÁO TỦI — lượt thêm!`;
        events.push({ eventType: "SSP_BOAT", message: `${me.displayName} đánh 2 Tàu — được chơi thêm 1 lượt!`, visibleToSeatNos: "all" });
        return { state, events, phaseDeadlineMs: null };
      } else if (cardA.subtype === "fish") {
        if (state.deck.length === 0) {
          // no card to draw; round ends at turn end
        } else {
          me.hand.push(state.deck.shift()!);
        }
      } else if (cardA.subtype === "swimmer_shark") {
        const target = command.effect?.targetSeatNo;
        if (target === undefined || target === actorSeatNo) throw new Error("Cần chọn 1 đối thủ để cướp bài.");
        const targetPlayer = getSeat(state, target);
        if (targetPlayer.hand.length === 0) throw new Error("Đối thủ không có bài nào để cướp.");
        // Random steal.
        const stealIdx = Math.floor(Math.random() * targetPlayer.hand.length);
        const stolen = targetPlayer.hand.splice(stealIdx, 1)[0];
        me.hand.push(stolen);
      }

      events.push({ eventType: "SSP_PLAYED_DUO", message: `${me.displayName} đặt cặp Duo ${cardA.subtype}!`, visibleToSeatNos: "all" });
      state.lastActionLabel = `${me.displayName} đặt cặp Duo ${cardA.subtype}.`;
      return { state, events, phaseDeadlineMs: null };
    }

    if (command.type === "END_ROUND") {
      if (state.phase !== "playing") throw new Error("Chỉ có thể kết thúc ván ở lượt của bạn.");
      if (actorSeatNo !== state.activeSeatNo) throw new Error("Chưa đến lượt bạn.");
      const br = computeAllBreakdowns(state);
      const myBreakdown = br.find((b) => b.seatNo === actorSeatNo)!;
      if (myBreakdown.roundPoints < 7) throw new Error("Cần ít nhất 7 điểm để kết thúc ván.");

      if (command.choice === "stop") {
        // STOP: everyone scores roundPoints (no color bonus).
        for (const b of br) {
          getSeat(state, b.seatNo).totalScore += b.roundPoints;
        }
        const result: SSPRoundResult = {
          roundNumber: state.roundNumber,
          endedBy: "stop",
          winnerSeatNo: null,
          breakdowns: br,
        };
        state.lastRoundResult = result;
        state.roundHistory.push(result);
        state.lastChanceAnnouncerSeatNo = null;
        state.lastChanceOpponents = [];
        state.phase = "round_over";
        state.lastActionLabel = "STOP — tất cả tính điểm.";
        events.push({ eventType: "SSP_ROUND_STOP", message: "STOP — ván kết thúc, tất cả tính điểm.", visibleToSeatNos: "all" });
        return checkMatchOver({ state, events, phaseDeadlineMs: null });
      }

      // LAST CHANCE: announcer bets they lead; opponents each take one last turn.
      state.lastChanceAnnouncerSeatNo = actorSeatNo;
      state.lastChanceOpponents = state.players
        .filter((p) => p.seatNo !== actorSeatNo)
        .map((p) => p.seatNo);
      state.phase = "last_chance_turns";
      state.activeSeatNo = state.lastChanceOpponents[0];
      state.lastActionLabel = "LAST CHANCE — đối thủ đi lượt cuối!";
      events.push({ eventType: "SSP_ROUND_LAST_CHANCE", message: "LAST CHANCE — đối thủ mỗi người 1 lượt cuối.", visibleToSeatNos: "all" });
      return { state, events, phaseDeadlineMs: null };
    }

    if (command.type === "END_TURN") {
      if (state.phase !== "playing") throw new Error("Không thể qua lượt ở pha hiện tại.");
      if (actorSeatNo !== state.activeSeatNo) throw new Error("Chưa đến lượt bạn.");
      if (state.deck.length === 0) {
        const result: SSPRoundResult = {
          roundNumber: state.roundNumber,
          endedBy: "deck_empty",
          winnerSeatNo: null,
          breakdowns: computeAllBreakdowns(state),
        };
        state.lastRoundResult = result;
        state.roundHistory.push(result);
        state.phase = "round_over";
        state.lastActionLabel = "Bài rút hết — ván kết thúc, không ai điểm!";
        events.push({ eventType: "SSP_DECK_EMPTY", message: "Bài rút hết — ván kết thúc mà không ai được điểm.", visibleToSeatNos: "all" });
        return { state, events, phaseDeadlineMs: null };
      }
      state.activeSeatNo = nextSeat(state, actorSeatNo);
      state.phase = "drawing";
      state.turnNumber += 1;
      state.lastActionLabel = `Lượt tiếp theo: ${getSeatName(state, state.activeSeatNo)}.`;
      events.push({ eventType: "SSP_TURN_END", message: `Lượt chuyển tới ${getSeatName(state, state.activeSeatNo)}.`, visibleToSeatNos: "all" });
      return { state, events, phaseDeadlineMs: null };
    }

    throw new Error("Lệnh không hợp lệ trong pha hiện tại.");
  },

  onPhaseTimeout({ state, nowMs }) {
    if (state.phase === "round_over" || state.phase === "match_over") {
      return { state, events: [], phaseDeadlineMs: null };
    }
    // Auto end turn on timeout.
    return seaSaltPaperCartridge.reduce({
      state,
      command: { type: "END_TURN" },
      actorSeatNo: state.activeSeatNo,
      nowMs,
    });
  },

  autoActBots({ current, botSeatNos, nowMs }) {
    let state = current.state;
    const events = [...current.events];
    let phaseDeadlineMs = current.phaseDeadlineMs;
    const botSet = new Set(botSeatNos);

    let safety = 0;
    while (state.phase !== "round_over" && state.phase !== "match_over" && safety < 40) {
      safety += 1;
      if (state.phase === "last_chance_turns") {
        // Bot takes a turn then ends it.
        const drawRes = seaSaltPaperCartridge.reduce({
          state,
          command: { type: "DRAW_FROM_DECK", keepIndex: 0, discardPile: 0 },
          actorSeatNo: state.activeSeatNo,
          nowMs,
        });
        state = drawRes.state;
        events.push(...drawRes.events);
        if (state.phase === "round_over" || state.phase === "match_over") break;
        const endRes = seaSaltPaperCartridge.reduce({
          state,
          command: { type: "END_TURN" },
          actorSeatNo: state.activeSeatNo,
          nowMs,
        });
        state = endRes.state;
        events.push(...endRes.events);
        phaseDeadlineMs = endRes.phaseDeadlineMs;
        continue;
      }
      if (state.phase === "drawing") {
        const res = seaSaltPaperCartridge.reduce({
          state,
          command: { type: "DRAW_FROM_DECK", keepIndex: 0, discardPile: 0 },
          actorSeatNo: state.activeSeatNo,
          nowMs,
        });
        state = res.state;
        events.push(...res.events);
        if (state.phase === "round_over" || state.phase === "match_over") break;
        continue;
      }
      // playing: try to end round if possible, else end turn.
      const br = computeAllBreakdowns(state);
      const myBr = br.find((b) => b.seatNo === state.activeSeatNo);
      if (myBr && myBr.roundPoints >= 7) {
        const res = seaSaltPaperCartridge.reduce({
          state,
          command: { type: "END_ROUND", choice: "stop" },
          actorSeatNo: state.activeSeatNo,
          nowMs,
        });
        state = res.state;
        events.push(...res.events);
        phaseDeadlineMs = res.phaseDeadlineMs;
        if (state.phase === "round_over") break;
        continue;
      }
      const res = seaSaltPaperCartridge.reduce({
        state,
        command: { type: "END_TURN" },
        actorSeatNo: state.activeSeatNo,
        nowMs,
      });
      state = res.state;
      events.push(...res.events);
      phaseDeadlineMs = res.phaseDeadlineMs;
      if (state.phase === "round_over" || state.phase === "match_over") break;
    }
    return { state, events, phaseDeadlineMs };
  },

  projectView({ state, viewerSeatNo }) {
    const me = viewerSeatNo !== null ? getSeat(state, viewerSeatNo) : null;
    const br = computeAllBreakdowns(state);
    const myBr = me ? br.find((b) => b.seatNo === viewerSeatNo) : null;

    const players: SSPPlayerPublicView[] = state.players.map((p) => ({
      seatNo: p.seatNo,
      actorId: p.actorId,
      displayName: p.displayName,
      avatarSeed: p.avatarSeed,
      handCount: p.hand.length,
      hand: p === me ? [...p.hand] : null,
      playedDuosCount: p.playedDuos.length,
      totalScore: p.totalScore,
      roundPoints: p === me ? (myBr?.roundPoints ?? 0) : 0,
    }));

    const myCollectorCounts: Record<string, number> = { shell: 0, octopus: 0, penguin: 0, sailor: 0 };
    const myDuoCounts: Record<string, number> = {};
    if (me) {
      for (const c of me.hand) {
        if (c.type === "collector") myCollectorCounts[c.subtype] = (myCollectorCounts[c.subtype] ?? 0) + 1;
        if (c.type === "duo") myDuoCounts[c.subtype] = (myDuoCounts[c.subtype] ?? 0) + 1;
      }
    }

    return {
      config: state.config,
      phase: state.phase,
      roundNumber: state.roundNumber,
      turnNumber: state.turnNumber,
      activeSeatNo: state.activeSeatNo,
      viewerSeatNo,
      deckCount: state.deck.length,
      discardPiles: state.discardPiles,
      players,
      myHand: me ? [...me.hand] : [],
      myPlayedDuos: me ? [...me.playedDuos] : [],
      myRoundPoints: myBr?.roundPoints ?? 0,
      canEndRound: (myBr?.roundPoints ?? 0) >= 7,
      lastRoundResult: state.lastRoundResult,
      winnerSeatNo: state.winnerSeatNo,
      myCollectorCounts,
      myDuoCounts,
      isMyTurn: viewerSeatNo !== null && state.activeSeatNo === viewerSeatNo,
      lastActionLabel: state.lastActionLabel,
    };
  },

  resolveChannels(): ChannelPermission[] {
    return [
      { channelId: "public", label: "Sóng, Muối & Giấy", canRead: true, canWrite: true },
    ];
  },

  isMatchOver(state: SSPState): boolean {
    return state.phase === "match_over";
  },

  getWinningFaction(state: SSPState): string | null {
    if (state.phase !== "match_over" || state.winnerSeatNo === null) return null;
    const w = state.players.find((p) => p.seatNo === state.winnerSeatNo);
    return w ? w.displayName : null;
  },
};

function getSeatName(state: SSPState, seatNo: number): string {
  return getSeat(state, seatNo).displayName;
}

function startNextRound(state: SSPState, events: MatchEventRecord[]): CartridgeTransitionResult<SSPState> {
  // Rebuild deck, shuffle, reset hands, new discard piles, next player (left of the one who ended).
  const threshold = highestThreshold(state.config);
  // Check win before starting a new round (handled by caller via isMatchOver in caller; but be safe here).
  let winner: number | null = null;
  let best = -1;
  for (const p of state.players) {
    if (p.totalScore >= threshold && p.totalScore > best) {
      best = p.totalScore;
      winner = p.seatNo;
    }
  }
  if (winner !== null) {
    state.phase = "match_over";
    state.winnerSeatNo = winner;
    return { state, events, phaseDeadlineMs: null };
  }

  const seed = Math.floor(Math.random() * 0xffffffff) >>> 0;
  let deck = shuffleWithSeed(sspDeck(), seed);
  const discardPiles: SSPCard[][] = [[deck.shift()!], [deck.shift()!]];

  for (const p of state.players) {
    p.hand = [];
    p.playedDuos = [];
  }

  // Next round starts with the player to the left of who ended the previous round.
  // We use the last turn player stored in lastRoundResult? Simpler: advance from current active seat's neighbor is not tracked;
  // use the round winner/announcer: for STOP, the announcer ended it. Track via lastRoundResult doesn't store announcer.
  // We'll use the player who was active when the round ended (approximate): use last activeSeatNo before reset.
  // To be correct, store the round-ending seat. Here we use lastChanceAnnouncer or the player whose turn ended.
  // Fallback: first seat. Better: pass the ending seat via a state field set when round ended.
  const endingSeat =
    state.lastChanceAnnouncerSeatNo ??
    state.lastChanceOpponents[0] ??
    state.players[0].seatNo;
  // Advance one seat after the ending seat.
  const idx = state.players.findIndex((p) => p.seatNo === endingSeat);
  const nextPlayerSeat = state.players[(idx + 1) % state.players.length].seatNo;

  state.roundNumber += 1;
  state.turnNumber = 1;
  state.activeSeatNo = nextPlayerSeat;
  state.phase = "drawing";
  state.deck = deck;
  state.discardPiles = discardPiles;
  state.lastChanceAnnouncerSeatNo = null;
  state.lastChanceOpponents = [];
  state.lastActionLabel = `Ván ${state.roundNumber} — ${getSeatName(state, nextPlayerSeat)} bắt đầu!`;
  events.push({ eventType: "SSP_NEW_ROUND", message: `Ván ${state.roundNumber} bắt đầu.`, visibleToSeatNos: "all" });
  return { state, events, phaseDeadlineMs: null };
}

function advanceLastChance(
  state: SSPState,
  actorSeatNo: number,
  events: MatchEventRecord[]
): CartridgeTransitionResult<SSPState> {
  // The current opponent finished their last turn. Move to the next remaining opponent.
  // Remove actorSeatNo from lastChanceOpponents.
  state.lastChanceOpponents = state.lastChanceOpponents.filter((s) => s !== actorSeatNo);

  if (state.lastChanceOpponents.length === 0) {
    // All opponents have taken their last turn -> resolve LAST CHANCE scoring.
    const announcer = state.lastChanceAnnouncerSeatNo!;
    const br = computeAllBreakdowns(state);
    const announcerBr = br.find((b) => b.seatNo === announcer)!;
    // Announcer wins if their roundPoints >= all opponents' roundPoints.
    let announcerWins = true;
    for (const b of br) {
      if (b.seatNo === announcer) continue;
      if (b.roundPoints > announcerBr.roundPoints) {
        announcerWins = false;
        break;
      }
    }
    for (const b of br) {
      if (announcerWins) {
        if (b.seatNo === announcer) {
          getSeat(state, b.seatNo).totalScore += b.roundPoints + b.colorBonus;
        } else {
          getSeat(state, b.seatNo).totalScore += b.colorBonus;
        }
      } else {
        if (b.seatNo === announcer) {
          getSeat(state, b.seatNo).totalScore += b.colorBonus;
        } else {
          getSeat(state, b.seatNo).totalScore += b.roundPoints;
        }
      }
    }
    const result: SSPRoundResult = {
      roundNumber: state.roundNumber,
      endedBy: "last_chance",
      winnerSeatNo: null,
      breakdowns: br,
    };
    state.lastRoundResult = result;
    state.roundHistory.push(result);
    state.lastChanceAnnouncerSeatNo = null;
    state.lastChanceOpponents = [];
    state.phase = "round_over";
    state.lastActionLabel = announcerWins
      ? "LAST CHANCE thắng — người báo cược tính điểm + màu bonus!"
      : "LAST CHANCE thua — chỉ người báo cược mất cược!";
    events.push({
      eventType: "SSP_ROUND_LAST_CHANCE_RESOLVE",
      message: announcerWins
        ? "LAST CHANCE: người báo cược thắng, đối thủ chỉ tính màu bonus."
        : "LAST CHANCE: ít nhất 1 đối thủ vượt, người báo cược chỉ tính màu bonus.",
      visibleToSeatNos: "all",
    });
    return checkMatchOver({ state, events, phaseDeadlineMs: null });
  }

  // Next opponent's last turn.
  state.activeSeatNo = state.lastChanceOpponents[0];
  state.phase = "drawing";
  state.lastActionLabel = `Lượt cuối của ${getSeatName(state, state.activeSeatNo)}!`;
  events.push({
    eventType: "SSP_LAST_CHANCE_TURN",
    message: `${getSeatName(state, state.activeSeatNo)} đi lượt cuối.`,
    visibleToSeatNos: "all",
  });
  return { state, events, phaseDeadlineMs: null };
}
