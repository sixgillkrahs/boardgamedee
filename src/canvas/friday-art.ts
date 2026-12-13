import { drawRoundedRect } from "@/canvas/engine";
import {
  FRIDAY_ABILITY_META,
  FRIDAY_AGING_META,
  type FridayAbilityId,
  type FridayAgingEffect,
  type FridayFightingCard,
  type FridayHazardCard,
  type FridayPhase,
  type FridayPirateCard,
  type FridayTier,
} from "@/cartridges/friday";

const INK = "#1a140d";

let fridayHazardsImg: HTMLImageElement | null = null;
let fridaySkillsImg: HTMLImageElement | null = null;
let fridayStatesImg: HTMLImageElement | null = null;
let fridayPhasesImg: HTMLImageElement | null = null;
let fridayPiratesImg: HTMLImageElement | null = null;
let fridayRobinsonImg: HTMLImageElement | null = null;

function loadCachedImg(
  ref: HTMLImageElement | null,
  setter: (img: HTMLImageElement) => void,
  src: string
): HTMLImageElement | null {
  if (typeof window === "undefined") return null;
  if (!ref) {
    const img = new Image();
    img.src = src;
    setter(img);
    ref = img;
  }
  return ref.complete && ref.naturalWidth > 0 ? ref : null;
}

export function getFridayHazardsImg(): HTMLImageElement | null {
  return loadCachedImg(
    fridayHazardsImg,
    (img) => {
      fridayHazardsImg = img;
    },
    "/sprites/friday-hazards.webp?v=2"
  );
}

export function getFridaySkillsImg(): HTMLImageElement | null {
  return loadCachedImg(
    fridaySkillsImg,
    (img) => {
      fridaySkillsImg = img;
    },
    "/sprites/friday-skills.webp?v=2"
  );
}

export function getFridayStatesImg(): HTMLImageElement | null {
  return loadCachedImg(
    fridayStatesImg,
    (img) => {
      fridayStatesImg = img;
    },
    "/sprites/friday-states.webp?v=2"
  );
}

export function getFridayPhasesImg(): HTMLImageElement | null {
  return loadCachedImg(
    fridayPhasesImg,
    (img) => {
      fridayPhasesImg = img;
    },
    "/sprites/friday-phases.webp"
  );
}

export function getFridayPiratesImg(): HTMLImageElement | null {
  return loadCachedImg(
    fridayPiratesImg,
    (img) => {
      fridayPiratesImg = img;
    },
    "/sprites/friday-pirates.webp"
  );
}

export function getFridayRobinsonImg(): HTMLImageElement | null {
  return loadCachedImg(
    fridayRobinsonImg,
    (img) => {
      fridayRobinsonImg = img;
    },
    "/sprites/friday-robinson.webp"
  );
}

export const FRIDAY_PIRATE_ATLAS_CELL: Record<string, [number, number]> = {
  pirate_aging_2: [0, 0],
  pirate_20: [1, 0],
  pirate_25: [0, 1],
  pirate_cost_2: [1, 1],
  pirate_remaining_hazards: [0, 2],
  pirate_30: [1, 2],
  pirate_half_cards: [0, 3],
  pirate_35: [1, 3],
  pirate_40: [0, 4],
  pirate_each_plus_1: [1, 4],
};

/**
 * Draws an atlas cell fitting its entire content cleanly inside `(dx, dy, dw, dh)`
 * with a tiny 2px inset to prevent neighbor bleed, preserving badge alignment.
 */
function drawAtlasCellFit(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cols: number,
  rows: number,
  col: number,
  row: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  topTrimFrac = 0,
  inset = 2
): void {
  const cellW = img.naturalWidth / cols;
  const cellH = img.naturalHeight / rows;
  const sx = col * cellW + inset;
  const sy = row * cellH + inset + cellH * topTrimFrac;
  const sw = cellW - inset * 2;
  const sh = cellH - inset * 2 - cellH * topTrimFrac;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function getHazardArtCell(tier: FridayTier): [number, number] {
  switch (tier) {
    case 1:
      return [0, 0];
    case 2:
      return [1, 0];
    case 3:
      return [2, 0];
    case 4:
      return [0, 1];
    case 5:
      return [1, 1];
  }
}

function getSkillArtSpec(
  ability: FridayAbilityId,
  templateId?: string,
  kind?: "robinson" | "knowledge" | "aging",
  agingEffect?: FridayAgingEffect
): { sheet: "skills" | "states" | "robinson"; col: number; row: number } {
  if (kind === "aging") {
    if (agingEffect === "stop") return { sheet: "states", col: 2, row: 0 };
    if (agingEffect === "lose_life_1" || agingEffect === "lose_life_2") {
      return { sheet: "states", col: 0, row: 1 };
    }
    return { sheet: "states", col: 1, row: 1 };
  }

  if (templateId === "rob_genius") return { sheet: "robinson", col: 0, row: 0 };
  if (templateId === "rob_weak") return { sheet: "robinson", col: 1, row: 0 };
  if (templateId === "rob_distracted") return { sheet: "robinson", col: 2, row: 0 };
  if (templateId === "rob_eating") return { sheet: "robinson", col: 3, row: 0 };
  if (templateId === "rob_focused") return { sheet: "robinson", col: 4, row: 0 };

  switch (ability) {
    case "phase_minus_1":
      return { sheet: "skills", col: 0, row: 0 };
    case "below_pile":
      return { sheet: "skills", col: 1, row: 0 };
    case "destroy":
      return { sheet: "skills", col: 2, row: 0 };
    case "copy":
      return { sheet: "skills", col: 3, row: 0 };
    case "life_plus_1":
    case "life_plus_2":
      return { sheet: "skills", col: 0, row: 1 };
    case "card_plus_2":
      return { sheet: "skills", col: 1, row: 1 };
    case "exchange_1":
    case "exchange_2":
      return { sheet: "skills", col: 2, row: 1 };
    case "double":
      return { sheet: "skills", col: 3, row: 1 };
    case "card_plus_1":
      return { sheet: "skills", col: 1, row: 2 };
    case "sort_3":
      return { sheet: "skills", col: 2, row: 2 };
    case "none":
    default:
      return { sheet: "skills", col: 0, row: 2 };
  }
}

/** Phase-reactive island tabletop backdrop: jungle emerald -> sunset amber -> volcanic red -> midnight storm. */
export function drawFridayTableBackdrop2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  phase: FridayPhase,
  nowMs: number
): void {
  const palettes: Record<
    FridayPhase,
    { base: string; mid: string; glow: string; plank: string; sea: string }
  > = {
    green: {
      base: "#0b2419",
      mid: "#113826",
      glow: "#1b5438",
      plank: "rgba(6, 18, 12, 0.42)",
      sea: "rgba(20, 184, 166, 0.14)",
    },
    yellow: {
      base: "#241908",
      mid: "#3b280d",
      glow: "#593b12",
      plank: "rgba(18, 11, 3, 0.45)",
      sea: "rgba(245, 158, 11, 0.14)",
    },
    red: {
      base: "#260b0e",
      mid: "#3d1216",
      glow: "#5e1a20",
      plank: "rgba(18, 4, 6, 0.48)",
      sea: "rgba(239, 68, 68, 0.14)",
    },
    pirates: {
      base: "#091326",
      mid: "#0f2140",
      glow: "#18335e",
      plank: "rgba(4, 9, 20, 0.5)",
      sea: "rgba(56, 189, 248, 0.16)",
    },
  };
  const pal = palettes[phase];

  ctx.fillStyle = pal.base;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.fillStyle = pal.mid;
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.5, w * 0.46, h * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = pal.glow;
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.48, w * 0.31, h * 0.27, 0, 0, Math.PI * 2);
  ctx.fill();

  const plankH = 54;
  ctx.strokeStyle = pal.plank;
  ctx.lineWidth = 1.4;
  for (let py = plankH; py < h; py += plankH) {
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(w, py);
    ctx.stroke();
  }

  const waveShift = Math.sin(nowMs * 0.0014) * 6;
  ctx.strokeStyle = pal.sea;
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 0; x <= w; x += 32) {
    const y = h - 22 + Math.sin(x * 0.025 + waveShift * 0.2) * 5;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
}

export function drawHeartIcon2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fill = "#ff3b5c"
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.moveTo(0, r * 0.85);
  ctx.bezierCurveTo(-r * 1.25, r * 0.15, -r * 1.1, -r * 0.85, 0, -r * 0.3);
  ctx.bezierCurveTo(r * 1.1, -r * 0.85, r * 1.25, r * 0.15, 0, r * 0.85);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = Math.max(1.2, r * 0.18);
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.restore();
}

export function drawSwordIcon2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fill = "#facc15"
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-Math.PI / 4);
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.2, r * 0.16);

  ctx.beginPath();
  ctx.moveTo(0, -r * 0.95);
  ctx.lineTo(r * 0.24, -r * 0.52);
  ctx.lineTo(r * 0.2, r * 0.35);
  ctx.lineTo(-r * 0.2, r * 0.35);
  ctx.lineTo(-r * 0.24, -r * 0.52);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  drawRoundedRect(ctx, -r * 0.45, r * 0.32, r * 0.9, r * 0.18, 2);
  ctx.fillStyle = "#b45309";
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawSkullIcon2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fill = "#e2e8f0"
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.2, r * 0.16);

  ctx.beginPath();
  ctx.arc(0, -r * 0.12, r * 0.68, Math.PI, 0, false);
  ctx.lineTo(r * 0.48, r * 0.38);
  ctx.lineTo(r * 0.35, r * 0.78);
  ctx.lineTo(-r * 0.35, r * 0.78);
  ctx.lineTo(-r * 0.48, r * 0.38);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(-r * 0.25, -r * 0.05, r * 0.16, 0, Math.PI * 2);
  ctx.arc(r * 0.25, -r * 0.05, r * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawShipIcon2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.2, r * 0.14);

  ctx.fillStyle = "#fef3c7";
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.9);
  ctx.quadraticCurveTo(r * 0.68, -r * 0.35, r * 0.45, r * 0.2);
  ctx.lineTo(-r * 0.45, r * 0.2);
  ctx.quadraticCurveTo(-r * 0.18, -r * 0.4, 0, -r * 0.9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#92400e";
  ctx.beginPath();
  ctx.moveTo(-r * 0.8, r * 0.32);
  ctx.lineTo(r * 0.85, r * 0.32);
  ctx.lineTo(r * 0.55, r * 0.78);
  ctx.lineTo(-r * 0.58, r * 0.78);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawFridayAbilityIcon2D(
  ctx: CanvasRenderingContext2D,
  ability: FridayAbilityId,
  cx: number,
  cy: number,
  r: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.2, r * 0.16);

  if (ability === "life_plus_1" || ability === "life_plus_2") {
    drawHeartIcon2D(ctx, 0, 0, r * 0.82, "#ff3b5c");
  } else if (ability === "card_plus_1" || ability === "card_plus_2") {
    drawRoundedRect(ctx, -r * 0.62, -r * 0.78, r * 0.95, r * 1.32, 3);
    ctx.fillStyle = "#fde047";
    ctx.fill();
    ctx.stroke();
    drawRoundedRect(ctx, -r * 0.22, -r * 0.52, r * 0.95, r * 1.32, 3);
    ctx.fillStyle = "#4ade80";
    ctx.fill();
    ctx.stroke();
  } else if (ability === "destroy") {
    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = Math.max(2.4, r * 0.32);
    ctx.beginPath();
    ctx.moveTo(-r * 0.65, -r * 0.65);
    ctx.lineTo(r * 0.65, r * 0.65);
    ctx.moveTo(r * 0.65, -r * 0.65);
    ctx.lineTo(-r * 0.65, r * 0.65);
    ctx.stroke();
  } else if (ability === "double") {
    ctx.fillStyle = "#facc15";
    ctx.font = `900 ${Math.round(r * 1.15)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.strokeText("x2", 0, 1);
    ctx.fillText("x2", 0, 1);
  } else if (ability === "copy") {
    ctx.fillStyle = "#a855f7";
    ctx.beginPath();
    ctx.arc(-r * 0.22, -r * 0.12, r * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#e879f9";
    ctx.beginPath();
    ctx.arc(r * 0.24, r * 0.18, r * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (ability === "exchange_1" || ability === "exchange_2") {
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = Math.max(2, r * 0.24);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, -Math.PI * 0.85, Math.PI * 0.15);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, Math.PI * 0.15, Math.PI * 1.15);
    ctx.stroke();
  } else if (ability === "below_pile") {
    ctx.fillStyle = "#fb923c";
    ctx.beginPath();
    ctx.moveTo(0, r * 0.78);
    ctx.lineTo(-r * 0.68, -r * 0.1);
    ctx.lineTo(-r * 0.24, -r * 0.1);
    ctx.lineTo(-r * 0.24, -r * 0.78);
    ctx.lineTo(r * 0.24, -r * 0.78);
    ctx.lineTo(r * 0.24, -r * 0.1);
    ctx.lineTo(r * 0.68, -r * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (ability === "sort_3") {
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.88, r * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#0ea5e9";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (ability === "phase_minus_1") {
    ctx.fillStyle = "#86efac";
    drawRoundedRect(ctx, -r * 0.68, -r * 0.68, r * 1.36, r * 1.36, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = `900 ${Math.round(r * 0.9)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("-1", 0, 1);
  }
  ctx.restore();
}

export function drawFridayHazardCard2D(
  ctx: CanvasRenderingContext2D,
  hazard: FridayHazardCard,
  x: number,
  y: number,
  w: number,
  h: number,
  phase: FridayPhase,
  opts: {
    hovered?: boolean;
    activeMode?: boolean;
    effectivePhase?: FridayPhase;
  } = {}
): void {
  const dx = Math.round(x);
  const dy = Math.round(y);
  const dw = Math.round(w);
  const dh = Math.round(h);
  const rad = Math.max(8, Math.round(dw * 0.075));
  const activePhase = opts.effectivePhase ?? phase;
  const activeIdx = activePhase === "green" ? 0 : activePhase === "yellow" ? 1 : 2;
  const splitY = Math.round(dy + dh * 0.52);
  const topH = splitY - dy;
  const botH = dy + dh - splitY;

  ctx.save();
  // Soft drop shadow
  ctx.fillStyle = "rgba(8, 12, 10, 0.55)";
  drawRoundedRect(
    ctx,
    dx + (opts.hovered ? 5 : 3),
    dy + (opts.hovered ? 6 : 4),
    dw,
    dh,
    rad
  );
  ctx.fill();

  // Clip whole authentic card silhouette
  ctx.save();
  drawRoundedRect(ctx, dx, dy, dw, dh, rad);
  ctx.clip();

  // ================= TOP HALF: 100% REMASTERED HAZARD ART =================
  const hazImg = getFridayHazardsImg();
  if (hazImg) {
    const [hc, hr] = getHazardArtCell(hazard.tier);
    drawAtlasCellFit(ctx, hazImg, 3, 2, hc, hr, dx, dy, dw, topH, 0);
  } else {
    ctx.fillStyle = "#dcfce7";
    ctx.fillRect(dx, dy, dw, topH);
  }

  // ================= BOTTOM HALF: 100% REMASTERED KNOWLEDGE ART =================
  const skillImg = getFridaySkillsImg();
  if (skillImg) {
    const sp = getSkillArtSpec(hazard.rewardAbility, hazard.templateId, "knowledge");
    // Trim top 5% of skill cell so top wooden log of Hazards cleanly serves as the single middle divider
    drawAtlasCellFit(ctx, skillImg, 4, 3, sp.col, sp.row, dx, splitY, dw, botH, 0.05);
  } else {
    ctx.fillStyle = "#fff9e6";
    ctx.fillRect(dx, splitY, dw, botH);
  }
  ctx.restore();

  // Crisp outer card outline (golden glow on hover)
  drawRoundedRect(ctx, dx, dy, dw, dh, rad);
  ctx.lineWidth = opts.hovered ? 3.2 : 2.2;
  ctx.strokeStyle = opts.hovered ? "#fde047" : INK;
  ctx.stroke();

  // ================= VIETNAMESE TYPOGRAPHY IN EXACT ORIGINAL SPACES =================
  // 1. Hazard Title inside top cream parchment arch (center ~ 0.50, 0.07)
  ctx.fillStyle = INK;
  ctx.font = `900 ${Math.max(8, Math.round(dw * 0.072))}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(
    hazard.hazardNameVi,
    dx + dw * 0.505,
    dy + topH * 0.072,
    dw * 0.56
  );

  // 2. Free Cards number inside left cream square badge (center ~ 0.162, 0.743)
  ctx.fillStyle = INK;
  ctx.font = `900 ${Math.max(13, Math.round(dw * 0.14))}px system-ui, sans-serif`;
  ctx.fillText(String(hazard.freeCards), dx + dw * 0.162, dy + topH * 0.745);

  // 3. Red / Yellow / Green Hazard Values inside the 3 original colored circles (x ~ 0.90)
  const beadCenters: Array<{ idx: 2 | 1 | 0; cx: number; cy: number; fg: string }> = [
    { idx: 2, cx: dx + dw * 0.9, cy: dy + topH * 0.36, fg: "#1a140d" },
    { idx: 1, cx: dx + dw * 0.9, cy: dy + topH * 0.565, fg: "#1a140d" },
    { idx: 0, cx: dx + dw * 0.892, cy: dy + topH * 0.743, fg: "#1a140d" },
  ];
  for (const b of beadCenters) {
    const isAct = b.idx === activeIdx;
    if (isAct) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(b.cx, b.cy, Math.max(8, dw * 0.095), 0, Math.PI * 2);
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
      ctx.restore();
    }
    ctx.font = `900 ${Math.max(10, Math.round(dw * (isAct ? 0.115 : 0.1)))}px system-ui, sans-serif`;
    ctx.fillStyle = isAct ? "#ffffff" : b.fg;
    if (isAct) {
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = INK;
      ctx.strokeText(String(hazard.hazardValues[b.idx]), b.cx, b.cy + 0.5);
    }
    ctx.fillText(String(hazard.hazardValues[b.idx]), b.cx, b.cy + 0.5);
  }

  // 4. Bottom Knowledge Fighting Value in top-left blank corner of bottom half (~ 0.11, 0.145)
  const kValTxt = String(hazard.rewardFightValue);
  ctx.font = `900 ${Math.max(13, Math.round(dw * 0.14))}px system-ui, sans-serif`;
  ctx.fillStyle = INK;
  ctx.fillText(kValTxt, dx + dw * 0.105, splitY + botH * 0.155);

  // 5. Bottom Knowledge Name in top cream arch of bottom half (~ 0.49, 0.10)
  ctx.font = `900 ${Math.max(8, Math.round(dw * 0.072))}px system-ui, sans-serif`;
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = "#fff9e6";
  ctx.strokeText(
    hazard.rewardNameVi,
    dx + dw * 0.49,
    splitY + botH * 0.1,
    dw * 0.46
  );
  ctx.fillStyle = INK;
  ctx.fillText(
    hazard.rewardNameVi,
    dx + dw * 0.49,
    splitY + botH * 0.1,
    dw * 0.46
  );

  // 6. Bottom Knowledge Ability in bottom cream arch (~ 0.50, 0.865)
  const abMeta = FRIDAY_ABILITY_META[hazard.rewardAbility];
  const abText =
    hazard.rewardAbility === "none" ? "..." : abMeta.nameVi;
  ctx.font = `900 ${Math.max(8, Math.round(dw * 0.075))}px system-ui, sans-serif`;
  ctx.fillStyle = hazard.rewardAbility === "none" ? "#475569" : INK;
  ctx.fillText(abText, dx + dw * 0.5, splitY + botH * 0.858, dw * 0.64);

  void opts.activeMode;
  ctx.restore();
}

export function drawFridayFightingCard2D(
  ctx: CanvasRenderingContext2D,
  card: FridayFightingCard,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: {
    shadow?: boolean;
    doubled?: boolean;
    zeroed?: boolean;
    counted?: boolean;
    abilityUsed?: boolean;
    canActivate?: boolean;
    isTargetCandidate?: boolean;
    isDestroyCandidate?: boolean;
    isPaidSlot?: boolean;
    hovered?: boolean;
    pulse?: number;
  } = {}
): void {
  const dx = Math.round(x);
  const dy = Math.round(y);
  const dw = Math.round(w);
  const dh = Math.round(h);
  const rad = Math.max(7, Math.round(dw * 0.085));
  const pulse = opts.pulse ?? 0.5;

  const spec = getSkillArtSpec(
    card.ability,
    card.templateId,
    card.kind,
    card.agingEffect
  );
  const sheetImg =
    spec.sheet === "robinson"
      ? getFridayRobinsonImg()
      : spec.sheet === "states"
        ? getFridayStatesImg()
        : getFridaySkillsImg();
  const isOriginalSkillLayout = spec.sheet === "skills";
  const isRobinsonOriginalLayout = spec.sheet === "robinson";

  ctx.save();
  if (opts.shadow !== false) {
    ctx.fillStyle = "rgba(8, 12, 10, 0.55)";
    drawRoundedRect(ctx, dx + 3, dy + 4, dw, dh, rad);
    ctx.fill();
  }

  // Highlight halo for interactive targets / activatable / destroyable cards
  if (opts.isTargetCandidate || opts.isDestroyCandidate || opts.canActivate) {
    const ringCol = opts.isDestroyCandidate
      ? "#ff3b5c"
      : opts.isTargetCandidate
        ? "#38bdf8"
        : "#fde047";
    drawRoundedRect(ctx, dx - 3, dy - 3, dw + 6, dh + 6, rad + 2);
    ctx.lineWidth = opts.hovered ? 3.5 : 2 + 1.2 * pulse;
    ctx.strokeStyle = ringCol;
    ctx.stroke();
  }

  // Clip full-bleed remastered illustration inside card rounded rect
  ctx.save();
  drawRoundedRect(ctx, dx, dy, dw, dh, rad);
  ctx.clip();

  if (sheetImg) {
    drawAtlasCellFit(
      ctx,
      sheetImg,
      spec.sheet === "robinson" ? 5 : spec.sheet === "states" ? 3 : 4,
      spec.sheet === "robinson" ? 1 : spec.sheet === "states" ? 2 : 3,
      spec.col,
      spec.row,
      dx,
      dy,
      dw,
      dh,
      0,
      isRobinsonOriginalLayout ? 0.5 : 2
    );
  } else {
    ctx.fillStyle = card.kind === "aging" ? "#fecaca" : "#fff9e6";
    ctx.fillRect(dx, dy, dw, dh);
  }

  // For states sheet (Aging), add a neat cream/rose bottom strip for crisp legibility
  if (!isOriginalSkillLayout && !isRobinsonOriginalLayout) {
    const stripH = Math.max(22, Math.round(dh * 0.24));
    const stripY = dy + dh - stripH;
    ctx.fillStyle =
      card.kind === "aging"
        ? "rgba(254, 226, 226, 0.94)"
        : "rgba(255, 249, 230, 0.93)";
    ctx.fillRect(dx, stripY, dw, stripH);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(dx, stripY);
    ctx.lineTo(dx + dw, stripY);
    ctx.stroke();
  }
  ctx.restore();

  // Outer frame outline
  drawRoundedRect(ctx, dx, dy, dw, dh, rad);
  ctx.lineWidth = opts.hovered ? 3 : 2.2;
  ctx.strokeStyle = opts.hovered
    ? "#fde047"
    : card.kind === "aging"
      ? "#7f1d1d"
      : INK;
  ctx.stroke();

  // Paid slot badge: bottom-right over ferns/border for Robinson & Skills so top name & medallion stay 100% clear; top-right for Aging strip cards
  if (opts.isPaidSlot) {
    const pw = Math.max(24, Math.round(dw * 0.34));
    const ph = 13;
    const bx = dx + dw - pw - 4;
    const by =
      isRobinsonOriginalLayout || isOriginalSkillLayout
        ? dy + dh - ph - 3
        : dy + 4;
    drawRoundedRect(ctx, bx, by, pw, ph, 4);
    ctx.fillStyle = "#ff3b5c";
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = `900 ${Math.max(7, Math.round(dw * 0.082))}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("-1 HP", bx + pw / 2, by + ph / 2 + 0.5, pw - 4);
  }

  // Fight value in top-left corner (exact authentic placement for skills; clean pill for states/aging)
  const effVal = opts.zeroed
    ? 0
    : card.fightValue * (opts.doubled ? 2 : 1);
  const valTxt = effVal > 0 ? `+${effVal}` : String(effVal);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  if (isOriginalSkillLayout && !opts.zeroed && !opts.doubled) {
    ctx.font = `900 ${Math.max(13, Math.round(dw * 0.165))}px system-ui, sans-serif`;
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#fff9e6";
    ctx.strokeText(valTxt, dx + dw * 0.12, dy + dh * 0.145);
    ctx.fillStyle = INK;
    ctx.fillText(valTxt, dx + dw * 0.12, dy + dh * 0.145);
  } else if (isRobinsonOriginalLayout && !opts.zeroed && !opts.doubled) {
    // Original number (2, -1, 0, 0, 1) is already printed cleanly on friday-robinson.webp
  } else {
    const vr = Math.max(11, Math.round(dw * 0.145));
    const vx = dx + vr + 4;
    const vy = dy + vr + 5;
    ctx.beginPath();
    ctx.arc(vx, vy, vr, 0, Math.PI * 2);
    ctx.fillStyle = opts.zeroed
      ? "#94a3b8"
      : effVal > 0
        ? "#fde047"
        : effVal < 0
          ? "#ef4444"
          : "#fff9e6";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();

    ctx.fillStyle = effVal < 0 && !opts.zeroed ? "#ffffff" : INK;
    ctx.font = `900 ${Math.round(vr * 1.02)}px system-ui, sans-serif`;
    ctx.fillText(valTxt, vx, vy + 0.5);

    if (opts.doubled) {
      drawRoundedRect(ctx, vx + vr * 0.45, dy + 4, 20, 14, 4);
      ctx.fillStyle = "#facc15";
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.font = "900 8.5px system-ui, sans-serif";
      ctx.fillText("x2", vx + vr * 0.45 + 10, dy + 11.5);
    }
  }

  // Labels placed cleanly into original arches (skills sheet), Robinson top/mid cream slots, or bottom strip (states sheet)
  if (isOriginalSkillLayout) {
    ctx.fillStyle = INK;
    ctx.font = `900 ${Math.max(8, Math.round(dw * 0.088))}px system-ui, sans-serif`;
    ctx.fillText(card.nameVi, dx + dw * 0.49, dy + dh * 0.088, dw * 0.48);

    if (card.ability !== "none") {
      const abTxt = opts.abilityUsed
        ? "ĐÃ DÙNG"
        : FRIDAY_ABILITY_META[card.ability].shortVi ||
          FRIDAY_ABILITY_META[card.ability].nameVi;
      if (opts.canActivate && !opts.abilityUsed) {
        const pw = Math.round(dw * 0.62);
        const ph = Math.max(13, Math.round(dh * 0.11));
        drawRoundedRect(ctx, dx + (dw - pw) / 2, dy + dh * 0.865 - ph / 2, pw, ph, 5);
        ctx.fillStyle = "#fde047";
        ctx.fill();
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = INK;
        ctx.stroke();
      }
      ctx.fillStyle = opts.abilityUsed ? "#64748b" : INK;
      ctx.font = `900 ${Math.max(8, Math.round(dw * 0.084))}px system-ui, sans-serif`;
      ctx.fillText(abTxt, dx + dw * 0.5, dy + dh * 0.865, dw * 0.64);
    } else {
      ctx.fillStyle = "#475569";
      ctx.font = `800 ${Math.max(7.5, Math.round(dw * 0.08))}px system-ui, sans-serif`;
      ctx.fillText("...", dx + dw * 0.5, dy + dh * 0.865);
    }
  } else if (isRobinsonOriginalLayout) {
    ctx.fillStyle = INK;
    ctx.font = `900 ${Math.max(7.5, Math.round(dw * 0.088))}px system-ui, sans-serif`;
    ctx.fillText(card.nameVi, dx + dw * 0.495, dy + dh * 0.045, dw * 0.44);

    if (card.ability !== "none") {
      const abTxt = opts.abilityUsed
        ? "ĐÃ DÙNG"
        : FRIDAY_ABILITY_META[card.ability].shortVi ||
          FRIDAY_ABILITY_META[card.ability].nameVi;
      if (opts.canActivate && !opts.abilityUsed) {
        const pw = Math.round(dw * 0.56);
        const ph = Math.max(12, Math.round(dh * 0.095));
        drawRoundedRect(ctx, dx + (dw - pw) / 2, dy + dh * 0.562 - ph / 2, pw, ph, 5);
        ctx.fillStyle = "#fde047";
        ctx.fill();
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = INK;
        ctx.stroke();
      }
      ctx.fillStyle = opts.abilityUsed ? "#64748b" : INK;
      ctx.font = `900 ${Math.max(7.5, Math.round(dw * 0.082))}px system-ui, sans-serif`;
      ctx.fillText(abTxt, dx + dw * 0.5, dy + dh * 0.562, dw * 0.58);
    } else {
      ctx.fillStyle = "#475569";
      ctx.font = `800 ${Math.max(7.5, Math.round(dw * 0.08))}px system-ui, sans-serif`;
      ctx.fillText("...", dx + dw * 0.5, dy + dh * 0.558);
    }
  } else {
    const stripH = Math.max(22, Math.round(dh * 0.24));
    const stripY = dy + dh - stripH;
    ctx.fillStyle = card.kind === "aging" ? "#7f1d1d" : INK;
    ctx.font = `900 ${Math.max(8, Math.round(dw * 0.088))}px system-ui, sans-serif`;
    ctx.fillText(card.nameVi, dx + dw / 2, stripY + stripH * 0.34, dw - 10);

    if (card.kind === "aging") {
      const ageLabel =
        card.agingEffect !== "none"
          ? FRIDAY_AGING_META[card.agingEffect].shortVi
          : `LÃO HÓA (${card.fightValue})`;
      ctx.fillStyle = "#b91c1c";
      ctx.font = `900 ${Math.max(7.5, Math.round(dw * 0.08))}px system-ui, sans-serif`;
      ctx.fillText(ageLabel, dx + dw / 2, stripY + stripH * 0.72, dw - 10);
    } else {
      ctx.fillStyle = "#64748b";
      ctx.font = `800 ${Math.max(7.5, Math.round(dw * 0.078))}px system-ui, sans-serif`;
      ctx.fillText("ROBINSON", dx + dw / 2, stripY + stripH * 0.72, dw - 10);
    }
  }

  // Destroy cost badge during DestroyCardsStep
  if (opts.isDestroyCandidate) {
    drawRoundedRect(ctx, dx + 6, dy + dh * 0.42, dw - 12, 22, 6);
    ctx.fillStyle = "#ff3b5c";
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 9.5px system-ui, sans-serif";
    ctx.fillText(`XÓA (-${card.destroyCost}đ)`, dx + dw / 2, dy + dh * 0.42 + 11.5);
  }

  // Dim cards excluded by half_cards_count Pirate
  if (opts.counted === false) {
    ctx.fillStyle = "rgba(15, 23, 42, 0.46)";
    drawRoundedRect(ctx, dx, dy, dw, dh, rad);
    ctx.fill();
  }

  ctx.restore();
}

export function drawFridayPirateCard2D(
  ctx: CanvasRenderingContext2D,
  pirate: FridayPirateCard,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: {
    targetOverride?: number;
    defeated?: boolean;
    hovered?: boolean;
    activeMode?: boolean;
  } = {}
): void {
  const dx = Math.round(x);
  const dy = Math.round(y);
  const dw = Math.round(w);
  const dh = Math.round(h);
  const liftY = opts.hovered ? -3 : 0;
  const rad = Math.max(8, Math.round(dh * 0.1));

  ctx.save();
  // Soft drop shadow
  drawRoundedRect(ctx, dx + 3, dy + liftY + 4, dw, dh, rad);
  ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
  ctx.fill();

  const img = getFridayPiratesImg();
  const cell = FRIDAY_PIRATE_ATLAS_CELL[pirate.id] ?? [1, 0];
  if (img) {
    const cellW = img.naturalWidth / 2;
    const cellH = img.naturalHeight / 5;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      img,
      cell[0] * cellW + 1,
      cell[1] * cellH + 1,
      cellW - 2,
      cellH - 2,
      dx,
      dy + liftY,
      dw,
      dh
    );
  } else {
    drawRoundedRect(ctx, dx, dy + liftY, dw, dh, rad);
    ctx.fillStyle = "#1c1917";
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = "#f59e0b";
    ctx.stroke();
    drawShipIcon2D(ctx, dx + dw / 2, dy + liftY + dh * 0.42, Math.max(15, Math.round(dh * 0.2)));
  }

  if (opts.hovered || opts.activeMode) {
    drawRoundedRect(ctx, dx - 2, dy + liftY - 2, dw + 4, dh + 4, rad + 2);
    ctx.lineWidth = opts.hovered ? 3 : 2.2;
    ctx.strokeStyle = opts.hovered ? "#fde047" : "#f59e0b";
    ctx.stroke();
  }

  // Vietnamese rule or Pirate Title centered neatly inside the bottom parchment scroll
  const scrollText =
    pirate.special === "none" ? pirate.nameVi : pirate.specialDescVi;
  const scrollCenterX = dx + dw / 2;
  const scrollCenterY = dy + liftY + dh * 0.888;
  const maxTextW = dw * 0.8;
  const fontSize =
    pirate.special === "none"
      ? Math.max(9.5, Math.round(dh * 0.088))
      : Math.max(7.2, Math.round(dh * 0.066));

  ctx.fillStyle = "#26190c";
  ctx.font = `${pirate.special === "none" ? 900 : 800} ${fontSize}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  if (pirate.special === "none" || ctx.measureText(scrollText).width <= maxTextW) {
    ctx.fillText(scrollText, scrollCenterX, scrollCenterY, maxTextW);
  } else {
    // Wrap neatly into max 2 lines inside the parchment scroll
    const words = scrollText.split(" ");
    let line1 = "";
    let line2 = "";
    for (let i = 0; i < words.length; i++) {
      const candidate = line1 ? `${line1} ${words[i]}` : words[i];
      if (ctx.measureText(candidate).width <= maxTextW || !line1) {
        line1 = candidate;
      } else {
        line2 = words.slice(i).join(" ");
        break;
      }
    }
    const lineGap = fontSize * 1.1;
    if (line2) {
      ctx.fillText(line1, scrollCenterX, scrollCenterY - lineGap * 0.48, maxTextW);
      ctx.fillText(line2, scrollCenterX, scrollCenterY + lineGap * 0.52, maxTextW);
    } else {
      ctx.fillText(line1, scrollCenterX, scrollCenterY, maxTextW);
    }
  }

  // Live dynamic target pill right below the orange shield for * pirates
  if (opts.targetOverride !== undefined && pirate.hazardValue === 0) {
    const pillW = Math.max(32, Math.round(dw * 0.16));
    const pillH = Math.max(15, Math.round(dh * 0.135));
    const px = dx + dw * 0.855 - pillW / 2;
    const py = dy + liftY + dh * 0.62;
    drawRoundedRect(ctx, px, py, pillW, pillH, 5);
    ctx.fillStyle = "#1c1917";
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = "#fde047";
    ctx.stroke();
    ctx.fillStyle = "#fde047";
    ctx.font = `900 ${Math.max(8.5, Math.round(dh * 0.08))}px system-ui, sans-serif`;
    ctx.fillText(`=${opts.targetOverride}`, px + pillW / 2, py + pillH / 2 + 0.5, pillW - 4);
  }

  if (opts.defeated) {
    ctx.fillStyle = "rgba(15, 23, 42, 0.52)";
    drawRoundedRect(ctx, dx, dy + liftY, dw, dh, rad);
    ctx.fill();
    const stampW = Math.min(dw - 24, 128);
    const stampH = Math.max(22, Math.round(dh * 0.2));
    drawRoundedRect(
      ctx,
      dx + (dw - stampW) / 2,
      dy + liftY + (dh - stampH) * 0.46,
      stampW,
      stampH,
      7
    );
    ctx.fillStyle = "#22c55e";
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#052e16";
    ctx.font = `900 ${Math.max(10, Math.round(dh * 0.095))}px system-ui, sans-serif`;
    ctx.fillText(
      "ĐÃ HẠ GỤC",
      dx + dw / 2,
      dy + liftY + (dh - stampH) * 0.46 + stampH / 2 + 0.5
    );
  }
  ctx.restore();
}

export function drawFridayDeckPile2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  count: number,
  title: string,
  palette: { back: string; trim: string; badge: string; text: string },
  opts: { clickable?: boolean; hovered?: boolean; pulse?: number } = {}
): void {
  const dx = Math.round(x);
  const dy = Math.round(y);
  const dw = Math.round(w);
  const dh = Math.round(h);
  const rad = 8;
  const liftY = opts.clickable ? (opts.hovered ? -3 : -1.5 * (opts.pulse ?? 0.5)) : 0;

  ctx.save();
  const layers = count <= 0 ? 0 : Math.min(4, Math.max(1, Math.ceil(count / 7)));
  for (let i = layers - 1; i >= 1; i--) {
    drawRoundedRect(ctx, dx - i * 1.8, dy + i * 2, dw, dh, rad);
    ctx.fillStyle = palette.trim;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  if (opts.clickable) {
    drawRoundedRect(ctx, dx - 3, dy + liftY - 3, dw + 6, dh + 6, rad + 2);
    ctx.lineWidth = opts.hovered ? 3 : 2;
    ctx.strokeStyle = opts.hovered ? "#fde047" : "#4ade80";
    ctx.stroke();
  }

  ctx.save();
  drawRoundedRect(ctx, dx, dy + liftY, dw, dh, rad);
  ctx.clip();

  const statesImg = getFridayStatesImg();
  if (count > 0 && statesImg) {
    drawAtlasCellFit(ctx, statesImg, 3, 2, 2, 1, dx, dy + liftY, dw, dh, 0);
    ctx.fillStyle = "rgba(26, 20, 13, 0.28)";
    ctx.fillRect(dx, dy + liftY, dw, dh);
  } else {
    ctx.fillStyle = count > 0 ? palette.back : "rgba(15, 23, 42, 0.55)";
    ctx.fillRect(dx, dy + liftY, dw, dh);
  }
  ctx.restore();

  drawRoundedRect(ctx, dx, dy + liftY, dw, dh, rad);
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = count > 0 ? INK : "rgba(148, 163, 184, 0.5)";
  ctx.stroke();

  const tagH = Math.max(14, Math.round(dh * 0.22));
  drawRoundedRect(ctx, dx + 4, dy + liftY + 5, dw - 8, tagH, 5);
  ctx.fillStyle = palette.back;
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = INK;
  ctx.stroke();

  ctx.fillStyle = count > 0 ? palette.text : "#94a3b8";
  ctx.font = `900 ${Math.max(7.5, Math.round(dw * 0.13))}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(title, dx + dw / 2, dy + liftY + 5 + tagH / 2 + 0.5, dw - 12);

  const br = Math.max(11, Math.round(dw * 0.21));
  ctx.beginPath();
  ctx.arc(dx + dw / 2, dy + liftY + dh * 0.68, br, 0, Math.PI * 2);
  ctx.fillStyle = palette.badge;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.font = `900 ${Math.round(br * 0.95)}px system-ui, sans-serif`;
  ctx.fillText(String(count), dx + dw / 2, dy + liftY + dh * 0.68 + 0.5);
  ctx.restore();
}

/**
 * Draws one of the 3 official horizontal Phase Cards (Green / Yellow / Red)
 * directly from `/sprites/friday-phases.webp` (1 col x 3 rows).
 */
export function drawFridayPhaseCard2D(
  ctx: CanvasRenderingContext2D,
  phase: "green" | "yellow" | "red",
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  opts?: {
    badgeText?: string;
    reducedNotice?: boolean;
    hovered?: boolean;
  }
): void {
  const row = phase === "green" ? 0 : phase === "yellow" ? 1 : 2;
  const accent =
    phase === "green" ? "#22c55e" : phase === "yellow" ? "#facc15" : "#f97316";
  const liftY = opts?.hovered ? -2 : 0;

  ctx.save();

  // Drop shadow matched to rounded horizontal phase card silhouette
  drawRoundedRect(ctx, dx + 3, dy + liftY + 4, dw, dh, Math.max(8, Math.round(dh * 0.14)));
  ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
  ctx.fill();

  const img = getFridayPhasesImg();
  if (img) {
    const cellW = img.naturalWidth;
    const cellH = img.naturalHeight / 3;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      img,
      0,
      row * cellH + 1,
      cellW,
      cellH - 2,
      dx,
      dy + liftY,
      dw,
      dh
    );
  } else {
    drawRoundedRect(ctx, dx, dy + liftY, dw, dh, Math.max(8, Math.round(dh * 0.14)));
    ctx.fillStyle = "#111827";
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = accent;
    ctx.stroke();
  }

  if (opts?.reducedNotice) {
    drawRoundedRect(ctx, dx - 2, dy + liftY - 2, dw + 4, dh + 4, Math.max(9, Math.round(dh * 0.15)));
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#fde047";
    ctx.stroke();

    const topTagW = Math.min(dw - 12, 86);
    const topTagH = Math.max(14, Math.round(dh * 0.2));
    const topTagX = dx + (dw - topTagW) / 2;
    const topTagY = dy + liftY - topTagH * 0.42;
    drawRoundedRect(ctx, topTagX, topTagY, topTagW, topTagH, 6);
    ctx.fillStyle = "#fde047";
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = INK;
    ctx.stroke();

    ctx.fillStyle = INK;
    ctx.font = `900 ${Math.max(8.5, Math.round(dh * 0.13))}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("HẠ BẬC (-1)", dx + dw / 2, topTagY + topTagH / 2 + 0.5, topTagW - 6);
  }

  if (opts?.badgeText) {
    const badgeH = Math.max(15, Math.round(dh * 0.22));
    const badgeW = Math.min(dw - 14, Math.max(66, Math.round(dw * 0.68)));
    const bx = dx + (dw - badgeW) / 2;
    const by = dy + liftY + dh - badgeH * 0.72;
    drawRoundedRect(ctx, bx, by, badgeW, badgeH, 6);
    ctx.fillStyle = "rgba(20, 16, 11, 0.92)";
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = opts?.hovered ? "#ffffff" : accent;
    ctx.stroke();

    ctx.fillStyle = "#fef3c7";
    ctx.font = `900 ${Math.max(8, Math.round(dh * 0.125))}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(opts.badgeText, dx + dw / 2, by + badgeH / 2 + 0.5, badgeW - 8);
  }

  ctx.restore();
}
