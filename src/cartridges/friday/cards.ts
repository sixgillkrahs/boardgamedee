import type {
  FridayAbilityId,
  FridayAgingEffect,
  FridayDifficulty,
  FridayFightingCard,
  FridayHazardCard,
  FridayPhase,
  FridayPirateCard,
  FridayTier,
} from "./types";

export const FRIDAY_DIFFICULTY_META: Record<
  FridayDifficulty,
  {
    level: FridayDifficulty;
    nameVi: string;
    startLife: number;
    maxLife: number;
    initialAgingInDeck: number;
    includeVeryStupid: boolean;
    descVi: string;
  }
> = {
  1: {
    level: 1,
    nameVi: "Cấp 1: Dễ (Tân thủ)",
    startLife: 20,
    maxLife: 22,
    initialAgingInDeck: 0,
    includeVeryStupid: false,
    descVi: "20 Máu (tối đa 22), không trộn Lão Hóa sớm, bỏ lá Lú Lẫn (-3).",
  },
  2: {
    level: 2,
    nameVi: "Cấp 2: Tiêu chuẩn",
    startLife: 20,
    maxLife: 22,
    initialAgingInDeck: 1,
    includeVeryStupid: false,
    descVi: "20 Máu (tối đa 22), trộn sẵn 1 lá Lão Hóa vào bộ bài, bỏ lá Lú Lẫn (-3).",
  },
  3: {
    level: 3,
    nameVi: "Cấp 3: Thử thách",
    startLife: 20,
    maxLife: 22,
    initialAgingInDeck: 1,
    includeVeryStupid: true,
    descVi: "20 Máu (tối đa 22), trộn sẵn 1 lá Lão Hóa, giữ đủ cả lá Lú Lẫn (-3).",
  },
  4: {
    level: 4,
    nameVi: "Cấp 4: Địa ngục (Chuẩn gốc)",
    startLife: 18,
    maxLife: 20,
    initialAgingInDeck: 1,
    includeVeryStupid: true,
    descVi: "Chỉ 18 Máu (tối đa 20), trộn sẵn 1 lá Lão Hóa và đủ toàn bộ bài Lão Hóa.",
  },
};

export const FRIDAY_PHASE_META: Record<
  FridayPhase,
  {
    nameVi: string;
    shortVi: string;
    accentColor: string;
    badgeBg: string;
    badgeText: string;
  }
> = {
  green: {
    nameVi: "Giai đoạn 1: Rừng Xanh",
    shortVi: "Xanh",
    accentColor: "#22c55e",
    badgeBg: "#dcfce7",
    badgeText: "#166534",
  },
  yellow: {
    nameVi: "Giai đoạn 2: Hoàng Hôn",
    shortVi: "Vàng",
    accentColor: "#eab308",
    badgeBg: "#fef9c3",
    badgeText: "#854d0e",
  },
  red: {
    nameVi: "Giai đoạn 3: Núi Lửa",
    shortVi: "Đỏ",
    accentColor: "#ef4444",
    badgeBg: "#fee2e2",
    badgeText: "#991b1b",
  },
  pirates: {
    nameVi: "Chung kết: Hải Tặc",
    shortVi: "Hải Tặc",
    accentColor: "#38bdf8",
    badgeBg: "#e0f2fe",
    badgeText: "#0c4a6e",
  },
};

export const FRIDAY_ABILITY_META: Record<
  FridayAbilityId,
  {
    nameVi: string;
    shortVi: string;
    descVi: string;
    needsTarget: boolean;
  }
> = {
  none: {
    nameVi: "Không có",
    shortVi: "",
    descVi: "Chỉ đóng góp điểm chiến đấu.",
    needsTarget: false,
  },
  life_plus_1: {
    nameVi: "+1 Máu",
    shortVi: "+1 HP",
    descVi: "Hồi ngay 1 điểm sinh lực (không vượt mức tối đa).",
    needsTarget: false,
  },
  life_plus_2: {
    nameVi: "+2 Máu",
    shortVi: "+2 HP",
    descVi: "Hồi ngay 2 điểm sinh lực (không vượt mức tối đa).",
    needsTarget: false,
  },
  card_plus_1: {
    nameVi: "+1 Lá",
    shortVi: "+1 Lá",
    descVi: "Rút thêm 1 lá bài chiến đấu miễn phí trong trận này.",
    needsTarget: false,
  },
  card_plus_2: {
    nameVi: "+2 Lá",
    shortVi: "+2 Lá",
    descVi: "Rút thêm 2 lá bài chiến đấu miễn phí trong trận này.",
    needsTarget: false,
  },
  destroy: {
    nameVi: "Hủy 1 lá",
    shortVi: "Hủy 1",
    descVi: "Loại bỏ vĩnh viễn 1 lá đang mở trên bàn (không mất máu).",
    needsTarget: true,
  },
  double: {
    nameVi: "Nhân đôi",
    shortVi: "x2",
    descVi: "Nhân đôi sức mạnh chiến đấu của 1 lá đang mở trên bàn.",
    needsTarget: true,
  },
  copy: {
    nameVi: "Sao chép",
    shortVi: "Chép",
    descVi: "Sao chép và kích hoạt kỹ năng của 1 lá khác đang mở (trừ Sao chép).",
    needsTarget: true,
  },
  exchange_1: {
    nameVi: "Đổi 1 lá",
    shortVi: "Đổi 1",
    descVi: "Bỏ 1 lá đang mở xuống chồng bỏ và rút ngay 1 lá thay thế miễn phí.",
    needsTarget: true,
  },
  exchange_2: {
    nameVi: "Đổi 2 lá",
    shortVi: "Đổi 2",
    descVi: "Đổi tối đa 2 lá đang mở lấy lá mới miễn phí từ chồng rút.",
    needsTarget: true,
  },
  below_pile: {
    nameVi: "Xuống đáy",
    shortVi: "Đáy",
    descVi: "Đặt 1 lá đang mở xuống dưới cùng chồng rút Robinson.",
    needsTarget: true,
  },
  sort_3: {
    nameVi: "Soi 3 lá",
    shortVi: "Soi 3",
    descVi: "Xem 3 lá trên cùng chồng rút, có thể bỏ 1 lá và xếp lại thứ tự.",
    needsTarget: false,
  },
  phase_minus_1: {
    nameVi: "Hạ 1 bậc",
    shortVi: "Bậc -1",
    descVi: "Giảm cấp hiểm họa của thử thách hiện tại xuống 1 bậc (Đỏ -> Vàng -> Xanh).",
    needsTarget: false,
  },
};

export const FRIDAY_AGING_META: Record<
  FridayAgingEffect,
  { shortVi: string; descVi: string }
> = {
  none: { shortVi: "", descVi: "Làm giảm tổng điểm chiến đấu." },
  stop: {
    shortVi: "DỪNG",
    descVi: "Ngừng rút các lá miễn phí còn lại ngay lập tức.",
  },
  lose_life_1: {
    shortVi: "-1 HP",
    descVi: "Mất thêm 1 Máu khi kết thúc trận (nếu lá này vẫn còn trên bàn).",
  },
  lose_life_2: {
    shortVi: "-2 HP",
    descVi: "Mất thêm 2 Máu khi kết thúc trận (nếu lá này vẫn còn trên bàn).",
  },
  highest_zero: {
    shortVi: "ĐỈNH = 0",
    descVi: "Lá có sức mạnh cao nhất trên bàn bị tính thành 0 điểm.",
  },
};

export const FRIDAY_TIER_NAME: Record<FridayTier, string> = {
  1: "Bè Ra Xác Tàu",
  2: "Khám Phá Đảo",
  3: "Thám Hiểm Sâu",
  4: "Thú Hoang Dã",
  5: "Bộ Tộc Ăn Thịt Người",
};

interface RobinsonTemplate {
  templateId: string;
  nameVi: string;
  fightValue: number;
  ability: FridayAbilityId;
  count: number;
}

const ROBINSON_TEMPLATES: RobinsonTemplate[] = [
  {
    templateId: "rob_genius",
    nameVi: "Thiên Tài",
    fightValue: 2,
    ability: "none",
    count: 1,
  },
  {
    templateId: "rob_focused",
    nameVi: "Tập Trung",
    fightValue: 1,
    ability: "none",
    count: 3,
  },
  {
    templateId: "rob_eating",
    nameVi: "Ăn Uống",
    fightValue: 0,
    ability: "life_plus_2",
    count: 1,
  },
  {
    templateId: "rob_distracted",
    nameVi: "Mất Tập Trung",
    fightValue: 0,
    ability: "none",
    count: 8,
  },
  {
    templateId: "rob_weak",
    nameVi: "Yếu Ớt",
    fightValue: -1,
    ability: "none",
    count: 5,
  },
];

interface AgingTemplate {
  templateId: string;
  nameVi: string;
  fightValue: number;
  agingEffect: FridayAgingEffect;
  tier: "normal" | "difficult";
  isVeryStupid?: boolean;
  count: number;
}

const AGING_TEMPLATES: AgingTemplate[] = [
  {
    templateId: "age_hungry",
    nameVi: "Đói Bụng",
    fightValue: 0,
    agingEffect: "lose_life_1",
    tier: "normal",
    count: 1,
  },
  {
    templateId: "age_very_tired",
    nameVi: "Kiệt Sức",
    fightValue: 0,
    agingEffect: "stop",
    tier: "normal",
    count: 1,
  },
  {
    templateId: "age_moronic",
    nameVi: "Ngơ Ngẩn",
    fightValue: -1,
    agingEffect: "none",
    tier: "normal",
    count: 2,
  },
  {
    templateId: "age_stupid",
    nameVi: "Ngốc Nghếch",
    fightValue: -2,
    agingEffect: "none",
    tier: "normal",
    count: 2,
  },
  {
    templateId: "age_scared",
    nameVi: "Hoảng Sợ",
    fightValue: 0,
    agingEffect: "highest_zero",
    tier: "normal",
    count: 1,
  },
  {
    templateId: "age_very_stupid",
    nameVi: "Lú Lẫn",
    fightValue: -3,
    agingEffect: "none",
    tier: "normal",
    isVeryStupid: true,
    count: 1,
  },
  {
    templateId: "age_very_hungry",
    nameVi: "Đói Lả",
    fightValue: 0,
    agingEffect: "lose_life_2",
    tier: "difficult",
    count: 1,
  },
  {
    templateId: "age_idiotic",
    nameVi: "Mụ Mị",
    fightValue: -4,
    agingEffect: "none",
    tier: "difficult",
    count: 1,
  },
  {
    templateId: "age_suicidal",
    nameVi: "Tuyệt Vọng",
    fightValue: -5,
    agingEffect: "none",
    tier: "difficult",
    count: 1,
  },
];

interface HazardTemplate {
  templateId: string;
  tier: FridayTier;
  hazardNameVi: string;
  freeCards: number;
  hazardValues: [number, number, number];
  rewardNameVi: string;
  rewardFightValue: number;
  rewardAbility: FridayAbilityId;
  count: number;
}

const HAZARD_TEMPLATES: HazardTemplate[] = [
  // Tier 1: With the raft to the wreck (10 cards: free 1, values [0, 1, 3])
  {
    templateId: "haz_t1_books",
    tier: 1,
    hazardNameVi: "Bè Ra Xác Tàu",
    freeCards: 1,
    hazardValues: [0, 1, 3],
    rewardNameVi: "Sách Hướng Dẫn",
    rewardFightValue: 0,
    rewardAbility: "phase_minus_1",
    count: 1,
  },
  {
    templateId: "haz_t1_deception",
    tier: 1,
    hazardNameVi: "Bè Ra Xác Tàu",
    freeCards: 1,
    hazardValues: [0, 1, 3],
    rewardNameVi: "Lừa Bịp",
    rewardFightValue: 0,
    rewardAbility: "below_pile",
    count: 1,
  },
  {
    templateId: "haz_t1_realization",
    tier: 1,
    hazardNameVi: "Bè Ra Xác Tàu",
    freeCards: 1,
    hazardValues: [0, 1, 3],
    rewardNameVi: "Nhận Thức",
    rewardFightValue: 0,
    rewardAbility: "destroy",
    count: 1,
  },
  {
    templateId: "haz_t1_mimicry",
    tier: 1,
    hazardNameVi: "Bè Ra Xác Tàu",
    freeCards: 1,
    hazardValues: [0, 1, 3],
    rewardNameVi: "Bắt Chước",
    rewardFightValue: 0,
    rewardAbility: "copy",
    count: 1,
  },
  {
    templateId: "haz_t1_food",
    tier: 1,
    hazardNameVi: "Bè Ra Xác Tàu",
    freeCards: 1,
    hazardValues: [0, 1, 3],
    rewardNameVi: "Lương Thực",
    rewardFightValue: 0,
    rewardAbility: "life_plus_1",
    count: 2,
  },
  {
    templateId: "haz_t1_equipment",
    tier: 1,
    hazardNameVi: "Bè Ra Xác Tàu",
    freeCards: 1,
    hazardValues: [0, 1, 3],
    rewardNameVi: "Trang Bị",
    rewardFightValue: 0,
    rewardAbility: "card_plus_2",
    count: 2,
  },
  {
    templateId: "haz_t1_strategy",
    tier: 1,
    hazardNameVi: "Bè Ra Xác Tàu",
    freeCards: 1,
    hazardValues: [0, 1, 3],
    rewardNameVi: "Chiến Lược",
    rewardFightValue: 0,
    rewardAbility: "exchange_2",
    count: 2,
  },

  // Tier 2: Exploring the island (8 cards: free 2, values [1, 3, 6])
  {
    templateId: "haz_t2_mimicry",
    tier: 2,
    hazardNameVi: "Khám Phá Đảo",
    freeCards: 2,
    hazardValues: [1, 3, 6],
    rewardNameVi: "Bắt Chước",
    rewardFightValue: 1,
    rewardAbility: "copy",
    count: 1,
  },
  {
    templateId: "haz_t2_realization",
    tier: 2,
    hazardNameVi: "Khám Phá Đảo",
    freeCards: 2,
    hazardValues: [1, 3, 6],
    rewardNameVi: "Tỉnh Ngộ",
    rewardFightValue: 1,
    rewardAbility: "destroy",
    count: 1,
  },
  {
    templateId: "haz_t2_repeat",
    tier: 2,
    hazardNameVi: "Khám Phá Đảo",
    freeCards: 2,
    hazardValues: [1, 3, 6],
    rewardNameVi: "Lặp Lại",
    rewardFightValue: 1,
    rewardAbility: "double",
    count: 1,
  },
  {
    templateId: "haz_t2_deception",
    tier: 2,
    hazardNameVi: "Khám Phá Đảo",
    freeCards: 2,
    hazardValues: [1, 3, 6],
    rewardNameVi: "Mánh Khóe",
    rewardFightValue: 1,
    rewardAbility: "below_pile",
    count: 1,
  },
  {
    templateId: "haz_t2_food",
    tier: 2,
    hazardNameVi: "Khám Phá Đảo",
    freeCards: 2,
    hazardValues: [1, 3, 6],
    rewardNameVi: "Trái Cây Rừng",
    rewardFightValue: 1,
    rewardAbility: "life_plus_1",
    count: 2,
  },
  {
    templateId: "haz_t2_weapon",
    tier: 2,
    hazardNameVi: "Khám Phá Đảo",
    freeCards: 2,
    hazardValues: [1, 3, 6],
    rewardNameVi: "Vũ Khí",
    rewardFightValue: 2,
    rewardAbility: "none",
    count: 2,
  },

  // Tier 3: Further exploring the island (6 cards: free 3, values [2, 5, 8])
  {
    templateId: "haz_t3_experience",
    tier: 3,
    hazardNameVi: "Thám Hiểm Sâu",
    freeCards: 3,
    hazardValues: [2, 5, 8],
    rewardNameVi: "Kinh Nghiệm",
    rewardFightValue: 2,
    rewardAbility: "card_plus_1",
    count: 1,
  },
  {
    templateId: "haz_t3_realization",
    tier: 3,
    hazardNameVi: "Thám Hiểm Sâu",
    freeCards: 3,
    hazardValues: [2, 5, 8],
    rewardNameVi: "Giác Ngộ",
    rewardFightValue: 2,
    rewardAbility: "destroy",
    count: 1,
  },
  {
    templateId: "haz_t3_vision",
    tier: 3,
    hazardNameVi: "Thám Hiểm Sâu",
    freeCards: 3,
    hazardValues: [2, 5, 8],
    rewardNameVi: "Tầm Nhìn",
    rewardFightValue: 2,
    rewardAbility: "sort_3",
    count: 1,
  },
  {
    templateId: "haz_t3_strategy",
    tier: 3,
    hazardNameVi: "Thám Hiểm Sâu",
    freeCards: 3,
    hazardValues: [2, 5, 8],
    rewardNameVi: "Mưu Lược",
    rewardFightValue: 2,
    rewardAbility: "exchange_1",
    count: 1,
  },
  {
    templateId: "haz_t3_food",
    tier: 3,
    hazardNameVi: "Thám Hiểm Sâu",
    freeCards: 3,
    hazardValues: [2, 5, 8],
    rewardNameVi: "Săn Cá Suối",
    rewardFightValue: 2,
    rewardAbility: "life_plus_1",
    count: 1,
  },
  {
    templateId: "haz_t3_repeat",
    tier: 3,
    hazardNameVi: "Thám Hiểm Sâu",
    freeCards: 3,
    hazardValues: [2, 5, 8],
    rewardNameVi: "Lặp Lại",
    rewardFightValue: 2,
    rewardAbility: "double",
    count: 1,
  },

  // Tier 4: Wild animals (4 cards: free 4, values [4, 7, 11])
  {
    templateId: "haz_t4_experience",
    tier: 4,
    hazardNameVi: "Thú Hoang Dã",
    freeCards: 4,
    hazardValues: [4, 7, 11],
    rewardNameVi: "Bản Năng Sinh Tồn",
    rewardFightValue: 3,
    rewardAbility: "card_plus_1",
    count: 1,
  },
  {
    templateId: "haz_t4_strategy",
    tier: 4,
    hazardNameVi: "Thú Hoang Dã",
    freeCards: 4,
    hazardValues: [4, 7, 11],
    rewardNameVi: "Bẫy Thú",
    rewardFightValue: 3,
    rewardAbility: "exchange_1",
    count: 1,
  },
  {
    templateId: "haz_t4_vision",
    tier: 4,
    hazardNameVi: "Thú Hoang Dã",
    freeCards: 4,
    hazardValues: [4, 7, 11],
    rewardNameVi: "Cảnh Giác",
    rewardFightValue: 3,
    rewardAbility: "sort_3",
    count: 1,
  },
  {
    templateId: "haz_t4_realization",
    tier: 4,
    hazardNameVi: "Thú Hoang Dã",
    freeCards: 4,
    hazardValues: [4, 7, 11],
    rewardNameVi: "Kiên Định",
    rewardFightValue: 3,
    rewardAbility: "destroy",
    count: 1,
  },

  // Tier 5: Cannibals (2 cards: free 5, values [5, 9, 14])
  {
    templateId: "haz_t5_weapon",
    tier: 5,
    hazardNameVi: "Bộ Tộc Ăn Thịt Người",
    freeCards: 5,
    hazardValues: [5, 9, 14],
    rewardNameVi: "Vũ Khí Tối Thượng",
    rewardFightValue: 4,
    rewardAbility: "none",
    count: 2,
  },
];

export const FRIDAY_PIRATES: FridayPirateCard[] = [
  {
    id: "pirate_20",
    nameVi: "Thuyền Trưởng Bão Tố",
    freeCards: 6,
    hazardValue: 20,
    special: "none",
    specialDescVi: "Chiến đấu thuần sức mạnh (6 lá miễn phí).",
  },
  {
    id: "pirate_25",
    nameVi: "Thuyền Trưởng Râu Đen",
    freeCards: 7,
    hazardValue: 25,
    special: "none",
    specialDescVi: "Chiến đấu thuần sức mạnh (7 lá miễn phí).",
  },
  {
    id: "pirate_30",
    nameVi: "Hạm Trưởng Ma Quỷ",
    freeCards: 8,
    hazardValue: 30,
    special: "none",
    specialDescVi: "Chiến đấu thuần sức mạnh (8 lá miễn phí).",
  },
  {
    id: "pirate_35",
    nameVi: "Đô Đốc Hải Tặc",
    freeCards: 9,
    hazardValue: 35,
    special: "none",
    specialDescVi: "Chiến đấu thuần sức mạnh (9 lá miễn phí).",
  },
  {
    id: "pirate_40",
    nameVi: "Vua Hải Tặc",
    freeCards: 10,
    hazardValue: 40,
    special: "none",
    specialDescVi: "Chiến đấu thuần sức mạnh (10 lá miễn phí).",
  },
  {
    id: "pirate_cost_2",
    nameVi: "Băng Cướp Tàn Nhẫn",
    freeCards: 7,
    hazardValue: 16,
    special: "extra_card_cost_2",
    specialDescVi: "Mỗi lá rút thêm ngoài lượt miễn phí tốn 2 Máu.",
  },
  {
    id: "pirate_aging_2",
    nameVi: "Bóng Ma Thời Gian",
    freeCards: 5,
    hazardValue: 0,
    special: "plus_2_per_aging",
    specialDescVi: "+2 độ khó cho mỗi lá Lão Hóa đã vào bộ bài.",
  },
  {
    id: "pirate_half_cards",
    nameVi: "Tàu Chiến Bọc Thép",
    freeCards: 9,
    hazardValue: 22,
    special: "half_cards_count",
    specialDescVi: "Chỉ 1/2 số lá trên bàn được tính (bắt buộc gồm Lão Hóa).",
  },
  {
    id: "pirate_each_plus_1",
    nameVi: "Đoàn Thủy Thủ Hỗn Loạn",
    freeCards: 10,
    hazardValue: 52,
    special: "each_card_plus_1",
    specialDescVi: "Mỗi lá bài chiến đấu trên bàn được cộng +1 sức mạnh.",
  },
  {
    id: "pirate_remaining_hazards",
    nameVi: "Kẻ Săn Tiền Thưởng",
    freeCards: 0,
    hazardValue: 0,
    special: "remaining_hazards",
    specialDescVi: "Chiến đấu cùng lúc với toàn bộ Hiểm Họa còn lại.",
  },
];

export function buildRobinsonStartingDeck(): FridayFightingCard[] {
  const cards: FridayFightingCard[] = [];
  let seq = 1;
  for (const tpl of ROBINSON_TEMPLATES) {
    for (let i = 0; i < tpl.count; i++) {
      cards.push({
        uid: `${tpl.templateId}_${seq++}`,
        templateId: tpl.templateId,
        kind: "robinson",
        nameVi: tpl.nameVi,
        fightValue: tpl.fightValue,
        ability: tpl.ability,
        agingEffect: "none",
        destroyCost: 1,
      });
    }
  }
  return cards;
}

export function buildAgingPools(includeVeryStupid: boolean): {
  normal: FridayFightingCard[];
  difficult: FridayFightingCard[];
} {
  const normal: FridayFightingCard[] = [];
  const difficult: FridayFightingCard[] = [];
  let seq = 1;
  for (const tpl of AGING_TEMPLATES) {
    if (tpl.isVeryStupid && !includeVeryStupid) continue;
    for (let i = 0; i < tpl.count; i++) {
      const card: FridayFightingCard = {
        uid: `${tpl.templateId}_${seq++}`,
        templateId: tpl.templateId,
        kind: "aging",
        nameVi: tpl.nameVi,
        fightValue: tpl.fightValue,
        ability: "none",
        agingEffect: tpl.agingEffect,
        destroyCost: 2,
      };
      if (tpl.tier === "normal") normal.push(card);
      else difficult.push(card);
    }
  }
  return { normal, difficult };
}

export function buildHazardDeck(): FridayHazardCard[] {
  const cards: FridayHazardCard[] = [];
  let seq = 1;
  for (const tpl of HAZARD_TEMPLATES) {
    for (let i = 0; i < tpl.count; i++) {
      cards.push({
        uid: `${tpl.templateId}_${seq++}`,
        templateId: tpl.templateId,
        tier: tpl.tier,
        hazardNameVi: tpl.hazardNameVi,
        freeCards: tpl.freeCards,
        hazardValues: [...tpl.hazardValues],
        rewardNameVi: tpl.rewardNameVi,
        rewardFightValue: tpl.rewardFightValue,
        rewardAbility: tpl.rewardAbility,
      });
    }
  }
  return cards;
}
