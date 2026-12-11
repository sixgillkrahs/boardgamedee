export type CeramicColor = "red" | "blue" | "green" | "white";
export type SlotCeramic = CeramicColor | "ancient";

export type WorkshopId = "A" | "B" | "C" | "D" | "E";
export type AuxWorkshopId = "B" | "C" | "D" | "E";
export type AuxSlotPosition = "TL" | "BL" | "TR" | "BR";
export type GateId = "TL-A" | "BL-A" | "A-TR" | "A-BR" | "TL-BL" | "TR-BR";

export type WorkshopSpaceAction = CeramicColor | "breakthrough" | "manager" | "develop";

export type ConstructionSlotBonus = "develop" | "manager" | "breakthrough";

export type ExecutiveSpaceAction =
  | "manager"
  | "rep_up"
  | "breakthrough"
  | "swap_workers"
  | "develop"
  | "move_or_recall_worker";

export type ManagerRole =
  | "tourism"
  | "art_admin"
  | "supplies"
  | "project"
  | "hr"
  | "construction"
  | "reporter_workers"
  | "reporter_reputation"
  | "reporter_managers"
  | "history";

export type PlayerColorId = "teal" | "silver" | "pink" | "orange";

export const ACTION_LABEL_VI: Record<
  | SlotCeramic
  | "breakthrough"
  | "manager"
  | "develop"
  | "rep_up"
  | "swap_workers"
  | "move_or_recall_worker",
  string
> = {
  red: "Gốm Đỏ",
  blue: "Gốm Lam",
  green: "Gốm Lục",
  white: "Gốm Trắng",
  ancient: "Gốm Cổ",
  breakthrough: "Đột Phá",
  manager: "Rút Thẻ Quản Lý",
  develop: "Khu Vực Phát Triển",
  rep_up: "+1 Danh Tiếng",
  swap_workers: "Hoán Đổi Nhân Công",
  move_or_recall_worker: "Điều Chuyển / Thu Hồi",
};

export interface PlayerColorMeta {
  id: PlayerColorId;
  nameVi: string;
  fill: string;
  stroke: string;
  light: string;
}

export const PHUC_DUNG_PLAYER_COLORS: PlayerColorMeta[] = [
  { id: "teal", nameVi: "Xanh ngọc", fill: "#14b8a6", stroke: "#99f6e4", light: "#5eead4" },
  { id: "silver", nameVi: "Trắng xám", fill: "#cbd5e1", stroke: "#f8fafc", light: "#e2e8f0" },
  { id: "pink", nameVi: "Hồng sen", fill: "#ec4899", stroke: "#fbcfe8", light: "#f472b6" },
  { id: "orange", nameVi: "Cam vàng", fill: "#f97316", stroke: "#fed7aa", light: "#fb923c" },
];

export const PHUC_DUNG_SPRITE_MANIFEST = {
  cover: "/covers/phuc-dung-cover.webp?v=2",
  boardAdmin: "/sprites/phuc-dung/board-admin.webp",
  boardMain: "/sprites/phuc-dung/board-main.webp",
  boardAux: {
    B: "/sprites/phuc-dung/board-aux-b.webp",
    C: "/sprites/phuc-dung/board-aux-c.webp",
    D: "/sprites/phuc-dung/board-aux-d.webp",
    E: "/sprites/phuc-dung/board-aux-e.webp",
  } satisfies Record<AuxWorkshopId, string>,
  playerMat: "/sprites/phuc-dung/player-mat.webp",
  firstPlayer: "/sprites/phuc-dung/first-player.webp",
  scorepad: "/sprites/phuc-dung/scorepad.webp",
  eventsSheet: {
    url: "/sprites/phuc-dung/events-sheet.webp",
    cols: 3,
    rows: 2,
    cellW: 480,
    cellH: 400,
  },
  constructionFront: {
    url: "/sprites/phuc-dung/construction-front.webp",
    cols: 6,
    rows: 4,
    cellW: 280,
    cellH: 336,
  },
  constructionBack: {
    url: "/sprites/phuc-dung/construction-back.webp",
    cols: 6,
    rows: 4,
    cellW: 280,
    cellH: 336,
  },
  managerFront: {
    url: "/sprites/phuc-dung/manager-front.webp",
    cols: 6,
    rows: 5,
    cellW: 240,
    cellH: 336,
  },
  managerBack: "/sprites/phuc-dung/manager-back.webp",
} as const;

export interface WorkshopEdgeDots {
  top: 1 | 2;
  right: 1 | 2;
  bottom: 1 | 2;
  left: 1 | 2;
}

export interface WorkshopDefinition {
  id: WorkshopId;
  nameVi: string;
  isMain: boolean;
  spaces: readonly WorkshopSpaceAction[];
  startTokenIndex: number;
  edgeDots?: WorkshopEdgeDots;
}

export const PHUC_DUNG_WORKSHOPS: Record<WorkshopId, WorkshopDefinition> = {
  A: {
    id: "A",
    nameVi: "Xưởng Gốm Chính (A)",
    isMain: true,
    startTokenIndex: 8,
    spaces: [
      "blue",
      "green",
      "breakthrough",
      "blue",
      "white",
      "breakthrough",
      "red",
      "white",
      "breakthrough",
      "red",
      "green",
      "breakthrough",
    ],
  },
  B: {
    id: "B",
    nameVi: "Xưởng Gốm Phụ (B)",
    isMain: false,
    startTokenIndex: 6,
    spaces: [
      "red",
      "manager",
      "blue",
      "green",
      "develop",
      "blue",
      "breakthrough",
      "white",
    ],
    edgeDots: { top: 1, right: 2, bottom: 1, left: 2 },
  },
  C: {
    id: "C",
    nameVi: "Xưởng Gốm Phụ (C)",
    isMain: false,
    startTokenIndex: 6,
    spaces: [
      "white",
      "red",
      "manager",
      "green",
      "blue",
      "white",
      "manager",
      "blue",
    ],
    edgeDots: { top: 2, right: 1, bottom: 1, left: 2 },
  },
  D: {
    id: "D",
    nameVi: "Xưởng Gốm Phụ (D)",
    isMain: false,
    startTokenIndex: 6,
    spaces: [
      "blue",
      "white",
      "develop",
      "red",
      "green",
      "blue",
      "develop",
      "green",
    ],
    edgeDots: { top: 2, right: 1, bottom: 2, left: 1 },
  },
  E: {
    id: "E",
    nameVi: "Xưởng Gốm Phụ (E)",
    isMain: false,
    startTokenIndex: 6,
    spaces: [
      "green",
      "white",
      "red",
      "white",
      "red",
      "green",
      "breakthrough",
      "red",
    ],
    edgeDots: { top: 1, right: 1, bottom: 2, left: 2 },
  },
};

export const MAIN_WORKSHOP_GATE_DOTS: Record<
  "leftTop" | "leftBottom" | "rightTop" | "rightBottom" | "bottom",
  1 | 2
> = {
  leftTop: 2,
  leftBottom: 2,
  rightTop: 2,
  rightBottom: 2,
  bottom: 2,
};

export function getRotatedAuxEdgeDots(
  workshopId: AuxWorkshopId,
  rotation: 0 | 1 | 2 | 3
): WorkshopEdgeDots {
  const base = PHUC_DUNG_WORKSHOPS[workshopId].edgeDots!;
  const ring: Array<1 | 2> = [base.top, base.right, base.bottom, base.left];
  const shift = (4 - rotation) % 4;
  return {
    top: ring[shift % 4],
    right: ring[(shift + 1) % 4],
    bottom: ring[(shift + 2) % 4],
    left: ring[(shift + 3) % 4],
  };
}

export function getAuxStartTokenIndex(
  workshopId: AuxWorkshopId,
  rotation: 0 | 1 | 2 | 3
): number {
  const baseStart = PHUC_DUNG_WORKSHOPS[workshopId].startTokenIndex;
  return (baseStart - rotation * 2 + 8) % 8;
}

export interface GateSideRef {
  workshopId: WorkshopId;
  dots: 1 | 2;
}

export interface WorkshopSlotPlacement {
  workshopId: AuxWorkshopId;
  rotation: 0 | 1 | 2 | 3;
}

export type WorkshopLayoutMap = Record<AuxSlotPosition, WorkshopSlotPlacement>;

export const STANDARD_WORKSHOP_LAYOUT: WorkshopLayoutMap = {
  TL: { workshopId: "B", rotation: 0 },
  BL: { workshopId: "C", rotation: 0 },
  TR: { workshopId: "D", rotation: 0 },
  BR: { workshopId: "E", rotation: 0 },
};

export interface GateDefinition {
  id: GateId;
  labelVi: string;
  sides: [GateSideRef, GateSideRef];
}

export function buildGatesFromLayout(layout: WorkshopLayoutMap): GateDefinition[] {
  const tlDots = getRotatedAuxEdgeDots(layout.TL.workshopId, layout.TL.rotation);
  const blDots = getRotatedAuxEdgeDots(layout.BL.workshopId, layout.BL.rotation);
  const trDots = getRotatedAuxEdgeDots(layout.TR.workshopId, layout.TR.rotation);
  const brDots = getRotatedAuxEdgeDots(layout.BR.workshopId, layout.BR.rotation);

  return [
    {
      id: "TL-A",
      labelVi: `Cổng ${layout.TL.workshopId}–A`,
      sides: [
        { workshopId: layout.TL.workshopId, dots: tlDots.right },
        { workshopId: "A", dots: MAIN_WORKSHOP_GATE_DOTS.leftTop },
      ],
    },
    {
      id: "BL-A",
      labelVi: `Cổng ${layout.BL.workshopId}–A`,
      sides: [
        { workshopId: layout.BL.workshopId, dots: blDots.right },
        { workshopId: "A", dots: MAIN_WORKSHOP_GATE_DOTS.leftBottom },
      ],
    },
    {
      id: "A-TR",
      labelVi: `Cổng A–${layout.TR.workshopId}`,
      sides: [
        { workshopId: "A", dots: MAIN_WORKSHOP_GATE_DOTS.rightTop },
        { workshopId: layout.TR.workshopId, dots: trDots.left },
      ],
    },
    {
      id: "A-BR",
      labelVi: `Cổng A–${layout.BR.workshopId}`,
      sides: [
        { workshopId: "A", dots: MAIN_WORKSHOP_GATE_DOTS.rightBottom },
        { workshopId: layout.BR.workshopId, dots: brDots.left },
      ],
    },
    {
      id: "TL-BL",
      labelVi: `Cổng ${layout.TL.workshopId}–${layout.BL.workshopId}`,
      sides: [
        { workshopId: layout.TL.workshopId, dots: tlDots.bottom },
        { workshopId: layout.BL.workshopId, dots: blDots.top },
      ],
    },
    {
      id: "TR-BR",
      labelVi: `Cổng ${layout.TR.workshopId}–${layout.BR.workshopId}`,
      sides: [
        { workshopId: layout.TR.workshopId, dots: trDots.bottom },
        { workshopId: layout.BR.workshopId, dots: brDots.top },
      ],
    },
  ];
}

export interface ConstructionSlot {
  ceramic: SlotCeramic;
  bonus: ConstructionSlotBonus | null;
}

export interface ConstructionTileDefinition {
  id: number;
  index: number;
  code: string;
  ap: 7 | 9 | 11 | 13;
  /** Ordered bottom -> top (index 0 = starting R1, last = final red completion slot) */
  slots: readonly ConstructionSlot[];
}

function slot(
  ceramic: SlotCeramic,
  bonus: ConstructionSlotBonus | null = null
): ConstructionSlot {
  return { ceramic, bonus };
}

export const PHUC_DUNG_CONSTRUCTION_TILES: readonly ConstructionTileDefinition[] = [
  {
    id: 1,
    index: 0,
    code: "PD-01",
    ap: 13,
    slots: [
      slot("red", "manager"),
      slot("blue"),
      slot("white"),
      slot("ancient", "manager"),
      slot("white", "develop"),
      slot("white"),
    ],
  },
  {
    id: 2,
    index: 1,
    code: "PD-02",
    ap: 11,
    slots: [
      slot("green", "breakthrough"),
      slot("green"),
      slot("blue", "manager"),
      slot("blue"),
      slot("ancient", "develop"),
      slot("white"),
    ],
  },
  {
    id: 3,
    index: 2,
    code: "PD-03",
    ap: 13,
    slots: [
      slot("red", "breakthrough"),
      slot("red", "develop"),
      slot("red"),
      slot("green", "breakthrough"),
      slot("green"),
      slot("blue"),
    ],
  },
  {
    id: 4,
    index: 3,
    code: "PD-04",
    ap: 9,
    slots: [
      slot("red", "develop"),
      slot("red"),
      slot("green"),
      slot("green", "develop"),
      slot("blue"),
    ],
  },
  {
    id: 5,
    index: 4,
    code: "PD-05",
    ap: 9,
    slots: [
      slot("green", "manager"),
      slot("green", "develop"),
      slot("blue"),
      slot("blue"),
      slot("white"),
    ],
  },
  {
    id: 6,
    index: 5,
    code: "PD-06",
    ap: 9,
    slots: [
      slot("blue", "manager"),
      slot("blue", "develop"),
      slot("white"),
      slot("white"),
      slot("red"),
    ],
  },
  {
    id: 7,
    index: 6,
    code: "PD-07",
    ap: 9,
    slots: [
      slot("white", "breakthrough"),
      slot("white"),
      slot("red", "develop"),
      slot("red"),
      slot("green"),
    ],
  },
  {
    id: 8,
    index: 7,
    code: "PD-08",
    ap: 9,
    slots: [
      slot("red", "breakthrough"),
      slot("green"),
      slot("blue", "develop"),
      slot("white", "manager"),
      // Top slot is dark-grey square; aligned as Ancient Ceramic (10th ancient slot)
      slot("ancient"),
    ],
  },
  {
    id: 9,
    index: 8,
    code: "PD-09",
    ap: 11,
    slots: [
      slot("green", "breakthrough"),
      slot("green", "develop"),
      slot("green"),
      slot("blue"),
      slot("white"),
    ],
  },
  {
    id: 10,
    index: 9,
    code: "PD-10",
    ap: 11,
    slots: [
      slot("blue", "develop"),
      slot("blue"),
      slot("blue", "develop"),
      slot("white"),
      slot("red"),
    ],
  },
  {
    id: 11,
    index: 10,
    code: "PD-11",
    ap: 11,
    slots: [
      slot("white", "manager"),
      slot("white"),
      slot("white"),
      slot("red", "develop"),
      slot("green"),
    ],
  },
  {
    id: 12,
    index: 11,
    code: "PD-12",
    ap: 11,
    slots: [
      slot("red", "breakthrough"),
      slot("red"),
      slot("red"),
      slot("green", "develop"),
      slot("blue"),
    ],
  },
  {
    id: 13,
    index: 12,
    code: "PD-13",
    ap: 7,
    slots: [
      slot("red", "develop"),
      slot("red"),
      slot("green", "manager"),
      slot("blue"),
    ],
  },
  {
    id: 14,
    index: 13,
    code: "PD-14",
    ap: 7,
    slots: [
      slot("green", "breakthrough"),
      slot("green", "develop"),
      slot("blue"),
      slot("white"),
    ],
  },
  {
    id: 15,
    index: 14,
    code: "PD-15",
    ap: 7,
    slots: [
      slot("green", "breakthrough"),
      slot("blue"),
      slot("white", "develop"),
      slot("ancient"),
    ],
  },
  {
    id: 16,
    index: 15,
    code: "PD-16",
    ap: 7,
    slots: [
      slot("red", "develop"),
      slot("green", "manager"),
      slot("blue"),
      slot("ancient"),
    ],
  },
  {
    id: 17,
    index: 16,
    code: "PD-17",
    ap: 7,
    slots: [
      slot("white", "manager"),
      slot("white"),
      slot("red", "develop"),
      slot("green"),
    ],
  },
  {
    id: 18,
    index: 17,
    code: "PD-18",
    ap: 7,
    slots: [
      slot("blue", "develop"),
      slot("blue", "breakthrough"),
      slot("white"),
      slot("red"),
    ],
  },
  {
    id: 19,
    index: 18,
    code: "PD-19",
    ap: 9,
    slots: [
      slot("white", "develop"),
      slot("red", "manager"),
      slot("ancient", "develop"),
      slot("ancient"),
    ],
  },
  {
    id: 20,
    index: 19,
    code: "PD-20",
    ap: 7,
    slots: [slot("green"), slot("green", "develop"), slot("green")],
  },
  {
    id: 21,
    index: 20,
    code: "PD-21",
    ap: 7,
    slots: [slot("blue"), slot("blue", "develop"), slot("blue")],
  },
  {
    id: 22,
    index: 21,
    code: "PD-22",
    ap: 7,
    slots: [slot("red"), slot("red", "develop"), slot("red")],
  },
  {
    id: 23,
    index: 22,
    code: "PD-23",
    ap: 7,
    slots: [slot("white"), slot("white", "develop"), slot("white")],
  },
  {
    id: 24,
    index: 23,
    code: "PD-24",
    ap: 9,
    slots: [
      slot("ancient", "manager"),
      slot("ancient", "develop"),
      slot("ancient"),
    ],
  },
];

export interface ManagerCardDefinition {
  id: number;
  index: number;
  role: ManagerRole;
  titleVi: string;
  titleEn: string;
  isRedEndgame: boolean;
  abilitySummaryVi: string;
}

const MANAGER_ROLE_SPECS: Array<{
  range: [number, number];
  role: ManagerRole;
  titleVi: string;
  titleEn: string;
  isRedEndgame: boolean;
  abilitySummaryVi: string;
}> = [
  {
    range: [1, 3],
    role: "tourism",
    titleVi: "Quản lí Du lịch",
    titleEn: "Tourism Manager",
    isRedEndgame: false,
    abilitySummaryVi: "Tăng +2 bậc trên Thanh Danh Tiếng (hoặc +1 Di chuyển & Hành động).",
  },
  {
    range: [4, 6],
    role: "art_admin",
    titleVi: "Giám sát Mỹ thuật",
    titleEn: "Art Administrator",
    isRedEndgame: false,
    abilitySummaryVi: "Tiến +1 bậc trên Khu Vực Phát Triển (hoặc +1 Di chuyển & Hành động).",
  },
  {
    range: [7, 9],
    role: "supplies",
    titleVi: "Quản lí Nhà cung cấp",
    titleEn: "Supplies Manager",
    isRedEndgame: false,
    abilitySummaryVi: "Dịch chuyển tự do tối đa 2 Token Sản Xuất tiến/lùi 1 ô không kích hoạt (hoặc +1 Di chuyển & Hành động).",
  },
  {
    range: [10, 12],
    role: "project",
    titleVi: "Quản lí Dự án",
    titleEn: "Project Manager",
    isRedEndgame: false,
    abilitySummaryVi: "Điều chuyển 1 Nhân công đang đứng sang vị trí khác hoặc thu về tay (hoặc +1 Di chuyển & Hành động).",
  },
  {
    range: [13, 15],
    role: "hr",
    titleVi: "Quản lí Nhân sự",
    titleEn: "HR Managers",
    isRedEndgame: false,
    abilitySummaryVi: "Hoán đổi vị trí 2 Nhân công trên bàn hoặc đổi với khu Hợp Tác Thi Công (hoặc +1 Di chuyển & Hành động).",
  },
  {
    range: [16, 18],
    role: "construction",
    titleVi: "Quản lí Công trình",
    titleEn: "Construction Manager",
    isRedEndgame: false,
    abilitySummaryVi: "Tăng +1 bậc trên Thanh Danh Tiếng (hoặc +1 Di chuyển & Hành động).",
  },
  {
    range: [19, 21],
    role: "reporter_workers",
    titleVi: "Phóng viên Dự án (Nhân lực)",
    titleEn: "Project Reporter",
    isRedEndgame: true,
    abilitySummaryVi: "Giữ đến cuối trận để ghi 1 AP mỗi Nhân công & Nghệ nhân (hoặc bỏ bài để +1 Di chuyển & Hành động).",
  },
  {
    range: [22, 24],
    role: "reporter_reputation",
    titleVi: "Phóng viên Dự án (Danh tiếng)",
    titleEn: "Project Reporter",
    isRedEndgame: true,
    abilitySummaryVi: "Giữ đến cuối trận để ghi AP theo bậc Thanh Danh Tiếng (*) (hoặc bỏ bài để +1 Di chuyển & Hành động).",
  },
  {
    range: [25, 27],
    role: "reporter_managers",
    titleVi: "Phóng viên Dự án (Quản lý)",
    titleEn: "Project Reporter",
    isRedEndgame: true,
    abilitySummaryVi: "Giữ đến cuối trận để ghi 1 AP mỗi Thẻ Quản Lý trên tay (hoặc bỏ bài để +1 Di chuyển & Hành động).",
  },
  {
    range: [28, 30],
    role: "history",
    titleVi: "Quản lí Sử liệu",
    titleEn: "History Moderator",
    isRedEndgame: false,
    abilitySummaryVi: "Thực hiện 1 hành động Đột Phá bỏ qua màu gốm (hoặc +1 Di chuyển & Hành động).",
  },
];

export const PHUC_DUNG_MANAGER_CARDS: readonly ManagerCardDefinition[] = Array.from(
  { length: 30 },
  (_, idx) => {
    const id = idx + 1;
    const spec = MANAGER_ROLE_SPECS.find(
      (s) => id >= s.range[0] && id <= s.range[1]
    )!;
    return {
      id,
      index: idx,
      role: spec.role,
      titleVi: spec.titleVi,
      titleEn: spec.titleEn,
      isRedEndgame: spec.isRedEndgame,
      abilitySummaryVi: spec.abilitySummaryVi,
    };
  }
);

export type EventEffectCode =
  | "tech_upgrade_token"
  | "tech_extra_step_or_dev"
  | "covid_no_artisans"
  | "storm_rep_penalty"
  | "accelerate_draw_managers"
  | "inauguration_rep_boost";

export interface EventCardDefinition {
  id: number;
  index: number;
  round: 1 | 2 | 3;
  era: "2019-2020" | "2021-2022" | "2023-2024";
  titleVi: string;
  titleEn: string;
  movesPerTurn: 2 | 3;
  managerLimit: 0 | 1 | 2;
  effectCode: EventEffectCode;
  effectVi: string;
}

export const PHUC_DUNG_EVENTS: readonly EventCardDefinition[] = [
  {
    id: 1,
    index: 0,
    round: 1,
    era: "2019-2020",
    titleVi: "Hỗ trợ ứng dụng công nghệ mới",
    titleEn: "Support new tech in restoring process",
    movesPerTurn: 2,
    managerLimit: 1,
    effectCode: "tech_upgrade_token",
    effectVi: "Mỗi người nhận 1 Token Nâng Cấp mở khóa ngay đầu vòng 1; 2 bước / tối đa 1 Thẻ Quản Lý.",
  },
  {
    id: 2,
    index: 1,
    round: 1,
    era: "2019-2020",
    titleVi: "Ứng dụng công nghệ quét 3D",
    titleEn: "3D Laser Scanning Support",
    movesPerTurn: 2,
    managerLimit: 1,
    effectCode: "tech_extra_step_or_dev",
    effectVi: "Mỗi người tiến +1 bậc Khu Vực Phát Triển đầu vòng 1; 2 bước / tối đa 1 Thẻ Quản Lý.",
  },
  {
    id: 3,
    index: 2,
    round: 2,
    era: "2021-2022",
    titleVi: "Đại dịch bùng phát gây khó khăn",
    titleEn: "Pandemic outbreak",
    movesPerTurn: 3,
    managerLimit: 0,
    effectCode: "covid_no_artisans",
    effectVi: "Khó khăn nhân sự: không nhận Nghệ Nhân ở cuối vòng 2; 3 bước / 0 Thẻ Quản Lý.",
  },
  {
    id: 4,
    index: 3,
    round: 2,
    era: "2021-2022",
    titleVi: "Khó khăn quản lí vì bão lũ lớn",
    titleEn: "Hard weathers lead to inefficiency",
    movesPerTurn: 2,
    managerLimit: 1,
    effectCode: "storm_rep_penalty",
    effectVi: "Mọi người giảm 1 Danh tiếng đầu vòng 2; mỗi lần dùng Thẻ Quản Lý tốn 1 Danh tiếng (nếu đủ).",
  },
  {
    id: 5,
    index: 4,
    round: 3,
    era: "2023-2024",
    titleVi: "Đẩy mạnh quản lí và hoàn thiện",
    titleEn: "Accelerate project completion",
    movesPerTurn: 2,
    managerLimit: 2,
    effectCode: "accelerate_draw_managers",
    effectVi: "Mỗi người rút thêm 2 Thẻ Quản Lý đầu vòng 3; 2 bước / tối đa 2 Thẻ Quản Lý.",
  },
  {
    id: 6,
    index: 5,
    round: 3,
    era: "2023-2024",
    titleVi: "Khánh thành và mở cửa du lịch",
    titleEn: "Grand opening for tourism",
    movesPerTurn: 3,
    managerLimit: 1,
    effectCode: "inauguration_rep_boost",
    effectVi: "Mỗi người tăng +2 Danh tiếng đầu vòng 3; 3 bước / tối đa 1 Thẻ Quản Lý.",
  },
];

export type DevelopmentRewardType =
  | "manager"
  | "manager_2"
  | "rep_up"
  | "breakthrough"
  | "swap_workers"
  | "move_or_recall_worker";

export interface DevelopmentRowDefinition {
  row: number;
  unlocksWorker: boolean;
  choices: readonly DevelopmentRewardType[];
}

/** Rows 1..9 above the red starting strip (row 0); row 9 is the Summit awarding 7/4/2/1 AP */
export const PHUC_DUNG_DEVELOPMENT_ROWS: readonly DevelopmentRowDefinition[] = [
  { row: 1, unlocksWorker: false, choices: ["manager", "rep_up"] },
  { row: 2, unlocksWorker: false, choices: ["manager", "breakthrough"] },
  { row: 3, unlocksWorker: true, choices: ["rep_up", "breakthrough"] },
  { row: 4, unlocksWorker: false, choices: ["breakthrough", "manager_2"] },
  { row: 5, unlocksWorker: false, choices: ["swap_workers", "move_or_recall_worker"] },
  { row: 6, unlocksWorker: false, choices: ["rep_up"] },
  {
    row: 7,
    unlocksWorker: true,
    choices: ["manager", "breakthrough", "swap_workers", "move_or_recall_worker"],
  },
  {
    row: 8,
    unlocksWorker: false,
    choices: ["manager_2", "breakthrough", "swap_workers", "move_or_recall_worker"],
  },
  { row: 9, unlocksWorker: false, choices: [] },
];

export const PHUC_DUNG_SUMMIT_AP: readonly number[] = [7, 4, 2, 1];

export const PHUC_DUNG_REPUTATION_TRACK: readonly number[] = [0, 0, 0, 1, 2, 3, 3, 4, 4];
export const PHUC_DUNG_REPUTATION_START_INDICES: readonly number[] = [2, 3, 4, 5];

/** 8 spaces clockwise around Executive Department starting top-left */
export const PHUC_DUNG_EXECUTIVE_SPACES: readonly ExecutiveSpaceAction[] = [
  "manager",
  "rep_up",
  "breakthrough",
  "swap_workers",
  "manager",
  "develop",
  "breakthrough",
  "move_or_recall_worker",
];
export const PHUC_DUNG_EXECUTIVE_START_INDEX = 7;

export type AchievementColumnId = "A" | "B" | "C" | "D" | "E";

export interface AchievementColumnMeta {
  id: AchievementColumnId;
  nameVi: string;
  baseValueLabel: string;
  formulaVi: string;
}

export const PHUC_DUNG_ACHIEVEMENT_COLUMNS: readonly AchievementColumnMeta[] = [
  {
    id: "A",
    nameVi: "Cột A • Nhân công & Nghệ nhân",
    baseValueLabel: "×1",
    formulaVi: "1 AP × số Token Nâng Cấp × tổng Nhân công & Nghệ nhân đã thu về bảng cá nhân",
  },
  {
    id: "B",
    nameVi: "Cột B • Công trình 9+ AP",
    baseValueLabel: "×2",
    formulaVi: "2 AP × số Token Nâng Cấp × số Thẻ Công Trình hoàn thành có 9+ AP",
  },
  {
    id: "C",
    nameVi: "Cột C • Bậc Danh Tiếng",
    baseValueLabel: "×*",
    formulaVi: "Hệ số (*) trên Thanh Danh Tiếng × số Token Nâng Cấp",
  },
  {
    id: "D",
    nameVi: "Cột D • Cặp Công trình 7 AP",
    baseValueLabel: "×3",
    formulaVi: "3 AP × số Token Nâng Cấp × số cặp 2 Thẻ Công Trình 7 AP hoàn thành",
  },
  {
    id: "E",
    nameVi: "Cột E • Thẻ Quản Lý trên tay",
    baseValueLabel: "×1",
    formulaVi: "1 AP × số Token Nâng Cấp × số Thẻ Quản Lý còn trên tay cuối trận",
  },
];
