import {
  drawRoundedRect,
  type HitRegion,
  type ParticleSystem,
} from "@/canvas/engine";
import { drawCarcassonneMeeple2D } from "@/canvas/carcassonne-art";
import {
  playCarcassonneSfx,
  playCarcassonneTallyTick,
} from "@/canvas/carcassonne-fx";
import {
  CARCASSONNE_COLOR_META,
  coordKey,
  type CarcassonnePlayerView,
  type EndGameScoringStep,
} from "@/cartridges/carcassonne";

export type EndGamePhase = "idle" | "tallying" | "summary" | "inspect_board";

export interface EndGameSubBadge {
  x: number;
  y: number;
  text: string;
  color: string;
  bgColor: string;
  startMs: number;
  durMs: number;
}

export interface EndGameTallyState {
  phase: EndGamePhase;
  matchKey: string;
  steps: EndGameScoringStep[];
  stepIndex: number;
  stepStartMs: number;
  lastSubIndex: number;
  outroFired: boolean;
  baseScores: Record<number, number>;
  displayScores: Record<number, number>;
  seatFlash: Record<number, { delta: number; untilMs: number }>;
  countedMeepleKeys: Set<string>;
  subBadges: EndGameSubBadge[];
  finishedAtMs: number;
}

export function createInitialEndGameTallyState(): EndGameTallyState {
  return {
    phase: "idle",
    matchKey: "",
    steps: [],
    stepIndex: 0,
    stepStartMs: 0,
    lastSubIndex: -1,
    outroFired: false,
    baseScores: {},
    displayScores: {},
    seatFlash: {},
    countedMeepleKeys: new Set(),
    subBadges: [],
    finishedAtMs: 0,
  };
}

function getStepTiming(step: EndGameScoringStep): {
  introMs: number;
  itemIntervalMs: number;
  subCount: number;
  outroMs: number;
  totalMs: number;
} {
  if (step.kind === "field") {
    const subCount = Math.max(1, step.completedCities?.length ?? 1);
    const introMs = 480;
    const itemIntervalMs = 580;
    const outroMs = 740;
    return {
      introMs,
      itemIntervalMs,
      subCount,
      outroMs,
      totalMs: introMs + subCount * itemIntervalMs + outroMs,
    };
  }
  const subCount = Math.max(1, step.tileCoords.length);
  const introMs = 360;
  const itemIntervalMs = Math.max(145, Math.min(250, Math.floor(1100 / subCount)));
  const outroMs = 640;
  return {
    introMs,
    itemIntervalMs,
    subCount,
    outroMs,
    totalMs: introMs + subCount * itemIntervalMs + outroMs,
  };
}

export function computeEndGameMatchKey(view: CarcassonnePlayerView): string {
  const tileCount = Object.keys(view.board).length;
  const scoreSig = view.seats.map((s) => `${s.seatNo}:${s.score}`).join(",");
  return `${view.turnNumber}|${tileCount}|${scoreSig}|${view.endGameScoringSteps.length}`;
}

export function startEndGameTally(
  tally: EndGameTallyState,
  view: CarcassonnePlayerView,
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
  tally.countedMeepleKeys = new Set();
  tally.subBadges = [];
  tally.finishedAtMs = 0;
  tally.phase = steps.length > 0 ? "tallying" : "summary";
}

export function skipEndGameTally(
  tally: EndGameTallyState,
  view: CarcassonnePlayerView,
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

function addSeatScoreDelta(
  tally: EndGameTallyState,
  seatNos: number[],
  delta: number,
  nowMs: number
): void {
  if (delta <= 0) return;
  for (const sn of seatNos) {
    tally.displayScores[sn] = (tally.displayScores[sn] ?? 0) + delta;
    const prev = tally.seatFlash[sn];
    const accum = prev && prev.untilMs > nowMs ? prev.delta + delta : delta;
    tally.seatFlash[sn] = { delta: accum, untilMs: nowMs + 1150 };
  }
}

function spawnSparkleBurst(
  particles: ParticleSystem,
  sx: number,
  sy: number,
  color: string,
  count = 16
): void {
  const palette = ["#fde047", "#ffffff", color, "#fbbf24"];
  for (let i = 0; i < count; i++) {
    const ang = (Math.PI * 2 * i) / count + (i % 3) * 0.14;
    const spd = 48 + (i % 4) * 28;
    particles.spawn({
      x: sx,
      y: sy,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 18,
      radius: 2.2 + (i % 3) * 0.9,
      color: palette[i % palette.length],
      life: 0.55 + (i % 3) * 0.16,
      maxLife: 1.0,
    });
  }
}

function spawnCelebrationConfetti(
  particles: ParticleSystem,
  w: number,
  h: number
): void {
  const colors = ["#fde047", "#38bdf8", "#4ade80", "#f472b6", "#fb923c", "#ffffff"];
  for (let i = 0; i < 48; i++) {
    const x = w * (0.15 + ((i * 37) % 70) / 100);
    const y = h * (0.18 + ((i * 23) % 24) / 100);
    const ang = -Math.PI / 2 + ((i % 11) - 5) * 0.22;
    const spd = 75 + (i % 5) * 32;
    particles.spawn({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 10,
      radius: 2.8 + (i % 3) * 1.1,
      color: colors[i % colors.length],
      life: 1.0 + (i % 4) * 0.25,
      maxLife: 1.75,
    });
  }
}

export function stepEndGameTally(
  tally: EndGameTallyState,
  view: CarcassonnePlayerView,
  nowMs: number,
  dt: number,
  w: number,
  h: number,
  cam: { x: number; y: number; tileSize: number },
  particles: ParticleSystem,
  soundEnabled: boolean
): void {
  // Prune expired sub-badges
  tally.subBadges = tally.subBadges.filter((b) => nowMs - b.startMs <= b.durMs);

  if (tally.phase !== "tallying") return;
  if (tally.stepIndex >= tally.steps.length) {
    // Final sync with exact server scores
    for (const s of view.seats) {
      tally.displayScores[s.seatNo] = s.score;
    }
    tally.phase = "summary";
    tally.finishedAtMs = nowMs;
    playCarcassonneSfx("fanfare", soundEnabled);
    spawnCelebrationConfetti(particles, w, h);
    return;
  }

  const step = tally.steps[tally.stepIndex];
  const timing = getStepTiming(step);
  const elapsed = nowMs - tally.stepStartMs;

  // Smoothly pan & zoom camera so the active scored feature + completed cities fit comfortably
  const allPoints: Array<{ x: number; y: number }> = [...step.tileCoords];
  if (step.completedCities) {
    for (const c of step.completedCities) {
      allPoints.push(...c.tiles);
    }
  }
  for (const m of step.meeples) {
    allPoints.push({ x: m.x, y: m.y });
  }
  if (allPoints.length > 0) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const pt of allPoints) {
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    }
    const spanX = Math.max(2.6, maxX - minX + 2.4);
    const spanY = Math.max(2.6, maxY - minY + 2.6);
    const isShortLandscape = h <= 500;
    const availW = Math.max(220, w - 40);
    const availH = Math.max(160, h - (isShortLandscape ? 128 : 185));
    const maxTs = isShortLandscape ? 78 : 96;
    const minTs = isShortLandscape ? 42 : 48;
    const targetTs = Math.max(
      minTs,
      Math.min(maxTs, Math.min(availW / spanX, availH / spanY))
    );
    const targetX = (minX + maxX) / 2;
    const targetY = (minY + maxY) / 2 + (isShortLandscape ? 0.12 : 0.08);

    const k = 1 - Math.exp(-5.2 * Math.max(0.001, dt));
    cam.x += (targetX - cam.x) * k;
    cam.y += (targetY - cam.y) * k;
    cam.tileSize += (targetTs - cam.tileSize) * k;
  }

  if (elapsed < 0) return;

  const ts = Math.round(cam.tileSize);
  const originX = Math.round(w / 2 - cam.x * ts - ts / 2);
  const originY = Math.round(h / 2 - cam.y * ts - ts / 2);

  const primaryWinnerSeat = view.seats.find(
    (s) => s.seatNo === step.winnerSeatNos[0]
  );
  const winnerColor = primaryWinnerSeat
    ? CARCASSONNE_COLOR_META[primaryWinnerSeat.color].light
    : "#fde047";

  // Trigger sequential sub-item ticks (+3 for each Farmer city, +1 for each tile of road/city/monastery/garden)
  if (elapsed >= timing.introMs) {
    const rawIdx = Math.floor((elapsed - timing.introMs) / timing.itemIntervalMs);
    const targetSubIdx = Math.min(timing.subCount - 1, rawIdx);

    while (tally.lastSubIndex < targetSubIdx) {
      tally.lastSubIndex += 1;
      const idx = tally.lastSubIndex;

      if (step.kind === "field" && step.completedCities && step.completedCities[idx]) {
        const city = step.completedCities[idx];
        addSeatScoreDelta(tally, step.winnerSeatNos, 3, nowMs);
        playCarcassonneTallyTick(idx, soundEnabled, true);
        tally.subBadges.push({
          x: city.center.x,
          y: city.center.y,
          text: "+3đ",
          color: "#fef08a",
          bgColor: "rgba(21, 128, 61, 0.94)",
          startMs: nowMs,
          durMs: 1150,
        });
        const sx = originX + city.center.x * ts + ts / 2;
        const sy = originY + city.center.y * ts + ts / 2;
        spawnSparkleBurst(particles, sx, sy, "#4ade80", 16);
      } else {
        const tc = step.tileCoords[idx] ?? step.focus;
        const isLastTile = idx === timing.subCount - 1;
        const pennantBonus =
          step.kind === "city" && isLastTile ? step.pennants ?? 0 : 0;
        const delta = 1 + pennantBonus;
        addSeatScoreDelta(tally, step.winnerSeatNos, delta, nowMs);
        playCarcassonneTallyTick(idx, soundEnabled, false);
        tally.subBadges.push({
          x: tc.x,
          y: tc.y,
          text: pennantBonus > 0 ? `+${delta}đ` : "+1đ",
          color: "#ffffff",
          bgColor:
            step.kind === "city"
              ? "rgba(180, 83, 9, 0.94)"
              : step.kind === "monastery"
                ? "rgba(161, 98, 7, 0.94)"
                : step.kind === "garden"
                  ? "rgba(190, 24, 93, 0.94)"
                  : "rgba(30, 64, 175, 0.94)",
          startMs: nowMs,
          durMs: 850,
        });
        const sx = originX + tc.x * ts + ts / 2;
        const sy = originY + tc.y * ts + ts / 2;
        spawnSparkleBurst(particles, sx, sy, winnerColor, 8);
      }
    }
  }

  // Trigger outro burst when all sub-items in this step are counted
  if (!tally.outroFired && elapsed >= timing.introMs + timing.subCount * timing.itemIntervalMs) {
    tally.outroFired = true;
    playCarcassonneSfx(
      step.kind === "field" ? "farmer_bonus" : "score_chime",
      soundEnabled
    );

    // Total callout badge popping from each winning meeple
    for (const m of step.meeples) {
      if (!step.winnerSeatNos.includes(m.seatNo)) continue;
      const col = CARCASSONNE_COLOR_META[m.color].light;
      const sx = originX + (m.x + m.anchor[0]) * ts;
      const sy = originY + (m.y + m.anchor[1]) * ts;
      spawnSparkleBurst(particles, sx, sy, col, 18);
    }

    tally.subBadges.push({
      x: step.focus.x,
      y: step.focus.y - 0.15,
      text: `+${step.points}đ ${
        step.kind === "field"
          ? "Nông dân"
          : step.kind === "city"
            ? "Thành"
            : step.kind === "road"
              ? "Đường"
              : step.kind === "monastery"
                ? "Tu viện"
                : "Vườn hoa"
      }`,
      color: "#fde047",
      bgColor: "rgba(15, 23, 42, 0.96)",
      startMs: nowMs,
      durMs: 1100,
    });
  }

  // Advance to next step
  if (elapsed >= timing.totalMs) {
    for (const m of step.meeples) {
      tally.countedMeepleKeys.add(`${m.x},${m.y}|${m.featureId}|${m.seatNo}`);
    }
    tally.stepIndex += 1;
    tally.stepStartMs = nowMs + 120;
    tally.lastSubIndex = -1;
    tally.outroFired = false;
  }
}

function buildPerimeterSegments(
  tiles: Array<{ x: number; y: number }>,
  worldToScreen: (gx: number, gy: number) => { sx: number; sy: number },
  ts: number
): Array<[number, number, number, number]> {
  const tileSet = new Set(tiles.map((c) => coordKey(c.x, c.y)));
  const segments: Array<[number, number, number, number]> = [];
  for (const tc of tiles) {
    const { sx, sy } = worldToScreen(tc.x, tc.y);
    if (!tileSet.has(coordKey(tc.x, tc.y - 1))) {
      segments.push([sx, sy, sx + ts, sy]);
    }
    if (!tileSet.has(coordKey(tc.x + 1, tc.y))) {
      segments.push([sx + ts, sy, sx + ts, sy + ts]);
    }
    if (!tileSet.has(coordKey(tc.x, tc.y + 1))) {
      segments.push([sx + ts, sy + ts, sx, sy + ts]);
    }
    if (!tileSet.has(coordKey(tc.x - 1, tc.y))) {
      segments.push([sx, sy + ts, sx, sy]);
    }
  }
  return segments;
}

export function drawEndGameTallyBoardOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  now: number,
  tally: EndGameTallyState,
  worldToScreen: (gx: number, gy: number) => { sx: number; sy: number },
  ts: number
): void {
  if (tally.phase !== "tallying") return;
  const step = tally.steps[tally.stepIndex];
  if (!step) return;

  const timing = getStepTiming(step);
  const elapsed = Math.max(0, now - tally.stepStartMs);
  const pulse = 0.5 + 0.5 * Math.sin(now * 0.012);
  const activeSubIdx =
    elapsed < timing.introMs
      ? -1
      : Math.min(
          timing.subCount - 1,
          Math.floor((elapsed - timing.introMs) / timing.itemIntervalMs)
        );

  // 1. Soft theatrical spotlight veil over the rest of the board
  ctx.save();
  ctx.fillStyle = "rgba(9, 13, 24, 0.34)";
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  // 2. Highlight feature tiles according to scoring kind
  ctx.save();
  if (step.kind === "field") {
    // Field meadow emerald-lime glow
    ctx.fillStyle = `rgba(132, 204, 22, ${(0.18 + 0.08 * pulse).toFixed(3)})`;
    for (const tc of step.tileCoords) {
      const { sx, sy } = worldToScreen(tc.x, tc.y);
      drawRoundedRect(ctx, sx + 1, sy + 1, ts - 2, ts - 2, 4);
      ctx.fill();
    }

    const fieldSegs = buildPerimeterSegments(step.tileCoords, worldToScreen, ts);
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(163, 230, 53, 0.85)";
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 7]);
    ctx.lineDashOffset = -now * 0.045;
    ctx.beginPath();
    for (const [x1, y1, x2, y2] of fieldSegs) {
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Highlight each COMPLETED city bordering the field as it is counted (+3, +3, +3...)
    const cities = step.completedCities ?? [];
    const anchorMeeple =
      step.meeples.find((m) => step.winnerSeatNos.includes(m.seatNo)) ??
      step.meeples[0];
    const farmerScreen = anchorMeeple
      ? (() => {
          const p = worldToScreen(anchorMeeple.x, anchorMeeple.y);
          return {
            x: p.sx + anchorMeeple.anchor[0] * ts,
            y: p.sy + anchorMeeple.anchor[1] * ts,
          };
        })()
      : (() => {
          const p = worldToScreen(step.focus.x, step.focus.y);
          return { x: p.sx + ts / 2, y: p.sy + ts / 2 };
        })();

    cities.forEach((city, idx) => {
      const counted = idx <= activeSubIdx;
      const isCurrent = idx === activeSubIdx;
      const segs = buildPerimeterSegments(city.tiles, worldToScreen, ts);

      // Fill each tile of this completed city
      ctx.save();
      ctx.fillStyle = isCurrent
        ? `rgba(250, 204, 21, ${(0.34 + 0.14 * pulse).toFixed(3)})`
        : counted
          ? "rgba(250, 204, 21, 0.22)"
          : "rgba(255, 255, 255, 0.08)";
      for (const tc of city.tiles) {
        const { sx, sy } = worldToScreen(tc.x, tc.y);
        drawRoundedRect(ctx, sx + 1, sy + 1, ts - 2, ts - 2, 4);
        ctx.fill();
      }

      // Perimeter border
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.shadowColor = counted ? "#f59e0b" : "rgba(255,255,255,0.2)";
      ctx.shadowBlur = isCurrent ? 18 : counted ? 10 : 0;
      ctx.strokeStyle = isCurrent
        ? "#fef08a"
        : counted
          ? "#f59e0b"
          : "rgba(226, 232, 240, 0.45)";
      ctx.lineWidth = isCurrent ? 4.5 : counted ? 3 : 1.6;
      ctx.beginPath();
      for (const [x1, y1, x2, y2] of segs) {
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
      }
      ctx.stroke();

      if (counted) {
        // Golden supply curve linking the Farmer to this counted Completed City
        const cp = worldToScreen(city.center.x, city.center.y);
        const cx = cp.sx + ts / 2;
        const cy = cp.sy + ts / 2;
        const midX = (farmerScreen.x + cx) / 2;
        const midY = (farmerScreen.y + cy) / 2 - Math.min(48, Math.hypot(cx - farmerScreen.x, cy - farmerScreen.y) * 0.22);

        ctx.shadowBlur = isCurrent ? 14 : 6;
        ctx.shadowColor = "#fde047";
        ctx.strokeStyle = isCurrent
          ? "rgba(254, 240, 138, 0.95)"
          : "rgba(250, 204, 21, 0.55)";
        ctx.lineWidth = isCurrent ? 3.2 : 2;
        ctx.setLineDash([8, 6]);
        ctx.lineDashOffset = -now * 0.07;
        ctx.beginPath();
        ctx.moveTo(farmerScreen.x, farmerScreen.y);
        ctx.quadraticCurveTo(midX, midY, cx, cy);
        ctx.stroke();
        ctx.setLineDash([]);

        // City counted badge ("#1 +3đ")
        const badgeTxt = `+3đ`;
        ctx.shadowBlur = 6;
        ctx.shadowColor = "rgba(0,0,0,0.65)";
        ctx.font = "900 11px system-ui, sans-serif";
        const bw = Math.max(36, ctx.measureText(badgeTxt).width + 14);
        const bh = 22;
        drawRoundedRect(ctx, cx - bw / 2, cy - bh / 2, bw, bh, 11);
        ctx.fillStyle = isCurrent ? "#16a34a" : "rgba(15, 23, 42, 0.9)";
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = "#fde047";
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#fef08a";
        ctx.fillText(badgeTxt, cx, cy + 0.5);
      }
      ctx.restore();
    });
  } else if (step.kind === "monastery" || step.kind === "garden") {
    const isGarden = step.kind === "garden";
    const mainCol = isGarden ? "#f472b6" : "#fde047";
    const { sx: fx, sy: fy } = worldToScreen(step.focus.x, step.focus.y);

    // 3x3 dashed sanctuary boundary (showing both filled & empty slots)
    ctx.setLineDash([7, 5]);
    ctx.lineDashOffset = -now * 0.04;
    drawRoundedRect(ctx, fx - ts + 2, fy - ts + 2, ts * 3 - 4, ts * 3 - 4, 10);
    ctx.strokeStyle = mainCol;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.setLineDash([]);

    // Illuminate counted tiles 1..pts sequentially
    step.tileCoords.forEach((tc, idx) => {
      if (idx > activeSubIdx) return;
      const isCur = idx === activeSubIdx;
      const { sx, sy } = worldToScreen(tc.x, tc.y);
      drawRoundedRect(ctx, sx + 2, sy + 2, ts - 4, ts - 4, 6);
      ctx.fillStyle = isGarden
        ? isCur
          ? "rgba(244, 114, 182, 0.36)"
          : "rgba(244, 114, 182, 0.2)"
        : isCur
          ? "rgba(250, 204, 21, 0.36)"
          : "rgba(250, 204, 21, 0.18)";
      ctx.fill();
      ctx.lineWidth = isCur ? 3 : 1.6;
      ctx.strokeStyle = mainCol;
      ctx.stroke();

      // Count number chip in corner of counted 3x3 tile
      const r = 10;
      ctx.beginPath();
      ctx.arc(sx + ts - 13, sy + 13, r, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = mainCol;
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 10px system-ui, sans-serif";
      ctx.fillText(String(idx + 1), sx + ts - 13, sy + 13.5);
    });
  } else {
    // Incomplete Road or Incomplete City
    const isCity = step.kind === "city";
    const accent = isCity ? "#fbbf24" : "#60a5fa";
    const segs = buildPerimeterSegments(step.tileCoords, worldToScreen, ts);

    step.tileCoords.forEach((tc, idx) => {
      const counted = idx <= activeSubIdx;
      const isCur = idx === activeSubIdx;
      const { sx, sy } = worldToScreen(tc.x, tc.y);
      drawRoundedRect(ctx, sx + 2, sy + 2, ts - 4, ts - 4, 5);
      ctx.fillStyle = isCity
        ? isCur
          ? "rgba(251, 191, 36, 0.38)"
          : counted
            ? "rgba(251, 191, 36, 0.2)"
            : "rgba(251, 191, 36, 0.08)"
        : isCur
          ? "rgba(96, 165, 250, 0.38)"
          : counted
            ? "rgba(96, 165, 250, 0.2)"
            : "rgba(96, 165, 250, 0.08)";
      ctx.fill();

      if (counted) {
        const r = 10;
        ctx.beginPath();
        ctx.arc(sx + ts - 13, sy + 13, r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = accent;
        ctx.stroke();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#ffffff";
        ctx.font = "900 10px system-ui, sans-serif";
        ctx.fillText(String(idx + 1), sx + ts - 13, sy + 13.5);
      }
    });

    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.shadowColor = accent;
    ctx.shadowBlur = 12;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    for (const [x1, y1, x2, y2] of segs) {
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
    }
    ctx.stroke();
  }
  ctx.restore();

  // 3. Spotlight & Elastic Hop on every Meeple in the current scoring step
  for (const m of step.meeples) {
    const { sx, sy } = worldToScreen(m.x, m.y);
    const mx = sx + m.anchor[0] * ts;
    const my = sy + m.anchor[1] * ts;
    const isWinner = step.winnerSeatNos.includes(m.seatNo);
    const meta = CARCASSONNE_COLOR_META[m.color];
    const isFarmer = m.featureKind === "field";

    const outroStart = timing.introMs + timing.subCount * timing.itemIntervalMs;
    let hopY = 0;
    let scale = isWinner ? 1.18 : 0.92;
    if (isWinner) {
      if (elapsed >= outroStart) {
        const ot = Math.min(1, (elapsed - outroStart) / Math.max(1, timing.outroMs));
        hopY = -Math.sin(ot * Math.PI) * Math.max(10, ts * 0.22);
        scale = 1.2 + 0.14 * Math.sin(ot * Math.PI);
      } else {
        hopY = -Math.abs(Math.sin(now * 0.008)) * Math.max(4, ts * 0.09);
      }
    }

    ctx.save();
    // Glowing spotlight halo ring under active meeple
    ctx.beginPath();
    ctx.arc(mx, my, Math.max(14, ts * 0.24) * (0.94 + 0.1 * pulse), 0, Math.PI * 2);
    ctx.fillStyle = isWinner
      ? "rgba(250, 204, 21, 0.28)"
      : "rgba(148, 163, 184, 0.18)";
    ctx.fill();
    ctx.lineWidth = isWinner ? 2.6 : 1.5;
    ctx.strokeStyle = isWinner ? "#fde047" : "#94a3b8";
    ctx.stroke();

    // Redraw magnified hopping meeple cleanly above the spotlight veil
    ctx.globalAlpha = isWinner ? 1 : 0.65;
    ctx.translate(mx, my + hopY);
    ctx.scale(scale, scale);
    drawCarcassonneMeeple2D(
      ctx,
      0,
      0,
      Math.max(18, ts * 0.26),
      m.color,
      m.meepleType,
      isFarmer
    );
    ctx.restore();

    if (isWinner) {
      // Crisp colored pulse ring expanding outward
      const ringT = (now * 0.0014) % 1;
      ctx.save();
      ctx.globalAlpha = (1 - ringT) * 0.75;
      ctx.beginPath();
      ctx.arc(mx, my, Math.max(12, ts * 0.2) + ringT * ts * 0.34, 0, Math.PI * 2);
      ctx.lineWidth = 2.2 * (1 - ringT) + 0.8;
      ctx.strokeStyle = meta.light;
      ctx.stroke();
      ctx.restore();
    }
  }

  // 4. Floating sub-count badges ("+3đ", "+1đ", "+6đ Nông dân")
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

export function drawEndGameTallyHud(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  now: number,
  view: CarcassonnePlayerView,
  tally: EndGameTallyState,
  hoveredId: string | null,
  regions: HitRegion[]
): void {
  if (tally.phase === "tallying") {
    const step = tally.steps[tally.stepIndex];
    if (!step) return;
    const timing = getStepTiming(step);
    const elapsed = Math.max(0, now - tally.stepStartMs);
    const stepProgress = Math.max(0, Math.min(1, elapsed / timing.totalMs));
    const overallProgress =
      (tally.stepIndex + stepProgress) / Math.max(1, tally.steps.length);

    const isShortLandscape = h <= 500;
    const isPortrait = w < 640 && h >= w;
    const winnerNames = step.winnerSeatNos
      .map((sn) => view.seats.find((s) => s.seatNo === sn)?.displayName ?? "Người chơi")
      .join(" & ");
    const firstWinner = view.seats.find((s) => s.seatNo === step.winnerSeatNos[0]);
    const accentColor = firstWinner
      ? CARCASSONNE_COLOR_META[firstWinner.color].light
      : "#fde047";

    const kindBadgeText =
      step.kind === "field"
        ? "NÔNG DÂN"
        : step.kind === "city"
          ? "THÀNH DỞ"
          : step.kind === "road"
            ? "ĐƯỜNG DỞ"
            : step.kind === "monastery"
              ? "TU VIỆN"
              : "VƯỜN HOA";

    const kindBadgeBg =
      step.kind === "field"
        ? "#16a34a"
        : step.kind === "city"
          ? "#d97706"
          : step.kind === "road"
            ? "#2563eb"
            : step.kind === "monastery"
              ? "#ca8a04"
              : "#db2777";

    const pad = 10;
    const barW = Math.min(isPortrait ? w - 20 : 490, w - 24);
    const barH = isShortLandscape ? 54 : isPortrait ? 76 : 66;
    const bx = Math.round((w - barW) / 2);
    // Keep clear of bottom-left zoom buttons on narrow mobile portrait by lifting above them
    const by = Math.round(
      h - barH - (isPortrait ? 52 : pad)
    );

    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 4;
    drawRoundedRect(ctx, bx, by, barW, barH, 14);
    ctx.fillStyle = "rgba(15, 23, 42, 0.94)";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#fde047";
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Progress bar along top interior edge
    const progW = barW - 24;
    const progX = bx + 12;
    const progY = by + 6;
    drawRoundedRect(ctx, progX, progY, progW, 4, 2);
    ctx.fillStyle = "rgba(51, 65, 85, 0.9)";
    ctx.fill();
    drawRoundedRect(ctx, progX, progY, Math.max(8, progW * overallProgress), 4, 2);
    ctx.fillStyle = "#fde047";
    ctx.fill();

    // Skip button on right side
    const skipW = isShortLandscape ? 78 : 88;
    const skipH = isShortLandscape ? 30 : 34;
    const skipX = bx + barW - skipW - 10;
    const skipY = by + Math.round((barH - skipH) / 2) + 3;
    const isSkipHov = hoveredId === "btn_skip_tally";

    drawRoundedRect(ctx, skipX, skipY, skipW, skipH, 9);
    ctx.fillStyle = isSkipHov ? "#fde047" : "rgba(30, 41, 59, 0.95)";
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = isSkipHov ? "#fef08a" : "#64748b";
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = isSkipHov ? "#0f172a" : "#e2e8f0";
    ctx.font = "900 11px system-ui, sans-serif";
    ctx.fillText("Bỏ qua →", skipX + skipW / 2, skipY + skipH / 2 + 0.5);

    regions.push({
      id: "btn_skip_tally",
      shape: "rect",
      x: skipX,
      y: skipY,
      width: skipW,
      height: skipH,
    });

    // Left content area
    const contentX = bx + 12;
    const contentMaxW = skipX - contentX - 10;

    // Kind pill + step counter
    ctx.font = "900 9.5px system-ui, sans-serif";
    const pillW = ctx.measureText(kindBadgeText).width + 14;
    const pillY = by + (isShortLandscape ? 14 : 16);
    drawRoundedRect(ctx, contentX, pillY, pillW, 18, 6);
    ctx.fillStyle = kindBadgeBg;
    ctx.fill();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(kindBadgeText, contentX + pillW / 2, pillY + 9.5);

    ctx.textAlign = "left";
    ctx.fillStyle = "#94a3b8";
    ctx.font = "800 10px system-ui, sans-serif";
    ctx.fillText(
      `TÍNH ĐIỂM CUỐI VÁN • ${tally.stepIndex + 1}/${tally.steps.length}`,
      contentX + pillW + 8,
      pillY + 9.5,
      Math.max(40, contentMaxW - pillW - 8)
    );

    // Winner + formula detail line
    const detailY = by + (isShortLandscape ? 41 : isPortrait ? 47 : 47);
    ctx.fillStyle = accentColor;
    ctx.font = `900 ${isShortLandscape ? 11.5 : 12.5}px system-ui, sans-serif`;
    const mainLine = `${winnerNames}: ${step.detailVi}`;
    ctx.fillText(mainLine, contentX, detailY, contentMaxW);

    if (isPortrait) {
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "600 10px system-ui, sans-serif";
      ctx.fillText(step.titleVi, contentX, by + 63, contentMaxW);
    }

    ctx.restore();
    return;
  }

  if (tally.phase === "inspect_board") {
    // Compact floating pill at bottom-center to reopen Summary or Replay End-Game Tally
    const hasSteps = tally.steps.length > 0;
    const btnSummaryW = 132;
    const btnReplayW = hasSteps ? 140 : 0;
    const gap = hasSteps ? 8 : 0;
    const barW = btnSummaryW + btnReplayW + gap + 16;
    const barH = 44;
    const bx = Math.round((w - barW) / 2);
    const by = Math.round(h - barH - (w < 640 && h >= w ? 52 : 12));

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
