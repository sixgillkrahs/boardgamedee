import type {
  CartridgeTransitionResult,
  ChannelPermission,
  GameCartridge,
  MatchEventRecord,
  SeatDescriptor,
} from "@/cartridges/types";

export type DmdSuit =
  | "Anchor"
  | "Cannon"
  | "Chest"
  | "Hook"
  | "Key"
  | "Map"
  | "Mermaid"
  | "Oracle"
  | "Sword"
  | "Kraken";

export const DMD_SUITS: DmdSuit[] = [
  "Anchor",
  "Cannon",
  "Chest",
  "Hook",
  "Key",
  "Map",
  "Mermaid",
  "Oracle",
  "Sword",
  "Kraken",
];

export interface DmdSuitMeta {
  suit: DmdSuit;
  nameVi: string;
  shortVi: string;
  abilityVi: string;
  color: string;
  minVal: number;
  maxVal: number;
}

export const DMD_SUIT_META: Record<DmdSuit, DmdSuitMeta> = {
  Anchor: {
    suit: "Anchor",
    nameVi: "Mỏ Neo",
    shortVi: "Mỏ Neo",
    abilityVi: "Bảo vệ mọi lá rút TRƯỚC nó nếu bị Cháy bài (Bust).",
    color: "#38bdf8",
    minVal: 2,
    maxVal: 7,
  },
  Cannon: {
    suit: "Cannon",
    nameVi: "Đại Bác",
    shortVi: "Đại Bác",
    abilityVi: "Bắn hủy lá cao nhất 1 chồng kho báu của đối thủ.",
    color: "#f97316",
    minVal: 2,
    maxVal: 7,
  },
  Chest: {
    suit: "Chest",
    nameVi: "Rương Báu",
    shortVi: "Rương",
    abilityVi: "Thu cùng Chìa Khóa sẽ rút thưởng thêm bài từ Mộ bài!",
    color: "#eab308",
    minVal: 2,
    maxVal: 7,
  },
  Hook: {
    suit: "Hook",
    nameVi: "Móc Sắt",
    shortVi: "Móc Sắt",
    abilityVi: "Kéo lá cao nhất từ 1 chồng của mình ra Bàn & kích hoạt lại kỹ năng.",
    color: "#cbd5e1",
    minVal: 2,
    maxVal: 7,
  },
  Key: {
    suit: "Key",
    nameVi: "Chìa Khóa",
    shortVi: "Chìa Khóa",
    abilityVi: "Thu cùng Rương Báu sẽ mở kho báu thưởng từ Mộ bài!",
    color: "#facc15",
    minVal: 2,
    maxVal: 7,
  },
  Map: {
    suit: "Map",
    nameVi: "Bản Đồ",
    shortVi: "Bản Đồ",
    abilityVi: "Xem 3 lá trên cùng Mộ bài, chọn 1 lá đánh ngay lên Bàn.",
    color: "#d6b370",
    minVal: 2,
    maxVal: 7,
  },
  Mermaid: {
    suit: "Mermaid",
    nameVi: "Tiên Cá",
    shortVi: "Tiên Cá",
    abilityVi: "Không kỹ năng đặc biệt, nhưng điểm số cao nhất (4–9 điểm).",
    color: "#2dd4bf",
    minVal: 4,
    maxVal: 9,
  },
  Oracle: {
    suit: "Oracle",
    nameVi: "Tiên Tri",
    shortVi: "Tiên Tri",
    abilityVi: "Soi bí mật lá trên cùng Bộ bài rút trước khi quyết định.",
    color: "#c084fc",
    minVal: 2,
    maxVal: 7,
  },
  Sword: {
    suit: "Sword",
    nameVi: "Kiếm Hải Tặc",
    shortVi: "Kiếm",
    abilityVi: "Cướp lá cao nhất 1 chồng kho báu đối thủ ra Bàn & kích hoạt kỹ năng.",
    color: "#60a5fa",
    minVal: 2,
    maxVal: 7,
  },
  Kraken: {
    suit: "Kraken",
    nameVi: "Kraken",
    shortVi: "Kraken",
    abilityVi: "Bắt buộc rút tiếp 2 lá từ Bộ bài rút (không thể dừng ngay)!",
    color: "#f43f5e",
    minVal: 2,
    maxVal: 7,
  },
};

export type DmdTraitsMode = "draft" | "random" | "off";

export type DmdTraitId =
  | "safe_harbor"
  | "master_gunner"
  | "misfire"
  | "scavenger"
  | "treasure_hunter"
  | "plunderer"
  | "captains_hook"
  | "miser"
  | "beastmaster"
  | "fisherman"
  | "navigator"
  | "casanova"
  | "golden_scales"
  | "mystic"
  | "swordsman"
  | "parry"
  | "davy_jones_locker";

export const DMD_TRAIT_IDS: DmdTraitId[] = [
  "safe_harbor",
  "master_gunner",
  "misfire",
  "scavenger",
  "treasure_hunter",
  "plunderer",
  "captains_hook",
  "miser",
  "beastmaster",
  "fisherman",
  "navigator",
  "casanova",
  "golden_scales",
  "mystic",
  "swordsman",
  "parry",
  "davy_jones_locker",
];

export type DmdGemShape =
  | "diamond"
  | "hex"
  | "octagon"
  | "teardrop"
  | "shield";

export interface DmdTraitMeta {
  id: DmdTraitId;
  nameVi: string;
  shortVi: string;
  suit: DmdSuit | null;
  gemColor: string;
  gemHighlight: string;
  gemShape: DmdGemShape;
  abilityVi: string;
}

export const DMD_TRAIT_META: Record<DmdTraitId, DmdTraitMeta> = {
  safe_harbor: {
    id: "safe_harbor",
    nameVi: "Cảng An Toàn",
    shortVi: "Cảng An Toàn",
    suit: "Anchor",
    gemColor: "#0ea5e9",
    gemHighlight: "#bae6fd",
    gemShape: "shield",
    abilityVi: "Mỏ Neo bảo vệ chính nó và 2 lá rút ngay SAU nó khi Cháy bài (thay vì các lá trước nó).",
  },
  master_gunner: {
    id: "master_gunner",
    nameVi: "Pháo Thủ Bậc Thầy",
    shortVi: "Pháo Thủ",
    suit: "Cannon",
    gemColor: "#ef4444",
    gemHighlight: "#fecaca",
    gemShape: "hex",
    abilityVi: "Đại Bác hủy toàn bộ chồng kho báu cùng nhóm của đối thủ thay vì 1 lá.",
  },
  misfire: {
    id: "misfire",
    nameVi: "Pháo Phản Chủ",
    shortVi: "Phản Pháo",
    suit: "Cannon",
    gemColor: "#f97316",
    gemHighlight: "#fed7aa",
    gemShape: "diamond",
    abilityVi: "Mỗi khi đối thủ rút Đại Bác, họ buộc phải tự hủy 1 lá từ kho của chính mình.",
  },
  scavenger: {
    id: "scavenger",
    nameVi: "Kẻ Nhặt Xác",
    shortVi: "Nhặt Xác",
    suit: "Cannon",
    gemColor: "#b45309",
    gemHighlight: "#fde68a",
    gemShape: "octagon",
    abilityVi: "Lá bài bị Đại Bác của bạn bắn trúng được thu thẳng vào kho của bạn.",
  },
  treasure_hunter: {
    id: "treasure_hunter",
    nameVi: "Thợ Săn Kho Báu",
    shortVi: "Thợ Săn",
    suit: "Chest",
    gemColor: "#eab308",
    gemHighlight: "#fef08a",
    gemShape: "hex",
    abilityVi: "Combo Chìa Khóa + Rương Báu rút thưởng gấp đôi số bài từ Mộ bài.",
  },
  plunderer: {
    id: "plunderer",
    nameVi: "Kẻ Cướp Kho",
    shortVi: "Cướp Kho",
    suit: "Key",
    gemColor: "#facc15",
    gemHighlight: "#fef9c3",
    gemShape: "diamond",
    abilityVi: "Combo Chìa Khóa + Rương Báu lấy bài thưởng trực tiếp từ kho của đối thủ.",
  },
  captains_hook: {
    id: "captains_hook",
    nameVi: "Móc Thuyền Trưởng",
    shortVi: "Móc Đôi",
    suit: "Hook",
    gemColor: "#14b8a6",
    gemHighlight: "#99f6e4",
    gemShape: "teardrop",
    abilityVi: "Khi rút Móc Sắt, bạn phải kéo liên tiếp 2 lá từ kho của mình ra bàn.",
  },
  miser: {
    id: "miser",
    nameVi: "Kẻ Keo Kiệt",
    shortVi: "Keo Kiệt",
    suit: "Hook",
    gemColor: "#64748b",
    gemHighlight: "#e2e8f0",
    gemShape: "shield",
    abilityVi: "Bảo vệ lá Móc Sắt và toàn bộ các lá được kéo bởi Móc Sắt khỏi Cháy bài.",
  },
  beastmaster: {
    id: "beastmaster",
    nameVi: "Chúa Tể Quái Thú",
    shortVi: "Quái Thú",
    suit: "Kraken",
    gemColor: "#dc2626",
    gemHighlight: "#fda4af",
    gemShape: "octagon",
    abilityVi: "Khi đối thủ rút phải Kraken, họ buộc phải rút tiếp 4 lá thay vì 2 lá.",
  },
  fisherman: {
    id: "fisherman",
    nameVi: "Ngư Phủ Lão Luyện",
    shortVi: "Ngư Phủ",
    suit: "Kraken",
    gemColor: "#06b6d4",
    gemHighlight: "#a5f3fc",
    gemShape: "teardrop",
    abilityVi: "Lá Kraken rút được lập tức cất vào kho của bạn và bỏ qua lời nguyền.",
  },
  navigator: {
    id: "navigator",
    nameVi: "Hoa Tiêu Huyền Thoại",
    shortVi: "Hoa Tiêu",
    suit: "Map",
    gemColor: "#d97706",
    gemHighlight: "#fde68a",
    gemShape: "diamond",
    abilityVi: "Khi rút Bản Đồ, bạn được chọn bất kỳ 1 lá nào trong toàn bộ Mộ bài.",
  },
  casanova: {
    id: "casanova",
    nameVi: "Lãng Tử Biển Cả",
    shortVi: "Lãng Tử",
    suit: "Mermaid",
    gemColor: "#10b981",
    gemHighlight: "#a7f3d0",
    gemShape: "teardrop",
    abilityVi: "Lá Tiên Cá rút được lập tức cất thẳng vào kho an toàn của bạn.",
  },
  golden_scales: {
    id: "golden_scales",
    nameVi: "Vảy Vàng Tiên Cá",
    shortVi: "Vảy Vàng",
    suit: "Mermaid",
    gemColor: "#84cc16",
    gemHighlight: "#ecfccb",
    gemShape: "hex",
    abilityVi: "Nhóm Tiên Cá trong kho của bạn được cộng thêm +5 điểm cuối trận.",
  },
  mystic: {
    id: "mystic",
    nameVi: "Nhà Huyền Bí",
    shortVi: "Huyền Bí",
    suit: "Oracle",
    gemColor: "#a855f7",
    gemHighlight: "#e9d5ff",
    gemShape: "octagon",
    abilityVi: "Tiên Tri soi bí mật 3 lá trên cùng Bộ bài rút theo đúng thứ tự thay vì 1.",
  },
  swordsman: {
    id: "swordsman",
    nameVi: "Kiếm Sĩ Khét Tiếng",
    shortVi: "Kiếm Sĩ",
    suit: "Sword",
    gemColor: "#3b82f6",
    gemHighlight: "#bfdbfe",
    gemShape: "diamond",
    abilityVi: "Kiếm Hải Tặc có thể cướp cả nhóm bài mà bạn đã có sẵn trong kho.",
  },
  parry: {
    id: "parry",
    nameVi: "Đỡ Kiếm Phản Đòn",
    shortVi: "Đỡ Kiếm",
    suit: "Sword",
    gemColor: "#6366f1",
    gemHighlight: "#c7d2fe",
    gemShape: "shield",
    abilityVi: "Kiếm đối thủ chém vào bạn buộc phải cướp Kraken; không có Kraken sẽ vô hiệu.",
  },
  davy_jones_locker: {
    id: "davy_jones_locker",
    nameVi: "Tủ Khóa Davy Jones",
    shortVi: "Davy Jones",
    suit: null,
    gemColor: "#be123c",
    gemHighlight: "#fecdd3",
    gemShape: "octagon",
    abilityVi: "Khi đối thủ Cháy bài, toàn bộ bài mất trắng của họ rơi vào kho của bạn.",
  },
};

export interface DmdCard {
  id: string;
  suit: DmdSuit;
  value: number;
}

export type DmdStep =
  | "TraitSelectStep"
  | "DrawOrBankStep"
  | "CannonTargetStep"
  | "MisfireDiscardStep"
  | "SwordTargetStep"
  | "HookPickStep"
  | "MapPickStep"
  | "Finished";

export interface DmdConfig {
  timers: {
    turnSeconds: number;
  };
  traitsMode?: DmdTraitsMode;
}

export interface DmdSeatState {
  seatNo: number;
  actorId: string;
  displayName: string;
  avatarSeed: string;
  trait: DmdTraitId | null;
  traitChoices: DmdTraitId[];
  /** Banked loot cards grouped by suit; each array is sorted ascending so last element is highest value */
  bank: Record<DmdSuit, DmdCard[]>;
}

export interface DmdLastAnim {
  id: number;
  kind:
    | "DRAW"
    | "BANK"
    | "BUST"
    | "CANNON"
    | "SWORD"
    | "HOOK"
    | "MAP"
    | "ORACLE"
    | "KRAKEN"
    | "CHEST_KEY"
    | "TRAIT_AUTO_BANK"
    | "PARRY_BLOCK"
    | "MISFIRE";
  actorSeatNo: number;
  targetSeatNo?: number;
  card?: DmdCard;
  traitId?: DmdTraitId;
  count?: number;
  savedCount?: number;
  savedCards?: DmdCard[];
  bonusCount?: number;
  atMs: number;
}

export interface DmdMatchState {
  config: DmdConfig;
  traitsMode: DmdTraitsMode;
  turnNumber: number;
  step: DmdStep;
  activeSeatNo: number;
  seats: DmdSeatState[];
  drawPile: DmdCard[];
  discardPile: DmdCard[];
  playArea: DmdCard[];
  forcedDrawsRemaining: number;
  hookPicksRemaining: number;
  hookedPlayCardIds: string[];
  oraclePeekedCard: DmdCard | null;
  oraclePeekedCards: DmdCard[];
  mapChoices: DmdCard[];
  animSeq: number;
  lastAnim: DmdLastAnim | null;
  recentAnims: DmdLastAnim[];
  recentLogVi: string[];
  winnerSeatNos: number[];
  winReasonVi: string | null;
  phaseDeadlineMs: number | null;
}

export type DmdCommand =
  | { type: "PICK_TRAIT"; traitId: DmdTraitId }
  | { type: "DRAW" }
  | { type: "BANK" }
  | { type: "CANNON_TARGET"; targetSeatNo: number; suit: DmdSuit }
  | { type: "MISFIRE_DISCARD"; suit: DmdSuit }
  | { type: "SWORD_TARGET"; targetSeatNo: number; suit: DmdSuit }
  | { type: "HOOK_PICK"; suit: DmdSuit }
  | { type: "MAP_PICK"; cardId: string };

export interface DmdSeatView {
  seatNo: number;
  actorId: string;
  displayName: string;
  avatarSeed: string;
  trait: DmdTraitId | null;
  traitPicked: boolean;
  bank: Record<DmdSuit, DmdCard[]>;
  score: number;
  totalBankedCards: number;
}

export interface DmdPlayerView {
  cartridgeId: "dead-mans-draw";
  traitsMode: DmdTraitsMode;
  turnNumber: number;
  step: DmdStep;
  activeSeatNo: number;
  viewerSeatNo: number | null;
  myTraitChoices: DmdTraitId[];
  seats: DmdSeatView[];
  drawPileCount: number;
  discardPileCount: number;
  discardTopCard: DmdCard | null;
  playArea: DmdCard[];
  anchorProtectedCount: number;
  protectedPlayIndices: number[];
  hasKeyAndChestInPlay: boolean;
  forcedDrawsRemaining: number;
  hookPicksRemaining: number;
  canBank: boolean;
  oraclePeekedCard: DmdCard | null;
  oraclePeekedCards: DmdCard[];
  mapChoices: DmdCard[];
  validSwordTargets: Array<{ seatNo: number; suit: DmdSuit }>;
  lastAnim: DmdLastAnim | null;
  recentAnims: DmdLastAnim[];
  recentLogVi: string[];
  winnerSeatNos: number[];
  winReasonVi: string | null;
  phaseDeadlineMs: number | null;
  config: DmdConfig;
}

function createEmptyBank(): Record<DmdSuit, DmdCard[]> {
  return {
    Anchor: [],
    Cannon: [],
    Chest: [],
    Hook: [],
    Key: [],
    Map: [],
    Mermaid: [],
    Oracle: [],
    Sword: [],
    Kraken: [],
  };
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function buildOfficialDmdDeck(): {
  initialDrawPile: DmdCard[];
  initialDiscardPile: DmdCard[];
} {
  const draw: DmdCard[] = [];
  const discard: DmdCard[] = [];
  for (const suit of DMD_SUITS) {
    const meta = DMD_SUIT_META[suit];
    for (let v = meta.minVal; v <= meta.maxVal; v++) {
      const card: DmdCard = {
        id: `${suit.toLowerCase()}-${v}`,
        suit,
        value: v,
      };
      // Official rule: lowest card of each suit (2, or 4 for Mermaid) starts in Discard Pile
      if (v === meta.minVal) {
        discard.push(card);
      } else {
        draw.push(card);
      }
    }
  }
  return { initialDrawPile: draw, initialDiscardPile: discard };
}

export function computeBankScore(
  bank: Record<DmdSuit, DmdCard[]>,
  trait?: DmdTraitId | null
): number {
  let total = 0;
  for (const suit of DMD_SUITS) {
    const stack = bank[suit];
    if (stack.length > 0) {
      total += stack[stack.length - 1].value;
    }
  }
  if (trait === "golden_scales" && bank.Mermaid.length > 0) {
    total += 5;
  }
  return total;
}

export function getProtectedPlayIndices(
  state: Pick<DmdMatchState, "playArea" | "hookedPlayCardIds" | "seats">,
  actorSeatNo: number
): number[] {
  const actor = state.seats.find((s) => s.seatNo === actorSeatNo);
  const protectedSet = new Set<number>();
  const anchorIdx = state.playArea.findIndex((c) => c.suit === "Anchor");

  if (actor?.trait === "safe_harbor") {
    if (anchorIdx >= 0) {
      for (
        let i = anchorIdx;
        i <= Math.min(state.playArea.length - 1, anchorIdx + 2);
        i++
      ) {
        protectedSet.add(i);
      }
    }
  } else if (anchorIdx > 0) {
    for (let i = 0; i < anchorIdx; i++) {
      protectedSet.add(i);
    }
  }

  if (actor?.trait === "miser" && state.hookedPlayCardIds.length > 0) {
    const hookedIds = new Set(state.hookedPlayCardIds);
    state.playArea.forEach((c, i) => {
      if (hookedIds.has(c.id)) {
        protectedSet.add(i);
      }
    });
  }

  return Array.from(protectedSet).sort((a, b) => a - b);
}

export function getValidSwordTargets(
  state: Pick<DmdMatchState, "seats">,
  actor: DmdSeatState
): Array<{ seatNo: number; suit: DmdSuit }> {
  const targets: Array<{ seatNo: number; suit: DmdSuit }> = [];
  for (const opp of state.seats) {
    if (opp.seatNo === actor.seatNo) continue;
    if (opp.trait === "parry") {
      if (opp.bank.Kraken.length > 0) {
        targets.push({ seatNo: opp.seatNo, suit: "Kraken" });
      }
      continue;
    }
    for (const suit of DMD_SUITS) {
      if (opp.bank[suit].length === 0) continue;
      if (actor.trait === "swordsman" || actor.bank[suit].length === 0) {
        targets.push({ seatNo: opp.seatNo, suit });
      }
    }
  }
  return targets;
}

export function countBankCards(bank: Record<DmdSuit, DmdCard[]>): number {
  let total = 0;
  for (const suit of DMD_SUITS) {
    total += bank[suit].length;
  }
  return total;
}

function addCardToBank(bank: Record<DmdSuit, DmdCard[]>, card: DmdCard): void {
  const stack = bank[card.suit];
  stack.push(card);
  stack.sort((a, b) => a.value - b.value);
}

function cloneState(state: DmdMatchState): DmdMatchState {
  return {
    ...state,
    seats: state.seats.map((s) => ({
      ...s,
      traitChoices: [...s.traitChoices],
      bank: DMD_SUITS.reduce(
        (acc, suit) => {
          acc[suit] = [...s.bank[suit]];
          return acc;
        },
        {} as Record<DmdSuit, DmdCard[]>
      ),
    })),
    drawPile: [...state.drawPile],
    discardPile: [...state.discardPile],
    playArea: [...state.playArea],
    hookedPlayCardIds: [...state.hookedPlayCardIds],
    oraclePeekedCards: [...state.oraclePeekedCards],
    mapChoices: [...state.mapChoices],
    recentAnims: [...(state.recentAnims ?? [])],
    recentLogVi: [...(state.recentLogVi ?? [])],
    winnerSeatNos: [...state.winnerSeatNos],
  };
}

function getSeat(state: DmdMatchState, seatNo: number): DmdSeatState {
  const seat = state.seats.find((s) => s.seatNo === seatNo);
  if (!seat) throw new Error("Không tìm thấy ghế người chơi.");
  return seat;
}

function getNextSeatNo(state: DmdMatchState, currentSeatNo: number): number {
  const idx = state.seats.findIndex((s) => s.seatNo === currentSeatNo);
  const nextIdx = (idx + 1) % state.seats.length;
  return state.seats[nextIdx].seatNo;
}

function hasAnyOpponentBankCards(
  state: DmdMatchState,
  actorSeatNo: number
): boolean {
  return state.seats.some(
    (s) => s.seatNo !== actorSeatNo && countBankCards(s.bank) > 0
  );
}

function makeDeadline(state: DmdMatchState, nowMs: number): number {
  return nowMs + state.config.timers.turnSeconds * 1000;
}

function setAnim(
  state: DmdMatchState,
  anim: Omit<DmdLastAnim, "id" | "atMs">,
  nowMs: number
) {
  state.animSeq += 1;
  const fullAnim: DmdLastAnim = {
    ...anim,
    id: state.animSeq,
    atMs: nowMs,
  };
  state.lastAnim = fullAnim;
  const prev = state.recentAnims ?? [];
  state.recentAnims = [...prev.slice(-11), fullAnim];
}

function pushLog(state: DmdMatchState, text: string) {
  const prev = state.recentLogVi ?? [];
  state.recentLogVi = [...prev.slice(-3), text];
}

function finalizeMatchIfDeckEmpty(
  state: DmdMatchState,
  events: MatchEventRecord[],
  nowMs: number
): boolean {
  if (state.drawPile.length > 0) return false;

  // If active player still has cards in Play Area when deck runs dry, bank them!
  if (state.playArea.length > 0) {
    bankCardsIntoSeat(state, state.activeSeatNo, state.playArea, events, nowMs);
    state.playArea = [];
  }

  state.step = "Finished";
  state.forcedDrawsRemaining = 0;
  state.oraclePeekedCard = null;
  state.mapChoices = [];
  state.phaseDeadlineMs = null;

  // Compute scores & tie-breakers (score -> total cards -> highest single card)
  const standings = state.seats.map((s) => {
    const score = computeBankScore(s.bank, s.trait);
    const cardCount = countBankCards(s.bank);
    const highestCard = DMD_SUITS.reduce(
      (mx, suit) =>
        s.bank[suit].length > 0
          ? Math.max(mx, s.bank[suit][s.bank[suit].length - 1].value)
          : mx,
      0
    );
    return { seat: s, score, cardCount, highestCard };
  });

  standings.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.cardCount !== a.cardCount) return b.cardCount - a.cardCount;
    return b.highestCard - a.highestCard;
  });

  const top = standings[0];
  const winners = standings.filter(
    (st) =>
      st.score === top.score &&
      st.cardCount === top.cardCount &&
      st.highestCard === top.highestCard
  );

  state.winnerSeatNos = winners.map((w) => w.seat.seatNo);
  const winnerNames = winners.map((w) => w.seat.displayName).join(" & ");
  state.winReasonVi =
    winners.length > 1
      ? `Hòa kho báu! ${winnerNames} cùng đạt ${top.score} điểm.`
      : `${winnerNames} chiến thắng với kho báu ${top.score} điểm (${top.cardCount} lá)!`;


  return true;
}

function advanceTurn(
  state: DmdMatchState,
  events: MatchEventRecord[],
  nowMs: number
) {
  state.playArea = [];
  state.forcedDrawsRemaining = 0;
  state.hookPicksRemaining = 0;
  state.hookedPlayCardIds = [];
  state.oraclePeekedCard = null;
  state.oraclePeekedCards = [];
  state.mapChoices = [];

  if (finalizeMatchIfDeckEmpty(state, events, nowMs)) {
    return;
  }

  state.activeSeatNo = getNextSeatNo(state, state.activeSeatNo);
  state.turnNumber += 1;
  state.step = "DrawOrBankStep";
  state.phaseDeadlineMs = makeDeadline(state, nowMs);
}

function continuePendingOrDrawStep(
  state: DmdMatchState,
  events: MatchEventRecord[],
  nowMs: number
) {
  const actor = getSeat(state, state.activeSeatNo);
  if (state.hookPicksRemaining > 0 && countBankCards(actor.bank) > 0) {
    state.step = "HookPickStep";
    state.phaseDeadlineMs = makeDeadline(state, nowMs);
    return;
  }
  state.hookPicksRemaining = 0;
  state.step = "DrawOrBankStep";
  if (state.drawPile.length === 0) {
    finalizeMatchIfDeckEmpty(state, events, nowMs);
    return;
  }
  state.phaseDeadlineMs = makeDeadline(state, nowMs);
}

/**
 * Banks `cards` into `seatNo`'s vault and resolves the official Key + Chest bonus combo!
 */
function bankCardsIntoSeat(
  state: DmdMatchState,
  seatNo: number,
  cards: DmdCard[],
  events: MatchEventRecord[],
  nowMs: number
): { bonusCount: number } {
  const seat = getSeat(state, seatNo);
  const hasKey = cards.some((c) => c.suit === "Key");
  const hasChest = cards.some((c) => c.suit === "Chest");

  for (const c of cards) {
    addCardToBank(seat.bank, c);
  }

  let bonusCount = 0;
  if (hasKey && hasChest) {
    if (seat.trait === "plunderer") {
      // Plunderer steals random bonus cards equal to banked count from the richest opponent's bank
      const opps = state.seats
        .filter((s) => s.seatNo !== seatNo && countBankCards(s.bank) > 0)
        .sort((a, b) => {
          const ca = countBankCards(a.bank);
          const cb = countBankCards(b.bank);
          if (cb !== ca) return cb - ca;
          return computeBankScore(b.bank, b.trait) - computeBankScore(a.bank, a.trait);
        });
      const targetOpp = opps[0];
      if (targetOpp) {
        const want = Math.min(cards.length, countBankCards(targetOpp.bank));
        for (let i = 0; i < want; i++) {
          const pool: Array<{ suit: DmdSuit; idx: number }> = [];
          for (const suit of DMD_SUITS) {
            targetOpp.bank[suit].forEach((_, idx) => pool.push({ suit, idx }));
          }
          if (pool.length === 0) break;
          const pickRef = pool[Math.floor(Math.random() * pool.length)];
          const [stolen] = targetOpp.bank[pickRef.suit].splice(pickRef.idx, 1);
          addCardToBank(seat.bank, stolen);
          bonusCount += 1;
        }
        if (bonusCount > 0) {
          setAnim(
            state,
            {
              kind: "CHEST_KEY",
              actorSeatNo: seatNo,
              targetSeatNo: targetOpp.seatNo,
              traitId: "plunderer",
              count: cards.length,
              bonusCount,
            },
            nowMs
          );
          pushLog(
            state,
            `${seat.displayName} dùng Kẻ Cướp Kho lấy ${bonusCount} lá từ kho ${targetOpp.displayName}!`
          );
        }
      }
    } else if (state.discardPile.length > 0) {
      // Official rule (Treasure Hunter doubles bonus amount)
      const multiplier = seat.trait === "treasure_hunter" ? 2 : 1;
      const want = Math.min(cards.length * multiplier, state.discardPile.length);
      const bonusCards: DmdCard[] = [];
      for (let i = 0; i < want; i++) {
        const idx = Math.floor(Math.random() * state.discardPile.length);
        const [picked] = state.discardPile.splice(idx, 1);
        addCardToBank(seat.bank, picked);
        bonusCards.push(picked);
      }
      bonusCount = bonusCards.length;
      setAnim(
        state,
        {
          kind: "CHEST_KEY",
          actorSeatNo: seatNo,
          traitId: seat.trait === "treasure_hunter" ? "treasure_hunter" : undefined,
          count: cards.length,
          bonusCount,
        },
        nowMs
      );
    }
  }

  return { bonusCount };
}

/**
 * Plays a newly acquired card (from Draw Pile, Sword steal, Hook replay, or Map search)
 * into the active Play Area: checks for Bust (and Anchor / Safe Harbor / Miser protection!), otherwise triggers suit ability!
 */
function resolveCardPlayedIntoArea(
  state: DmdMatchState,
  card: DmdCard,
  source: "DRAW" | "SWORD" | "HOOK" | "MAP",
  events: MatchEventRecord[],
  nowMs: number,
  targetSeatNo?: number
) {
  const actor = getSeat(state, state.activeSeatNo);

  // Check for BUST (duplicate suit already in Play Area)
  const isBust = state.playArea.some((c) => c.suit === card.suit);
  if (isBust) {
    const protectedIndices = new Set(
      getProtectedPlayIndices(state, actor.seatNo)
    );
    const protectedCards = state.playArea.filter((_, i) =>
      protectedIndices.has(i)
    );
    const unprotectedPlayCards = state.playArea.filter(
      (_, i) => !protectedIndices.has(i)
    );
    const lostCards = [...unprotectedPlayCards, card];

    // Davy Jones' Locker: opposing owner banks all lost busted cards instead of discard pile!
    const lockerOwner = state.seats.find(
      (s) => s.seatNo !== actor.seatNo && s.trait === "davy_jones_locker"
    );
    if (lockerOwner) {
      for (const lc of lostCards) {
        addCardToBank(lockerOwner.bank, lc);
      }
    } else {
      for (const lc of lostCards) {
        state.discardPile.push(lc);
      }
    }

    let bonusCount = 0;
    if (protectedCards.length > 0) {
      const res = bankCardsIntoSeat(
        state,
        actor.seatNo,
        protectedCards,
        events,
        nowMs
      );
      bonusCount = res.bonusCount;
    }

    setAnim(
      state,
      {
        kind: "BUST",
        actorSeatNo: actor.seatNo,
        targetSeatNo: lockerOwner?.seatNo,
        traitId: lockerOwner ? "davy_jones_locker" : undefined,
        card,
        count: lostCards.length,
        savedCount: protectedCards.length,
        savedCards: protectedCards,
        bonusCount,
      },
      nowMs
    );

    const bustLabel = `${DMD_SUIT_META[card.suit].shortVi} ${card.value}`;
    if (protectedCards.length > 0) {
      const savedText = protectedCards
        .map((c) => `${DMD_SUIT_META[c.suit].shortVi} ${c.value}`)
        .join(", ");
      pushLog(
        state,
        `${actor.displayName} cháy bài (${bustLabel}) — Mỏ Neo cứu ${savedText} vào kho!`
      );
    } else if (lockerOwner) {
      pushLog(
        state,
        `${actor.displayName} cháy bài (${bustLabel}) — ${lockerOwner.displayName} thu ${lostCards.length} lá nhờ Tủ Khóa Davy Jones!`
      );
    } else {
      pushLog(
        state,
        `${actor.displayName} cháy bài (${bustLabel}) — mất ${lostCards.length} lá xuống Mộ bài.`
      );
    }

    advanceTurn(state, events, nowMs);
    return;
  }

  // Safe play! Add card to Play Area
  state.playArea.push(card);
  if (source === "HOOK" || card.suit === "Hook") {
    if (!state.hookedPlayCardIds.includes(card.id)) {
      state.hookedPlayCardIds.push(card.id);
    }
  }

  // Set default card animation (may be upgraded by Oracle/Kraken/Sword/etc.)
  setAnim(
    state,
    {
      kind: source,
      actorSeatNo: actor.seatNo,
      targetSeatNo,
      card,
    },
    nowMs
  );

  // Immediately resolve the card's Suit Ability!
  let pendingStep: DmdStep | null = null;
  switch (card.suit) {
    case "Anchor":
    case "Chest":
    case "Key":
    case "Mermaid": {
      break;
    }

    case "Kraken": {
      const hasBeastmasterOpp = state.seats.some(
        (s) => s.seatNo !== actor.seatNo && s.trait === "beastmaster"
      );
      const baseDraw = hasBeastmasterOpp ? 4 : 2;
      const mustDraw = Math.min(baseDraw, state.drawPile.length);
      state.forcedDrawsRemaining += mustDraw;
      setAnim(
        state,
        {
          kind: "KRAKEN",
          actorSeatNo: actor.seatNo,
          traitId: hasBeastmasterOpp ? "beastmaster" : undefined,
          card,
          count: state.forcedDrawsRemaining,
        },
        nowMs
      );
      break;
    }

    case "Oracle": {
      if (state.drawPile.length > 0) {
        const count = actor.trait === "mystic" ? 3 : 1;
        const peeked: DmdCard[] = [];
        for (
          let i = 0;
          i < Math.min(count, state.drawPile.length);
          i++
        ) {
          peeked.push(state.drawPile[state.drawPile.length - 1 - i]);
        }
        state.oraclePeekedCards = peeked;
        state.oraclePeekedCard = peeked[0] ?? null;
        setAnim(
          state,
          {
            kind: "ORACLE",
            actorSeatNo: actor.seatNo,
            traitId: actor.trait === "mystic" ? "mystic" : undefined,
            card,
            count: peeked.length,
          },
          nowMs
        );
      }
      break;
    }

    case "Cannon": {
      const hasMisfireOpp = state.seats.some(
        (s) => s.seatNo !== actor.seatNo && s.trait === "misfire"
      );
      if (hasMisfireOpp) {
        if (countBankCards(actor.bank) > 0) {
          pendingStep = "MisfireDiscardStep";
        } else {
          setAnim(
            state,
            {
              kind: "MISFIRE",
              actorSeatNo: actor.seatNo,
              traitId: "misfire",
              card,
            },
            nowMs
          );
        }
      } else if (hasAnyOpponentBankCards(state, actor.seatNo)) {
        pendingStep = "CannonTargetStep";
      }
      break;
    }

    case "Sword": {
      const validTargets = getValidSwordTargets(state, actor);
      if (validTargets.length > 0) {
        pendingStep = "SwordTargetStep";
      } else {
        const parryBlock = state.seats.some(
          (s) =>
            s.seatNo !== actor.seatNo &&
            s.trait === "parry" &&
            countBankCards(s.bank) > 0
        );
        if (parryBlock) {
          setAnim(
            state,
            {
              kind: "PARRY_BLOCK",
              actorSeatNo: actor.seatNo,
              traitId: "parry",
              card,
            },
            nowMs
          );
          pushLog(
            state,
            `${actor.displayName} bị Đỡ Kiếm Phản Đòn vô hiệu hóa Kiếm!`
          );
        }
      }
      break;
    }

    case "Hook": {
      if (countBankCards(actor.bank) > 0) {
        state.hookPicksRemaining += actor.trait === "captains_hook" ? 2 : 1;
        pendingStep = "HookPickStep";
      }
      break;
    }

    case "Map": {
      if (state.discardPile.length > 0) {
        if (actor.trait === "navigator") {
          state.mapChoices = [...state.discardPile].reverse();
          state.discardPile = [];
        } else {
          const takeCount = Math.min(3, state.discardPile.length);
          const choices: DmdCard[] = [];
          for (let i = 0; i < takeCount; i++) {
            const popped = state.discardPile.pop();
            if (popped) choices.push(popped);
          }
          state.mapChoices = choices;
        }
        pendingStep = "MapPickStep";
      }
      break;
    }
  }

  if (pendingStep) {
    state.step = pendingStep;
    state.phaseDeadlineMs = makeDeadline(state, nowMs);
    return;
  }

  continuePendingOrDrawStep(state, events, nowMs);
}

function chooseBotCommand(state: DmdMatchState): DmdCommand {
  const actor = getSeat(state, state.activeSeatNo);
  const suitsInPlay = new Set(state.playArea.map((c) => c.suit));

  if (state.step === "CannonTargetStep") {
    // Destroy highest-value opponent top card
    let best: { targetSeatNo: number; suit: DmdSuit; val: number } | null = null;
    for (const s of state.seats) {
      if (s.seatNo === actor.seatNo) continue;
      for (const suit of DMD_SUITS) {
        const stack = s.bank[suit];
        if (stack.length === 0) continue;
        const topVal = stack[stack.length - 1].value;
        if (!best || topVal > best.val) {
          best = { targetSeatNo: s.seatNo, suit, val: topVal };
        }
      }
    }
    if (best) {
      return {
        type: "CANNON_TARGET",
        targetSeatNo: best.targetSeatNo,
        suit: best.suit,
      };
    }
  }

  if (state.step === "MisfireDiscardStep") {
    // Discard lowest-value own top card
    let lowest: { suit: DmdSuit; val: number } | null = null;
    for (const suit of DMD_SUITS) {
      const stack = actor.bank[suit];
      if (stack.length === 0) continue;
      const topVal = stack[stack.length - 1].value;
      if (!lowest || topVal < lowest.val) {
        lowest = { suit, val: topVal };
      }
    }
    if (lowest) {
      return { type: "MISFIRE_DISCARD", suit: lowest.suit };
    }
  }

  if (state.step === "SwordTargetStep") {
    const validTargets = getValidSwordTargets(state, actor);
    let bestSafe: { targetSeatNo: number; suit: DmdSuit; val: number } | null =
      null;
    let fallback: { targetSeatNo: number; suit: DmdSuit; val: number } | null =
      null;
    for (const t of validTargets) {
      const opp = state.seats.find((s) => s.seatNo === t.seatNo);
      const stack = opp?.bank[t.suit] ?? [];
      if (stack.length === 0) continue;
      const topVal = stack[stack.length - 1].value;
      if (!suitsInPlay.has(t.suit)) {
        if (!bestSafe || topVal > bestSafe.val) {
          bestSafe = { targetSeatNo: t.seatNo, suit: t.suit, val: topVal };
        }
      } else if (!fallback || topVal < fallback.val) {
        fallback = { targetSeatNo: t.seatNo, suit: t.suit, val: topVal };
      }
    }
    const pick = bestSafe ?? fallback!;
    return {
      type: "SWORD_TARGET",
      targetSeatNo: pick.targetSeatNo,
      suit: pick.suit,
    };
  }

  if (state.step === "HookPickStep") {
    // Prefer safe card with helpful passive/value (Mermaid/Chest/Key/Anchor/Oracle), avoid Kraken if risky
    let bestSafe: { suit: DmdSuit; score: number } | null = null;
    let fallback: { suit: DmdSuit; val: number } | null = null;
    for (const suit of DMD_SUITS) {
      const stack = actor.bank[suit];
      if (stack.length === 0) continue;
      const topVal = stack[stack.length - 1].value;
      if (!suitsInPlay.has(suit)) {
        const bonus =
          suit === "Anchor" || suit === "Oracle" || suit === "Mermaid"
            ? 4
            : suit === "Kraken"
              ? -5
              : 1;
        const sc = topVal + bonus;
        if (!bestSafe || sc > bestSafe.score) {
          bestSafe = { suit, score: sc };
        }
      } else if (!fallback || topVal < fallback.val) {
        fallback = { suit, val: topVal };
      }
    }
    return { type: "HOOK_PICK", suit: (bestSafe ?? fallback!).suit };
  }

  if (state.step === "MapPickStep") {
    // Pick highest-value safe card from mapChoices
    const safe = state.mapChoices
      .filter((c) => !suitsInPlay.has(c.suit))
      .sort((a, b) => b.value - a.value);
    const pick = safe[0] ?? state.mapChoices[0];
    return { type: "MAP_PICK", cardId: pick.id };
  }

  // DrawOrBankStep: smart push-your-luck bot!
  if (state.playArea.length === 0 || state.forcedDrawsRemaining > 0) {
    return { type: "DRAW" };
  }

  // If Oracle peeked the next card, decide with 100% foresight!
  const nextPeek = state.oraclePeekedCards[0] ?? state.oraclePeekedCard;
  if (nextPeek) {
    const autoBankedByTrait =
      (actor.trait === "casanova" && nextPeek.suit === "Mermaid") ||
      (actor.trait === "fisherman" && nextPeek.suit === "Kraken");
    if (!autoBankedByTrait && suitsInPlay.has(nextPeek.suit)) {
      return { type: "BANK" };
    }
    if (
      autoBankedByTrait ||
      nextPeek.suit !== "Kraken" ||
      state.playArea.length <= 3
    ) {
      return { type: "DRAW" };
    }
    return { type: "BANK" };
  }

  // If we already have Key + Chest in play, bank immediately if >= 3 cards!
  const hasKey = suitsInPlay.has("Key");
  const hasChest = suitsInPlay.has("Chest");
  if (hasKey && hasChest && state.playArea.length >= 3) {
    return { type: "BANK" };
  }

  // Anchor right at the end of playArea makes next draw zero-risk for prior cards!
  const lastCard = state.playArea[state.playArea.length - 1];
  if (lastCard?.suit === "Anchor" && state.playArea.length <= 5) {
    return { type: "DRAW" };
  }

  // Push luck up to 3–4 cards depending on count
  const riskThreshold = state.playArea.some((c) => c.suit === "Anchor") ? 5 : 3;
  if (state.playArea.length < riskThreshold) {
    return { type: "DRAW" };
  }

  return { type: "BANK" };
}

export const deadMansDrawCartridge: GameCartridge<
  DmdConfig,
  DmdMatchState,
  DmdCommand,
  DmdPlayerView
> = {
  cartridgeId: "dead-mans-draw",
  title: "Dead Man's Draw",
  subtitle: "Cược May Rủi • Kho Báu Hải Tặc • 2–4 người chơi",
  description:
    "Lật từng lá kho báu hải tặc để kích hoạt chuỗi kỹ năng Đại Bác, Kiếm, Móc Sắt, Bản Đồ, Tiên Tri, Kraken... Dừng đúng lúc để gom kho báu hoặc tham lam và Cháy bài mất trắng!",
  minSeats: 2,
  maxSeats: 4,
  available: true,

  defaultConfig(): DmdConfig {
    return {
      timers: {
        turnSeconds: 45,
      },
      traitsMode: "draft",
    };
  },

  validateConfig(config: DmdConfig, seatCount: number) {
    if (seatCount < 2 || seatCount > 4) {
      return {
        valid: false,
        error: "Dead Man's Draw cần từ 2 đến 4 người chơi.",
      };
    }
    const turnSec = config?.timers?.turnSeconds ?? 45;
    if (turnSec < 15 || turnSec > 180) {
      return {
        valid: false,
        error: "Thời gian mỗi lượt phải nằm trong khoảng 15–180 giây.",
      };
    }
    return { valid: true };
  },

  createInitialState({ config, seats, nowMs, rng = Math.random }) {
    const { initialDrawPile, initialDiscardPile } = buildOfficialDmdDeck();
    const drawPile = shuffle(initialDrawPile, rng);
    const discardPile = shuffle(initialDiscardPile, rng);
    const traitsMode: DmdTraitsMode = config?.traitsMode ?? "draft";
    const shuffledTraits = shuffle(DMD_TRAIT_IDS, rng);

    const dmdSeats: DmdSeatState[] = seats.map((s, idx) => {
      if (traitsMode === "random") {
        return {
          seatNo: s.seatNo,
          actorId: s.actorId,
          displayName: s.displayName,
          avatarSeed: s.avatarSeed ?? s.displayName,
          trait: shuffledTraits[idx] ?? null,
          traitChoices: [],
          bank: createEmptyBank(),
        };
      }
      if (traitsMode === "draft") {
        return {
          seatNo: s.seatNo,
          actorId: s.actorId,
          displayName: s.displayName,
          avatarSeed: s.avatarSeed ?? s.displayName,
          trait: null,
          traitChoices: shuffledTraits.slice(idx * 3, idx * 3 + 3),
          bank: createEmptyBank(),
        };
      }
      return {
        seatNo: s.seatNo,
        actorId: s.actorId,
        displayName: s.displayName,
        avatarSeed: s.avatarSeed ?? s.displayName,
        trait: null,
        traitChoices: [],
        bank: createEmptyBank(),
      };
    });

    const firstSeatNo =
      dmdSeats[Math.floor(rng() * dmdSeats.length)]?.seatNo ?? 1;
    const state: DmdMatchState = {
      config: {
        timers: {
          turnSeconds: config?.timers?.turnSeconds ?? 45,
        },
        traitsMode,
      },
      traitsMode,
      turnNumber: 1,
      step: traitsMode === "draft" ? "TraitSelectStep" : "DrawOrBankStep",
      activeSeatNo: firstSeatNo,
      seats: dmdSeats,
      drawPile,
      discardPile,
      playArea: [],
      forcedDrawsRemaining: 0,
      hookPicksRemaining: 0,
      hookedPlayCardIds: [],
      oraclePeekedCard: null,
      oraclePeekedCards: [],
      mapChoices: [],
      animSeq: 0,
      lastAnim: null,
      recentAnims: [],
      recentLogVi: [],
      winnerSeatNos: [],
      winReasonVi: null,
      phaseDeadlineMs: nowMs + (config?.timers?.turnSeconds ?? 45) * 1000,
    };

    const events: MatchEventRecord[] = [];

    return {
      state,
      events,
      phaseDeadlineMs: state.phaseDeadlineMs,
    };
  },

  reduce({ state: prevState, command, actorSeatNo, nowMs }) {
    if (prevState.step === "Finished") {
      throw new Error("Trận đấu đã kết thúc.");
    }
    const isTraitDraftPick =
      prevState.step === "TraitSelectStep" && command.type === "PICK_TRAIT";
    if (!isTraitDraftPick && actorSeatNo !== prevState.activeSeatNo) {
      throw new Error("Chưa đến lượt của bạn.");
    }

    const state = cloneState(prevState);
    const actor = getSeat(state, actorSeatNo);
    const events: MatchEventRecord[] = [];

    switch (command.type) {
      case "PICK_TRAIT": {
        if (state.step !== "TraitSelectStep") {
          throw new Error("Không phải bước chọn Đá Sức Mạnh.");
        }
        if (actor.trait !== null) {
          throw new Error("Bạn đã chọn Đá Sức Mạnh rồi.");
        }
        if (!actor.traitChoices.includes(command.traitId)) {
          throw new Error("Đá Sức Mạnh được chọn không hợp lệ.");
        }
        actor.trait = command.traitId;
        actor.traitChoices = [];

        if (state.seats.every((s) => s.trait !== null)) {
          state.step = "DrawOrBankStep";
          state.phaseDeadlineMs = makeDeadline(state, nowMs);
        }
        break;
      }

      case "DRAW": {
        if (state.step !== "DrawOrBankStep") {
          throw new Error("Bạn cần hoàn tất kỹ năng lá bài hiện tại trước.");
        }
        if (state.drawPile.length === 0) {
          finalizeMatchIfDeckEmpty(state, events, nowMs);
          break;
        }

        const drawn = state.drawPile.pop()!;
        if (state.oraclePeekedCards.length > 0) {
          if (state.oraclePeekedCards[0]?.id === drawn.id) {
            state.oraclePeekedCards.shift();
          } else {
            state.oraclePeekedCards = [];
          }
        }
        state.oraclePeekedCard = state.oraclePeekedCards[0] ?? null;

        if (state.forcedDrawsRemaining > 0) {
          state.forcedDrawsRemaining -= 1;
        }

        // Casanova & Fisherman auto-bank Mermaid / Kraken immediately without entering Play Area
        if (actor.trait === "casanova" && drawn.suit === "Mermaid") {
          addCardToBank(actor.bank, drawn);
          setAnim(
            state,
            {
              kind: "TRAIT_AUTO_BANK",
              actorSeatNo: actor.seatNo,
              traitId: "casanova",
              card: drawn,
            },
            nowMs
          );
          continuePendingOrDrawStep(state, events, nowMs);
          break;
        }

        if (actor.trait === "fisherman" && drawn.suit === "Kraken") {
          addCardToBank(actor.bank, drawn);
          setAnim(
            state,
            {
              kind: "TRAIT_AUTO_BANK",
              actorSeatNo: actor.seatNo,
              traitId: "fisherman",
              card: drawn,
            },
            nowMs
          );
          continuePendingOrDrawStep(state, events, nowMs);
          break;
        }

        resolveCardPlayedIntoArea(state, drawn, "DRAW", events, nowMs);
        break;
      }

      case "BANK": {
        if (state.step !== "DrawOrBankStep") {
          throw new Error("Hãy giải quyết kỹ năng hiện tại trước khi thu kho báu.");
        }
        if (state.playArea.length === 0) {
          throw new Error("Bạn phải rút ít nhất 1 lá trước khi dừng.");
        }
        if (state.forcedDrawsRemaining > 0) {
          throw new Error(
            `Lời nguyền Kraken! Bạn bắt buộc phải rút tiếp ${state.forcedDrawsRemaining} lá nữa.`
          );
        }

        const collectedCount = state.playArea.length;

        const { bonusCount } = bankCardsIntoSeat(
          state,
          actor.seatNo,
          state.playArea,
          events,
          nowMs
        );

        if (bonusCount === 0) {
          setAnim(
            state,
            {
              kind: "BANK",
              actorSeatNo: actor.seatNo,
              count: collectedCount,
            },
            nowMs
          );
        }


        advanceTurn(state, events, nowMs);
        break;
      }

      case "CANNON_TARGET": {
        if (state.step !== "CannonTargetStep") {
          throw new Error("Hiện không phải bước bắn Đại Bác.");
        }
        if (command.targetSeatNo === actor.seatNo) {
          throw new Error("Không thể bắn Đại Bác vào kho báu của chính mình.");
        }
        const target = getSeat(state, command.targetSeatNo);
        const stack = target.bank[command.suit];
        if (!stack || stack.length === 0) {
          throw new Error("Chồng kho báu đối thủ này đang trống.");
        }

        if (actor.trait === "master_gunner") {
          const removed = stack.splice(0, stack.length);
          for (const rc of removed) {
            state.discardPile.push(rc);
          }
          setAnim(
            state,
            {
              kind: "CANNON",
              actorSeatNo: actor.seatNo,
              targetSeatNo: target.seatNo,
              traitId: "master_gunner",
              card: removed[removed.length - 1],
              count: removed.length,
            },
            nowMs
          );
          pushLog(
            state,
            `${actor.displayName} bắn Pháo Thủ hủy ${removed.length} lá ${DMD_SUIT_META[command.suit].shortVi} của ${target.displayName}!`
          );
        } else if (actor.trait === "scavenger") {
          const destroyed = stack.pop()!;
          addCardToBank(actor.bank, destroyed);
          setAnim(
            state,
            {
              kind: "CANNON",
              actorSeatNo: actor.seatNo,
              targetSeatNo: target.seatNo,
              traitId: "scavenger",
              card: destroyed,
            },
            nowMs
          );
          pushLog(
            state,
            `${actor.displayName} dùng Đại Bác + Nhặt Xác lấy ${DMD_SUIT_META[destroyed.suit].shortVi} ${destroyed.value} của ${target.displayName}!`
          );
        } else {
          const destroyed = stack.pop()!;
          state.discardPile.push(destroyed);
          setAnim(
            state,
            {
              kind: "CANNON",
              actorSeatNo: actor.seatNo,
              targetSeatNo: target.seatNo,
              card: destroyed,
            },
            nowMs
          );
          pushLog(
            state,
            `${actor.displayName} bắn Đại Bác hủy ${DMD_SUIT_META[destroyed.suit].shortVi} ${destroyed.value} của ${target.displayName}!`
          );
        }

        continuePendingOrDrawStep(state, events, nowMs);
        break;
      }

      case "MISFIRE_DISCARD": {
        if (state.step !== "MisfireDiscardStep") {
          throw new Error("Hiện không phải bước tự hủy Pháo Phản Chủ.");
        }
        const stack = actor.bank[command.suit];
        if (!stack || stack.length === 0) {
          throw new Error("Bạn không có lá nào thuộc nhóm này để tự hủy.");
        }
        const discarded = stack.pop()!;
        state.discardPile.push(discarded);
        setAnim(
          state,
          {
            kind: "MISFIRE",
            actorSeatNo: actor.seatNo,
            traitId: "misfire",
            card: discarded,
          },
          nowMs
        );
        pushLog(
          state,
          `${actor.displayName} tự hủy ${DMD_SUIT_META[discarded.suit].shortVi} ${discarded.value} do Pháo Phản Chủ!`
        );
        continuePendingOrDrawStep(state, events, nowMs);
        break;
      }

      case "SWORD_TARGET": {
        if (state.step !== "SwordTargetStep") {
          throw new Error("Hiện không phải bước cướp bằng Kiếm Hải Tặc.");
        }
        if (command.targetSeatNo === actor.seatNo) {
          throw new Error("Không thể dùng Kiếm cướp bài của chính mình.");
        }
        const validTargets = getValidSwordTargets(state, actor);
        const isValid = validTargets.some(
          (t) =>
            t.seatNo === command.targetSeatNo && t.suit === command.suit
        );
        if (!isValid) {
          throw new Error("Mục tiêu Kiếm Hải Tặc không hợp lệ.");
        }
        const target = getSeat(state, command.targetSeatNo);
        const stack = target.bank[command.suit];
        if (!stack || stack.length === 0) {
          throw new Error("Chồng kho báu đối thủ này đang trống.");
        }
        const stolen = stack.pop()!;
        pushLog(
          state,
          `${actor.displayName} dùng Kiếm cướp ${DMD_SUIT_META[stolen.suit].shortVi} ${stolen.value} từ kho ${target.displayName}!`
        );

        resolveCardPlayedIntoArea(
          state,
          stolen,
          "SWORD",
          events,
          nowMs,
          target.seatNo
        );
        break;
      }

      case "HOOK_PICK": {
        if (state.step !== "HookPickStep") {
          throw new Error("Hiện không phải bước kéo Móc Sắt.");
        }
        const stack = actor.bank[command.suit];
        if (!stack || stack.length === 0) {
          throw new Error("Bạn không có lá nào thuộc nhóm này trong kho báu.");
        }
        state.hookPicksRemaining = Math.max(0, state.hookPicksRemaining - 1);
        const hooked = stack.pop()!;

        resolveCardPlayedIntoArea(state, hooked, "HOOK", events, nowMs);
        break;
      }

      case "MAP_PICK": {
        if (state.step !== "MapPickStep") {
          throw new Error("Hiện không phải bước chọn Bản Đồ.");
        }
        const idx = state.mapChoices.findIndex((c) => c.id === command.cardId);
        if (idx < 0) {
          throw new Error("Lá bài Bản Đồ không hợp lệ.");
        }
        const [picked] = state.mapChoices.splice(idx, 1);
        // Return the unchosen cards back to Discard Pile
        for (const rem of state.mapChoices) {
          state.discardPile.push(rem);
        }
        state.mapChoices = [];

        resolveCardPlayedIntoArea(state, picked, "MAP", events, nowMs);
        break;
      }
    }

    return {
      state,
      events,
      phaseDeadlineMs: state.phaseDeadlineMs,
    };
  },

  onPhaseTimeout({ state, nowMs }) {
    if (state.step === "Finished") {
      return { state, events: [], phaseDeadlineMs: null };
    }
    if (state.step === "TraitSelectStep") {
      let nextState = cloneState(state);
      for (const s of state.seats) {
        if (s.trait === null && s.traitChoices.length > 0) {
          nextState = this.reduce({
            state: nextState,
            command: { type: "PICK_TRAIT", traitId: s.traitChoices[0] },
            actorSeatNo: s.seatNo,
            nowMs,
          }).state;
        }
      }
      return {
        state: nextState,
        events: [],
        phaseDeadlineMs: nextState.phaseDeadlineMs,
      };
    }
    const autoCmd = chooseBotCommand(state);
    return this.reduce({
      state,
      command: autoCmd,
      actorSeatNo: state.activeSeatNo,
      nowMs,
    });
  },

  autoActBots({ current, botSeatNos, nowMs }) {
    const botSet = new Set(botSeatNos);
    let state = current.state;
    const events = [...current.events];
    let guard = 0;

    if (state.step === "TraitSelectStep") {
      for (const s of state.seats) {
        if (botSet.has(s.seatNo) && s.trait === null && s.traitChoices.length > 0) {
          guard += 1;
          state = this.reduce({
            state,
            command: { type: "PICK_TRAIT", traitId: s.traitChoices[0] },
            actorSeatNo: s.seatNo,
            nowMs: nowMs + guard * 50,
          }).state;
        }
      }
    }

    while (
      state.step !== "Finished" &&
      state.step !== "TraitSelectStep" &&
      botSet.has(state.activeSeatNo) &&
      guard < 30
    ) {
      guard += 1;
      const cmd = chooseBotCommand(state);
      const next = this.reduce({
        state,
        command: cmd,
        actorSeatNo: state.activeSeatNo,
        nowMs: nowMs + guard * 50,
      });
      state = next.state;
    }

    return {
      state,
      events,
      phaseDeadlineMs: state.phaseDeadlineMs,
    };
  },

  projectView({ state, viewerSeatNo }): DmdPlayerView {
    const isActiveViewer = viewerSeatNo === state.activeSeatNo;
    const viewerSeat =
      viewerSeatNo !== null
        ? state.seats.find((s) => s.seatNo === viewerSeatNo)
        : undefined;
    const activeSeat = getSeat(state, state.activeSeatNo);
    const anchorIdx = state.playArea.findIndex((c) => c.suit === "Anchor");
    const protectedPlayIndices = getProtectedPlayIndices(
      state,
      state.activeSeatNo
    );
    const hasKey = state.playArea.some((c) => c.suit === "Key");
    const hasChest = state.playArea.some((c) => c.suit === "Chest");

    return {
      cartridgeId: "dead-mans-draw",
      traitsMode: state.traitsMode,
      turnNumber: state.turnNumber,
      step: state.step,
      activeSeatNo: state.activeSeatNo,
      viewerSeatNo,
      myTraitChoices:
        state.step === "TraitSelectStep" && viewerSeat && viewerSeat.trait === null
          ? viewerSeat.traitChoices
          : [],
      seats: state.seats.map((s) => ({
        seatNo: s.seatNo,
        actorId: s.actorId,
        displayName: s.displayName,
        avatarSeed: s.avatarSeed,
        trait: s.trait,
        traitPicked: s.trait !== null,
        bank: s.bank,
        score: computeBankScore(s.bank, s.trait),
        totalBankedCards: countBankCards(s.bank),
      })),
      drawPileCount: state.drawPile.length,
      discardPileCount: state.discardPile.length,
      discardTopCard:
        state.discardPile.length > 0
          ? state.discardPile[state.discardPile.length - 1]
          : null,
      playArea: state.playArea,
      anchorProtectedCount:
        activeSeat.trait === "safe_harbor"
          ? protectedPlayIndices.length
          : anchorIdx > 0
            ? anchorIdx
            : 0,
      protectedPlayIndices,
      hasKeyAndChestInPlay: hasKey && hasChest,
      forcedDrawsRemaining: state.forcedDrawsRemaining,
      hookPicksRemaining: state.hookPicksRemaining,
      canBank:
        state.step === "DrawOrBankStep" &&
        state.playArea.length > 0 &&
        state.forcedDrawsRemaining === 0,
      oraclePeekedCard: isActiveViewer
        ? (state.oraclePeekedCards[0] ?? state.oraclePeekedCard)
        : null,
      oraclePeekedCards: isActiveViewer ? state.oraclePeekedCards : [],
      mapChoices: isActiveViewer ? state.mapChoices : [],
      validSwordTargets:
        isActiveViewer && state.step === "SwordTargetStep"
          ? getValidSwordTargets(state, activeSeat)
          : [],
      lastAnim: state.lastAnim,
      recentAnims: state.recentAnims ?? [],
      recentLogVi: state.recentLogVi ?? [],
      winnerSeatNos: state.winnerSeatNos,
      winReasonVi: state.winReasonVi,
      phaseDeadlineMs: state.phaseDeadlineMs,
      config: state.config,
    };
  },

  resolveChannels({ viewerSeatNo }): ChannelPermission[] {
    return [
      {
        channelId: "table",
        label: "Bàn Hải Tặc",
        canRead: true,
        canWrite: viewerSeatNo !== null,
      },
    ];
  },

  isMatchOver(state: DmdMatchState): boolean {
    return state.step === "Finished";
  },

  getWinningFaction(state: DmdMatchState): string | null {
    if (state.step !== "Finished" || state.winnerSeatNos.length === 0) {
      return null;
    }
    return state.winnerSeatNos
      .map((no) => state.seats.find((s) => s.seatNo === no)?.displayName ?? `#${no}`)
      .join(", ");
  },
};
