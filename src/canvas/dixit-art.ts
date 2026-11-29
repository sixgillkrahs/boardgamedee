import {
  DIXIT_WIN_SCORE,
  getDixitCardDef,
  type DixitCardDef,
} from "@/cartridges/dixit/data";
import {
  drawDixitCardBackFromAtlas,
  drawDixitCardFaceFromAtlas,
} from "./dixit-atlas";

export interface TrackPoint {
  step: number; // 0..30
  x: number;
  y: number;
  isMilestone: boolean;
}

export function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Generates a gentle, winding fairytale meadow path for stones 0..30
 * within the top score band rect (x, y, w, h).
 */
export function computeDixitTrackPoints(
  x: number,
  y: number,
  w: number,
  h: number
): TrackPoint[] {
  const points: TrackPoint[] = [];
  const total = DIXIT_WIN_SCORE; // 30 -> 31 points (0..30)
  const padX = Math.max(24, w * 0.045);
  const usableW = Math.max(120, w - padX * 2);
  const midY = y + h * 0.56;
  const ampY = Math.min(h * 0.25, 22);

  for (let i = 0; i <= total; i++) {
    const t = i / total;
    const px = x + padX + t * usableW;
    // Gentle 2.5-cycle enchanted meadow sine wave
    const py = midY + Math.sin(t * Math.PI * 5 - Math.PI * 0.35) * ampY;
    points.push({
      step: i,
      x: px,
      y: py,
      isMilestone: i === 0 || i % 5 === 0,
    });
  }
  return points;
}

/**
 * Dreamy twilight fairytale meadow backdrop.
 */
export function drawDixitTwilightBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number
) {
  // Deep indigo twilight sky to warm plum-amber horizon
  const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
  skyGrad.addColorStop(0, "#0b1026");
  skyGrad.addColorStop(0.28, "#171c42");
  skyGrad.addColorStop(0.58, "#261d4a");
  skyGrad.addColorStop(0.84, "#1e1b38");
  skyGrad.addColorStop(1, "#0f1224");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle warm twilight halo behind center table
  const centerHalo = ctx.createRadialGradient(
    w * 0.5,
    h * 0.46,
    20,
    w * 0.5,
    h * 0.46,
    Math.max(w, h) * 0.58
  );
  centerHalo.addColorStop(0, "rgba(251, 191, 36, 0.10)");
  centerHalo.addColorStop(0.45, "rgba(168, 85, 247, 0.08)");
  centerHalo.addColorStop(1, "rgba(11, 16, 38, 0)");
  ctx.fillStyle = centerHalo;
  ctx.fillRect(0, 0, w, h);

  // Soft twilight stars in upper sky
  ctx.save();
  for (let i = 0; i < 42; i++) {
    const sx = ((i * 197.3 + 41) % 1000) / 1000 * w;
    const sy = ((i * 89.7 + 17) % 1000) / 1000 * (h * 0.36);
    const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(timeSec * 0.9 + i * 1.7));
    const r = i % 5 === 0 ? 1.8 : 1.1;
    ctx.fillStyle = `rgba(254, 243, 199, ${twinkle * 0.65})`;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crescent Moon in top-right sky
  const moonX = w - Math.max(48, w * 0.065);
  const moonY = Math.max(30, h * 0.065);
  const moonR = Math.min(20, Math.max(13, w * 0.017));
  const moonGlow = ctx.createRadialGradient(
    moonX,
    moonY,
    moonR * 0.3,
    moonX,
    moonY,
    moonR * 3.4
  );
  moonGlow.addColorStop(0, "rgba(254, 240, 138, 0.30)");
  moonGlow.addColorStop(1, "rgba(254, 240, 138, 0)");
  ctx.fillStyle = moonGlow;
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR * 3.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#fef3c7";
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#121736";
  ctx.beginPath();
  ctx.arc(moonX - moonR * 0.42, moonY - moonR * 0.14, moonR * 0.88, 0, Math.PI * 2);
  ctx.fill();

  // Rolling enchanted hills in the background
  ctx.fillStyle = "rgba(20, 38, 56, 0.55)";
  ctx.beginPath();
  ctx.moveTo(0, h * 0.30);
  ctx.quadraticCurveTo(w * 0.25, h * 0.21, w * 0.52, h * 0.28);
  ctx.quadraticCurveTo(w * 0.78, h * 0.35, w, h * 0.24);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Lower meadow vignette for tabletop focus
  const meadowGrad = ctx.createLinearGradient(0, h * 0.22, 0, h);
  meadowGrad.addColorStop(0, "rgba(18, 36, 52, 0.35)");
  meadowGrad.addColorStop(0.5, "rgba(15, 25, 48, 0.60)");
  meadowGrad.addColorStop(1, "rgba(10, 14, 30, 0.88)");
  ctx.fillStyle = meadowGrad;
  ctx.fillRect(0, h * 0.22, w, h * 0.78);
  ctx.restore();
}

/**
 * Draws the winding 0..30 meadow stepping stone track.
 */
export function drawDixitMeadowTrack(
  ctx: CanvasRenderingContext2D,
  points: TrackPoint[],
  rect: { x: number; y: number; w: number; h: number },
  timeSec: number
) {
  if (points.length === 0) return;

  ctx.save();

  // Translucent twilight meadow glass frame for the track band
  roundedRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 16);
  const bandGrad = ctx.createLinearGradient(
    rect.x,
    rect.y,
    rect.x,
    rect.y + rect.h
  );
  bandGrad.addColorStop(0, "rgba(20, 42, 58, 0.74)");
  bandGrad.addColorStop(0.55, "rgba(18, 49, 58, 0.72)");
  bandGrad.addColorStop(1, "rgba(15, 28, 46, 0.80)");
  ctx.fillStyle = bandGrad;
  ctx.fill();
  ctx.strokeStyle = "rgba(253, 230, 138, 0.22)";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Subtle decorative grass tufts inside the meadow band
  ctx.strokeStyle = "rgba(52, 211, 153, 0.16)";
  ctx.lineWidth = 1.2;
  const tuftCount = Math.max(10, Math.floor(rect.w / 62));
  for (let i = 0; i < tuftCount; i++) {
    const gx = rect.x + 22 + ((i * 73) % Math.max(40, rect.w - 44));
    const gy = rect.y + rect.h - 10 - ((i * 19) % 14);
    const sway = Math.sin(timeSec * 1.4 + i) * 2;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.quadraticCurveTo(gx - 3 + sway, gy - 7, gx - 5 + sway, gy - 11);
    ctx.moveTo(gx, gy);
    ctx.quadraticCurveTo(gx + 3 + sway, gy - 8, gx + 5 + sway, gy - 12);
    ctx.stroke();
  }

  // Winding dirt/moonlight path ribbon connecting the 31 stones
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const cur = points[i];
    const mx = (prev.x + cur.x) * 0.5;
    const my = (prev.y + cur.y) * 0.5;
    ctx.quadraticCurveTo(prev.x, prev.y, mx, my);
  }
  const last = points[points.length - 1];
  ctx.lineTo(last.x, last.y);

  ctx.strokeStyle = "rgba(15, 23, 42, 0.65)";
  ctx.lineWidth = 14;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke();

  ctx.strokeStyle = "rgba(253, 230, 138, 0.24)";
  ctx.lineWidth = 8;
  ctx.stroke();

  // Draw individual stepping stones 0..30
  const stoneSpacing =
    points.length > 1 ? Math.abs(points[1].x - points[0].x) : 20;
  const baseR = Math.max(6.5, Math.min(11.5, stoneSpacing * 0.39));

  for (const pt of points) {
    const isFinish = pt.step === DIXIT_WIN_SCORE;
    const r = isFinish ? baseR * 1.38 : pt.isMilestone ? baseR * 1.15 : baseR;

    // Glow on finish stone (30)
    if (isFinish) {
      const pulse = 0.75 + 0.25 * Math.sin(timeSec * 3.2);
      const finishGlow = ctx.createRadialGradient(
        pt.x,
        pt.y,
        r * 0.2,
        pt.x,
        pt.y,
        r * 2.2
      );
      finishGlow.addColorStop(0, `rgba(251, 191, 36, ${0.55 * pulse})`);
      finishGlow.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = finishGlow;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Stone shadow
    ctx.fillStyle = "rgba(2, 6, 23, 0.55)";
    ctx.beginPath();
    ctx.ellipse(pt.x, pt.y + 2.2, r, r * 0.82, 0, 0, Math.PI * 2);
    ctx.fill();

    // Stone body
    const stoneGrad = ctx.createRadialGradient(
      pt.x - r * 0.3,
      pt.y - r * 0.3,
      1,
      pt.x,
      pt.y,
      r
    );
    if (isFinish) {
      stoneGrad.addColorStop(0, "#fef08a");
      stoneGrad.addColorStop(1, "#d97706");
    } else if (pt.isMilestone) {
      stoneGrad.addColorStop(0, "#fde68a");
      stoneGrad.addColorStop(1, "#92400e");
    } else {
      stoneGrad.addColorStop(0, "#475569");
      stoneGrad.addColorStop(1, "#1e293b");
    }
    ctx.fillStyle = stoneGrad;
    ctx.beginPath();
    ctx.ellipse(pt.x, pt.y, r, r * 0.82, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = isFinish
      ? "#fef9c3"
      : pt.isMilestone
        ? "rgba(254, 243, 199, 0.85)"
        : "rgba(148, 163, 184, 0.45)";
    ctx.lineWidth = isFinish ? 1.8 : 1;
    ctx.stroke();

    // Stone number label
    const showNum =
      isFinish || pt.isMilestone || stoneSpacing >= 20 || pt.step % 2 === 0;
    if (showNum) {
      ctx.fillStyle = isFinish || pt.isMilestone ? "#1c1917" : "#e2e8f0";
      ctx.font = `700 ${Math.max(8, Math.round(r * 0.92))}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(pt.step), pt.x, pt.y + 0.5);
    }
  }

  // Subtle title stamp top-left of track band
  ctx.fillStyle = "rgba(254, 243, 199, 0.72)";
  ctx.font = "700 10px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("ĐƯỜNG CHẠY THỎ GỖ (0 - 30 ĐIỂM)", rect.x + 12, rect.y + 7);

  ctx.restore();
}

/**
 * Draws a charming wooden Dixit rabbit meeple with ears, glossy highlight,
 * optional storyteller golden aura, and optional >30 numeric badge.
 */
export function drawWoodenRabbit(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  colorHex: string,
  lightHex: string,
  darkHex: string,
  options?: {
    isStoryteller?: boolean;
    scoreBadge?: number;
    label?: string;
    squishX?: number;
    squishY?: number;
  }
) {
  ctx.save();
  ctx.translate(x, y);

  // Soft ground shadow
  ctx.fillStyle = "rgba(2, 6, 23, 0.55)";
  ctx.beginPath();
  ctx.ellipse(0, 3 * scale, 10 * scale, 4.2 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  if (options?.isStoryteller) {
    const aura = ctx.createRadialGradient(0, -10 * scale, 2, 0, -10 * scale, 22 * scale);
    aura.addColorStop(0, "rgba(253, 224, 71, 0.65)");
    aura.addColorStop(1, "rgba(253, 224, 71, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -10 * scale, 22 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.scale(
    scale * (options?.squishX ?? 1),
    scale * (options?.squishY ?? 1)
  );

  // Wooden rabbit silhouette (side/3-4 profile meeple)
  const bodyGrad = ctx.createLinearGradient(-8, -24, 8, 2);
  bodyGrad.addColorStop(0, lightHex);
  bodyGrad.addColorStop(0.45, colorHex);
  bodyGrad.addColorStop(1, darkHex);

  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 1.6;
  ctx.lineJoin = "round";

  // Left ear
  ctx.beginPath();
  ctx.ellipse(-3.5, -21, 2.7, 7.2, -0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Right ear
  ctx.beginPath();
  ctx.ellipse(3.3, -21.5, 2.7, 7.2, 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Plump wooden body
  ctx.beginPath();
  ctx.moveTo(-8, 2);
  ctx.quadraticCurveTo(-9, -8, -5, -12);
  ctx.quadraticCurveTo(-6.5, -17, 0, -17);
  ctx.quadraticCurveTo(6.5, -17, 5, -12);
  ctx.quadraticCurveTo(9, -8, 8, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Specular wood sheen
  ctx.fillStyle = "rgba(255, 255, 255, 0.34)";
  ctx.beginPath();
  ctx.ellipse(-2.5, -11, 2.1, 4.5, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Tiny cute eye
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.arc(2.4, -12.5, 1.15, 0, Math.PI * 2);
  ctx.fill();

  // Golden crown crest if Storyteller
  if (options?.isStoryteller) {
    ctx.fillStyle = "#fde047";
    ctx.strokeStyle = "#78350f";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-4.5, -28);
    ctx.lineTo(-3, -32.5);
    ctx.lineTo(0, -29.5);
    ctx.lineTo(3, -32.5);
    ctx.lineTo(4.5, -28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();

  // Score badge if > 30
  if (options?.scoreBadge !== undefined && options.scoreBadge > DIXIT_WIN_SCORE) {
    ctx.save();
    roundedRectPath(ctx, x - 11, y - 34 * scale - 12, 22, 13, 6);
    ctx.fillStyle = "#f59e0b";
    ctx.fill();
    ctx.strokeStyle = "#fef3c7";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "#1c1917";
    ctx.font = "800 9px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(options.scoreBadge), x, y - 34 * scale - 5.2);
    ctx.restore();
  }
}

/**
 * Draws the ornate twilight fairytale card back (or /sprites/dixit/back.webp if present).
 */
export function drawDixitCardBack(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
) {
  ctx.save();
  const r = Math.max(6, Math.min(14, w * 0.09));
  roundedRectPath(ctx, x, y, w, h, r);
  ctx.clip();

  if (!drawDixitCardBackFromAtlas(ctx, x, y, w, h)) {
    const bg = ctx.createLinearGradient(x, y, x + w, y + h);
    bg.addColorStop(0, "#1e1b4b");
    bg.addColorStop(0.5, "#312e81");
    bg.addColorStop(1, "#171132");
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);

    // Inner gilded ornate border
    const pad = Math.max(4, w * 0.075);
    roundedRectPath(ctx, x + pad, y + pad, w - pad * 2, h - pad * 2, Math.max(3, r - 3));
    ctx.strokeStyle = "rgba(253, 224, 71, 0.58)";
    ctx.lineWidth = Math.max(1.2, w * 0.015);
    ctx.stroke();

    // Central fairytale medallion
    const cx = x + w * 0.5;
    const cy = y + h * 0.5;
    const mr = Math.min(w, h) * 0.25;
    const medGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, mr * 1.4);
    medGrad.addColorStop(0, "rgba(253, 224, 71, 0.35)");
    medGrad.addColorStop(1, "rgba(253, 224, 71, 0)");
    ctx.fillStyle = medGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, mr * 1.4, 0, Math.PI * 2);
    ctx.fill();

    // Crescent moon & stars
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.arc(cx, cy - mr * 0.12, mr * 0.58, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#292567";
    ctx.beginPath();
    ctx.arc(cx + mr * 0.24, cy - mr * 0.24, mr * 0.50, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(254, 243, 199, 0.9)";
    ctx.font = `700 ${Math.max(8, Math.round(w * 0.14))}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("DIXIT", cx, cy + mr * 0.95);
  }

  ctx.restore();

  // Outer parchment rim
  ctx.save();
  roundedRectPath(ctx, x, y, w, h, r);
  ctx.strokeStyle = "rgba(254, 243, 199, 0.45)";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws procedural surreal fairytale artwork for one of the 84 placeholder cards.
 */
function drawSurrealMotif(
  ctx: CanvasRenderingContext2D,
  card: DixitCardDef,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const [topBg, bottomBg, glow, fig] = card.palette;

  // Painterly sky gradient
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, topBg);
  grad.addColorStop(0.68, bottomBg);
  grad.addColorStop(1, fig);
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  // Ethereal glow orb
  const cx = x + w * 0.5;
  const cy = y + h * 0.36;
  const orb = ctx.createRadialGradient(cx, cy, w * 0.04, cx, cy, w * 0.52);
  orb.addColorStop(0, glow);
  orb.addColorStop(0.45, `${glow}55`);
  orb.addColorStop(1, `${glow}00`);
  ctx.fillStyle = orb;
  ctx.beginPath();
  ctx.arc(cx, cy, w * 0.52, 0, Math.PI * 2);
  ctx.fill();

  // Delicate floating stardust dots (deterministic from card.number)
  ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
  for (let i = 0; i < 12; i++) {
    const px = x + (((card.number * 37 + i * 71) % 86) + 7) * 0.01 * w;
    const py = y + (((card.number * 53 + i * 43) % 62) + 6) * 0.01 * h;
    const pr = i % 3 === 0 ? Math.max(1.4, w * 0.013) : Math.max(0.8, w * 0.008);
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.fillStyle = fig;
  ctx.strokeStyle = glow;
  ctx.lineWidth = Math.max(1.2, w * 0.016);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  switch (card.motif) {
    case "moon_ladder": {
      // Glowing crescent moon
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx + w * 0.08, y + h * 0.28, w * 0.20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = topBg;
      ctx.beginPath();
      ctx.arc(cx + w * 0.16, y + h * 0.25, w * 0.17, 0, Math.PI * 2);
      ctx.fill();
      // Leaning wooden ladder climbing into the sky
      ctx.strokeStyle = glow;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.34, y + h * 0.85);
      ctx.lineTo(x + w * 0.52, y + h * 0.34);
      ctx.moveTo(x + w * 0.48, y + h * 0.85);
      ctx.lineTo(x + w * 0.64, y + h * 0.34);
      for (let r = 0; r < 6; r++) {
        const t = (r + 1) / 7;
        ctx.moveTo(x + w * (0.34 + 0.18 * t), y + h * (0.85 - 0.51 * t));
        ctx.lineTo(x + w * (0.48 + 0.16 * t), y + h * (0.85 - 0.51 * t));
      }
      ctx.stroke();
      break;
    }

    case "floating_island": {
      // Drifting cloud beneath
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.beginPath();
      ctx.ellipse(cx, y + h * 0.72, w * 0.34, h * 0.055, 0, 0, Math.PI * 2);
      ctx.fill();
      // Inverted craggy floating rock
      ctx.fillStyle = fig;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.22, y + h * 0.48);
      ctx.lineTo(x + w * 0.78, y + h * 0.48);
      ctx.lineTo(x + w * 0.62, y + h * 0.66);
      ctx.lineTo(cx, y + h * 0.73);
      ctx.lineTo(x + w * 0.35, y + h * 0.63);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Single enchanted tree on top
      ctx.strokeStyle = glow;
      ctx.beginPath();
      ctx.moveTo(cx, y + h * 0.48);
      ctx.lineTo(cx, y + h * 0.33);
      ctx.stroke();
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, y + h * 0.28, w * 0.16, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "clockwork_owl": {
      // Brass gear halo
      ctx.strokeStyle = `${glow}aa`;
      ctx.beginPath();
      ctx.arc(cx, y + h * 0.42, w * 0.27, 0, Math.PI * 2);
      ctx.stroke();
      // Owl silhouette
      ctx.fillStyle = fig;
      ctx.beginPath();
      ctx.ellipse(cx, y + h * 0.50, w * 0.20, h * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Glowing eyes
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx - w * 0.075, y + h * 0.41, w * 0.048, 0, Math.PI * 2);
      ctx.arc(cx + w * 0.075, y + h * 0.41, w * 0.048, 0, Math.PI * 2);
      ctx.fill();
      // Clock hands on chest
      ctx.strokeStyle = glow;
      ctx.beginPath();
      ctx.moveTo(cx, y + h * 0.54);
      ctx.lineTo(cx, y + h * 0.48);
      ctx.moveTo(cx, y + h * 0.54);
      ctx.lineTo(cx + w * 0.07, y + h * 0.56);
      ctx.stroke();
      break;
    }

    case "paper_boat": {
      // Shimmering starry waves
      ctx.fillStyle = `${fig}cc`;
      ctx.fillRect(x, y + h * 0.58, w, h * 0.42);
      ctx.strokeStyle = `${glow}88`;
      for (let i = 0; i < 3; i++) {
        const wy = y + h * (0.64 + i * 0.07);
        ctx.beginPath();
        ctx.moveTo(x + w * 0.12, wy);
        ctx.quadraticCurveTo(cx, wy - 6, x + w * 0.88, wy);
        ctx.stroke();
      }
      // Crisp origami boat
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.22, y + h * 0.54);
      ctx.lineTo(x + w * 0.78, y + h * 0.54);
      ctx.lineTo(x + w * 0.66, y + h * 0.63);
      ctx.lineTo(x + w * 0.34, y + h * 0.63);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx, y + h * 0.26);
      ctx.lineTo(x + w * 0.66, y + h * 0.54);
      ctx.lineTo(x + w * 0.34, y + h * 0.54);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case "mirror_forest": {
      // Standing tall trees
      ctx.fillStyle = fig;
      for (let i = -2; i <= 2; i++) {
        const tx = cx + i * w * 0.16;
        ctx.fillRect(tx - w * 0.02, y + h * 0.22, w * 0.04, h * 0.34);
        ctx.beginPath();
        ctx.arc(tx, y + h * 0.22, w * 0.10, 0, Math.PI * 2);
        ctx.fill();
      }
      // Mirror horizon line
      ctx.strokeStyle = glow;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.08, y + h * 0.56);
      ctx.lineTo(x + w * 0.92, y + h * 0.56);
      ctx.stroke();
      // Inverted reflection
      ctx.fillStyle = `${glow}44`;
      for (let i = -2; i <= 2; i++) {
        const tx = cx + i * w * 0.16;
        ctx.fillRect(tx - w * 0.015, y + h * 0.56, w * 0.03, h * 0.22);
      }
      break;
    }

    case "lantern_whale": {
      // Dreamy flying whale silhouette
      ctx.fillStyle = fig;
      ctx.beginPath();
      ctx.ellipse(cx - w * 0.03, y + h * 0.44, w * 0.29, h * 0.11, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Tail fin
      ctx.beginPath();
      ctx.moveTo(cx + w * 0.22, y + h * 0.40);
      ctx.lineTo(cx + w * 0.36, y + h * 0.30);
      ctx.lineTo(cx + w * 0.34, y + h * 0.46);
      ctx.closePath();
      ctx.fill();
      // Glowing lantern dangling from fin
      ctx.strokeStyle = glow;
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.14, y + h * 0.52);
      ctx.lineTo(cx - w * 0.14, y + h * 0.66);
      ctx.stroke();
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx - w * 0.14, y + h * 0.69, w * 0.06, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "hourglass_desert": {
      // Rolling sand dunes
      ctx.fillStyle = fig;
      ctx.beginPath();
      ctx.moveTo(x, y + h * 0.72);
      ctx.quadraticCurveTo(x + w * 0.3, y + h * 0.60, x + w * 0.6, y + h * 0.70);
      ctx.quadraticCurveTo(x + w * 0.85, y + h * 0.76, x + w, y + h * 0.66);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
      ctx.fill();
      // Giant floating hourglass
      ctx.strokeStyle = glow;
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.18, y + h * 0.24);
      ctx.lineTo(cx + w * 0.18, y + h * 0.24);
      ctx.lineTo(cx - w * 0.18, y + h * 0.62);
      ctx.lineTo(cx + w * 0.18, y + h * 0.62);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = `${glow}88`;
      ctx.beginPath();
      ctx.moveTo(cx, y + h * 0.43);
      ctx.lineTo(cx + w * 0.13, y + h * 0.61);
      ctx.lineTo(cx - w * 0.13, y + h * 0.61);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case "starry_umbrella": {
      // Open glowing umbrella canopy
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, y + h * 0.42, w * 0.30, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = fig;
      ctx.stroke();
      // Handle
      ctx.strokeStyle = glow;
      ctx.beginPath();
      ctx.moveTo(cx, y + h * 0.42);
      ctx.lineTo(cx, y + h * 0.70);
      ctx.arc(cx - w * 0.04, y + h * 0.70, w * 0.04, 0, Math.PI);
      ctx.stroke();
      // Falling starlight streaks
      ctx.strokeStyle = `${glow}88`;
      for (let i = -2; i <= 2; i++) {
        const rx = cx + i * w * 0.16;
        ctx.beginPath();
        ctx.moveTo(rx, y + h * 0.12);
        ctx.lineTo(rx - 4, y + h * 0.22);
        ctx.stroke();
      }
      break;
    }

    case "crystal_cage": {
      // Ornate birdcage bars
      ctx.strokeStyle = glow;
      roundedRectPath(ctx, cx - w * 0.22, y + h * 0.26, w * 0.44, h * 0.40, w * 0.22);
      ctx.stroke();
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * w * 0.09, y + h * 0.27);
        ctx.lineTo(cx + i * w * 0.09, y + h * 0.66);
        ctx.stroke();
      }
      // Radiant bird flying out top-right
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.moveTo(cx + w * 0.16, y + h * 0.24);
      ctx.quadraticCurveTo(cx + w * 0.26, y + h * 0.15, cx + w * 0.36, y + h * 0.20);
      ctx.quadraticCurveTo(cx + w * 0.26, y + h * 0.24, cx + w * 0.16, y + h * 0.24);
      ctx.fill();
      break;
    }

    case "bridge_clouds": {
      // Twin cloud cliffs
      ctx.fillStyle = fig;
      ctx.beginPath();
      ctx.arc(x + w * 0.16, y + h * 0.64, w * 0.22, 0, Math.PI * 2);
      ctx.arc(x + w * 0.84, y + h * 0.64, w * 0.22, 0, Math.PI * 2);
      ctx.fill();
      // Luminous arch bridge
      ctx.strokeStyle = glow;
      ctx.lineWidth = Math.max(2, w * 0.025);
      ctx.beginPath();
      ctx.moveTo(x + w * 0.16, y + h * 0.55);
      ctx.quadraticCurveTo(cx, y + h * 0.34, x + w * 0.84, y + h * 0.55);
      ctx.stroke();
      // Tiny traveler silhouette at peak
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, y + h * 0.40, w * 0.032, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "violin_tree": {
      // Violin silhouette trunk
      ctx.fillStyle = fig;
      ctx.beginPath();
      ctx.ellipse(cx, y + h * 0.56, w * 0.17, h * 0.13, 0, 0, Math.PI * 2);
      ctx.ellipse(cx, y + h * 0.40, w * 0.13, h * 0.10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Musical strings glowing upward into branches
      ctx.strokeStyle = glow;
      ctx.beginPath();
      ctx.moveTo(cx - 2, y + h * 0.64);
      ctx.lineTo(cx - 2, y + h * 0.22);
      ctx.moveTo(cx + 2, y + h * 0.64);
      ctx.lineTo(cx + 2, y + h * 0.22);
      ctx.stroke();
      // Glowing floating notes
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx - w * 0.18, y + h * 0.26, w * 0.032, 0, Math.PI * 2);
      ctx.arc(cx + w * 0.19, y + h * 0.22, w * 0.032, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "keyhole_ocean": {
      // Dark surreal frame with giant luminous keyhole cutout
      ctx.fillStyle = `${fig}dd`;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, y + h * 0.38, w * 0.17, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.09, y + h * 0.45);
      ctx.lineTo(cx + w * 0.09, y + h * 0.45);
      ctx.lineTo(cx + w * 0.16, y + h * 0.72);
      ctx.lineTo(cx - w * 0.16, y + h * 0.72);
      ctx.closePath();
      ctx.fill();
      // Tiny wave horizon inside keyhole
      ctx.strokeStyle = topBg;
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.12, y + h * 0.56);
      ctx.quadraticCurveTo(cx, y + h * 0.52, cx + w * 0.12, y + h * 0.56);
      ctx.stroke();
      break;
    }

    case "balloon_castle": {
      // Radiant hot air balloon dome
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, y + h * 0.31, w * 0.23, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = fig;
      ctx.stroke();
      // Ropes down to miniature castle
      ctx.strokeStyle = glow;
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.12, y + h * 0.45);
      ctx.lineTo(cx - w * 0.10, y + h * 0.57);
      ctx.moveTo(cx + w * 0.12, y + h * 0.45);
      ctx.lineTo(cx + w * 0.10, y + h * 0.57);
      ctx.stroke();
      // Miniature spire castle
      ctx.fillStyle = fig;
      ctx.fillRect(cx - w * 0.14, y + h * 0.57, w * 0.28, h * 0.14);
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.14, y + h * 0.57);
      ctx.lineTo(cx - w * 0.09, y + h * 0.49);
      ctx.lineTo(cx - w * 0.04, y + h * 0.57);
      ctx.moveTo(cx + w * 0.04, y + h * 0.57);
      ctx.lineTo(cx + w * 0.09, y + h * 0.49);
      ctx.lineTo(cx + w * 0.14, y + h * 0.57);
      ctx.fill();
      break;
    }

    case "spiral_lighthouse": {
      // Sweeping light beam
      ctx.fillStyle = `${glow}44`;
      ctx.beginPath();
      ctx.moveTo(cx, y + h * 0.25);
      ctx.lineTo(x + w, y + h * 0.10);
      ctx.lineTo(x + w, y + h * 0.34);
      ctx.closePath();
      ctx.fill();
      // Tapered tower
      ctx.fillStyle = fig;
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.09, y + h * 0.27);
      ctx.lineTo(cx + w * 0.09, y + h * 0.27);
      ctx.lineTo(cx + w * 0.16, y + h * 0.74);
      ctx.lineTo(cx - w * 0.16, y + h * 0.74);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Beacon lantern
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, y + h * 0.25, w * 0.065, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  ctx.restore();

  // Subtle fairytale bottom caption banner (only on procedural placeholder)
  const capH = Math.max(20, Math.min(34, h * 0.18));
  const capGrad = ctx.createLinearGradient(x, y + h - capH - 8, x, y + h);
  capGrad.addColorStop(0, "rgba(15, 23, 42, 0)");
  capGrad.addColorStop(0.45, "rgba(15, 23, 42, 0.80)");
  capGrad.addColorStop(1, "rgba(15, 23, 42, 0.94)");
  ctx.fillStyle = capGrad;
  ctx.fillRect(x, y + h - capH - 8, w, capH + 8);

  if (w >= 62) {
    ctx.fillStyle = "#fef3c7";
    const fontSize = Math.max(8, Math.min(12, Math.round(w * 0.095)));
    ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const maxChars = Math.max(10, Math.floor(w / (fontSize * 0.56)));
    const label =
      card.titleVi.length > maxChars
        ? `${card.titleVi.slice(0, maxChars - 1)}…`
        : card.titleVi;
    ctx.fillText(label, x + w * 0.5, y + h - capH * 0.44);
  }

  // Tiny card index stamp top-left (helpful when mapping real sheets later)
  ctx.fillStyle = "rgba(15, 23, 42, 0.62)";
  roundedRectPath(ctx, x + 5, y + 5, 24, 14, 5);
  ctx.fill();
  ctx.fillStyle = "rgba(254, 243, 199, 0.85)";
  ctx.font = "700 8.5px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`#${String(card.number).padStart(2, "0")}`, x + 17, y + 12.2);
}

export interface DrawDixitCardOptions {
  selected?: boolean;
  hovered?: boolean;
  isMine?: boolean;
  isStorytellerCard?: boolean;
  slotBadge?: number;
  disabled?: boolean;
  highlightColor?: string;
}

/**
 * Draws a Dixit card face (real WebP sprite sheet if dropped in, otherwise rich surreal procedural art)
 * with parchment frame, selection lift glow, slot badge, and optional storyteller spotlight.
 */
export function drawDixitCard(
  ctx: CanvasRenderingContext2D,
  cardId: string,
  x: number,
  y: number,
  w: number,
  h: number,
  options?: DrawDixitCardOptions
) {
  const def = getDixitCardDef(cardId);
  const r = Math.max(7, Math.min(14, w * 0.085));

  ctx.save();

  // Golden storyteller aura or selection glow
  if (options?.isStorytellerCard) {
    ctx.shadowColor = "rgba(251, 191, 36, 0.92)";
    ctx.shadowBlur = 24;
  } else if (options?.selected) {
    ctx.shadowColor = options.highlightColor ?? "rgba(56, 189, 248, 0.85)";
    ctx.shadowBlur = 18;
  } else if (options?.hovered) {
    ctx.shadowColor = "rgba(254, 240, 138, 0.45)";
    ctx.shadowBlur = 14;
  } else {
    ctx.shadowColor = "rgba(2, 6, 23, 0.65)";
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 5;
  }

  roundedRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = "#1e1b4b";
  ctx.fill();
  ctx.restore();

  // Clipped interior artwork
  ctx.save();
  roundedRectPath(ctx, x, y, w, h, r);
  ctx.clip();

  const drewAtlas = drawDixitCardFaceFromAtlas(ctx, cardId, x, y, w, h);
  if (!drewAtlas && def) {
    drawSurrealMotif(ctx, def, x, y, w, h);
  }

  if (options?.disabled) {
    ctx.fillStyle = "rgba(15, 23, 42, 0.38)";
    ctx.fillRect(x, y, w, h);
  }

  ctx.restore();

  // Crisp parchment / highlight border
  ctx.save();
  roundedRectPath(ctx, x, y, w, h, r);
  if (options?.isStorytellerCard) {
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 3.2;
  } else if (options?.selected) {
    ctx.strokeStyle = options.highlightColor ?? "#38bdf8";
    ctx.lineWidth = 2.8;
  } else if (options?.hovered) {
    ctx.strokeStyle = "#fef08a";
    ctx.lineWidth = 2.2;
  } else {
    ctx.strokeStyle = "rgba(254, 243, 199, 0.42)";
    ctx.lineWidth = 1.4;
  }
  ctx.stroke();

  // Numbered slot medal top-right (1..6) for center table cards
  if (options?.slotBadge !== undefined) {
    const br = Math.max(10, Math.min(14, w * 0.11));
    const bx = x + w - br - 5;
    const by = y + br + 5;
    ctx.fillStyle = options.isStorytellerCard ? "#f59e0b" : "#0f172a";
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = options.isStorytellerCard ? "#fef9c3" : "#fde68a";
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = options.isStorytellerCard ? "#1c1917" : "#fef3c7";
    ctx.font = `800 ${Math.round(br * 1.1)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(options.slotBadge), bx, by + 0.5);
  }

  // Subtle "Của bạn" pill bottom-left if viewer's own card during Voting
  if (options?.isMine) {
    const pw = Math.min(w - 10, 62);
    const ph = 16;
    roundedRectPath(ctx, x + 5, y + 5, pw, ph, 6);
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.fill();
    ctx.strokeStyle = "rgba(56, 189, 248, 0.85)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = "#bae6fd";
    ctx.font = "700 9px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Của bạn", x + 5 + pw / 2, y + 5 + ph / 2 + 0.5);
  }

  ctx.restore();
}

/**
 * Draws a wooden colored vote chip with initial/seat label.
 */
export function drawVoteChip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  colorHex: string,
  lightHex: string,
  label: string
) {
  ctx.save();
  ctx.shadowColor = "rgba(2, 6, 23, 0.6)";
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;

  const grad = ctx.createRadialGradient(
    x - radius * 0.3,
    y - radius * 0.3,
    1,
    x,
    y,
    radius
  );
  grad.addColorStop(0, lightHex);
  grad.addColorStop(1, colorHex);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.shadowBlur = 0;
  ctx.fillStyle = colorHex === "#f1f5f9" ? "#0f172a" : "#ffffff";
  ctx.font = `800 ${Math.max(8, Math.round(radius * 0.95))}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x, y + 0.5);
  ctx.restore();
}
