/**
 * Official 7 Wonders Duel Pyramid / Inverted-Pyramid / Winged-Diamond card structures.
 * Each Age places exactly 20 cards with exact overlap dependencies (`coveredBy`)
 * and initial face-up / face-down states.
 */

export interface PyramidSlotTemplate {
  slotIndex: number;
  row: number;
  /** Visual horizontal position in card-width units (centered around 0) */
  xUnits: number;
  /** Whether the card starts face-up at the beginning of the Age */
  initialFaceUp: boolean;
  /** Slot indices that sit ON TOP of this card; card becomes accessible & flips face-up when all are taken */
  coveredBy: number[];
}

/**
 * Age I — Classic Pyramid (2, 3, 4, 5, 6 = 20 cards)
 * Row 0: 2 cards (face-up)
 * Row 1: 3 cards (face-down)
 * Row 2: 4 cards (face-up)
 * Row 3: 5 cards (face-down)
 * Row 4: 6 cards (face-up — initially accessible)
 */
function buildAge1Structure(): PyramidSlotTemplate[] {
  const rowCounts = [2, 3, 4, 5, 6];
  const rowOffsets: number[] = [];
  let cursor = 0;
  for (const count of rowCounts) {
    rowOffsets.push(cursor);
    cursor += count;
  }

  const slots: PyramidSlotTemplate[] = [];
  for (let r = 0; r < rowCounts.length; r++) {
    const count = rowCounts[r];
    const startX = -((count - 1) / 2);
    for (let c = 0; c < count; c++) {
      const slotIndex = rowOffsets[r] + c;
      const coveredBy: number[] =
        r < rowCounts.length - 1
          ? [rowOffsets[r + 1] + c, rowOffsets[r + 1] + c + 1]
          : [];
      slots.push({
        slotIndex,
        row: r,
        xUnits: startX + c,
        initialFaceUp: r % 2 === 0,
        coveredBy,
      });
    }
  }
  return slots;
}

/**
 * Age II — Inverted Pyramid (6, 5, 4, 3, 2 = 20 cards)
 * Row 0: 6 cards (face-up)
 * Row 1: 5 cards (face-down)
 * Row 2: 4 cards (face-up)
 * Row 3: 3 cards (face-down)
 * Row 4: 2 cards (face-up — initially accessible)
 */
function buildAge2Structure(): PyramidSlotTemplate[] {
  const rowCounts = [6, 5, 4, 3, 2];
  const rowOffsets: number[] = [];
  let cursor = 0;
  for (const count of rowCounts) {
    rowOffsets.push(cursor);
    cursor += count;
  }

  const slots: PyramidSlotTemplate[] = [];
  for (let r = 0; r < rowCounts.length; r++) {
    const count = rowCounts[r];
    const startX = -((count - 1) / 2);
    for (let c = 0; c < count; c++) {
      const slotIndex = rowOffsets[r] + c;
      const coveredBy: number[] = [];
      if (r < rowCounts.length - 1) {
        const nextCount = rowCounts[r + 1];
        if (c - 1 >= 0) coveredBy.push(rowOffsets[r + 1] + (c - 1));
        if (c < nextCount) coveredBy.push(rowOffsets[r + 1] + c);
      }
      slots.push({
        slotIndex,
        row: r,
        xUnits: startX + c,
        initialFaceUp: r % 2 === 0,
        coveredBy,
      });
    }
  }
  return slots;
}

/**
 * Age III — Official 7-Row Winged Diamond (2, 3, 4, 2, 4, 3, 2 = 20 cards)
 * Row 0 (idx 0..1):   2 cards at x = -0.5, +0.5           (face-up)
 * Row 1 (idx 2..4):   3 cards at x = -1.0,  0.0, +1.0     (face-down)
 * Row 2 (idx 5..8):   4 cards at x = -1.5, -0.5, +0.5, +1.5 (face-up)
 * Row 3 (idx 9..10):  2 cards at x = -1.0, +1.0 (gap!)    (face-down)
 * Row 4 (idx 11..14): 4 cards at x = -1.5, -0.5, +0.5, +1.5 (face-up)
 * Row 5 (idx 15..17): 3 cards at x = -1.0,  0.0, +1.0     (face-down)
 * Row 6 (idx 18..19): 2 cards at x = -0.5, +0.5           (face-up — accessible)
 */
function buildAge3Structure(): PyramidSlotTemplate[] {
  return [
    // Row 0 (face-up)
    { slotIndex: 0, row: 0, xUnits: -0.5, initialFaceUp: true, coveredBy: [2, 3] },
    { slotIndex: 1, row: 0, xUnits: 0.5, initialFaceUp: true, coveredBy: [3, 4] },
    // Row 1 (face-down)
    { slotIndex: 2, row: 1, xUnits: -1.0, initialFaceUp: false, coveredBy: [5, 6] },
    { slotIndex: 3, row: 1, xUnits: 0.0, initialFaceUp: false, coveredBy: [6, 7] },
    { slotIndex: 4, row: 1, xUnits: 1.0, initialFaceUp: false, coveredBy: [7, 8] },
    // Row 2 (face-up) — outer & inner covered by Row 3 wings (9 on left, 10 on right)
    { slotIndex: 5, row: 2, xUnits: -1.5, initialFaceUp: true, coveredBy: [9] },
    { slotIndex: 6, row: 2, xUnits: -0.5, initialFaceUp: true, coveredBy: [9] },
    { slotIndex: 7, row: 2, xUnits: 0.5, initialFaceUp: true, coveredBy: [10] },
    { slotIndex: 8, row: 2, xUnits: 1.5, initialFaceUp: true, coveredBy: [10] },
    // Row 3 (face-down — 2 cards with center gap)
    { slotIndex: 9, row: 3, xUnits: -1.0, initialFaceUp: false, coveredBy: [11, 12] },
    { slotIndex: 10, row: 3, xUnits: 1.0, initialFaceUp: false, coveredBy: [13, 14] },
    // Row 4 (face-up)
    { slotIndex: 11, row: 4, xUnits: -1.5, initialFaceUp: true, coveredBy: [15] },
    { slotIndex: 12, row: 4, xUnits: -0.5, initialFaceUp: true, coveredBy: [15, 16] },
    { slotIndex: 13, row: 4, xUnits: 0.5, initialFaceUp: true, coveredBy: [16, 17] },
    { slotIndex: 14, row: 4, xUnits: 1.5, initialFaceUp: true, coveredBy: [17] },
    // Row 5 (face-down)
    { slotIndex: 15, row: 5, xUnits: -1.0, initialFaceUp: false, coveredBy: [18] },
    { slotIndex: 16, row: 5, xUnits: 0.0, initialFaceUp: false, coveredBy: [18, 19] },
    { slotIndex: 17, row: 5, xUnits: 1.0, initialFaceUp: false, coveredBy: [19] },
    // Row 6 (face-up — initially accessible)
    { slotIndex: 18, row: 6, xUnits: -0.5, initialFaceUp: true, coveredBy: [] },
    { slotIndex: 19, row: 6, xUnits: 0.5, initialFaceUp: true, coveredBy: [] },
  ];
}

export const AGE_STRUCTURES: Record<1 | 2 | 3, PyramidSlotTemplate[]> = {
  1: buildAge1Structure(),
  2: buildAge2Structure(),
  3: buildAge3Structure(),
};
