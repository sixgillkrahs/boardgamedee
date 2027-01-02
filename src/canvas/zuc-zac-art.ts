import { drawRoundedRect, getCanvasFontFamilies } from "@/canvas/engine";
import type { ZucZacCardDef, ZucZacCardTier } from "@/cartridges/zuc-zac";

let lobbyCoverImg: HTMLImageElement | null = null;
let tableBgImg: HTMLImageElement | null = null;
let cardBgImg: HTMLImageElement | null = null;
let diceSheetImg: HTMLImageElement | null = null;
let numberSheetImg: HTMLImageElement | null = null;
let sumClusterImg: HTMLImageElement | null = null;

function loadImageOnce(
  cache: HTMLImageElement | null,
  src: string,
  assign: (img: HTMLImageElement) => void
): HTMLImageElement | null {
  if (typeof window === "undefined") return null;
  if (cache) return cache;
  const img = new Image();
  img.src = src;
  assign(img);
  return img;
}

export function getZucZacCoverImage(): HTMLImageElement | null {
  return loadImageOnce(lobbyCoverImg, "/sprites/zuc-zac-lobby-bg.webp", (img) => {
    lobbyCoverImg = img;
  });
}

export function getZucZacTableBgImage(): HTMLImageElement | null {
  return loadImageOnce(tableBgImg, "/sprites/zuc-zac-table-bg.webp", (img) => {
    tableBgImg = img;
  });
}

export function getZucZacCardBgImage(): HTMLImageElement | null {
  return loadImageOnce(cardBgImg, "/sprites/zuc-zac-card-bg.png", (img) => {
    cardBgImg = img;
  });
}

export function getZucZacDiceSheetImage(): HTMLImageElement | null {
  return loadImageOnce(diceSheetImg, "/sprites/zuc-zac-dice.png", (img) => {
    diceSheetImg = img;
  });
}

export function getZucZacNumberSheetImage(): HTMLImageElement | null {
  return loadImageOnce(numberSheetImg, "/sprites/zuc-zac-numbers.png", (img) => {
    numberSheetImg = img;
  });
}

export function getZucZacSumClusterImage(): HTMLImageElement | null {
  return loadImageOnce(sumClusterImg, "/sprites/zuc-zac-sum-cluster.png", (img) => {
    sumClusterImg = img;
  });
}

/** Draws a crisp integer (e.g. 5, 12, 22) centered at (cx, cy) using zuc-zac-numbers.png */
export function drawZucZacNumberSprite2D(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  digitSize: number
) {
  const sheet = getZucZacNumberSheetImage();
  if (!sheet || !sheet.complete || sheet.naturalWidth === 0) {
    const fonts = getCanvasFontFamilies();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#1e2229";
    ctx.font = `900 ${Math.round(digitSize * 0.78)}px ${fonts.sans}`;
    ctx.fillText(text, cx, cy + 0.5);
    return;
  }

  const cell = 128;
  const chars = text.split("");
  const advance = digitSize * 0.43;
  const totalW = digitSize + Math.max(0, chars.length - 1) * advance;
  const startX = cx - totalW / 2;

  chars.forEach((ch, idx) => {
    let col = -1;
    if (ch >= "0" && ch <= "9") col = Number(ch);
    else if (ch === "+") col = 10;
    else if (ch === "-" || ch === "−") col = 11;
    if (col < 0) return;
    ctx.drawImage(
      sheet,
      col * cell,
      0,
      cell,
      cell,
      startX + idx * advance,
      cy - digitSize / 2,
      digitSize,
      digitSize
    );
  });
}

/** Draws one crisp die cell from zuc-zac-dice.png (row 0 = red card dice 1..6, row 1 = white rolling dice 1..6, row 2 = special symbols) */
export function drawZucZacDiceSpriteCell2D(
  ctx: CanvasRenderingContext2D,
  row: number,
  col: number,
  x: number,
  y: number,
  size: number
): boolean {
  const sheet = getZucZacDiceSheetImage();
  if (!sheet || !sheet.complete || sheet.naturalWidth === 0) return false;
  const cell = 160;
  ctx.drawImage(sheet, col * cell, row * cell, cell, cell, x, y, size, size);
  return true;
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  w: number,
  h: number,
  dimAlpha: number
): boolean {
  if (!img || !img.complete || img.naturalWidth === 0) return false;
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  const dx = (w - dw) / 2;
  const dy = (h - dh) / 2;
  ctx.drawImage(img, dx, dy, dw, dh);
  if (dimAlpha > 0) {
    ctx.fillStyle = `rgba(6, 14, 24, ${dimAlpha})`;
    ctx.fillRect(0, 0, w, h);
  }
  return true;
}

export function drawZucZacLobbyBg2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number
) {
  const img = getZucZacCoverImage();
  if (!drawCoverImage(ctx, img, w, h, 0.34)) {
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.35, 30, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
    grad.addColorStop(0, "#134e4a");
    grad.addColorStop(0.55, "#0f293a");
    grad.addColorStop(1, "#09131f");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }
  // Subtle top & bottom gradient scrim so titles and roster pop cleanly
  const scrim = ctx.createLinearGradient(0, 0, 0, h);
  scrim.addColorStop(0, "rgba(6, 12, 22, 0.72)");
  scrim.addColorStop(0.32, "rgba(6, 12, 22, 0.14)");
  scrim.addColorStop(0.68, "rgba(6, 12, 22, 0.25)");
  scrim.addColorStop(1, "rgba(6, 12, 22, 0.78)");
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, w, h);
}

export function drawZucZacTableBg2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number
) {
  const img = getZucZacTableBgImage();
  if (!drawCoverImage(ctx, img, w, h, 0.26)) {
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    grad.addColorStop(0, "#115e59");
    grad.addColorStop(0.6, "#0d363e");
    grad.addColorStop(1, "#081c24");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }
  // Warm subtle border vignette
  const vig = ctx.createRadialGradient(
    w * 0.5,
    h * 0.5,
    Math.min(w, h) * 0.25,
    w * 0.5,
    h * 0.5,
    Math.max(w, h) * 0.75
  );
  vig.addColorStop(0, "rgba(0, 0, 0, 0)");
  vig.addColorStop(1, "rgba(4, 10, 18, 0.45)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
}

/** Draw crisp pip dots for a die face (1..6) inside a square box */
export function drawDiePips2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  value: number,
  opts?: { redOneFour?: boolean; darkMode?: boolean }
) {
  const redOneFour = opts?.redOneFour ?? true;
  const pipR = Math.max(1.8, size * (value === 1 ? 0.145 : 0.105));
  const lo = 0.26;
  const mid = 0.5;
  const hi = 0.74;

  const coords: Record<number, [number, number][]> = {
    1: [[mid, mid]],
    2: [
      [lo, lo],
      [hi, hi],
    ],
    3: [
      [lo, lo],
      [mid, mid],
      [hi, hi],
    ],
    4: [
      [lo, lo],
      [hi, lo],
      [lo, hi],
      [hi, hi],
    ],
    5: [
      [lo, lo],
      [hi, lo],
      [mid, mid],
      [lo, hi],
      [hi, hi],
    ],
    6: [
      [lo, lo],
      [hi, lo],
      [lo, mid],
      [hi, mid],
      [lo, hi],
      [hi, hi],
    ],
  };

  const pts = coords[value] ?? coords[1];
  const isRed = redOneFour && (value === 1 || value === 4);
  ctx.fillStyle = isRed
    ? "#dc2626"
    : opts?.darkMode
      ? "#f8fafc"
      : "#1e293b";

  for (const [nx, ny] of pts) {
    ctx.beginPath();
    ctx.arc(x + nx * size, y + ny * size, pipR, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Tactile 3D glossy tabletop die with lock ring, hover lift, and optional tumble transform */
export function drawZucZacDie2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  value: number,
  opts: {
    locked: boolean;
    hovered: boolean;
    dimmed?: boolean;
    jackpotGlow?: boolean;
    anim?: {
      angle: number;
      scaleX: number;
      scaleY: number;
      jumpY: number;
    };
  }
) {
  const fonts = getCanvasFontFamilies();
  const r = Math.max(7, Math.round(size * 0.2));
  const lift = opts.locked ? -4 : opts.hovered ? -2 : 0;
  const cx = x + size / 2;
  const cy = y + size / 2 + lift + (opts.anim?.jumpY ?? 0);

  ctx.save();
  ctx.translate(cx, cy);
  if (opts.anim) {
    ctx.rotate(opts.anim.angle);
    ctx.scale(opts.anim.scaleX, opts.anim.scaleY);
  }
  if (opts.dimmed) ctx.globalAlpha = 0.62;

  const half = size / 2;

  // Golden lock or jackpot outer glow
  if (opts.locked || opts.jackpotGlow) {
    ctx.save();
    ctx.shadowColor = opts.jackpotGlow ? "#facc15" : "#fbbf24";
    ctx.shadowBlur = opts.jackpotGlow ? 16 : 10;
    drawRoundedRect(ctx, -half - 2.5, -half - 2.5, size + 5, size + 5, r + 2);
    ctx.strokeStyle = opts.jackpotGlow ? "#fde047" : "#f59e0b";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  // Prefer crisp sprite die from zuc-zac-dice.png (Row 0 = Official Coral-Red Dice with White Pips 1..6!)
  const spritePad = size * 0.125;
  const drewSprite = drawZucZacDiceSpriteCell2D(
    ctx,
    0,
    Math.max(0, Math.min(5, value - 1)),
    -half - spritePad,
    -half - spritePad,
    size + spritePad * 2
  );

  if (!drewSprite) {
    // Fallback procedural coral-red die while sprite sheet loads
    drawRoundedRect(ctx, -half + 2, -half + 4, size, size, r);
    ctx.fillStyle = "rgba(4, 10, 20, 0.58)";
    ctx.fill();

    const grad = ctx.createLinearGradient(-half, -half, half, half);
    grad.addColorStop(0, "#ea5c41");
    grad.addColorStop(1, "#be2f21");
    drawRoundedRect(ctx, -half, -half, size, size, r);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = opts.locked
      ? "#fde047"
      : opts.hovered
        ? "#38bdf8"
        : "#9e2519";
    ctx.lineWidth = opts.locked ? 2.4 : opts.hovered ? 2.2 : 1.5;
    ctx.stroke();
    drawDiePips2D(ctx, -half, -half, size, value, {
      redOneFour: false,
      darkMode: true,
    });
  } else if (opts.hovered && !opts.locked) {
    drawRoundedRect(ctx, -half, -half, size, size, r);
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }

  // Crisp "GIỮ" lock pill at bottom of locked die
  if (opts.locked) {
    const pillW = Math.min(size - 4, Math.max(26, Math.round(size * 0.66)));
    const pillH = Math.max(12, Math.round(size * 0.26));
    drawRoundedRect(ctx, -pillW / 2, half - pillH * 0.65, pillW, pillH, 999);
    ctx.fillStyle = "#f59e0b";
    ctx.fill();
    ctx.strokeStyle = "#451a03";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#1c1917";
    ctx.font = `900 ${Math.max(8, Math.round(pillH * 0.66))}px ${fonts.sans}`;
    ctx.fillText("GIỮ", 0, half - pillH * 0.15 + 0.5);
  }

  ctx.restore();
}

const TIER_STYLES: Record<
  ZucZacCardTier,
  { headerBg: string; headerBorder: string; badgeBg: string; accent: string }
> = {
  bronze: {
    headerBg: "#b45309",
    headerBorder: "#f59e0b",
    badgeBg: "#d97706",
    accent: "#92400e",
  },
  silver: {
    headerBg: "#0369a1",
    headerBorder: "#38bdf8",
    badgeBg: "#0284c7",
    accent: "#075985",
  },
  gold: {
    headerBg: "#a16207",
    headerBorder: "#facc15",
    badgeBg: "#ca8a04",
    accent: "#854d0e",
  },
  ruby: {
    headerBg: "#be123c",
    headerBorder: "#fb7185",
    badgeBg: "#e11d48",
    accent: "#9f1239",
  },
};

/** Draws a crisp physical-style Zuc Zac target card using zuc-zac-card-bg.png, zuc-zac-dice.png & zuc-zac-numbers.png */
export function drawZucZacCard2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  card: ZucZacCardDef,
  opts: {
    matching: boolean;
    hovered: boolean;
    isComboSecond?: boolean;
    nowMs: number;
    compact?: boolean;
  }
) {
  const fonts = getCanvasFontFamilies();
  const tier = TIER_STYLES[card.tier];
  const rad = Math.max(8, Math.round(Math.min(w, h) * 0.085));
  const lift = opts.hovered ? -4 : opts.matching ? -2 : 0;
  const dy = y + lift;

  ctx.save();

  // Drop shadow
  drawRoundedRect(ctx, x + 2, dy + 4, w, h, rad);
  ctx.fillStyle = "rgba(4, 10, 20, 0.52)";
  ctx.fill();

  // Pulsing emerald-gold halo when matching current dice!
  if (opts.matching) {
    const pulse = 0.65 + 0.35 * Math.sin(opts.nowMs * 0.007);
    ctx.save();
    ctx.shadowColor = opts.isComboSecond
      ? `rgba(250, 204, 21, ${0.95 * pulse})`
      : `rgba(52, 211, 153, ${0.95 * pulse})`;
    ctx.shadowBlur = opts.hovered ? 22 : 14;
    drawRoundedRect(ctx, x - 2, dy - 2, w + 4, h + 4, rad + 2);
    ctx.strokeStyle = opts.isComboSecond ? "#fde047" : "#34d399";
    ctx.lineWidth = opts.hovered ? 3.4 : 2.6;
    ctx.stroke();
    ctx.restore();
  }

  const cardBg = getZucZacCardBgImage();
  if (cardBg && cardBg.complete && cardBg.naturalWidth > 0) {
    // 1. Official split black/red Zuc Zac card background with 2 white score discs & Zuc/Zac logos!
    ctx.drawImage(cardBg, x, dy, w, h);

    if (opts.hovered && !opts.matching) {
      drawRoundedRect(ctx, x + 1, dy + 1, w - 2, h - 2, rad);
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // 2. Stamp point numbers into BOTH top-left (148/600, 126/840) & top-right (452/600, 126/840) white medallions!
    const numStr = String(card.points);
    const medY = dy + h * (126 / 840);
    const digitH = Math.max(
      12,
      Math.round(w * (numStr.length >= 2 ? 0.145 : 0.175))
    );
    drawZucZacNumberSprite2D(ctx, numStr, x + w * (148 / 600), medY, digitH);
    drawZucZacNumberSprite2D(ctx, numStr, x + w * (452 / 600), medY, digitH);

    // 3. Center Coral-Red Dice Pyramid / Cluster using zuc-zac-dice.png (pure clean card face, no title text!)
    const hints = card.pipHint;
    const centerBoxTop = dy + h * 0.25;
    const centerBoxH = h * (opts.matching ? 0.43 : 0.49);
    const centerCy = centerBoxTop + centerBoxH / 2;

    if (hints.length === 1 && hints[0].startsWith("Σ")) {
      // Official physical Zuc Zac Sum Card graphic: 5-coral-red-dice X-cluster + bold white "≥22" / "≤12" / "=18"!
      const label = hints[0].replace(/^Σ/, "");
      const sumImg = getZucZacSumClusterImage();
      const clusterAspect = 360 / 300;
      const maxW = w * 0.72;
      const maxH = centerBoxH * 0.96;
      const cw = Math.min(maxW, maxH * clusterAspect);
      const ch = cw / clusterAspect;
      const cx = x + (w - cw) / 2;
      const cy = centerCy - ch / 2;

      if (sumImg && sumImg.complete && sumImg.naturalWidth > 0) {
        ctx.drawImage(sumImg, cx, cy, cw, ch);
      } else {
        drawRoundedRect(ctx, cx, cy, cw, ch, 10);
        ctx.fillStyle = "#d9452e";
        ctx.fill();
      }

      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#ffffff";
      ctx.shadowColor = "rgba(69, 10, 10, 0.45)";
      ctx.shadowBlur = 3;
      ctx.shadowOffsetY = 1;
      ctx.font = `900 ${Math.max(10.5, Math.min(22, Math.round(cw * 0.21)))}px ${fonts.sans}`;
      ctx.fillText(label, x + w / 2, centerCy + 0.5, cw * 0.44);
      ctx.restore();
    } else {
      // Arrange 2, 3 (triangle pyramid!), 4 (2x2!), or 5 (2 top + 3 bottom!) crisp coral-red dice!
      const rowsDef: string[][] =
        hints.length === 3
          ? [[hints[0]], [hints[1], hints[2]]]
          : hints.length === 4
            ? [
                [hints[0], hints[1]],
                [hints[2], hints[3]],
              ]
            : hints.length === 5
              ? [
                  [hints[0], hints[1]],
                  [hints[2], hints[3], hints[4]],
                ]
              : [hints];

      const maxCols = Math.max(...rowsDef.map((r) => r.length));
      const rowCount = rowsDef.length;
      const dGap = Math.max(2, Math.round(w * 0.015));
      const innerAvailW = w * 0.78;
      const dSize = Math.max(
        18,
        Math.min(
          Math.floor((innerAvailW - (maxCols - 1) * dGap) / maxCols),
          Math.floor((centerBoxH - (rowCount - 1) * dGap) / rowCount)
        )
      );
      const totalH = rowCount * dSize + (rowCount - 1) * dGap;
      const startY = centerCy - totalH / 2;

      rowsDef.forEach((rowTokens, ri) => {
        const rowW = rowTokens.length * dSize + (rowTokens.length - 1) * dGap;
        const startX = x + (w - rowW) / 2;
        const ry = startY + ri * (dSize + dGap);

        rowTokens.forEach((tok, ci) => {
          const rx = startX + ci * (dSize + dGap);
          const num = Number(tok);
          let spRow = 0;
          let spCol = 0;
          if (Number.isInteger(num) && num >= 1 && num <= 6) {
            spRow = 0;
            spCol = num - 1;
          } else if (tok === "A") {
            spRow = 2;
            spCol = 0;
          } else if (tok === "B") {
            spRow = 2;
            spCol = 1;
          } else if (tok === "5+") {
            spRow = 2;
            spCol = 3;
          } else if (tok === "4+") {
            spRow = 2;
            spCol = 4;
          } else {
            spRow = 2;
            spCol = 2;
          }
          drawZucZacDiceSpriteCell2D(ctx, spRow, spCol, rx, ry, dSize);
        });
      });
    }

    // 4. Show crisp action pill ONLY when matching current rolled dice (keep non-matching cards 100% pure & text-free!)
    if (opts.matching) {
      const pillW = w * 0.8;
      const pillH = Math.max(15, Math.round(h * 0.115));
      const pillX = x + (w - pillW) / 2;
      const pillY = dy + h * 0.715;
      drawRoundedRect(ctx, pillX, pillY, pillW, pillH + 2, 7);
      ctx.fillStyle = opts.isComboSecond
        ? opts.hovered
          ? "#fde047"
          : "#facc15"
        : opts.hovered
          ? "#34d399"
          : "#10b981";
      ctx.fill();
      ctx.strokeStyle = "#064e3b";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#052e16";
      ctx.font = `900 ${Math.max(8.5, Math.min(12, Math.round(pillH * 0.56)))}px ${fonts.sans}`;
      ctx.fillText(
        opts.isComboSecond ? `COMBO +${card.points + 3}đ` : `LẤY +${card.points}đ`,
        x + w / 2,
        pillY + (pillH + 2) / 2 + 0.5,
        pillW - 6
      );
    }

    ctx.restore();
    return;
  }

  // Fallback procedural card while zuc-zac-card-bg.png loads
  const bodyGrad = ctx.createLinearGradient(x, dy, x, dy + h);
  bodyGrad.addColorStop(0, "#fffdf5");
  bodyGrad.addColorStop(1, "#f5ead4");
  drawRoundedRect(ctx, x, dy, w, h, rad);
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.strokeStyle = opts.matching ? "#10b981" : tier.headerBg;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#1e293b";
  ctx.font = `900 11px ${fonts.sans}`;
  ctx.fillText(`${card.nameVi} (+${card.points})`, x + w / 2, dy + h / 2, w - 10);
  ctx.restore();
}

/**
 * Draws a compact clickable pill showing an opponent's top stealable card in Attack mode:
 * renders the actual coral-red dice pipHint sprites (or Σ sum badge) + points + optional "CƯỚP" label.
 */
export function drawZucZacAttackTopCardPill2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  card: ZucZacCardDef,
  opts: {
    canSteal: boolean;
    hovered: boolean;
  }
) {
  const fonts = getCanvasFontFamilies();
  ctx.save();

  drawRoundedRect(ctx, x, y, w, h, 6);
  ctx.fillStyle = opts.canSteal
    ? opts.hovered
      ? "#f43f5e"
      : "#e11d48"
    : opts.hovered
      ? "rgba(30, 41, 59, 0.96)"
      : "rgba(15, 23, 42, 0.92)";
  ctx.fill();

  ctx.strokeStyle = opts.canSteal
    ? "#fecdd3"
    : opts.hovered
      ? "#facc15"
      : "rgba(251, 191, 36, 0.45)";
  ctx.lineWidth = opts.canSteal || opts.hovered ? 1.5 : 1;
  ctx.stroke();

  const cy = y + h / 2;
  let curX = x + 5;

  if (opts.canSteal) {
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.font = `900 9.5px ${fonts.sans}`;
    ctx.fillText("CƯỚP", curX, cy + 0.5);
    curX += ctx.measureText("CƯỚP").width + 5;
  }

  // Right-aligned points badge
  const ptsText = `+${card.points}đ`;
  ctx.font = `900 9.5px ${fonts.mono}`;
  const ptsW = ctx.measureText(ptsText).width;
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillStyle = opts.canSteal ? "#ffffff" : "#fde047";
  ctx.fillText(ptsText, x + w - 5, cy + 0.5);

  const availW = x + w - 5 - ptsW - 4 - curX;
  const hints = card.pipHint;

  if (hints.length === 1 && hints[0].startsWith("Σ")) {
    const label = hints[0];
    const badgeW = Math.min(availW, Math.max(30, label.length * 6.5 + 8));
    const badgeH = Math.max(13, h - 4);
    drawRoundedRect(ctx, curX, cy - badgeH / 2, badgeW, badgeH, 4);
    ctx.fillStyle = "#dc2626";
    ctx.fill();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.font = `900 9px ${fonts.sans}`;
    ctx.fillText(label, curX + badgeW / 2, cy + 0.5, badgeW - 4);
  } else {
    const gap = 1.5;
    const maxDiceSize = Math.max(10, Math.min(16, h - 3));
    const fitSize = Math.floor((availW - (hints.length - 1) * gap) / Math.max(1, hints.length));
    const dSize = Math.max(9, Math.min(maxDiceSize, fitSize));
    const dy = cy - dSize / 2;

    hints.forEach((tok, idx) => {
      const dx = curX + idx * (dSize + gap);
      if (dx + dSize > x + w - ptsW - 7) return;
      const num = Number(tok);
      let spRow = 0;
      let spCol = 0;
      if (Number.isInteger(num) && num >= 1 && num <= 6) {
        spRow = 0;
        spCol = num - 1;
      } else if (tok === "A") {
        spRow = 2;
        spCol = 0;
      } else if (tok === "B") {
        spRow = 2;
        spCol = 1;
      } else if (tok === "5+") {
        spRow = 2;
        spCol = 3;
      } else if (tok === "4+") {
        spRow = 2;
        spCol = 4;
      } else {
        spRow = 2;
        spCol = 2;
      }
      if (!drawZucZacDiceSpriteCell2D(ctx, spRow, spCol, dx, dy, dSize)) {
        drawRoundedRect(ctx, dx, dy, dSize, dSize, 2);
        ctx.fillStyle = "#dc2626";
        ctx.fill();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#ffffff";
        ctx.font = `900 ${Math.max(7, Math.round(dSize * 0.65))}px ${fonts.sans}`;
        ctx.fillText(tok, dx + dSize / 2, dy + dSize / 2 + 0.5);
      }
    });
  }

  ctx.restore();
}

/** Draw a crisp Gold (+15) or Red (-5) Zuc Zac Coin Token */
export function drawZucZacCoin2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  kind: "gold" | "red",
  label?: string
) {
  const fonts = getCanvasFontFamilies();
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = kind === "gold" ? "#facc15" : "#ef4444";
  ctx.fill();
  ctx.strokeStyle = kind === "gold" ? "#854d0e" : "#7f1d1d";
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(2, r - 2.5), 0, Math.PI * 2);
  ctx.strokeStyle =
    kind === "gold" ? "rgba(255,255,255,0.55)" : "rgba(254,202,202,0.45)";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = kind === "gold" ? "#422006" : "#fff1f2";
  ctx.font = `900 ${Math.max(7.5, Math.round(r * 0.85))}px ${fonts.mono}`;
  ctx.fillText(label ?? (kind === "gold" ? "+15" : "-5"), cx, cy + 0.5);
  ctx.restore();
}

/** Synthesized Web Audio SFX for Zuc Zac */
let audioCtx: AudioContext | null = null;
function getAudioCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (Ctor) audioCtx = new Ctor();
  }
  if (audioCtx && audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playZucZacSfx(
  kind: "roll" | "lock" | "claim" | "steal" | "zuc_zac" | "bust" | "win",
  enabled: boolean
) {
  if (!enabled) return;
  const ctx = getAudioCtx();
  if (!ctx) return;
  const t = ctx.currentTime;

  const tone = (
    freq: number,
    start: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    endFreq?: number
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, start + dur);
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur);
  };

  if (kind === "roll") {
    for (let i = 0; i < 4; i++) {
      tone(220 + i * 75, t + i * 0.045, 0.055, "triangle", 0.08, 120);
    }
  } else if (kind === "lock") {
    tone(660, t, 0.06, "sine", 0.07, 880);
  } else if (kind === "claim") {
    tone(523, t, 0.1, "triangle", 0.1);
    tone(659, t + 0.07, 0.12, "triangle", 0.1);
    tone(784, t + 0.14, 0.18, "triangle", 0.1);
  } else if (kind === "steal") {
    tone(480, t, 0.09, "sawtooth", 0.07, 740);
    tone(740, t + 0.08, 0.14, "triangle", 0.09, 980);
  } else if (kind === "zuc_zac" || kind === "win") {
    [523, 659, 784, 1046].forEach((f, idx) =>
      tone(f, t + idx * 0.08, 0.24, "triangle", 0.11)
    );
  } else if (kind === "bust") {
    tone(240, t, 0.16, "sawtooth", 0.08, 130);
    tone(160, t + 0.12, 0.22, "sawtooth", 0.08, 95);
  }
}
