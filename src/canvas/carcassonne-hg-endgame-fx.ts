import {
  drawRoundedRect,
  type HitRegion,
  type ParticleSystem,
} from "@/canvas/engine";
import {
  playCarcassonneSfx,
  playCarcassonneTallyTick,
} from "@/canvas/carcassonne-fx";
import {
  HG_COLOR_META,
  hgCoordKey,
  type CarcassonneHgPlayerView,
  type HgEndGameScoringStep,
} from "@/cartridges/carcassonne-hg";

export type HgEndGameTallyPhase =
  | "idle"
  | "tallying"
  | "summary"
  | "inspect_board";

export interface HgFloatingSubBadge {
  x: number;
  y: number;
  text: string;
  color: string;
  bgColor: string;
  startMs: number;
  durMs: number;
}

export interface HgEndGameTallyState {
  matchKey: string | null;
  phase: HgEndGameTallyPhase;
  steps: HgEndGameScoringStep[];
  stepIndex: number;
  stepStartMs: number;
  lastSubIndex: number;
  outroFired: boolean;
  baseScores: Record<number, number>;
  displayScores: Record<number, number>;
  seatFlash: Record<number, number>;
  countedPieceKeys: Set<string>;
  subBadges: HgFloatingSubBadge[];
  finishedAtMs: number;
}

export function createInitialHgEndGameTallyState(): HgEndGameTallyState {
  return {
    matchKey: null,
    phase: "idle",
    steps: [],
    stepIndex: 0,
    stepStartMs: 0,
    lastSubIndex: -1,
    outroFired: false,
    baseScores: {},
    displayScores: {},
    seatFlash: {},
    countedPieceKeys: new Set(),
    subBadges: [],
    finishedAtMs: 0,
  };
}

function getHgStepTiming(step: HgEndGameScoringStep): {
  introMs: number;
  itemIntervalMs: number;
  subCount: number;
  outroMs: number;
  totalMs: number;
} {
  const subCount = Math.max(1, Math.min(8, step.tileCoords.length));
  const introMs = 420;
  const itemIntervalMs = step.kind === "meadow" ? 360 : 280;
  const outroMs = 740;
  return {
    introMs,
    itemIntervalMs,
    subCount,
    outroMs,
    totalMs: introMs + subCount * itemIntervalMs + outroMs,
  };
}

export function computeHgEndGameMatchKey(
  view: CarcassonneHgPlayerView
): string {
  const tileCount = Object.keys(view.board).length;
  const scoreSig = view.seats.map((s) => `${s.seatNo}:${s.score}`).join(",");
  return `${view.turnNumber}|${tileCount}|${scoreSig}|${view.endGameScoringSteps.length}`;
}

export function startHgEndGameTally(
  tally: HgEndGameTallyState,
  view: CarcassonneHgPlayerView,
  nowMs: number,
  matchKey: string,
  initialDelayMs = 280
): void {
  const steps = view.endGameScoringSteps ?? [];
  const baseScores: Record<number, number> = {};
  const displayScores: Record<number, number> = {};

  for (const s of view.seats) {
    baseScores[s.seatNo] = s.score;
  }
  for (const st of steps) {
    for (const wn of st.winnerSeatNos) {
      baseScores[wn] = Math.max(0, (baseScores[wn] ?? 0) - st.points);
    }
  }
  for (const s of view.seats) {
    displayScores[s.seatNo] = baseScores[s.seatNo] ?? s.score;
  }

  tally.matchKey = matchKey;
  tally.steps = steps;
  tally.stepIndex = 0;
  tally.stepStartMs = nowMs + initialDelayMs;
  tally.lastSubIndex = -1;
  tally.outroFired = false;
  tally.baseScores = baseScores;
  tally.displayScores = displayScores;
  tally.seatFlash = {};
  tally.countedPieceKeys = new Set();
  tally.subBadges = [];
  tally.finishedAtMs = 0;
  tally.phase = steps.length > 0 ? "tallying" : "summary";
}

export function skipHgEndGameTally(
  tally: HgEndGameTallyState,
  view: CarcassonneHgPlayerView,
  nowMs: number,
  soundEnabled: boolean
): void {
  for (const s of view.seats) {
    tally.displayScores[s.seatNo] = s.score;
  }
  tally.seatFlash = {};
  tally.subBadges = [];
  tally.phase = "summary";
  tally.finishedAtMs = nowMs;
  playCarcassonneSfx("fanfare", soundEnabled);
}

function addHgSeatScoreDelta(
  tally: HgEndGameTallyState,
  seatNos: number[],
  delta: number,
  nowMs: number
) {
  for (const sn of seatNos) {
    tally.displayScores[sn] = (tally.displayScores[sn] ?? 0) + delta;
    tally.seatFlash[sn] = nowMs;
  }
}

function spawnHgSparkleBurst(
  particles: ParticleSystem,
  sx: number,
  sy: number,
  color: string,
  count: number
) {
  for (let i = 0; i < count; i++) {
    const ang = (Math.PI * 2 * i) / count + (i % 3) * 0.2;
    const speed = 35 + (i % 4) * 24;
    particles.spawn({
      x: sx,
      y: sy,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed - 12,
      radius: 2 + (i % 3) * 0.9,
      color: i % 3 === 0 ? "#ffffff" : color,
      life: 0.4 + (i % 3) * 0.14,
      maxLife: 0.72,
    });
  }
}

export function advanceHgEndGameTally(
  tally: HgEndGameTallyState,
  view: CarcassonneHgPlayerView,
  nowMs: number,
  cam: { x: number; y: number; tileSize: number },
  cw: number,
  ch: number,
  particles: ParticleSystem,
  soundEnabled: boolean
): void {
  if (tally.phase !== "tallying") return;
  if (tally.steps.length === 0) {
    tally.phase = "summary";
    tally.finishedAtMs = nowMs;
    return;
  }

  if (tally.stepIndex >= tally.steps.length) {
    for (const s of view.seats) {
      tally.displayScores[s.seatNo] = s.score;
    }
    tally.phase = "summary";
    tally.finishedAtMs = nowMs;
    playCarcassonneSfx("fanfare", soundEnabled);
    return;
  }

  const step = tally.steps[tally.stepIndex];
  const timing = getHgStepTiming(step);
  const elapsed = nowMs - tally.stepStartMs;

  const panAlpha = elapsed < 0 ? 0.08 : 0.14;
  cam.x += (step.focus.x - cam.x) * panAlpha;
  cam.y += (step.focus.y - cam.y) * panAlpha;
  if (elapsed < 0) return;

  const ts = Math.round(cam.tileSize);
  const originX = Math.round(cw / 2 - cam.x * ts - ts / 2);
  const originY = Math.round(ch / 2 - cam.y * ts - ts / 2);

  const primaryWinnerSeat = view.seats.find(
    (s) => s.seatNo === step.winnerSeatNos[0]
  );
  const winnerColor = primaryWinnerSeat
    ? HG_COLOR_META[primaryWinnerSeat.color].light
    : "#fde047";

  if (elapsed >= timing.introMs) {
    const rawIdx = Math.floor(
      (elapsed - timing.introMs) / timing.itemIntervalMs
    );
    const targetSubIdx = Math.min(timing.subCount - 1, rawIdx);

    // Distribute step.points cleanly across sub-ticks
    const totalPts = step.points;
    const perTickBase = Math.floor(totalPts / timing.subCount);
    const rem = totalPts % timing.subCount;

    while (tally.lastSubIndex < targetSubIdx) {
      tally.lastSubIndex += 1;
      const idx = tally.lastSubIndex;
      const tc = step.tileCoords[idx] ?? step.focus;
      const delta = perTickBase + (idx < rem ? 1 : 0);
      if (delta > 0) {
        addHgSeatScoreDelta(tally, step.winnerSeatNos, delta, nowMs);
        playCarcassonneTallyTick(idx, soundEnabled, step.kind === "meadow");
        tally.subBadges.push({
          x: tc.x,
          y: tc.y,
          text: `+${delta}đ`,
          color: "#fef08a",
          bgColor:
            step.kind === "meadow"
              ? "rgba(21, 128, 61, 0.94)"
              : "rgba(3, 105, 161, 0.94)",
          startMs: nowMs,
          durMs: 920,
        });
      }
      const sx = originX + tc.x * ts + ts / 2;
      const sy = originY + tc.y * ts + ts / 2;
      spawnHgSparkleBurst(particles, sx, sy, winnerColor, 9);
    }
  }

  if (
    !tally.outroFired &&
    elapsed >= timing.introMs + timing.subCount * timing.itemIntervalMs
  ) {
    tally.outroFired = true;
    playCarcassonneSfx(
      step.kind === "meadow" ? "farmer_bonus" : "score_chime",
      soundEnabled
    );

    for (const m of step.pieces) {
      if (!step.winnerSeatNos.includes(m.seatNo)) continue;
      const col = HG_COLOR_META[m.color].light;
      const sx = originX + (m.x + m.anchor[0]) * ts;
      const sy = originY + (m.y + m.anchor[1]) * ts;
      spawnHgSparkleBurst(particles, sx, sy, col, 16);
    }

    tally.subBadges.push({
      x: step.focus.x,
      y: step.focus.y - 0.14,
      text: `+${step.points}đ ${step.kind === "hut" ? "Chòi Cá" : "Thợ Săn"}`,
      color: "#fde047",
      bgColor: "rgba(15, 23, 42, 0.96)",
      startMs: nowMs,
      durMs: 1120,
    });
  }

  if (elapsed >= timing.totalMs) {
    for (const m of step.pieces) {
      tally.countedPieceKeys.add(`${m.x},${m.y}|${m.featureId}|${m.seatNo}`);
    }
    tally.stepIndex += 1;
    tally.stepStartMs = nowMs + 120;
    tally.lastSubIndex = -1;
    tally.outroFired = false;
  }
}

function buildHgPerimeterSegments(
  tiles: Array<{ x: number; y: number }>,
  worldToScreen: (gx: number, gy: number) => { sx: number; sy: number },
  ts: number
): Array<[number, number, number, number]> {
  const tileSet = new Set(tiles.map((c) => hgCoordKey(c.x, c.y)));
  const segments: Array<[number, number, number, number]> = [];
  for (const tc of tiles) {
    const { sx, sy } = worldToScreen(tc.x, tc.y);
    if (!tileSet.has(hgCoordKey(tc.x, tc.y - 1))) {
      segments.push([sx, sy, sx + ts, sy]);
    }
    if (!tileSet.has(hgCoordKey(tc.x + 1, tc.y))) {
      segments.push([sx + ts, sy, sx + ts, sy + ts]);
    }
    if (!tileSet.has(hgCoordKey(tc.x, tc.y + 1))) {
      segments.push([sx + ts, sy + ts, sx, sy + ts]);
    }
    if (!tileSet.has(hgCoordKey(tc.x - 1, tc.y))) {
      segments.push([sx, sy + ts, sx, sy]);
    }
  }
  return segments;
}

export function drawHgEndGameTallyBoardOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  now: number,
  tally: HgEndGameTallyState,
  worldToScreen: (gx: number, gy: number) => { sx: number; sy: number },
  ts: number
): void {
  if (tally.phase !== "tallying") return;
  const step = tally.steps[tally.stepIndex];
  if (!step) return;

  const pulse = 0.5 + 0.5 * Math.sin(now * 0.012);

  ctx.save();
  ctx.fillStyle = "rgba(9, 13, 24, 0.34)";
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  ctx.save();
  ctx.fillStyle =
    step.kind === "meadow"
      ? `rgba(132, 204, 22, ${(0.18 + 0.08 * pulse).toFixed(3)})`
      : `rgba(56, 189, 248, ${(0.18 + 0.08 * pulse).toFixed(3)})`;
  for (const tc of step.tileCoords) {
    const { sx, sy } = worldToScreen(tc.x, tc.y);
    drawRoundedRect(ctx, sx + 1, sy + 1, ts - 2, ts - 2, 4);
    ctx.fill();
  }

  const segs = buildHgPerimeterSegments(step.tileCoords, worldToScreen, ts);
  ctx.lineCap = "round";
  ctx.strokeStyle =
    step.kind === "meadow" ? "rgba(163, 230, 53, 0.88)" : "rgba(56, 189, 248, 0.9)";
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 7]);
  ctx.lineDashOffset = -now * 0.045;
  ctx.beginPath();
  for (const [x1, y1, x2, y2] of segs) {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  for (const m of step.pieces) {
    const isWin = step.winnerSeatNos.includes(m.seatNo);
    const { sx, sy } = worldToScreen(m.x, m.y);
    const px = sx + m.anchor[0] * ts;
    const py = sy + m.anchor[1] * ts;
    const col = HG_COLOR_META[m.color].light;
    ctx.beginPath();
    ctx.arc(px, py, ts * (isWin ? 0.24 + 0.04 * pulse : 0.16), 0, Math.PI * 2);
    ctx.lineWidth = isWin ? 3 : 1.5;
    ctx.strokeStyle = isWin ? col : "rgba(148, 163, 184, 0.65)";
    ctx.stroke();
  }
  ctx.restore();

  for (const b of tally.subBadges) {
    const age = now - b.startMs;
    if (age < 0 || age > b.durMs) continue;
    const t = age / b.durMs;
    const alpha = t < 0.15 ? t / 0.15 : t > 0.72 ? (1 - t) / 0.28 : 1;
    const { sx, sy } = worldToScreen(b.x, b.y);
    const px = sx + ts / 2;
    const py = sy + ts * 0.28 - t * 34;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.font = "900 12.5px system-ui, sans-serif";
    const bw = ctx.measureText(b.text).width + 18;
    const bh = 24;
    drawRoundedRect(ctx, px - bw / 2, py - bh / 2, bw, bh, 12);
    ctx.fillStyle = b.bgColor;
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = "#fde047";
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = b.color;
    ctx.fillText(b.text, px, py + 0.5);
    ctx.restore();
  }
}

export function drawHgEndGameTallyHud(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  now: number,
  view: CarcassonneHgPlayerView,
  tally: HgEndGameTallyState,
  hoveredId: string | null,
  regions: HitRegion[]
): void {
  if (tally.phase === "tallying") {
    const step = tally.steps[tally.stepIndex];
    if (!step) return;
    const timing = getHgStepTiming(step);
    const elapsed = Math.max(0, now - tally.stepStartMs);
    const stepProgress = Math.max(0, Math.min(1, elapsed / timing.totalMs));
    const overallProgress =
      (tally.stepIndex + stepProgress) / Math.max(1, tally.steps.length);

    const isShortLandscape = h <= 500;
    const isPortrait = w < 640 && h >= w;
    const winnerNames = step.winnerSeatNos
      .map(
        (sn) => view.seats.find((s) => s.seatNo === sn)?.displayName ?? "Bộ lạc"
      )
      .join(" & ");
    const firstWinner = view.seats.find(
      (s) => s.seatNo === step.winnerSeatNos[0]
    );
    const accentColor = firstWinner
      ? HG_COLOR_META[firstWinner.color].light
      : "#fde047";

    const kindBadgeText = step.kind === "hut" ? "CHÒI CÁ" : "THỢ SĂN";
    const kindBadgeBg = step.kind === "hut" ? "#0284c7" : "#16a34a";

    const barW = Math.min(isPortrait ? w - 20 : 490, w - 24);
    const barH = isShortLandscape ? 54 : isPortrait ? 76 : 66;
    const bx = Math.round((w - barW) / 2);
    const by = Math.round(h - barH - (isPortrait ? 56 : 10));

    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 4;
    drawRoundedRect(ctx, bx, by, barW, barH, 14);
    ctx.fillStyle = "rgba(15, 23, 42, 0.94)";
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = "#fde047";
    ctx.stroke();

    // Progress bar inside top border
    drawRoundedRect(ctx, bx + 10, by + 6, barW - 20, 4, 2);
    ctx.fillStyle = "rgba(51, 65, 85, 0.7)";
    ctx.fill();
    drawRoundedRect(
      ctx,
      bx + 10,
      by + 6,
      Math.max(8, (barW - 20) * overallProgress),
      4,
      2
    );
    ctx.fillStyle = "#fde047";
    ctx.fill();

    const skipW = 72;
    const skipH = 28;
    const skipX = bx + barW - skipW - 10;
    const skipY = by + Math.round((barH - skipH) / 2) + 2;
    drawRoundedRect(ctx, skipX, skipY, skipW, skipH, 8);
    ctx.fillStyle =
      hoveredId === "btn_skip_tally" ? "#f59e0b" : "rgba(30, 41, 59, 0.95)";
    ctx.fill();
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = hoveredId === "btn_skip_tally" ? "#0f172a" : "#fef08a";
    ctx.font = "900 10.5px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Bỏ qua ⏭", skipX + skipW / 2, skipY + skipH / 2 + 0.5);
    regions.push({
      id: "btn_skip_tally",
      shape: "rect",
      x: skipX,
      y: skipY,
      width: skipW,
      height: skipH,
    });

    const contentX = bx + 12;
    const contentMaxW = Math.max(100, skipX - contentX - 10);

    ctx.font = "900 9.5px system-ui, sans-serif";
    const pillW = ctx.measureText(kindBadgeText).width + 14;
    const pillY = by + (isShortLandscape ? 14 : 16);
    drawRoundedRect(ctx, contentX, pillY, pillW, 18, 6);
    ctx.fillStyle = kindBadgeBg;
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillText(kindBadgeText, contentX + pillW / 2, pillY + 9.5);

    ctx.textAlign = "left";
    ctx.fillStyle = "#94a3b8";
    ctx.font = "800 10px system-ui, sans-serif";
    ctx.fillText(
      `TỔNG KẾT CUỐI VÁN • ${tally.stepIndex + 1}/${tally.steps.length}`,
      contentX + pillW + 8,
      pillY + 9.5,
      Math.max(40, contentMaxW - pillW - 8)
    );

    const detailY = by + (isShortLandscape ? 41 : 47);
    ctx.fillStyle = accentColor;
    ctx.font = `900 ${isShortLandscape ? 11.5 : 12.5}px system-ui, sans-serif`;
    ctx.fillText(`${winnerNames}: ${step.detailVi}`, contentX, detailY, contentMaxW);

    if (isPortrait) {
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "600 10px system-ui, sans-serif";
      ctx.fillText(step.titleVi, contentX, by + 63, contentMaxW);
    }
    ctx.restore();
    return;
  }

  if (tally.phase === "inspect_board") {
    const hasSteps = tally.steps.length > 0;
    const btnSummaryW = 132;
    const btnReplayW = hasSteps ? 140 : 0;
    const gap = hasSteps ? 8 : 0;
    const barW = btnSummaryW + btnReplayW + gap + 16;
    const barH = 44;
    const bx = Math.round((w - barW) / 2);
    const by = Math.round(h - barH - (w < 640 && h >= w ? 56 : 12));

    ctx.save();
    drawRoundedRect(ctx, bx, by, barW, barH, 13);
    ctx.fillStyle = "rgba(15, 23, 42, 0.94)";
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = "#fde047";
    ctx.stroke();

    const sX = bx + 8;
    const sY = by + 6;
    drawRoundedRect(ctx, sX, sY, btnSummaryW, 32, 8);
    ctx.fillStyle = hoveredId === "btn_show_summary" ? "#fde047" : "#f59e0b";
    ctx.fill();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#0f172a";
    ctx.font = "900 11px system-ui, sans-serif";
    ctx.fillText("Bảng Tổng Kết", sX + btnSummaryW / 2, sY + 16.5);
    regions.push({
      id: "btn_show_summary",
      shape: "rect",
      x: sX,
      y: sY,
      width: btnSummaryW,
      height: 32,
    });

    if (hasSteps) {
      const rX = sX + btnSummaryW + gap;
      drawRoundedRect(ctx, rX, sY, btnReplayW, 32, 8);
      ctx.fillStyle =
        hoveredId === "btn_replay_tally" ? "#334155" : "rgba(30, 41, 59, 0.95)";
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = "#38bdf8";
      ctx.stroke();
      ctx.fillStyle = "#e0f2fe";
      ctx.font = "800 11px system-ui, sans-serif";
      ctx.fillText("Xem Lại Tính Điểm", rX + btnReplayW / 2, sY + 16.5);
      regions.push({
        id: "btn_replay_tally",
        shape: "rect",
        x: rX,
        y: sY,
        width: btnReplayW,
        height: 32,
      });
    }

    ctx.restore();
  }
}
