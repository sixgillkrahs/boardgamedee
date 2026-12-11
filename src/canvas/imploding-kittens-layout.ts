export type IkViewportMode = "desktop" | "portrait" | "landscape";

export interface IkSeatOrderLike {
  seatNo: number;
  alive: boolean;
}

export interface IkTurnOrderResult<T extends IkSeatOrderLike> {
  viewerSeat: T;
  opponentsClockwise: T[];
  nextAliveSeatNo: number | null;
  turnRankBySeatNo: Map<number, number>;
  orderedAliveTurnSeq: number[];
}

export interface IkSeatSlot {
  seatNo: number;
  x: number;
  y: number;
  w: number;
  h: number;
  side: "top" | "left" | "right";
  compact: boolean;
  anchorX: number;
  anchorY: number;
  tableEdgeX: number;
  tableEdgeY: number;
}

export interface IkTableSeatLayoutResult {
  slots: IkSeatSlot[];
  topOppBottom: number;
  arenaLeft: number;
  arenaRight: number;
  hasSideFlanks: boolean;
}

export function getIkViewportMode(
  width: number,
  height: number
): IkViewportMode {
  if (width > height && height <= 500) return "landscape";
  if (width < 640 && height >= width) return "portrait";
  return "desktop";
}

/**
 * Computes cyclic table seating order starting from viewerSeatNo (at bottom),
 * active turn progression (nextAliveSeatNo), and 1-based alive turn ranks.
 */
export function computeIkTurnOrder<T extends IkSeatOrderLike>(
  seats: readonly T[],
  activeSeatNo: number,
  direction: 1 | -1,
  viewerSeatNo: number
): IkTurnOrderResult<T> {
  if (seats.length === 0) {
    throw new Error("computeIkTurnOrder requires at least one seat");
  }

  const viewerIdxRaw = seats.findIndex((s) => s.seatNo === viewerSeatNo);
  const viewerIdx = viewerIdxRaw >= 0 ? viewerIdxRaw : 0;
  const viewerSeat = seats[viewerIdx];

  const total = seats.length;
  const opponentsClockwise: T[] = [];
  for (let offset = 1; offset < total; offset++) {
    opponentsClockwise.push(seats[(viewerIdx + offset) % total]);
  }

  const activeIdxRaw = seats.findIndex((s) => s.seatNo === activeSeatNo);
  const activeIdx = activeIdxRaw >= 0 ? activeIdxRaw : 0;

  let nextAliveSeatNo: number | null = null;
  for (let step = 1; step < total; step++) {
    const idx = (((activeIdx + step * direction) % total) + total) % total;
    const candidate = seats[idx];
    if (candidate.alive && candidate.seatNo !== activeSeatNo) {
      nextAliveSeatNo = candidate.seatNo;
      break;
    }
  }

  const orderedAliveTurnSeq: number[] = [];
  const turnRankBySeatNo = new Map<number, number>();
  for (let step = 0; step < total; step++) {
    const idx = (((activeIdx + step * direction) % total) + total) % total;
    const candidate = seats[idx];
    if (candidate.alive && !turnRankBySeatNo.has(candidate.seatNo)) {
      const rank = orderedAliveTurnSeq.length + 1;
      orderedAliveTurnSeq.push(candidate.seatNo);
      turnRankBySeatNo.set(candidate.seatNo, rank);
    }
  }

  return {
    viewerSeat,
    opponentsClockwise,
    nextAliveSeatNo,
    turnRankBySeatNo,
    orderedAliveTurnSeq,
  };
}

function clamp(min: number, max: number, value: number): number {
  return Math.max(min, Math.min(max, value));
}

function splitClockwiseFlanks<T>(opponentsClockwise: readonly T[]): {
  leftSeats: T[];
  topSeats: T[];
  rightSeats: T[];
} {
  const n = opponentsClockwise.length;
  if (n <= 2) {
    return {
      leftSeats: [],
      topSeats: [...opponentsClockwise],
      rightSeats: [],
    };
  }
  if (n <= 5) {
    return {
      leftSeats: [opponentsClockwise[0]],
      topSeats: opponentsClockwise.slice(1, n - 1),
      rightSeats: [opponentsClockwise[n - 1]],
    };
  }
  return {
    leftSeats: opponentsClockwise.slice(0, 2),
    topSeats: opponentsClockwise.slice(2, n - 2),
    rightSeats: opponentsClockwise.slice(n - 2),
  };
}

function computePortraitOrNarrowRows<T extends IkSeatOrderLike>(
  opponentsClockwise: readonly T[],
  width: number,
  dockY: number,
  isShort: boolean
): IkTableSeatLayoutResult {
  const n = opponentsClockwise.length;
  const padX = 10;
  const gap = 6;
  const rowGap = 5;
  const topY = isShort ? 4 : 8;

  const slotsBySeatNo = new Map<number, IkSeatSlot>();
  let maxOppBottom = topY;

  if (n <= 3) {
    const slotH = isShort ? 58 : 78;
    const slotW = Math.min(
      176,
      Math.floor((width - padX * 2 - gap * Math.max(0, n - 1)) / Math.max(1, n))
    );
    const totalW = slotW * n + gap * Math.max(0, n - 1);
    const startX = Math.round(width * 0.5 - totalW * 0.5);

    opponentsClockwise.forEach((opp, idx) => {
      const archY = n === 3 && (idx === 0 || idx === 2) ? (isShort ? 3 : 5) : 0;
      const sx = startX + idx * (slotW + gap);
      const sy = topY + archY;
      maxOppBottom = Math.max(maxOppBottom, sy + slotH);
      slotsBySeatNo.set(opp.seatNo, {
        seatNo: opp.seatNo,
        x: sx,
        y: sy,
        w: slotW,
        h: slotH,
        side: "top",
        compact: slotW < 116 || slotH < 72,
        anchorX: sx + slotW * 0.5,
        anchorY: sy + slotH * 0.55,
        tableEdgeX: sx + slotW * 0.5,
        tableEdgeY: sy + slotH,
      });
    });
  } else {
    // Horseshoe 2-row ordering: Row 1 is the upper center arc (L->R),
    // Row 2 puts early clockwise seats on the left (bottom-up toward Row 1)
    // and late clockwise seats on the right (top-down toward viewer).
    const topCount = n <= 5 ? n - 2 : Math.min(4, Math.ceil(n / 2));
    const remCount = n - topCount;
    const leftCount = Math.floor(remCount / 2);
    const rightCount = remCount - leftCount;

    const leftSeats = opponentsClockwise.slice(0, leftCount);
    const topSeats = opponentsClockwise.slice(leftCount, leftCount + topCount);
    const rightSeats = opponentsClockwise.slice(leftCount + topCount);

    const maxBottomRowSeats = Math.max(1, leftCount + rightCount);
    const availForDock = Math.max(110, dockY - 96 - topY);
    const rawRowH = n <= 5 ? 68 : 64;
    const rowH = Math.max(46, Math.min(rawRowH, Math.floor((availForDock - rowGap) / 2)));

    const topSlotW = Math.min(
      146,
      Math.floor((width - padX * 2 - gap * Math.max(0, topSeats.length - 1)) / Math.max(1, topSeats.length))
    );
    const topTotalW = topSlotW * topSeats.length + gap * Math.max(0, topSeats.length - 1);
    const topStartX = Math.round(width * 0.5 - topTotalW * 0.5);

    topSeats.forEach((opp, idx) => {
      const sx = topStartX + idx * (topSlotW + gap);
      const sy = topY;
      maxOppBottom = Math.max(maxOppBottom, sy + rowH);
      slotsBySeatNo.set(opp.seatNo, {
        seatNo: opp.seatNo,
        x: sx,
        y: sy,
        w: topSlotW,
        h: rowH,
        side: "top",
        compact: true,
        anchorX: sx + topSlotW * 0.5,
        anchorY: sy + rowH * 0.55,
        tableEdgeX: sx + topSlotW * 0.5,
        tableEdgeY: sy + rowH,
      });
    });

    const row2Y = topY + rowH + rowGap;
    maxOppBottom = Math.max(maxOppBottom, row2Y + rowH);

    // Put leftSeats on the left side in reverse visual order if multiple?
    // Wait: leftSeats[0] is earliest after viewer (closer to viewer / outer left) and leftSeats[leftCount-1] leads into topSeats[0].
    // Putting leftSeats left-to-right [leftSeats[0], leftSeats[1], ...] flows smoothly into topSeats[0] if center-gap exists,
    // and for leftCount===1 & rightCount===1 it forms an exact horseshoe!
    const botSlotW = Math.min(
      148,
      Math.floor(
        (width - padX * 2 - gap * Math.max(1, maxBottomRowSeats - 1)) /
          Math.max(2, maxBottomRowSeats)
      )
    );

    if (leftCount === 1 && rightCount === 1) {
      const lx = padX;
      const rx = width - padX - botSlotW;
      const lOpp = leftSeats[0];
      const rOpp = rightSeats[0];
      slotsBySeatNo.set(lOpp.seatNo, {
        seatNo: lOpp.seatNo,
        x: lx,
        y: row2Y,
        w: botSlotW,
        h: rowH,
        side: "top",
        compact: true,
        anchorX: lx + botSlotW * 0.5,
        anchorY: row2Y + rowH * 0.55,
        tableEdgeX: lx + botSlotW * 0.5,
        tableEdgeY: row2Y + rowH,
      });
      slotsBySeatNo.set(rOpp.seatNo, {
        seatNo: rOpp.seatNo,
        x: rx,
        y: row2Y,
        w: botSlotW,
        h: rowH,
        side: "top",
        compact: true,
        anchorX: rx + botSlotW * 0.5,
        anchorY: row2Y + rowH * 0.55,
        tableEdgeX: rx + botSlotW * 0.5,
        tableEdgeY: row2Y + rowH,
      });
    } else {
      const row2Seats = [...leftSeats, ...rightSeats];
      const row2TotalW =
        botSlotW * row2Seats.length + gap * Math.max(0, row2Seats.length - 1);
      const row2StartX = Math.round(width * 0.5 - row2TotalW * 0.5);
      row2Seats.forEach((opp, idx) => {
        const sx = row2StartX + idx * (botSlotW + gap);
        slotsBySeatNo.set(opp.seatNo, {
          seatNo: opp.seatNo,
          x: sx,
          y: row2Y,
          w: botSlotW,
          h: rowH,
          side: "top",
          compact: true,
          anchorX: sx + botSlotW * 0.5,
          anchorY: row2Y + rowH * 0.55,
          tableEdgeX: sx + botSlotW * 0.5,
          tableEdgeY: row2Y + rowH,
        });
      });
    }
  }

  // Return slots in exact opponentsClockwise order
  const orderedSlots = opponentsClockwise
    .map((o) => slotsBySeatNo.get(o.seatNo))
    .filter((s): s is IkSeatSlot => Boolean(s));

  return {
    slots: orderedSlots,
    topOppBottom: maxOppBottom + 6,
    arenaLeft: 10,
    arenaRight: width - 10,
    hasSideFlanks: false,
  };
}

/**
 * Computes non-overlapping, clockwise-ordered seat slots around the tabletop
 * across Desktop, Mobile Landscape (h <= 500), and Mobile Portrait modes.
 */
export function computeIkTableSeatLayout<T extends IkSeatOrderLike>(
  opponentsClockwise: readonly T[],
  width: number,
  height: number,
  dockY: number,
  _dockH: number,
  mode: IkViewportMode
): IkTableSeatLayoutResult {
  if (opponentsClockwise.length === 0) {
    return {
      slots: [],
      topOppBottom: mode === "landscape" ? 44 : 72,
      arenaLeft: 16,
      arenaRight: width - 16,
      hasSideFlanks: false,
    };
  }

  if (mode === "portrait" || (mode === "desktop" && width < 760)) {
    return computePortraitOrNarrowRows(
      opponentsClockwise,
      width,
      dockY,
      height <= 500
    );
  }

  const isLandscape = mode === "landscape";
  const { leftSeats, topSeats, rightSeats } =
    splitClockwiseFlanks(opponentsClockwise);

  const slotsBySeatNo = new Map<number, IkSeatSlot>();

  const topY = isLandscape ? 4 : 10;
  const topGap = isLandscape ? 8 : 12;
  const topPadX = isLandscape ? 20 : 48;
  const topCount = Math.max(1, topSeats.length);
  const maxTopH = Math.max(
    isLandscape ? 48 : 84,
    dockY - (isLandscape ? 110 : 165) - topY
  );
  const topH = isLandscape
    ? Math.min(maxTopH, Math.max(50, Math.min(62, Math.round(height * 0.155))))
    : Math.min(maxTopH, width >= 1000 ? 114 : 102);

  const topW = clamp(
    isLandscape ? 96 : 124,
    isLandscape ? 158 : 184,
    Math.floor((width - topPadX * 2 - topGap * (topCount - 1)) / topCount)
  );
  const topTotalW = topW * topCount + topGap * (topCount - 1);
  const topStartX = Math.round(width * 0.5 - topTotalW * 0.5);
  const hasTopArch = topCount >= 3;
  const topArchLift = hasTopArch ? (isLandscape ? 4 : 6) : 0;

  let maxTopBottom = topY + topH;
  topSeats.forEach((opp, idx) => {
    const isOuter = hasTopArch && (idx === 0 || idx === topCount - 1);
    const sx = topStartX + idx * (topW + topGap);
    const sy = topY + (isOuter ? topArchLift : 0);
    maxTopBottom = Math.max(maxTopBottom, sy + topH);
    slotsBySeatNo.set(opp.seatNo, {
      seatNo: opp.seatNo,
      x: sx,
      y: sy,
      w: topW,
      h: topH,
      side: "top",
      compact: isLandscape || topW < 140 || topH < 88,
      anchorX: sx + topW * 0.5,
      anchorY: sy + topH * 0.55,
      tableEdgeX: sx + topW * 0.5,
      tableEdgeY: sy + topH,
    });
  });

  const topOppBottom = maxTopBottom + (isLandscape ? 5 : 8);
  const hasSideFlanks = leftSeats.length > 0 || rightSeats.length > 0;

  let arenaLeft = isLandscape ? 10 : 16;
  let arenaRight = width - arenaLeft;

  if (hasSideFlanks) {
    const sideMargin = isLandscape ? 6 : 12;
    const rawSideW = isLandscape
      ? clamp(94, 124, Math.round(width * 0.155))
      : clamp(120, 156, Math.round(width * 0.135));
    // Ensure center arena always keeps at least 260px clear width
    const maxSideWForArena = Math.max(84, Math.floor((width - 260 - sideMargin * 2 - 20) / 2));
    const sideW = Math.min(rawSideW, maxSideWForArena);

    const flankMinY = topOppBottom + (isLandscape ? 24 : 36);
    const flankMaxY = Math.max(flankMinY + 48, dockY - (isLandscape ? 6 : 10));
    const flankAvailH = flankMaxY - flankMinY;
    const sideGap = isLandscape ? 6 : 10;
    const maxFlankCount = Math.max(leftSeats.length, rightSeats.length, 1);
    const rawSideH = isLandscape ? 82 : 116;
    const sideH = Math.max(
      46,
      Math.min(
        rawSideH,
        Math.floor((flankAvailH - sideGap * (maxFlankCount - 1)) / maxFlankCount)
      )
    );

    // Left flank goes bottom-to-top so opponentsClockwise[0] sits lower-left (closest to viewer)
    // and opponentsClockwise[1] sits upper-left (leading into topSeats[0]).
    const leftTotalH =
      sideH * leftSeats.length + sideGap * Math.max(0, leftSeats.length - 1);
    const leftBaseY = Math.round(flankMinY + (flankAvailH - leftTotalH) * 0.5);
    leftSeats.forEach((opp, idx) => {
      const visualIdx = leftSeats.length - 1 - idx;
      const sx = sideMargin;
      const sy = leftBaseY + visualIdx * (sideH + sideGap);
      slotsBySeatNo.set(opp.seatNo, {
        seatNo: opp.seatNo,
        x: sx,
        y: sy,
        w: sideW,
        h: sideH,
        side: "left",
        compact: isLandscape || sideH < 88 || sideW < 130,
        anchorX: sx + sideW * 0.5,
        anchorY: sy + sideH * 0.55,
        tableEdgeX: sx + sideW,
        tableEdgeY: sy + sideH * 0.5,
      });
    });

    // Right flank goes top-to-bottom so opponentsClockwise flows top -> upper-right -> lower-right -> viewer.
    const rightTotalH =
      sideH * rightSeats.length + sideGap * Math.max(0, rightSeats.length - 1);
    const rightBaseY = Math.round(flankMinY + (flankAvailH - rightTotalH) * 0.5);
    rightSeats.forEach((opp, idx) => {
      const sx = width - sideMargin - sideW;
      const sy = rightBaseY + idx * (sideH + sideGap);
      slotsBySeatNo.set(opp.seatNo, {
        seatNo: opp.seatNo,
        x: sx,
        y: sy,
        w: sideW,
        h: sideH,
        side: "right",
        compact: isLandscape || sideH < 88 || sideW < 130,
        anchorX: sx + sideW * 0.5,
        anchorY: sy + sideH * 0.55,
        tableEdgeX: sx,
        tableEdgeY: sy + sideH * 0.5,
      });
    });

    arenaLeft = sideMargin + sideW + (isLandscape ? 8 : 10);
    arenaRight = width - arenaLeft;
  }

  const orderedSlots = opponentsClockwise
    .map((o) => slotsBySeatNo.get(o.seatNo))
    .filter((s): s is IkSeatSlot => Boolean(s));

  return {
    slots: orderedSlots,
    topOppBottom,
    arenaLeft,
    arenaRight,
    hasSideFlanks,
  };
}
