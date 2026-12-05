import type { ZucZacCardDef } from "./types";

/**
 * Complete 38-card authentic Zuc Zac deck:
 * - 6 Pair / Two-Pair cards
 * - 8 Three-of-a-Kind cards
 * - 6 Sum cards
 * - 4 Parity (All Even / All Odd) cards
 * - 6 Straight (Small / Large) cards
 * - 6 Full House & Four-of-a-Kind cards
 * - 2 Legendary Special cards (Exact 18 & Zuc Zac Five-of-a-Kind)
 * Total = 38 cards.
 */
export const ZUC_ZAC_DECK_DEFS: readonly ZucZacCardDef[] = [
  // --- PAIRS (6 cards) ---
  {
    id: "zz-pair-high",
    code: "PAIR_HIGH",
    nameVi: "Đôi Cao",
    shortVi: "Đôi 5 hoặc 6",
    descVi: "Có ít nhất 2 viên mặt 5 hoặc 2 viên mặt 6.",
    points: 4,
    tier: "bronze",
    category: "pair",
    pipHint: ["5+", "5+"],
  },
  {
    id: "zz-two-pair-1",
    code: "TWO_PAIR",
    nameVi: "Hai Đôi",
    shortVi: "2 đôi bất kỳ",
    descVi: "Có 2 đôi khác giá trị (hoặc Tứ Quý).",
    points: 5,
    tier: "bronze",
    category: "pair",
    pipHint: ["A", "A", "B", "B"],
  },
  {
    id: "zz-two-pair-2",
    code: "TWO_PAIR",
    nameVi: "Hai Đôi",
    shortVi: "2 đôi bất kỳ",
    descVi: "Có 2 đôi khác giá trị (hoặc Tứ Quý).",
    points: 5,
    tier: "bronze",
    category: "pair",
    pipHint: ["A", "A", "B", "B"],
  },
  {
    id: "zz-two-pair-3",
    code: "TWO_PAIR",
    nameVi: "Hai Đôi",
    shortVi: "2 đôi bất kỳ",
    descVi: "Có 2 đôi khác giá trị (hoặc Tứ Quý).",
    points: 5,
    tier: "bronze",
    category: "pair",
    pipHint: ["A", "A", "B", "B"],
  },
  {
    id: "zz-pair-12",
    code: "PAIR_1_2",
    nameVi: "Đôi Nhất Nhị",
    shortVi: "1-1 và 2-2",
    descVi: "Có đồng thời ít nhất hai mặt 1 và hai mặt 2.",
    points: 9,
    tier: "silver",
    category: "pair",
    pipHint: ["1", "1", "2", "2"],
  },
  {
    id: "zz-pair-56",
    code: "PAIR_5_6",
    nameVi: "Đôi Ngũ Lục",
    shortVi: "5-5 và 6-6",
    descVi: "Có đồng thời ít nhất hai mặt 5 và hai mặt 6.",
    points: 9,
    tier: "silver",
    category: "pair",
    pipHint: ["5", "5", "6", "6"],
  },

  // --- THREE OF A KIND (8 cards) ---
  {
    id: "zz-trip-any-1",
    code: "TRIP_ANY",
    nameVi: "Bộ Ba",
    shortVi: "3 mặt giống nhau",
    descVi: "Có ít nhất 3 viên xúc xắc cùng một số.",
    points: 6,
    tier: "bronze",
    category: "triple",
    pipHint: ["A", "A", "A"],
  },
  {
    id: "zz-trip-any-2",
    code: "TRIP_ANY",
    nameVi: "Bộ Ba",
    shortVi: "3 mặt giống nhau",
    descVi: "Có ít nhất 3 viên xúc xắc cùng một số.",
    points: 6,
    tier: "bronze",
    category: "triple",
    pipHint: ["A", "A", "A"],
  },
  {
    id: "zz-trip-1",
    code: "TRIP_1",
    nameVi: "Tam Nhất",
    shortVi: "Ba mặt 1",
    descVi: "Có ít nhất 3 viên xúc xắc ra mặt 1.",
    points: 8,
    tier: "silver",
    category: "triple",
    pipHint: ["1", "1", "1"],
  },
  {
    id: "zz-trip-2",
    code: "TRIP_2",
    nameVi: "Tam Nhị",
    shortVi: "Ba mặt 2",
    descVi: "Có ít nhất 3 viên xúc xắc ra mặt 2.",
    points: 8,
    tier: "silver",
    category: "triple",
    pipHint: ["2", "2", "2"],
  },
  {
    id: "zz-trip-3",
    code: "TRIP_3",
    nameVi: "Tam Tam",
    shortVi: "Ba mặt 3",
    descVi: "Có ít nhất 3 viên xúc xắc ra mặt 3.",
    points: 8,
    tier: "silver",
    category: "triple",
    pipHint: ["3", "3", "3"],
  },
  {
    id: "zz-trip-4",
    code: "TRIP_4",
    nameVi: "Tam Tứ",
    shortVi: "Ba mặt 4",
    descVi: "Có ít nhất 3 viên xúc xắc ra mặt 4.",
    points: 9,
    tier: "silver",
    category: "triple",
    pipHint: ["4", "4", "4"],
  },
  {
    id: "zz-trip-5",
    code: "TRIP_5",
    nameVi: "Tam Ngũ",
    shortVi: "Ba mặt 5",
    descVi: "Có ít nhất 3 viên xúc xắc ra mặt 5.",
    points: 9,
    tier: "silver",
    category: "triple",
    pipHint: ["5", "5", "5"],
  },
  {
    id: "zz-trip-6",
    code: "TRIP_6",
    nameVi: "Tam Lục",
    shortVi: "Ba mặt 6",
    descVi: "Có ít nhất 3 viên xúc xắc ra mặt 6.",
    points: 10,
    tier: "silver",
    category: "triple",
    pipHint: ["6", "6", "6"],
  },

  // --- SUM TARGETS (6 cards) ---
  {
    id: "zz-sum-hi22-1",
    code: "SUM_GE_22",
    nameVi: "Tài 22+",
    shortVi: "Tổng ≥ 22",
    descVi: "Tổng điểm 5 viên xúc xắc từ 22 trở lên.",
    points: 7,
    tier: "bronze",
    category: "sum",
    pipHint: ["Σ≥22"],
  },
  {
    id: "zz-sum-hi22-2",
    code: "SUM_GE_22",
    nameVi: "Tài 22+",
    shortVi: "Tổng ≥ 22",
    descVi: "Tổng điểm 5 viên xúc xắc từ 22 trở lên.",
    points: 7,
    tier: "bronze",
    category: "sum",
    pipHint: ["Σ≥22"],
  },
  {
    id: "zz-sum-hi25",
    code: "SUM_GE_25",
    nameVi: "Đại Tài 25+",
    shortVi: "Tổng ≥ 25",
    descVi: "Tổng điểm 5 viên xúc xắc từ 25 trở lên.",
    points: 12,
    tier: "gold",
    category: "sum",
    pipHint: ["Σ≥25"],
  },
  {
    id: "zz-sum-lo12-1",
    code: "SUM_LE_12",
    nameVi: "Xỉu 12-",
    shortVi: "Tổng ≤ 12",
    descVi: "Tổng điểm 5 viên xúc xắc từ 12 trở xuống.",
    points: 7,
    tier: "bronze",
    category: "sum",
    pipHint: ["Σ≤12"],
  },
  {
    id: "zz-sum-lo12-2",
    code: "SUM_LE_12",
    nameVi: "Xỉu 12-",
    shortVi: "Tổng ≤ 12",
    descVi: "Tổng điểm 5 viên xúc xắc từ 12 trở xuống.",
    points: 7,
    tier: "bronze",
    category: "sum",
    pipHint: ["Σ≤12"],
  },
  {
    id: "zz-sum-lo10",
    code: "SUM_LE_10",
    nameVi: "Tiểu Xỉu 10-",
    shortVi: "Tổng ≤ 10",
    descVi: "Tổng điểm 5 viên xúc xắc từ 10 trở xuống.",
    points: 12,
    tier: "gold",
    category: "sum",
    pipHint: ["Σ≤10"],
  },

  // --- PARITY (4 cards) ---
  {
    id: "zz-even-1",
    code: "ALL_EVEN",
    nameVi: "Toàn Chẵn",
    shortVi: "5 mặt 2 / 4 / 6",
    descVi: "Cả 5 viên xúc xắc đều là số chẵn (2, 4, 6).",
    points: 10,
    tier: "silver",
    category: "parity",
    pipHint: ["2", "4", "6"],
  },
  {
    id: "zz-even-2",
    code: "ALL_EVEN",
    nameVi: "Toàn Chẵn",
    shortVi: "5 mặt 2 / 4 / 6",
    descVi: "Cả 5 viên xúc xắc đều là số chẵn (2, 4, 6).",
    points: 10,
    tier: "silver",
    category: "parity",
    pipHint: ["2", "4", "6"],
  },
  {
    id: "zz-odd-1",
    code: "ALL_ODD",
    nameVi: "Toàn Lẻ",
    shortVi: "5 mặt 1 / 3 / 5",
    descVi: "Cả 5 viên xúc xắc đều là số lẻ (1, 3, 5).",
    points: 10,
    tier: "silver",
    category: "parity",
    pipHint: ["1", "3", "5"],
  },
  {
    id: "zz-odd-2",
    code: "ALL_ODD",
    nameVi: "Toàn Lẻ",
    shortVi: "5 mặt 1 / 3 / 5",
    descVi: "Cả 5 viên xúc xắc đều là số lẻ (1, 3, 5).",
    points: 10,
    tier: "silver",
    category: "parity",
    pipHint: ["1", "3", "5"],
  },

  // --- STRAIGHTS (6 cards) ---
  {
    id: "zz-sm-str-1",
    code: "SMALL_STRAIGHT",
    nameVi: "Sảnh Nhỏ",
    shortVi: "4 số liên tiếp",
    descVi: "Có 4 số liên tiếp (1-2-3-4, 2-3-4-5 hoặc 3-4-5-6).",
    points: 8,
    tier: "silver",
    category: "straight",
    pipHint: ["1", "2", "3", "4"],
  },
  {
    id: "zz-sm-str-2",
    code: "SMALL_STRAIGHT",
    nameVi: "Sảnh Nhỏ",
    shortVi: "4 số liên tiếp",
    descVi: "Có 4 số liên tiếp (1-2-3-4, 2-3-4-5 hoặc 3-4-5-6).",
    points: 8,
    tier: "silver",
    category: "straight",
    pipHint: ["2", "3", "4", "5"],
  },
  {
    id: "zz-sm-str-3",
    code: "SMALL_STRAIGHT",
    nameVi: "Sảnh Nhỏ",
    shortVi: "4 số liên tiếp",
    descVi: "Có 4 số liên tiếp (1-2-3-4, 2-3-4-5 hoặc 3-4-5-6).",
    points: 8,
    tier: "silver",
    category: "straight",
    pipHint: ["3", "4", "5", "6"],
  },
  {
    id: "zz-lg-str-1",
    code: "LARGE_STRAIGHT",
    nameVi: "Sảnh Lớn",
    shortVi: "5 số liên tiếp",
    descVi: "5 số liên tiếp (1-2-3-4-5 hoặc 2-3-4-5-6).",
    points: 15,
    tier: "gold",
    category: "straight",
    pipHint: ["1", "2", "3", "4", "5"],
  },
  {
    id: "zz-lg-str-2",
    code: "LARGE_STRAIGHT",
    nameVi: "Sảnh Lớn",
    shortVi: "5 số liên tiếp",
    descVi: "5 số liên tiếp (1-2-3-4-5 hoặc 2-3-4-5-6).",
    points: 15,
    tier: "gold",
    category: "straight",
    pipHint: ["1", "2", "3", "4", "5"],
  },
  {
    id: "zz-lg-str-high",
    code: "HIGH_STRAIGHT",
    nameVi: "Sảnh Rồng Cao",
    shortVi: "2-3-4-5-6",
    descVi: "Chính xác chuỗi 5 số liên tiếp 2-3-4-5-6.",
    points: 16,
    tier: "gold",
    category: "straight",
    pipHint: ["2", "3", "4", "5", "6"],
  },

  // --- FULL HOUSE & QUADS (6 cards) ---
  {
    id: "zz-fh-1",
    code: "FULL_HOUSE",
    nameVi: "Cù Lũ",
    shortVi: "Bộ 3 + 1 Đôi",
    descVi: "3 viên cùng một số và 2 viên cùng một số khác.",
    points: 12,
    tier: "gold",
    category: "fullhouse",
    pipHint: ["A", "A", "A", "B", "B"],
  },
  {
    id: "zz-fh-2",
    code: "FULL_HOUSE",
    nameVi: "Cù Lũ",
    shortVi: "Bộ 3 + 1 Đôi",
    descVi: "3 viên cùng một số và 2 viên cùng một số khác.",
    points: 12,
    tier: "gold",
    category: "fullhouse",
    pipHint: ["A", "A", "A", "B", "B"],
  },
  {
    id: "zz-fh-3",
    code: "FULL_HOUSE",
    nameVi: "Cù Lũ",
    shortVi: "Bộ 3 + 1 Đôi",
    descVi: "3 viên cùng một số và 2 viên cùng một số khác.",
    points: 12,
    tier: "gold",
    category: "fullhouse",
    pipHint: ["A", "A", "A", "B", "B"],
  },
  {
    id: "zz-quad-1",
    code: "FOUR_KIND",
    nameVi: "Tứ Quý",
    shortVi: "4 mặt giống nhau",
    descVi: "Có ít nhất 4 viên xúc xắc ra cùng một số.",
    points: 16,
    tier: "gold",
    category: "quad",
    pipHint: ["A", "A", "A", "A"],
  },
  {
    id: "zz-quad-2",
    code: "FOUR_KIND",
    nameVi: "Tứ Quý",
    shortVi: "4 mặt giống nhau",
    descVi: "Có ít nhất 4 viên xúc xắc ra cùng một số.",
    points: 16,
    tier: "gold",
    category: "quad",
    pipHint: ["A", "A", "A", "A"],
  },
  {
    id: "zz-quad-high",
    code: "FOUR_HIGH",
    nameVi: "Tứ Quý Cao",
    shortVi: "4 mặt 4 / 5 / 6",
    descVi: "Có ít nhất 4 viên giống nhau mang giá trị 4, 5 hoặc 6.",
    points: 18,
    tier: "ruby",
    category: "quad",
    pipHint: ["4+", "4+", "4+", "4+"],
  },

  // --- LEGENDARY SPECIALS (2 cards) ---
  {
    id: "zz-exact-18",
    code: "SUM_EQ_18",
    nameVi: "Cân Bằng 18",
    shortVi: "Tổng đúng 18",
    descVi: "Tổng điểm của cả 5 viên xúc xắc bằng đúng 18.",
    points: 14,
    tier: "gold",
    category: "special",
    pipHint: ["Σ=18"],
  },
  {
    id: "zz-five-kind",
    code: "FIVE_KIND",
    nameVi: "Ngũ Quý Zuc Zac",
    shortVi: "5 mặt giống nhau",
    descVi: "Cả 5 viên xúc xắc giống hệt nhau! Nhận thêm Xu Vàng +15đ.",
    points: 22,
    tier: "ruby",
    category: "special",
    pipHint: ["A", "A", "A", "A", "A"],
  },
];

export const ZUC_ZAC_CARDS_BY_ID: Record<string, ZucZacCardDef> = Object.fromEntries(
  ZUC_ZAC_DECK_DEFS.map((c) => [c.id, c])
);

export function getZucZacCard(cardId: string): ZucZacCardDef {
  return ZUC_ZAC_CARDS_BY_ID[cardId] ?? ZUC_ZAC_DECK_DEFS[0];
}

export function countDiceFaces(values: number[]): number[] {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const v of values) {
    if (v >= 1 && v <= 6) counts[v] += 1;
  }
  return counts;
}

export function isZucZacFiveOfAKind(values: number[]): boolean {
  if (values.length < 5) return false;
  const counts = countDiceFaces(values);
  return counts.some((c) => c >= 5);
}

/** Evaluates whether the 5 dice values satisfy a given Zuc Zac card definition. */
export function matchesZucZacCard(cardId: string, values: number[]): boolean {
  if (values.length < 5) return false;
  const card = ZUC_ZAC_CARDS_BY_ID[cardId];
  if (!card) return false;

  const counts = countDiceFaces(values);
  const sum = values.reduce((acc, v) => acc + v, 0);
  const maxCount = Math.max(...counts.slice(1));
  const distinctCounts = counts.slice(1).filter((c) => c > 0);
  const pairCount = counts.slice(1).filter((c) => c >= 2).length;
  const hasFace = (f: number) => counts[f] >= 1;

  switch (card.code) {
    case "PAIR_HIGH":
      return counts[5] >= 2 || counts[6] >= 2;
    case "TWO_PAIR":
      return pairCount >= 2 || maxCount >= 4;
    case "PAIR_1_2":
      return counts[1] >= 2 && counts[2] >= 2;
    case "PAIR_5_6":
      return counts[5] >= 2 && counts[6] >= 2;
    case "TRIP_ANY":
      return maxCount >= 3;
    case "TRIP_1":
      return counts[1] >= 3;
    case "TRIP_2":
      return counts[2] >= 3;
    case "TRIP_3":
      return counts[3] >= 3;
    case "TRIP_4":
      return counts[4] >= 3;
    case "TRIP_5":
      return counts[5] >= 3;
    case "TRIP_6":
      return counts[6] >= 3;
    case "SUM_GE_22":
      return sum >= 22;
    case "SUM_GE_25":
      return sum >= 25;
    case "SUM_LE_12":
      return sum <= 12;
    case "SUM_LE_10":
      return sum <= 10;
    case "SUM_EQ_18":
      return sum === 18;
    case "ALL_EVEN":
      return values.every((v) => v % 2 === 0);
    case "ALL_ODD":
      return values.every((v) => v % 2 === 1);
    case "SMALL_STRAIGHT":
      return (
        (hasFace(1) && hasFace(2) && hasFace(3) && hasFace(4)) ||
        (hasFace(2) && hasFace(3) && hasFace(4) && hasFace(5)) ||
        (hasFace(3) && hasFace(4) && hasFace(5) && hasFace(6))
      );
    case "LARGE_STRAIGHT":
      return (
        (hasFace(1) && hasFace(2) && hasFace(3) && hasFace(4) && hasFace(5)) ||
        (hasFace(2) && hasFace(3) && hasFace(4) && hasFace(5) && hasFace(6))
      );
    case "HIGH_STRAIGHT":
      return (
        hasFace(2) && hasFace(3) && hasFace(4) && hasFace(5) && hasFace(6)
      );
    case "FULL_HOUSE":
      return (
        maxCount >= 5 ||
        (distinctCounts.includes(3) && distinctCounts.includes(2))
      );
    case "FOUR_KIND":
      return maxCount >= 4;
    case "FOUR_HIGH":
      return counts[4] >= 4 || counts[5] >= 4 || counts[6] >= 4;
    case "FIVE_KIND":
      return maxCount >= 5;
    default:
      return false;
  }
}

/** Bot helper: returns which dice indices should be locked to chase a given card! */
export function chooseBotLocksForCard(cardId: string, values: number[]): boolean[] {
  const card = ZUC_ZAC_CARDS_BY_ID[cardId];
  if (!card) return values.map(() => false);
  const counts = countDiceFaces(values);

  switch (card.code) {
    case "PAIR_HIGH":
      return values.map((v) => v === 5 || v === 6);
    case "PAIR_1_2":
      return values.map((v) => v === 1 || v === 2);
    case "PAIR_5_6":
      return values.map((v) => v === 5 || v === 6);
    case "TRIP_1":
    case "TRIP_2":
    case "TRIP_3":
    case "TRIP_4":
    case "TRIP_5":
    case "TRIP_6": {
      const target = Number(card.code.split("_")[1]);
      return values.map((v) => v === target);
    }
    case "TWO_PAIR":
    case "TRIP_ANY":
    case "FULL_HOUSE":
    case "FOUR_KIND":
    case "FIVE_KIND": {
      let bestFace = 6;
      let bestCnt = 0;
      for (let f = 6; f >= 1; f--) {
        if (counts[f] > bestCnt) {
          bestCnt = counts[f];
          bestFace = f;
        }
      }
      if (card.code === "TWO_PAIR" || card.code === "FULL_HOUSE") {
        return values.map((v) => counts[v] >= 2);
      }
      return values.map((v) => v === bestFace);
    }
    case "FOUR_HIGH": {
      let bestFace = 6;
      let bestCnt = 0;
      for (let f = 6; f >= 4; f--) {
        if (counts[f] > bestCnt) {
          bestCnt = counts[f];
          bestFace = f;
        }
      }
      return values.map((v) => (bestCnt > 0 ? v === bestFace : v >= 4));
    }
    case "SUM_GE_22":
    case "SUM_GE_25":
      return values.map((v) => v >= 5);
    case "SUM_LE_12":
    case "SUM_LE_10":
      return values.map((v) => v <= 2);
    case "SUM_EQ_18":
      return values.map((v) => v === 3 || v === 4);
    case "ALL_EVEN":
      return values.map((v) => v % 2 === 0);
    case "ALL_ODD":
      return values.map((v) => v % 2 === 1);
    case "SMALL_STRAIGHT":
    case "LARGE_STRAIGHT":
    case "HIGH_STRAIGHT": {
      const seen = new Set<number>();
      return values.map((v) => {
        if (card.code === "HIGH_STRAIGHT" && v === 1) return false;
        if (!seen.has(v)) {
          seen.add(v);
          return true;
        }
        return false;
      });
    }
    default:
      return values.map(() => false);
  }
}
