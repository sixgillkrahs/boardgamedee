import {
  SUSHI_CARD_META,
  type SushiCardType,
  type SushiTableauItem,
} from "@/cartridges/sushi-go";

const INK = "#3b1f12";

const CHAR_CELL_SIZE = 320;

const CHAR_SPRITE_GRID: Record<SushiCardType, { col: number; row: number }> = {
  egg_nigiri: { col: 0, row: 0 },
  salmon_nigiri: { col: 1, row: 0 },
  squid_nigiri: { col: 2, row: 0 },
  wasabi: { col: 3, row: 0 },
  sashimi: { col: 0, row: 1 },
  tempura: { col: 1, row: 1 },
  dumpling: { col: 2, row: 1 },
  maki1: { col: 3, row: 1 },
  maki2: { col: 3, row: 1 },
  maki3: { col: 3, row: 1 },
  chopsticks: { col: 0, row: 2 },
  pudding: { col: 1, row: 2 },
};

const FRIDGE_PUDDING_CELL = { col: 3, row: 2 };

/** Official card field colors faithful to Gamewright Sushi Go! `card.png` */
const OFFICIAL_CARD_COLORS: Record<
  SushiCardType,
  { field: string; rail: string; header: string; text: string }
> = {
  egg_nigiri: { field: "#f6bf19", rail: "#8a7f75", header: "#b45309", text: "#fffbeb" },
  salmon_nigiri: { field: "#f6bf19", rail: "#8a7f75", header: "#c2410c", text: "#fffbeb" },
  squid_nigiri: { field: "#f6bf19", rail: "#8a7f75", header: "#a16207", text: "#fffbeb" },
  wasabi: { field: "#f6bf19", rail: "#8a7f75", header: "#4d7c0f", text: "#f7fee7" },
  sashimi: { field: "#a7d121", rail: "#7c756d", header: "#4d7c0f", text: "#f7fee7" },
  tempura: { field: "#b788cf", rail: "#7c756d", header: "#6d28d9", text: "#f5f3ff" },
  dumpling: { field: "#7094db", rail: "#767370", header: "#3730a3", text: "#eef2ff" },
  maki1: { field: "#d61f26", rail: "#7c726d", header: "#991b1b", text: "#fef2f2" },
  maki2: { field: "#d61f26", rail: "#7c726d", header: "#991b1b", text: "#fef2f2" },
  maki3: { field: "#d61f26", rail: "#7c726d", header: "#7f1d1d", text: "#fef2f2" },
  chopsticks: { field: "#8fd3c9", rail: "#7c756d", header: "#0f766e", text: "#f0fdfa" },
  pudding: { field: "#f7a6ba", rail: "#7c756d", header: "#be185d", text: "#fdf2f8" },
};

interface SushiImageAssets {
  chars: HTMLImageElement | null;
  back: HTMLImageElement | null;
  mat: HTMLImageElement | null;
  fridgeOpen: HTMLImageElement | null;
  fridgeClosed: HTMLImageElement | null;
  fridgeDoor: HTMLImageElement | null;
}

const loadedAssets: SushiImageAssets = {
  chars: null,
  back: null,
  mat: null,
  fridgeOpen: null,
  fridgeClosed: null,
  fridgeDoor: null,
};
let loadStarted = false;

function loadImg(url: string, assign: (img: HTMLImageElement) => void): void {
  if (typeof window === "undefined") return;
  const img = new Image();
  img.onload = () => assign(img);
  img.src = url;
}

export function ensureSushiAssets(): SushiImageAssets {
  if (!loadStarted && typeof window !== "undefined") {
    loadStarted = true;
    loadImg("/sprites/sushi-go-chars-cel.webp", (i) => {
      loadedAssets.chars = i;
    });
    loadImg("/sprites/sushi-go-back-cel.webp", (i) => {
      loadedAssets.back = i;
    });
    loadImg("/sprites/sushi-go-mat-cel.webp", (i) => {
      loadedAssets.mat = i;
    });
    loadImg("/sprites/sushi-go-fridge-open.webp", (i) => {
      loadedAssets.fridgeOpen = i;
    });
    loadImg("/sprites/sushi-go-fridge-closed.webp", (i) => {
      loadedAssets.fridgeClosed = i;
    });
    loadImg("/sprites/sushi-go-fridge-door.webp", (i) => {
      loadedAssets.fridgeDoor = i;
    });
  }
  return loadedAssets;
}

export function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawKawaiiFace(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  style: "happy" | "wink" | "cheeky" | "sleepy" = "happy"
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = "rgba(255, 118, 148, 0.55)";
  ctx.beginPath();
  ctx.ellipse(-11, 3.5, 4.2, 2.5, 0, 0, Math.PI * 2);
  ctx.ellipse(11, 3.5, 4.2, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.1;
  ctx.lineCap = "round";
  if (style === "wink") {
    ctx.beginPath();
    ctx.arc(-6.5, -1, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(3.8, -1.5);
    ctx.quadraticCurveTo(6.8, -4.5, 9.6, -1.2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(-6.5, -1, 2.7, 0, Math.PI * 2);
    ctx.arc(6.5, -1, 2.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(-3.2, 2.4);
  ctx.quadraticCurveTo(0, 5.6, 3.2, 2.4);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws the warm cedar Japanese kaiten-zushi conveyor-belt tabletop backdrop.
 */
export function drawSushiTableBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  nowMs: number,
  beltY: number
): void {
  ensureSushiAssets();

  const bg = ctx.createRadialGradient(
    w * 0.5,
    h * 0.44,
    Math.min(w, h) * 0.08,
    w * 0.5,
    h * 0.5,
    Math.max(w, h) * 0.85
  );
  bg.addColorStop(0, "#4a2515");
  bg.addColorStop(0.55, "#2d160c");
  bg.addColorStop(1, "#180b06");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.strokeStyle = "rgba(255, 198, 138, 0.045)";
  ctx.lineWidth = 1;
  const plankH = 38;
  for (let y = plankH; y < h; y += plankH) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Animated Conveyor Belt Track across the center
  const trackH = Math.max(26, Math.min(44, h * 0.052));
  const ty = beltY - trackH / 2;

  ctx.fillStyle = "#5c2e16";
  ctx.fillRect(0, ty - 5, w, trackH + 10);
  ctx.fillStyle = "#854d27";
  ctx.fillRect(0, ty - 5, w, 3);
  ctx.fillRect(0, ty + trackH + 2, w, 3);

  const beltGrad = ctx.createLinearGradient(0, ty, 0, ty + trackH);
  beltGrad.addColorStop(0, "#1f2937");
  beltGrad.addColorStop(0.5, "#334155");
  beltGrad.addColorStop(1, "#1e293b");
  ctx.fillStyle = beltGrad;
  ctx.fillRect(0, ty, w, trackH);

  const slatSpacing = 44;
  const offset = ((nowMs * 0.036) % slatSpacing + slatSpacing) % slatSpacing;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.09)";
  ctx.lineWidth = 2;
  for (let x = -slatSpacing + offset; x < w + slatSpacing; x += slatSpacing) {
    ctx.beginPath();
    ctx.moveTo(x, ty + 3);
    ctx.lineTo(x + 8, ty + trackH / 2);
    ctx.lineTo(x, ty + trackH - 3);
    ctx.stroke();
  }

  const plateSpacing = 176;
  const plateOffset = ((nowMs * 0.036) % plateSpacing + plateSpacing) % plateSpacing;
  const plateColors = ["#ef4444", "#f59e0b", "#10b981", "#38bdf8"];
  let pIdx = 0;
  for (let x = -plateSpacing + plateOffset; x < w + plateSpacing; x += plateSpacing) {
    const col = plateColors[pIdx % plateColors.length];
    pIdx += 1;
    ctx.save();
    ctx.translate(x, beltY);
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.ellipse(2, 3, 18, trackH * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = col;
    ctx.strokeStyle = "#fef3c7";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, trackH * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#fffbeb";
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, trackH * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const vig = ctx.createRadialGradient(
    w * 0.5,
    h * 0.5,
    Math.min(w, h) * 0.35,
    w * 0.5,
    h * 0.5,
    Math.max(w, h) * 0.78
  );
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(10,4,2,0.42)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  ctx.restore();
}

/**
 * Draws the woven bamboo sushi mat texture (matching `mat_background.png` cel-shaded) inside a player's mat card.
 */
export function drawBambooSushiMat(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  borderColor: string,
  borderWidth: number
): void {
  const assets = ensureSushiAssets();
  ctx.save();
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.clip();

  if (assets.mat && assets.mat.complete && assets.mat.naturalWidth > 0) {
    // Tile bamboo mat horizontally while fitting vertically cleanly
    const aspect = assets.mat.naturalWidth / assets.mat.naturalHeight;
    const drawH = h;
    const drawW = Math.max(w * 0.5, drawH * aspect);
    for (let tx = x; tx < x + w; tx += drawW - 2) {
      ctx.drawImage(assets.mat, tx, y, drawW, drawH);
    }
    // Subtle warm darkening wash so cards and header text pop cleanly
    ctx.fillStyle = "rgba(26, 11, 4, 0.34)";
    ctx.fillRect(x, y, w, h);
  } else {
    ctx.fillStyle = "rgba(59, 31, 18, 0.85)";
    ctx.fillRect(x, y, w, h);
  }

  // Subtle inset shadow along mat rim
  const rimGrad = ctx.createLinearGradient(x, y, x, y + h);
  rimGrad.addColorStop(0, "rgba(0,0,0,0.35)");
  rimGrad.addColorStop(0.16, "rgba(0,0,0,0)");
  rimGrad.addColorStop(0.86, "rgba(0,0,0,0)");
  rimGrad.addColorStop(1, "rgba(0,0,0,0.4)");
  ctx.fillStyle = rimGrad;
  ctx.fillRect(x, y, w, h);
  ctx.restore();

  ctx.save();
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.lineWidth = borderWidth;
  ctx.strokeStyle = borderColor;
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws the animated silver Pudding Dessert Fridge with kawaii Puddings stacked neatly inside!
 */
export function drawPuddingFridge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  puddingCount: number,
  alwaysOpen: boolean
): void {
  const assets = ensureSushiAssets();
  const isOpen = alwaysOpen || puddingCount > 0;

  ctx.save();

  // Drop shadow behind fridge
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.5)";
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;

  if (isOpen && assets.fridgeOpen?.complete && assets.fridgeOpen.naturalWidth > 0) {
    ctx.drawImage(assets.fridgeOpen, x, y, w, h);
  } else if (
    !isOpen &&
    assets.fridgeClosed?.complete &&
    assets.fridgeClosed.naturalWidth > 0
  ) {
    ctx.drawImage(assets.fridgeClosed, x, y, w, h);
  } else {
    roundRectPath(ctx, x, y, w, h, 6);
    ctx.fillStyle = "#cbd5e1";
    ctx.fill();
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();

  // Draw Pudding cups neatly on the 3 shelves inside!
  if (puddingCount > 0 && assets.chars?.complete && assets.chars.naturalWidth > 0) {
    const visibleCount = Math.min(6, puddingCount);
    const sx = FRIDGE_PUDDING_CELL.col * CHAR_CELL_SIZE;
    const sy = FRIDGE_PUDDING_CELL.row * CHAR_CELL_SIZE;
    const pudSize = Math.min(w * 0.34, h * 0.25);

    // Shelf resting Y baselines aligned cleanly to fridge-open shelves (top shelf, mid shelf, bottom)
    const shelfSlots = [
      { cx: x + w * 0.34, cy: y + h * 0.335 },
      { cx: x + w * 0.66, cy: y + h * 0.335 },
      { cx: x + w * 0.34, cy: y + h * 0.625 },
      { cx: x + w * 0.66, cy: y + h * 0.625 },
      { cx: x + w * 0.42, cy: y + h * 0.89 },
      { cx: x + w * 0.70, cy: y + h * 0.89 },
    ];

    for (let i = 0; i < visibleCount; i++) {
      const slot = shelfSlots[i];
      ctx.drawImage(
        assets.chars,
        sx,
        sy,
        CHAR_CELL_SIZE,
        CHAR_CELL_SIZE,
        slot.cx - pudSize / 2,
        slot.cy - pudSize * 0.86,
        pudSize,
        pudSize
      );
    }
  }

  // Swung-open glass door mounted cleanly on left hinge!
  if (isOpen && assets.fridgeDoor?.complete && assets.fridgeDoor.naturalWidth > 0) {
    const doorW = w * 0.62;
    const doorH = h * 1.18;
    const doorX = x - doorW * 0.82;
    const doorY = y - h * 0.09;
    ctx.drawImage(assets.fridgeDoor, doorX, doorY, doorW, doorH);
  }

  // Pudding count pill badge on top corner
  const badgeText = `🍮 ${puddingCount}`;
  ctx.font = `900 ${Math.max(9, Math.round(w * 0.21))}px "Nunito", "Segoe UI", sans-serif`;
  const bw = Math.max(w * 0.56, ctx.measureText(badgeText).width + 10);
  const bh = Math.max(15, h * 0.19);
  const bx = x + (w - bw) / 2;
  const by = y + h - bh * 0.55;

  roundRectPath(ctx, bx, by, bw, bh, bh / 2);
  ctx.fillStyle = puddingCount > 0 ? "#db2777" : "#334155";
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = "#fdf2f8";
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(badgeText, bx + bw / 2, by + bh / 2 + 0.5);

  ctx.restore();
}

/**
 * Fallback procedural kawaii drawing (used only while sprite image is decoding).
 */
export function drawSushiMascot(
  ctx: CanvasRenderingContext2D,
  type: SushiCardType,
  scale = 1
): void {
  const assets = ensureSushiAssets();
  if (assets.chars && assets.chars.complete && assets.chars.naturalWidth > 0) {
    const cell = CHAR_SPRITE_GRID[type];
    const sz = 72 * scale;
    ctx.drawImage(
      assets.chars,
      cell.col * CHAR_CELL_SIZE,
      cell.row * CHAR_CELL_SIZE,
      CHAR_CELL_SIZE,
      CHAR_CELL_SIZE,
      -sz / 2,
      -sz / 2,
      sz,
      sz
    );
    return;
  }

  ctx.save();
  ctx.scale(scale, scale);
  ctx.fillStyle = SUSHI_CARD_META[type].accentHex;
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.fill();
  drawKawaiiFace(ctx, 0, 2, 0.85, "happy");
  ctx.restore();
}

export interface DrawSushiCardOpts {
  selected?: boolean;
  selectionBadge?: string;
  hovered?: boolean;
  wasabiBoosted?: boolean;
  wasabiConsumed?: boolean;
  pairedNigiriType?: "egg_nigiri" | "salmon_nigiri" | "squid_nigiri";
  compact?: boolean;
  dimmed?: boolean;
}

/**
 * Draws a complete 2D Kawaii Cel-Shaded Sushi Go! card matching `images/card.png` palette & characters!
 */
export function drawSushiCard(
  ctx: CanvasRenderingContext2D,
  type: SushiCardType,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: DrawSushiCardOpts = {}
): void {
  const meta = SUSHI_CARD_META[type];
  const palette = OFFICIAL_CARD_COLORS[type];
  const assets = ensureSushiAssets();
  const r = Math.max(6, Math.min(13, w * 0.11));

  ctx.save();
  if (opts.dimmed) ctx.globalAlpha = 0.54;

  // Drop shadow
  ctx.save();
  ctx.shadowColor = opts.selected
    ? "rgba(251, 191, 36, 0.72)"
    : opts.wasabiBoosted
      ? "rgba(132, 204, 22, 0.65)"
      : "rgba(0, 0, 0, 0.45)";
  ctx.shadowBlur = opts.selected ? 18 : opts.hovered ? 14 : 8;
  ctx.shadowOffsetY = opts.selected ? 6 : 4;

  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = palette.field;
  ctx.fill();
  ctx.restore();

  // Clipped interior
  ctx.save();
  roundRectPath(ctx, x, y, w, h, r);
  ctx.clip();

  // 1. Official card field color
  ctx.fillStyle = palette.field;
  ctx.fillRect(x, y, w, h);

  // Subtle top highlight wash
  const sheen = ctx.createLinearGradient(x, y, x, y + h * 0.65);
  sheen.addColorStop(0, "rgba(255,255,255,0.22)");
  sheen.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(x, y, w, h * 0.65);

  // 2. Conveyor belt slate band at bottom (matching `card.png`!)
  const beltTop = y + h * 0.66;
  const beltH = h - h * 0.66;
  const railGrad = ctx.createLinearGradient(0, beltTop, 0, y + h);
  railGrad.addColorStop(0, "#9ca3af");
  railGrad.addColorStop(0.14, palette.rail);
  railGrad.addColorStop(0.85, "#4b5563");
  railGrad.addColorStop(1, "#374151");
  ctx.fillStyle = railGrad;
  ctx.fillRect(x, beltTop, w, beltH);

  // Conveyor edge rim line
  ctx.strokeStyle = "rgba(59, 31, 18, 0.45)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x, beltTop);
  ctx.lineTo(x + w, beltTop);
  ctx.stroke();

  // 3. Top-left miniature sprite badge(s) (and Maki count 1 / 2 / 3 just like `card.png`!)
  const hasSpriteSheet = Boolean(
    assets.chars && assets.chars.complete && assets.chars.naturalWidth > 0
  );
  const cell = CHAR_SPRITE_GRID[type];

  if (hasSpriteSheet && assets.chars) {
    const miniCount =
      type === "maki3" ? 3 : type === "maki2" ? 2 : 1;
    const miniSize = Math.max(12, w * (miniCount === 3 ? 0.21 : miniCount === 2 ? 0.22 : 0.24));
    const topStripY = y + Math.max(3, h * 0.035);

    if (miniCount > 1) {
      // Center/top row of 2 or 3 Maki icons so Maki 2 & Maki 3 stand out immediately!
      const spacing = miniSize * 0.94;
      const startMx = x + (w - miniSize - (miniCount - 1) * spacing) / 2;
      for (let m = 0; m < miniCount; m++) {
        ctx.drawImage(
          assets.chars,
          cell.col * CHAR_CELL_SIZE,
          cell.row * CHAR_CELL_SIZE,
          CHAR_CELL_SIZE,
          CHAR_CELL_SIZE,
          startMx + m * spacing,
          topStripY,
          miniSize,
          miniSize
        );
      }
    } else {
      ctx.drawImage(
        assets.chars,
        cell.col * CHAR_CELL_SIZE,
        cell.row * CHAR_CELL_SIZE,
        CHAR_CELL_SIZE,
        CHAR_CELL_SIZE,
        x + Math.max(4, w * 0.06),
        topStripY,
        miniSize,
        miniSize
      );
    }
  }

  // Top-right crisp points pill
  const topBadge = opts.wasabiBoosted
    ? "×3 WASABI"
    : opts.wasabiConsumed
      ? "×3 ĐÃ GHÉP"
      : meta.pointsBadge;
  ctx.font = `900 ${Math.max(8, Math.round(w * (opts.compact ? 0.145 : 0.135)))}px "Nunito", "Segoe UI", sans-serif`;
  const pillW = Math.min(w * 0.7, ctx.measureText(topBadge).width + 10);
  const pillH = Math.max(13, h * 0.145);
  const showTopPill = !(type === "maki2" || type === "maki3");
  if (showTopPill || opts.wasabiBoosted) {
    const px = x + w - pillW - Math.max(3, w * 0.04);
    const py = y + Math.max(3, h * 0.035);
    roundRectPath(ctx, px, py, pillW, pillH, pillH / 2);
    ctx.fillStyle = opts.wasabiBoosted ? "#65a30d" : "rgba(42, 18, 8, 0.84)";
    ctx.fill();
    ctx.strokeStyle = opts.wasabiBoosted ? "#ecfccb" : "rgba(255,255,255,0.28)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = "#fffbeb";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(topBadge, px + pillW / 2, py + pillH / 2 + 0.5, pillW - 4);
  }

  // 4. Center Hero 2D Cel-Shaded Character Sprite resting right onto the conveyor belt!
  if (hasSpriteSheet && assets.chars) {
    const heroSize = w * 0.86;
    const hx = x + (w - heroSize) / 2;
    const hy = y + h * 0.16;
    ctx.drawImage(
      assets.chars,
      cell.col * CHAR_CELL_SIZE,
      cell.row * CHAR_CELL_SIZE,
      CHAR_CELL_SIZE,
      CHAR_CELL_SIZE,
      hx,
      hy,
      heroSize,
      heroSize
    );
  } else {
    ctx.save();
    ctx.translate(x + w * 0.5, y + h * 0.52);
    drawSushiMascot(ctx, type, w / 92);
    ctx.restore();
  }

  // 5. Crisp Vietnamese card footer title on the lower rail band
  const footerH = Math.max(15, h * (opts.compact ? 0.21 : 0.195));
  ctx.fillStyle = "rgba(28, 12, 5, 0.86)";
  ctx.fillRect(x, y + h - footerH, w, footerH);

  ctx.fillStyle = "#fffbeb";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const titleFontSize = Math.max(8, Math.round(w * (opts.compact ? 0.145 : 0.132)));
  ctx.font = `900 ${titleFontSize}px "Nunito", "Segoe UI", system-ui, sans-serif`;
  ctx.fillText(
    opts.compact ? meta.shortVi : meta.nameVi,
    x + w * 0.5,
    y + h - footerH * 0.48,
    w - 6
  );

  ctx.restore(); // end clip

  // Outer card frame stroke
  roundRectPath(ctx, x, y, w, h, r);
  ctx.lineWidth = opts.selected ? 3.2 : opts.wasabiBoosted ? 2.6 : 2;
  ctx.strokeStyle = opts.selected
    ? "#fbbf24"
    : opts.wasabiBoosted
      ? "#a3e635"
      : opts.hovered
        ? "#fde047"
        : INK;
  ctx.stroke();

  // Selection number / checkmark badge
  if (opts.selected && opts.selectionBadge) {
    const br = Math.max(10, w * 0.15);
    const bx = x + w - br * 0.7;
    const by = y + br * 0.7;
    ctx.fillStyle = "#fbbf24";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = INK;
    ctx.font = `900 ${Math.round(br * 1.1)}px "Segoe UI", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(opts.selectionBadge, bx, by + 0.5);
  }

  ctx.restore();
}

/**
 * Draws the crimson Japanese maple-leaf lacquer card back (`sushi-go-back-cel.webp`) for hidden picks & conveyor flights.
 */
export function drawSushiCardBack(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const assets = ensureSushiAssets();
  const r = Math.max(5, Math.min(12, w * 0.11));

  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;

  roundRectPath(ctx, x, y, w, h, r);
  ctx.clip();

  if (assets.back && assets.back.complete && assets.back.naturalWidth > 0) {
    ctx.drawImage(assets.back, x, y, w, h);
  } else {
    const grad = ctx.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, "#dc2626");
    grad.addColorStop(1, "#991b1b");
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();

  ctx.save();
  roundRectPath(ctx, x, y, w, h, r);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.restore();
}

/**
 * Groups tableau items cleanly for display on a player's Sushi Mat:
 * keeps Wasabi+Nigiri pairs crisp and clusters identical types together.
 */
export function sortTableauForDisplay(
  tableau: SushiTableauItem[]
): SushiTableauItem[] {
  const order: Record<SushiCardType, number> = {
    wasabi: 1,
    squid_nigiri: 2,
    salmon_nigiri: 3,
    egg_nigiri: 4,
    tempura: 5,
    sashimi: 6,
    dumpling: 7,
    maki3: 8,
    maki2: 9,
    maki1: 10,
    chopsticks: 11,
    pudding: 12,
  };
  return tableau
    .filter((item) => !(item.type === "wasabi" && item.wasabiConsumed))
    .slice()
    .sort((a, b) => (order[a.type] ?? 99) - (order[b.type] ?? 99));
}
