import { drawRoundedRect, getCanvasFontFamilies } from "@/canvas/engine";
import {
  getSplendorBackgroundImage,
  getSplendorCardArtRect,
  getSplendorCardPixelAtlas,
  getSplendorDeckBackRect,
  getSplendorDigitRect,
  getSplendorGemPixelAtlas,
  getSplendorNobleArtRect,
  getSplendorNoblePixelAtlas,
  getSplendorUiPixelAtlas,
  SPLENDOR_BONUS_RECT_SPRITES,
  SPLENDOR_COST_ORB_SPRITES,
  SPLENDOR_GEM_CHIP_RECTS,
  SPLENDOR_GEM_ICON_RECTS,
} from "@/canvas/splendor-atlas";
import {
  SPLENDOR_GEM_META,
  SPLENDOR_GEMS,
  type SplendorCardTier,
  type SplendorDevCard,
  type SplendorGemColor,
  type SplendorNobleTile,
  type SplendorTokenColor,
} from "@/cartridges/splendor";

/**
 * Draws a crisp 16-bit 2D Pixel-Art Renaissance Guildhall & Jeweler's Workbench background
 * snapped to a 4x4 pixel grid (`P = 4`), matching the retro pixel-art aesthetic.
 */
export function drawSplendorPixelBackground2D(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  nowMs: number
) {
  const bgImg = getSplendorBackgroundImage();
  if (bgImg && bgImg.naturalWidth > 0 && bgImg.naturalHeight > 0) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    // Top-anchored cover framing so both Renaissance Master Jewelers stay visible in the top corners
    const imgRatio = bgImg.naturalWidth / bgImg.naturalHeight;
    const canvasRatio = width / Math.max(1, height);
    let drawW = width;
    let drawH = height;
    let drawX = 0;
    let drawY = 0;

    if (canvasRatio > imgRatio) {
      drawW = width;
      drawH = width / imgRatio;
      drawX = 0;
      drawY = 0;
    } else {
      drawH = height;
      drawW = height * imgRatio;
      drawX = (width - drawW) * 0.5;
      drawY = 0;
    }

    ctx.drawImage(bgImg, drawX, drawY, drawW, drawH);

    // Subtle deep-sapphire atmospheric vignette so bright cards, nobles & white tokens pop cleanly
    const vig = ctx.createRadialGradient(
      width * 0.5,
      height * 0.45,
      Math.min(width, height) * 0.2,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.78
    );
    vig.addColorStop(0, "rgba(7, 16, 28, 0.14)");
    vig.addColorStop(0.65, "rgba(7, 14, 24, 0.34)");
    vig.addColorStop(1, "rgba(4, 8, 16, 0.62)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);

    // Subtle warm golden Renaissance table filigree inner frame
    const pad = 6;
    ctx.strokeStyle = "rgba(234, 179, 8, 0.28)";
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, pad, pad, width - pad * 2, height - pad * 2, 10);
    ctx.stroke();

    // Subtle corner golden diamond studs
    ctx.fillStyle = "rgba(250, 204, 21, 0.55)";
    for (const [cx, cy] of [
      [pad + 6, pad + 6],
      [width - pad - 6, pad + 6],
      [pad + 6, height - pad - 6],
      [width - pad - 6, height - pad - 6],
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(cx, cy - 3.5);
      ctx.lineTo(cx + 3.5, cy);
      ctx.lineTo(cx, cy + 3.5);
      ctx.lineTo(cx - 3.5, cy);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
    return;
  }

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  const P = 4;
  const cols = Math.ceil(width / P);
  const rows = Math.ceil(height / P);
  const wallBottomRow = Math.floor((height * 0.24) / P);

  const fillPx = (gx: number, gy: number, gw = 1, gh = 1, col?: string) => {
    if (col) ctx.fillStyle = col;
    ctx.fillRect(gx * P, gy * P, gw * P, gh * P);
  };

  // 1. Upper Renaissance Guildhall Dark Walnut & Stone Ashlar Wall
  fillPx(0, 0, cols, wallBottomRow, "#191114");
  for (let r = 0; r < wallBottomRow; r += 3) {
    const shift = (Math.floor(r / 3) % 2) * 4;
    for (let c = -shift; c < cols; c += 8) {
      fillPx(c, r, 7, 2, "#24191c");
      fillPx(c, r, 7, 1, "#2f2125");
    }
  }

  // Two Pixel-Art Gothic Arched Windows overlooking a Renaissance Starry Twilight Sky
  const blinkTick = Math.floor(nowMs / 480);
  for (const winCenterFrac of [0.18, 0.82]) {
    const wCx = Math.floor((width * winCenterFrac) / P);
    const wHalf = Math.max(8, Math.floor((width * 0.065) / P));
    const wTop = 2;
    const wBot = Math.max(wTop + 8, wallBottomRow - 2);

    // Arched stone frame & starry indigo night sky inside window
    for (let gy = wTop; gy <= wBot; gy++) {
      const archProgress = Math.max(0, (wTop + 6 - gy) / 6);
      const span = Math.max(
        2,
        Math.floor(wHalf * Math.sqrt(Math.max(0, 1 - archProgress * archProgress)))
      );
      fillPx(wCx - span - 1, gy, span * 2 + 3, 1, "#4a3630");
      const skyCol = gy < wTop + 6 ? "#091026" : gy < wBot - 3 ? "#152142" : "#2e2442";
      fillPx(wCx - span, gy, span * 2 + 1, 1, skyCol);
    }
    // Stained-glass lead mullion crossbars
    fillPx(wCx, wTop + 1, 1, wBot - wTop, "#3d2d28");
    fillPx(wCx - wHalf + 1, Math.floor((wTop + wBot) / 2), wHalf * 2 - 1, 1, "#3d2d28");
    // Twinkling pixel stars through window
    fillPx(
      wCx - 3,
      wTop + 4,
      1,
      1,
      blinkTick % 2 === 0 ? "#fef08a" : "#93c5fd"
    );
    fillPx(
      wCx + 4,
      wTop + 6,
      1,
      1,
      blinkTick % 3 === 0 ? "#ffffff" : "#fde047"
    );
  }

  // Flickering 16-Bit Pixel-Art Golden Wall Candelabras flanking the center
  const flameFrame = Math.floor(nowMs / 160) % 3;
  for (const candFrac of [0.35, 0.65]) {
    const cx = Math.floor((width * candFrac) / P);
    const cy = Math.max(8, wallBottomRow - 5);
    // Warm pixel halo glow
    fillPx(cx - 4, cy - 5, 9, 7, "rgba(251, 191, 36, 0.12)");
    fillPx(cx - 2, cy - 4, 5, 5, "rgba(254, 240, 138, 0.18)");
    // Brass sconce bracket
    fillPx(cx, cy, 1, 4, "#b45309");
    fillPx(cx - 2, cy, 5, 1, "#eab308");
    // Two wax candles & flickering pixel flames
    for (const dx of [-2, 2]) {
      fillPx(cx + dx, cy - 2, 1, 2, "#fef3c7");
      fillPx(cx + dx, cy - 3, 1, 1, flameFrame === 0 ? "#f97316" : "#fde047");
      fillPx(cx + dx, cy - 4 - (flameFrame === 1 ? 1 : 0), 1, 1, "#fef08a");
    }
  }

  // Carved Walnut & Gold Molding Divider between Wall and Velvet Jeweler's Workbench
  fillPx(0, wallBottomRow, cols, 2, "#452719");
  fillPx(0, wallBottomRow, cols, 1, "#b45309");
  for (let c = 2; c < cols; c += 6) {
    fillPx(c, wallBottomRow, 2, 1, "#fde047");
  }

  // 2. Royal Emerald-Teal 16-Bit Pixel-Art Velvet Jeweler's Workbench Surface
  const deskStart = wallBottomRow + 2;
  fillPx(0, deskStart, cols, rows - deskStart, "#0a2420");

  // Checkerboard subtle velvet weave & pixel dithering
  for (let r = deskStart; r < rows; r += 2) {
    const rowShade =
      r < deskStart + 6
        ? "#0e302a"
        : r > rows - 8
          ? "#061714"
          : "#0c2b26";
    ctx.fillStyle = rowShade;
    ctx.fillRect(0, r * P, width, P);

    if (r % 4 === 0) {
      ctx.fillStyle = "#113831";
      for (let c = (r / 2) % 2 === 0 ? 0 : 2; c < cols; c += 4) {
        ctx.fillRect(c * P, r * P, P * 2, P);
      }
    }
  }

  // Outer Gold Filigree Pixel Frame around the Jeweler's Velvet Mat
  const padC = 2;
  const topR = deskStart + 1;
  const botR = rows - 2;
  if (botR > topR + 4) {
    fillPx(padC, topR, cols - padC * 2, 1, "#a16207");
    fillPx(padC, botR, cols - padC * 2, 1, "#a16207");
    fillPx(padC, topR, 1, botR - topR + 1, "#a16207");
    fillPx(cols - padC - 1, topR, 1, botR - topR + 1, "#a16207");

    // Corner gold diamond studs
    for (const [cx, cy] of [
      [padC, topR],
      [cols - padC - 1, topR],
      [padC, botR],
      [cols - padC - 1, botR],
    ] as const) {
      fillPx(cx - 1, cy - 1, 3, 3, "#eab308");
      fillPx(cx, cy, 1, 1, "#fef08a");
    }
  }

  ctx.restore();
}

/**
 * Draws a crisp 16-bit Pixel-Art Gem Sprite centered at `(cx, cy)` with size `s`.
 * Each of the 6 Splendor gem types has its own iconic cut/silhouette:
 * - white (Diamond): Octahedral diamond cut
 * - blue (Sapphire): Oval faceted teardrop/oval cut
 * - green (Emerald): Stepped rectangular emerald cut
 * - red (Ruby): Cushion / heart-faceted ruby cut
 * - black (Onyx): Smooth hexagonal dark onyx cut
 * - gold (Gold Joker): Stacked golden bullion ingot bars
 */
export function drawSplendorPixelGemIcon2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: SplendorTokenColor
) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Prefer high-detail 48x48 16-bit Pixel Art Faceted Gemstone Sprite from Splendor atlas
  const gemAtlas = getSplendorGemPixelAtlas();
  if (gemAtlas) {
    const rect = SPLENDOR_GEM_ICON_RECTS[color];
    const drawS = Math.max(8, Math.round(size * 1.24));
    ctx.drawImage(
      gemAtlas,
      rect.sx,
      rect.sy,
      rect.sw,
      rect.sh,
      Math.round(cx - drawS / 2),
      Math.round(cy - drawS / 2),
      drawS,
      drawS
    );
    ctx.restore();
    return;
  }

  const meta = SPLENDOR_GEM_META[color];
  const u = Math.max(1.2, size / 10);
  const ox = Math.round(cx - u * 5);
  const oy = Math.round(cy - u * 5);

  const px = (gx: number, gy: number, gw: number, gh: number, fill: string) => {
    ctx.fillStyle = fill;
    ctx.fillRect(
      Math.round(ox + gx * u),
      Math.round(oy + gy * u),
      Math.max(1, Math.round(gw * u)),
      Math.max(1, Math.round(gh * u))
    );
  };

  if (color === "white") {
    // Diamond: Brilliant faceted diamond silhouette
    px(2, 1, 6, 1, "#0f172a");
    px(1, 2, 8, 2, "#0f172a");
    px(2, 4, 6, 2, "#0f172a");
    px(3, 6, 4, 2, "#0f172a");
    px(4, 8, 2, 1, "#0f172a");

    px(3, 2, 4, 1, meta.highlightHex);
    px(2, 3, 6, 1, meta.hex);
    px(3, 4, 4, 2, "#cbd5e1");
    px(4, 6, 2, 2, meta.darkHex);
    px(3, 2, 2, 2, "#ffffff");
  } else if (color === "blue") {
    // Sapphire: Tall faceted royal oval gem
    px(3, 1, 4, 1, "#0f172a");
    px(2, 2, 6, 6, "#0f172a");
    px(3, 8, 4, 1, "#0f172a");

    px(3, 2, 4, 6, meta.hex);
    px(3, 2, 2, 3, meta.highlightHex);
    px(5, 5, 2, 3, meta.darkHex);
    px(3, 2, 1, 2, "#eff6ff");
  } else if (color === "green") {
    // Emerald: Classic rectangular stepped emerald cut
    px(2, 1, 6, 8, "#052e16");
    px(1, 2, 8, 6, "#052e16");

    px(2, 2, 6, 6, meta.hex);
    px(3, 3, 4, 4, "#22c55e");
    px(2, 2, 3, 2, meta.highlightHex);
    px(5, 6, 3, 2, meta.darkHex);
    px(3, 2, 1, 1, "#f0fdf4");
  } else if (color === "red") {
    // Ruby: Faceted cushion / octagonal crimson gem
    px(3, 1, 4, 8, "#450a0a");
    px(1, 3, 8, 4, "#450a0a");
    px(2, 2, 6, 6, "#450a0a");

    px(3, 2, 4, 6, meta.hex);
    px(2, 3, 6, 4, meta.hex);
    px(3, 2, 2, 2, meta.highlightHex);
    px(5, 5, 2, 2, meta.darkHex);
    px(2, 3, 1, 1, "#fff1f2");
  } else if (color === "black") {
    // Onyx: Sleek dark hexagonal gemstone with silver specular gleam
    px(3, 1, 4, 8, "#020617");
    px(2, 2, 6, 6, "#020617");

    px(3, 2, 4, 6, meta.hex);
    px(2, 3, 6, 4, "#1e293b");
    px(3, 2, 2, 2, meta.highlightHex);
    px(3, 2, 1, 1, "#f8fafc");
    px(5, 5, 2, 2, meta.darkHex);
  } else {
    // Gold: Stacked 16-bit golden bullion bars (Joker)
    px(1, 5, 8, 4, "#422006");
    px(2, 2, 6, 4, "#422006");

    px(2, 6, 6, 2, meta.hex);
    px(2, 6, 4, 1, meta.highlightHex);
    px(3, 3, 4, 2, "#facc15");
    px(3, 3, 2, 1, "#fef9c3");
    px(6, 7, 2, 1, meta.darkHex);
  }

  ctx.restore();
}

/**
 * Draws a 16-bit Pixel-Art Splendor Gem Poker Chip / Token Stack at `(cx, cy)` with radius `r`.
 */
export function drawSplendorPixelGemToken2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: SplendorTokenColor,
  count?: number,
  selected = false,
  disabled = false
) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  const meta = SPLENDOR_GEM_META[color];

  if (disabled) {
    ctx.globalAlpha = 0.4;
  }

  // Prefer high-detail 48x48 16-bit Pixel Art Official 3D Splendor Token Stack
  const gemAtlas = getSplendorGemPixelAtlas();
  if (gemAtlas) {
    const rect = SPLENDOR_GEM_CHIP_RECTS[color];
    const drawS = Math.round(r * 2.38);
    const chipStepY = Math.max(2.5, Math.round(r * 0.19));
    const totalChips =
      count !== undefined ? Math.min(4, Math.max(1, count)) : 1;
    const baseOffsetY = ((totalChips - 1) * chipStepY) * 0.45;

    // Soft elliptical table drop shadow under the bottom token in the stack
    ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
    ctx.beginPath();
    ctx.ellipse(
      cx + 1,
      cy + baseOffsetY + r * 0.52,
      r * 1.04,
      r * 0.72,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // Draw stacked 3D Splendor tokens from bottom to top
    const topChipCy = cy + baseOffsetY - (totalChips - 1) * chipStepY;
    for (let l = 0; l < totalChips; l++) {
      const ly = cy + baseOffsetY - l * chipStepY;
      ctx.drawImage(
        gemAtlas,
        rect.sx,
        rect.sy,
        rect.sw,
        rect.sh,
        Math.round(cx - drawS / 2),
        Math.round(ly - drawS / 2),
        drawS,
        drawS
      );
    }

    // Selection glowing gold oval halo around top chip
    if (selected) {
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.ellipse(cx, topChipCy - r * 0.04, r * 1.12, r * 0.96, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    // Fallback procedural chip stack while atlas loads
    const stackLayers = count !== undefined ? Math.min(3, Math.max(0, count - 1)) : 1;
    for (let l = stackLayers; l >= 1; l--) {
      ctx.fillStyle = "#090d16";
      ctx.beginPath();
      ctx.arc(cx, cy + l * 3 + 2, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = meta.darkHex;
      ctx.beginPath();
      ctx.arc(cx, cy + l * 3, r, 0, Math.PI * 2);
      ctx.fill();
    }

    if (selected) {
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = color === "gold" ? "#ca8a04" : "#d6d3d1";
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = meta.hex;
    for (const ang of [0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2]) {
      const sx = cx + Math.cos(ang) * (r * 0.8);
      const sy = cy + Math.sin(ang) * (r * 0.8);
      ctx.fillRect(Math.round(sx - 2), Math.round(sy - 2), 4, 4);
    }

    ctx.fillStyle = color === "white" ? "#334155" : "#111827";
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.74, 0, Math.PI * 2);
    ctx.fill();

    drawSplendorPixelGemIcon2D(ctx, cx, cy, r * 1.15, color);
  }

  // Supply count badge in bottom-right corner
  if (count !== undefined) {
    const bx = cx + r * 0.72;
    const by = cy + r * 0.65;
    const br = Math.max(8, r * 0.44);
    ctx.fillStyle = count > 0 ? "#0f172a" : "#450a0a";
    ctx.strokeStyle = selected ? "#fde047" : "#f59e0b";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = count > 0 ? "#fef08a" : "#fca5a5";
    ctx.font = `bold ${Math.max(9, Math.round(br * 1.15))}px ${getCanvasFontFamilies().mono}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(count), bx, by + 0.5);
  }

  ctx.restore();
}

/**
 * Draws an official 16-bit Pixel-Art calligraphic Splendor numeral (`1`..`9`, `10+`)
 * centered at `(cx, cy)` with pixel height `size`.
 */
export function drawSplendorPixelDigit2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  value: number,
  fallbackFill = "#0f172a"
) {
  const uiAtlas = getSplendorUiPixelAtlas();
  const rect = getSplendorDigitRect(value);
  if (uiAtlas && rect) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const drawS = Math.max(8, Math.round(size * 1.18));
    ctx.drawImage(
      uiAtlas,
      rect.sx,
      rect.sy,
      rect.sw,
      rect.sh,
      Math.round(cx - drawS / 2),
      Math.round(cy - drawS / 2),
      drawS,
      drawS
    );
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.font = `900 ${Math.max(8, Math.round(size * 0.9))}px ${getCanvasFontFamilies().mono}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
  ctx.strokeText(value >= 10 ? "10+" : String(value), cx, cy + 0.5);
  ctx.fillStyle = fallbackFill;
  ctx.fillText(value >= 10 ? "10+" : String(value), cx, cy + 0.5);
  ctx.restore();
}

/**
 * Draws an official 16-bit Pixel-Art glowing rectangular Splendor Bonus Badge
 * (used on Noble requirements & player workbenches) with optional centered Splendor numeral.
 */
export function drawSplendorPixelBonusBadge2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: SplendorGemColor,
  count?: number
) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);
  const uiAtlas = getSplendorUiPixelAtlas();

  // Subtle drop shadow
  ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
  ctx.fillRect(rx + 1, ry + 1, rw, rh);

  if (uiAtlas) {
    const rect = SPLENDOR_BONUS_RECT_SPRITES[color];
    // Source badge is 26x32 inside 36x36 cell (inset 5px left/right, 2px top/bottom)
    ctx.drawImage(
      uiAtlas,
      rect.sx + 5,
      rect.sy + 2,
      26,
      32,
      rx,
      ry,
      rw,
      rh
    );
    ctx.strokeStyle = color === "white" ? "#94a3b8" : "rgba(255, 255, 255, 0.65)";
    ctx.lineWidth = 1;
    ctx.strokeRect(rx + 0.5, ry + 0.5, rw - 1, rh - 1);
  } else {
    const gMeta = SPLENDOR_GEM_META[color];
    ctx.fillStyle = gMeta.hex;
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 1.1;
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeRect(rx, ry, rw, rh);
  }

  if (count !== undefined && count > 0) {
    drawSplendorPixelDigit2D(
      ctx,
      rx + rw / 2,
      ry + rh / 2 + 0.5,
      Math.min(rw, rh) * 0.86,
      count,
      SPLENDOR_GEM_META[color].textHex
    );
  }

  ctx.restore();
}

/**
 * Draws an official 16-bit Pixel-Art glossy spherical Splendor Cost Orb
 * (used for Development Card costs & player bench held gems) with optional centered numeral.
 */
export function drawSplendorPixelCostOrb2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: SplendorGemColor,
  count?: number
) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  const uiAtlas = getSplendorUiPixelAtlas();

  // Soft drop shadow behind orb
  ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
  ctx.beginPath();
  ctx.arc(cx + 1, cy + 1.2, r + 0.5, 0, Math.PI * 2);
  ctx.fill();

  if (uiAtlas) {
    const rect = SPLENDOR_COST_ORB_SPRITES[color];
    // Source orb is 32x32 inside 36x36 cell (inset 2px)
    const drawS = Math.max(10, Math.round(r * 2.18));
    ctx.drawImage(
      uiAtlas,
      rect.sx + 2,
      rect.sy + 2,
      32,
      32,
      Math.round(cx - drawS / 2),
      Math.round(cy - drawS / 2),
      drawS,
      drawS
    );
  } else {
    const gMeta = SPLENDOR_GEM_META[color];
    ctx.fillStyle = gMeta.hex;
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  if (count !== undefined && count > 0) {
    drawSplendorPixelDigit2D(
      ctx,
      cx,
      cy + 0.5,
      r * 1.42,
      count,
      SPLENDOR_GEM_META[color].textHex
    );
  }

  ctx.restore();
}

/**
 * Draws a 16-bit Pixel-Art Splendor Development Card at `(x, y, w, h)` using the
 * official Renaissance pixel-art sprite atlas with frosted header, prestige numeral,
 * permanent gem medallion, non-overlapping cost circles, and Splendor Duel style glints.
 */
export function drawSplendorPixelCard2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  card: SplendorDevCard,
  options?: {
    affordable?: boolean;
    selected?: boolean;
    dimmed?: boolean;
  }
) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);
  const bonusMeta = SPLENDOR_GEM_META[card.bonus];
  const radius = Math.max(4, Math.min(rw, rh) * 0.075);

  if (options?.dimmed) {
    ctx.globalAlpha = 0.55;
  }

  // Pixel drop shadow
  ctx.fillStyle = "rgba(0, 0, 0, 0.58)";
  drawRoundedRect(ctx, rx + 2, ry + 3, rw, rh, radius);
  ctx.fill();

  // Clip inside card frame
  ctx.save();
  drawRoundedRect(ctx, rx, ry, rw, rh, radius);
  ctx.clip();

  // 1. Full-Bleed 16-bit Pixel-Art Renaissance Illustration from Official Splendor Atlas
  const cardAtlas = getSplendorCardPixelAtlas();
  if (cardAtlas) {
    const artRect = getSplendorCardArtRect(card);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      cardAtlas,
      artRect.sx,
      artRect.sy,
      artRect.sw,
      artRect.sh,
      rx,
      ry,
      rw,
      rh
    );
  } else {
    // Fallback procedural scene while sprite atlas finishes loading
    const bgTop =
      card.tier === 1
        ? "#1b2824"
        : card.tier === 2
          ? "#1e293b"
          : "#2a1b3d";
    const bgBot =
      card.tier === 1
        ? "#0d1412"
        : card.tier === 2
          ? "#0f172a"
          : "#120b1f";
    ctx.fillStyle = bgTop;
    ctx.fillRect(rx, ry, rw, rh);
    ctx.fillStyle = bgBot;
    ctx.fillRect(rx, ry + rh * 0.52, rw, rh * 0.48);
  }

  // Subtle dark lower-left vignette so cost badges stay 100% legible over bright snow/gold art
  const scrimGrad = ctx.createLinearGradient(rx, ry + rh, rx + rw * 0.72, ry + rh * 0.32);
  scrimGrad.addColorStop(0, "rgba(7, 10, 18, 0.62)");
  scrimGrad.addColorStop(0.55, "rgba(7, 10, 18, 0.2)");
  scrimGrad.addColorStop(1, "rgba(7, 10, 18, 0)");
  ctx.fillStyle = scrimGrad;
  ctx.fillRect(rx, ry, rw, rh);

  // 2. Authentic Splendor Frosted Top Header Band (Prestige Points Left + Gem Bonus Right)
  const headerH = Math.max(17, Math.round(rh * 0.24));
  const hdrGrad = ctx.createLinearGradient(rx, ry, rx, ry + headerH);
  hdrGrad.addColorStop(0, "rgba(252, 249, 242, 0.88)");
  hdrGrad.addColorStop(1, "rgba(232, 224, 208, 0.76)");
  ctx.fillStyle = hdrGrad;
  ctx.fillRect(rx, ry, rw, headerH);

  // Jewel-colored trim stripe along bottom of header band
  ctx.fillStyle = bonusMeta.hex;
  ctx.fillRect(rx, ry + headerH - 2, rw, 2);
  ctx.fillStyle = "rgba(15, 23, 42, 0.52)";
  ctx.fillRect(rx, ry + headerH, rw, 1);

  if (card.points > 0) {
    const ptH = Math.max(12, Math.round(headerH * 0.82));
    const ptCx = rx + Math.max(9, Math.round(rw * 0.16));
    const ptCy = ry + headerH * 0.5;
    drawSplendorPixelDigit2D(ctx, ptCx, ptCy, ptH, card.points, "#0f172a");
  }

  // Top-Right Permanent Gem Bonus Sprite (pure official faceted gemstone gleaming on header)
  const gemSize = Math.max(13, Math.round(headerH * 0.78));
  const gemCx = rx + rw - Math.max(10, Math.round(gemSize * 0.62)) - Math.max(2, Math.round(rw * 0.035));
  const gemCy = ry + headerH * 0.48;
  // Soft shadow underneath the cut gemstone so it lifts cleanly off the frosted header
  ctx.fillStyle = "rgba(15, 23, 42, 0.22)";
  ctx.beginPath();
  ctx.ellipse(gemCx + 0.8, gemCy + gemSize * 0.34, gemSize * 0.42, gemSize * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();

  drawSplendorPixelGemIcon2D(
    ctx,
    gemCx,
    gemCy,
    gemSize,
    card.bonus
  );

  // 3. Bottom-Left Gem Cost Circles (auto-scales / 2-column wrap when 4 costs to prevent header overlap)
  const costEntries = SPLENDOR_GEMS.filter((g) => card.cost[g] > 0);
  const availH = Math.max(24, rh - headerH - 8);
  const useTwoCols = costEntries.length >= 4 && availH < 56;
  const maxRows = useTwoCols ? 2 : Math.max(1, costEntries.length);
  const maxCircleR = (availH - (maxRows - 1) * 2) / (maxRows * 2);
  const circleR = Math.max(
    5.5,
    Math.min(9.5, rw * 0.125, maxCircleR)
  );
  const rowStep = circleR * 2 + 2;
  const bottomY = ry + rh - circleR - 4;
  const baseCostX = rx + circleR + 4;

  costEntries.forEach((gem, idx) => {
    const colIdx = useTwoCols ? Math.floor(idx / 2) : 0;
    const rowIdx = useTwoCols ? idx % 2 : idx;
    const cxCost = baseCostX + colIdx * (circleR * 2 + 2.5);
    const cyCost = bottomY - rowIdx * rowStep;
    drawSplendorPixelCostOrb2D(ctx, cxCost, cyCost, circleR, gem, card.cost[gem]);
  });

  // Compact tier indicator dots inside tiny dark bottom-right pill
  const tierDotCol =
    card.tier === 1 ? "#4ade80" : card.tier === 2 ? "#facc15" : "#60a5fa";
  const pillW = card.tier * 5 + 4;
  const pillH = 7;
  const pillX = rx + rw - pillW - 3;
  const pillY = ry + rh - pillH - 3;
  ctx.fillStyle = "rgba(9, 13, 24, 0.72)";
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 3);
  ctx.fill();
  for (let d = 0; d < card.tier; d++) {
    ctx.fillStyle = tierDotCol;
    ctx.fillRect(Math.round(pillX + 2 + d * 5), Math.round(pillY + 2), 3, 3);
  }

  // Subtle warm inner gold bevel
  drawRoundedRect(ctx, rx + 1, ry + 1, rw - 2, rh - 2, Math.max(2, radius - 1));
  ctx.strokeStyle = "rgba(254, 240, 138, 0.22)";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.restore(); // End clip

  // 4. Outer Card Frame Border + Splendor Duel Style 16-bit Interactive Corner Glints
  drawRoundedRect(ctx, rx, ry, rw, rh, radius);
  ctx.strokeStyle = options?.selected
    ? "#fde047"
    : options?.affordable
      ? "#4ade80"
      : "#0f172a";
  ctx.lineWidth = options?.selected ? 3 : options?.affordable ? 2.4 : 1.7;
  ctx.stroke();

  if (options?.selected || options?.affordable) {
    ctx.fillStyle = options.selected ? "#fef08a" : "#86efac";
    const csz = Math.max(3, Math.round(rw * 0.055));
    ctx.fillRect(rx + 2, ry + 2, csz, csz);
    ctx.fillRect(rx + rw - csz - 2, ry + 2, csz, csz);
    ctx.fillRect(rx + 2, ry + rh - csz - 2, csz, csz);
    ctx.fillRect(rx + rw - csz - 2, ry + rh - csz - 2, csz, csz);
  }

  ctx.restore();
}

/**
 * Draws a 16-bit Pixel-Art Development Deck Stack using official Splendor Tier 1 / 2 / 3 Card Backs.
 */
export function drawSplendorPixelDeck2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  tier: SplendorCardTier,
  count: number,
  selected = false
) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);
  const radius = Math.max(4, Math.min(rw, rh) * 0.075);
  const bg =
    tier === 1 ? "#14532d" : tier === 2 ? "#78350f" : "#1e3a8a";
  const border =
    tier === 1 ? "#4ade80" : tier === 2 ? "#facc15" : "#60a5fa";

  // Empty deck slot outline
  if (count <= 0) {
    drawRoundedRect(ctx, rx, ry, rw, rh, radius);
    ctx.strokeStyle = "rgba(148, 163, 184, 0.3)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    return;
  }

  // Stacked depth offset
  const layers = Math.min(3, Math.ceil(count / 8));
  for (let l = layers; l >= 1; l--) {
    drawRoundedRect(ctx, rx - l * 2, ry + l * 2, rw, rh, radius);
    ctx.fillStyle = "#090d16";
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Official Splendor 16-bit Pixel-Art Card Back (Row 5 of splendor-cards-pixel.webp)
  const cardAtlas = getSplendorCardPixelAtlas();
  const backRect = getSplendorDeckBackRect(tier);
  if (cardAtlas) {
    ctx.save();
    drawRoundedRect(ctx, rx, ry, rw, rh, radius);
    ctx.clip();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      cardAtlas,
      backRect.sx,
      backRect.sy,
      backRect.sw,
      backRect.sh,
      rx,
      ry,
      rw,
      rh
    );
    // Subtle inner gold filigree trim
    drawRoundedRect(ctx, rx + 2, ry + 2, rw - 4, rh - 4, Math.max(2, radius - 2));
    ctx.strokeStyle = "rgba(253, 224, 71, 0.35)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    drawRoundedRect(ctx, rx, ry, rw, rh, radius);
    ctx.strokeStyle = selected ? "#fde047" : "#0f172a";
    ctx.lineWidth = selected ? 3 : 1.7;
    ctx.stroke();

    if (selected) {
      ctx.fillStyle = "#fef08a";
      const csz = Math.max(3, Math.round(rw * 0.055));
      ctx.fillRect(rx + 2, ry + 2, csz, csz);
      ctx.fillRect(rx + rw - csz - 2, ry + 2, csz, csz);
      ctx.fillRect(rx + 2, ry + rh - csz - 2, csz, csz);
      ctx.fillRect(rx + rw - csz - 2, ry + rh - csz - 2, csz, csz);
    }

    // Crisp remaining card count pill in bottom-right corner
    const badgeW = Math.max(20, Math.round(rw * 0.38));
    const badgeH = Math.max(13, Math.round(rh * 0.155));
    const bx = rx + rw - badgeW - 3;
    const by = ry + rh - badgeH - 3;
    drawRoundedRect(ctx, bx, by, badgeW, badgeH, 4);
    ctx.fillStyle = "rgba(9, 13, 24, 0.88)";
    ctx.fill();
    ctx.strokeStyle = selected ? "#fde047" : border;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = "#fef08a";
    ctx.font = `900 ${Math.max(9, Math.round(badgeH * 0.72))}px ${getCanvasFontFamilies().mono}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(count), bx + badgeW / 2, by + badgeH / 2 + 0.5);

    ctx.restore();
    return;
  }

  drawRoundedRect(ctx, rx, ry, rw, rh, radius);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = selected ? "#fde047" : border;
  ctx.lineWidth = selected ? 3 : 2;
  ctx.stroke();

  // Inner pixel filigree frame
  drawRoundedRect(ctx, rx + 5, ry + 5, rw - 10, rh - 10, Math.max(2, radius - 3));
  ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
  ctx.lineWidth = 1;
  ctx.stroke();

  // Tier Roman numeral / dots + remaining count
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fef08a";
  ctx.font = `900 ${Math.max(12, Math.round(rw * 0.24))}px ${getCanvasFontFamilies().mono}`;
  ctx.fillText(
    tier === 1 ? "I" : tier === 2 ? "II" : "III",
    rx + rw / 2,
    ry + rh * 0.36
  );

  // Pixel tier dots
  const dotGap = 8;
  const startDotX = rx + rw / 2 - ((tier - 1) * dotGap) / 2;
  for (let i = 0; i < tier; i++) {
    ctx.fillStyle = border;
    ctx.fillRect(Math.round(startDotX + i * dotGap - 2), Math.round(ry + rh * 0.56), 4, 4);
  }

  ctx.fillStyle = "#e2e8f0";
  ctx.font = `bold ${Math.max(9.5, Math.round(rw * 0.16))}px ${getCanvasFontFamilies().mono}`;
  ctx.fillText(`${count} lá`, rx + rw / 2, ry + rh * 0.78);

  ctx.restore();
}

/**
 * Draws a square 16-bit Pixel-Art Renaissance Noble Tile at `(x, y, size, size)`
 * using the official 10-Noble pixel-art portrait atlas.
 */
export function drawSplendorPixelNoble2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  noble: SplendorNobleTile,
  eligible = false
) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rs = Math.round(size);
  const radius = Math.max(5, rs * 0.1);

  // Drop shadow
  ctx.fillStyle = "rgba(0, 0, 0, 0.58)";
  drawRoundedRect(ctx, rx + 2, ry + 3, rs, rs, radius);
  ctx.fill();

  ctx.save();
  drawRoundedRect(ctx, rx, ry, rs, rs, radius);
  ctx.clip();

  const stripW = Math.round(rs * 0.32);

  // 1. Official 16-bit Pixel-Art Noble Portrait shifted slightly right so face sits unobstructed
  const nobleAtlas = getSplendorNoblePixelAtlas();
  if (nobleAtlas) {
    const nRect = getSplendorNobleArtRect(noble);
    ctx.fillStyle = "#1c1917";
    ctx.fillRect(rx, ry, rs, rs);
    ctx.imageSmoothingEnabled = false;
    const shiftX = Math.round(rs * 0.12);
    ctx.drawImage(
      nobleAtlas,
      nRect.sx,
      nRect.sy,
      nRect.sw,
      nRect.sh,
      rx + shiftX,
      ry,
      rs,
      rs
    );
  } else {
    // Fallback procedural noble portrait while atlas finishes loading
    const robeColors = [
      "#7f1d1d",
      "#1e3a8a",
      "#581c87",
      "#14532d",
      "#78350f",
      "#831843",
      "#0f172a",
      "#7c2d12",
      "#312e81",
      "#134e4a",
    ];
    const robeCol = robeColors[noble.portraitVariant % robeColors.length];
    ctx.fillStyle = "#1c1917";
    ctx.fillRect(rx, ry, rs, rs);

    const p = Math.max(2, Math.floor(rs / 22));
    const px = (gx: number, gy: number, gw: number, gh: number, col: string) => {
      ctx.fillStyle = col;
      ctx.fillRect(
        Math.round(rx + gx * p),
        Math.round(ry + gy * p),
        Math.round(gw * p),
        Math.round(gh * p)
      );
    };
    px(8, 0, 15, 22, "#29201a");
    px(10, 2, 11, 18, "#382a20");
    px(9, 14, 12, 9, robeCol);
    px(11, 14, 8, 9, "#eab308");
    px(12, 15, 6, 8, robeCol);
    px(10, 12, 10, 2, "#f8fafc");
    px(12, 6, 6, 6, "#f5cba7");
    px(13, 8, 1, 1, "#1c1917");
    px(16, 8, 1, 1, "#1c1917");
    px(14, 10, 2, 1, "#b45309");
    px(11, 3, 8, 3, "#eab308");
    px(14, 4, 2, 1, "#ef4444");
  }

  // 2. Left Vertical Frosted Parchment Strip (`3` Prestige + Permanent Bonus Requirements)
  const stripGrad = ctx.createLinearGradient(rx, ry, rx + stripW, ry);
  stripGrad.addColorStop(0, "rgba(252, 249, 242, 0.92)");
  stripGrad.addColorStop(1, "rgba(232, 224, 208, 0.82)");
  ctx.fillStyle = stripGrad;
  ctx.fillRect(rx, ry, stripW, rs);

  // Subtle golden vertical trim line separating strip from portrait
  ctx.fillStyle = "#b45309";
  ctx.fillRect(rx + stripW - 1, ry, 1, rs);
  ctx.fillStyle = "rgba(15, 23, 42, 0.45)";
  ctx.fillRect(rx + stripW, ry, 1, rs);

  // Prestige Points `3` at top-left using official calligraphic Splendor numeral
  const ptX = rx + stripW / 2;
  const ptY = ry + rs * 0.19;
  drawSplendorPixelDigit2D(ctx, ptX, ptY, Math.max(12, Math.round(rs * 0.27)), noble.points, "#0f172a");

  // Required permanent bonus gem rectangles stacked below `3`
  const reqs = SPLENDOR_GEMS.filter((g) => noble.requirement[g] > 0);
  const availReqH = Math.max(22, rs * 0.65);
  const boxH = Math.max(
    10,
    Math.min(15, Math.floor(availReqH / Math.max(2, reqs.length)) - 2)
  );
  const boxW = Math.max(8, Math.round(boxH * 0.84));
  reqs.forEach((gem, idx) => {
    const bx = rx + (stripW - boxW) / 2;
    const by = ry + rs - (idx + 1) * (boxH + 2) - 3;
    drawSplendorPixelBonusBadge2D(ctx, bx, by, boxW, boxH, gem, noble.requirement[gem]);
  });

  // Subtle warm inner gold bevel
  drawRoundedRect(ctx, rx + 1, ry + 1, rs - 2, rs - 2, Math.max(2, radius - 1));
  ctx.strokeStyle = "rgba(254, 240, 138, 0.28)";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.restore(); // End clip

  // Outer Frame Border (Bright Gold + 16-bit Pixel Corner Glints if Eligible!)
  drawRoundedRect(ctx, rx, ry, rs, rs, radius);
  ctx.strokeStyle = eligible ? "#fde047" : "#ca8a04";
  ctx.lineWidth = eligible ? 3.2 : 1.8;
  ctx.stroke();

  if (eligible) {
    ctx.fillStyle = "#fef08a";
    const csz = Math.max(3, Math.round(rs * 0.06));
    ctx.fillRect(rx + 2, ry + 2, csz, csz);
    ctx.fillRect(rx + rs - csz - 2, ry + 2, csz, csz);
    ctx.fillRect(rx + 2, ry + rs - csz - 2, csz, csz);
    ctx.fillRect(rx + rs - csz - 2, ry + rs - csz - 2, csz, csz);
  }

  ctx.restore();
}
