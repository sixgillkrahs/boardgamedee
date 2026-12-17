import { drawRoundedRect } from "@/canvas/engine";

export type UnoArtLightColor = "red" | "yellow" | "green" | "blue";
export type UnoArtDarkColor = "pink" | "teal" | "orange" | "purple";
export type UnoArtColor = UnoArtLightColor | UnoArtDarkColor;
export type UnoArtCardColor = UnoArtColor | "wild";
export type UnoArtSide = "light" | "dark";
export type UnoArtCardValue =
  | "0"
  | "1"
  | "2"
  | "3"
  | "4"
  | "5"
  | "6"
  | "7"
  | "8"
  | "9"
  | "skip"
  | "reverse"
  | "draw2"
  | "wild"
  | "wild_draw4"
  | "draw1"
  | "flip"
  | "wild_draw2"
  | "draw5"
  | "skip_everyone"
  | "wild_draw_color";

export interface UnoArtCardSpec {
  color: UnoArtCardColor;
  value: UnoArtCardValue;
}

export function isDarkSideColor(color: UnoArtCardColor): boolean {
  return (
    color === "pink" ||
    color === "teal" ||
    color === "orange" ||
    color === "purple"
  );
}

/** Authentic Mattel Classic UNO & UNO Flip! (Light + Dark Side) color palette */
export const UNO_COLOR_HEX: Record<
  UnoArtCardColor,
  { main: string; light: string; dark: string; labelVi: string }
> = {
  red: {
    main: "#D72600",
    light: "#F03A17",
    dark: "#9B1A00",
    labelVi: "Đỏ",
  },
  yellow: {
    main: "#ECD407",
    light: "#F8E334",
    dark: "#C49D00",
    labelVi: "Vàng",
  },
  green: {
    main: "#379711",
    light: "#4BB521",
    dark: "#236B08",
    labelVi: "Xanh Lá",
  },
  blue: {
    main: "#0956BF",
    light: "#1E71E0",
    dark: "#063B85",
    labelVi: "Xanh Dương",
  },
  pink: {
    main: "#E2298B",
    light: "#FF66B5",
    dark: "#961458",
    labelVi: "Hồng",
  },
  teal: {
    main: "#00A7B5",
    light: "#3AE4F2",
    dark: "#006973",
    labelVi: "Ngọc Lam",
  },
  orange: {
    main: "#F2711C",
    light: "#FF9F4A",
    dark: "#A84606",
    labelVi: "Cam",
  },
  purple: {
    main: "#7B2CBF",
    light: "#B87CFF",
    dark: "#4A1278",
    labelVi: "Tím",
  },
  wild: {
    main: "#16161C",
    light: "#24242E",
    dark: "#09090D",
    labelVi: "Đổi Màu",
  },
};

export const UNO_COLORS: UnoArtLightColor[] = ["red", "yellow", "green", "blue"];
export const UNO_DARK_ART_COLORS: UnoArtDarkColor[] = [
  "pink",
  "teal",
  "orange",
  "purple",
];

export const UNO_COLORED_VALUES: UnoArtCardValue[] = [
  "0",
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "skip",
  "reverse",
  "draw2",
];

/** Canonical key for sprite caching (side-aware for Wild cards in Dark Side!). */
export function getUnoCardFaceKey(
  card: UnoArtCardSpec,
  side?: UnoArtSide
): string {
  const effectiveDark =
    side === "dark" ||
    isDarkSideColor(card.color) ||
    card.value === "draw5" ||
    card.value === "skip_everyone" ||
    card.value === "wild_draw_color";
  const prefix = effectiveDark ? "dark_" : "";
  if (card.color === "wild") return `${prefix}${card.value}`;
  return `${prefix}${card.color}_${card.value}`;
}

// Bounded High-DPI offscreen cache so every card renders at 60 FPS without unbounded memory growth
const MAX_CARD_SPRITE_CACHE = 260;
const cardSpriteCache = new Map<string, HTMLCanvasElement>();

function setCardSpriteCache(key: string, sprite: HTMLCanvasElement) {
  if (cardSpriteCache.size >= MAX_CARD_SPRITE_CACHE && !cardSpriteCache.has(key)) {
    const oldestKey = cardSpriteCache.keys().next().value;
    if (oldestKey !== undefined) {
      cardSpriteCache.delete(oldestKey);
    }
  }
  cardSpriteCache.set(key, sprite);
}

function getCardCacheKey(
  faceKey: string,
  w: number,
  h: number,
  dpr: number
): string {
  const bucketW = Math.max(40, Math.round(w / 4) * 4);
  const bucketH = Math.max(60, Math.round(h / 4) * 4);
  const d = Math.min(2, Math.round(dpr * 2) / 2);
  return `${faceKey}@${bucketW}x${bucketH}@${d}`;
}

/** Draws a bold Skip prohibition ring (circle + diagonal bar) centered at (0, 0). */
function drawSkipGlyph(
  ctx: CanvasRenderingContext2D,
  r: number,
  fillColor: string,
  strokeColor: string,
  strokeW: number,
  shadowOff: number
) {
  const ringThick = r * 0.32;
  const innerR = Math.max(1, r - ringThick);
  const barHalfLen = innerR + ringThick * 0.35;
  const barThick = ringThick * 0.88;

  const drawRingPath = () => {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.arc(0, 0, innerR, 0, Math.PI * 2, true);
  };

  // Hard 3D offset black drop shadow
  if (shadowOff > 0) {
    ctx.save();
    ctx.translate(-shadowOff * 0.7, shadowOff);
    ctx.fillStyle = "#111116";
    drawRingPath();
    ctx.fill("evenodd");
    ctx.rotate(-Math.PI / 4);
    ctx.fillRect(-barHalfLen, -barThick / 2, barHalfLen * 2, barThick);
    ctx.restore();
  }

  // Pass 1: Thick black ink outline on both ring and diagonal bar (bar slightly recessed inside ring)
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = strokeW * 2;
  drawRingPath();
  ctx.stroke();

  ctx.save();
  ctx.rotate(-Math.PI / 4);
  ctx.beginPath();
  ctx.moveTo(-innerR, -barThick / 2);
  ctx.lineTo(innerR, -barThick / 2);
  ctx.moveTo(-innerR, barThick / 2);
  ctx.lineTo(innerR, barThick / 2);
  ctx.stroke();
  ctx.restore();

  // Pass 2: Seamless welded bright fill over ring + bar
  ctx.fillStyle = fillColor;
  drawRingPath();
  ctx.fill("evenodd");

  ctx.save();
  ctx.rotate(-Math.PI / 4);
  ctx.fillRect(-barHalfLen, -barThick / 2, barHalfLen * 2, barThick);
  ctx.restore();
  ctx.restore();
}

/** Draws UNO's iconic twin opposing diagonal curved arrows centered at (0, 0). */
function drawReverseGlyph(
  ctx: CanvasRenderingContext2D,
  size: number,
  fillColor: string,
  strokeColor: string,
  strokeW: number,
  shadowOff: number
) {
  const drawSingleArrow = () => {
    ctx.beginPath();
    // Smooth UNO boomerang arrow sweeping up-right with bold triangular head
    ctx.moveTo(-size * 0.62, -size * 0.08);
    ctx.quadraticCurveTo(-size * 0.38, -size * 0.62, size * 0.2, -size * 0.44);
    ctx.lineTo(size * 0.14, -size * 0.68);
    ctx.lineTo(size * 0.72, -size * 0.32);
    ctx.lineTo(size * 0.22, size * 0.06);
    ctx.lineTo(size * 0.26, -size * 0.16);
    ctx.quadraticCurveTo(-size * 0.16, -size * 0.24, -size * 0.38, size * 0.12);
    ctx.closePath();
  };

  const renderPair = (mode: "shadow" | "stroke" | "fill") => {
    for (const rot of [0, Math.PI]) {
      ctx.save();
      ctx.rotate(rot);
      ctx.translate(0, -size * 0.12);
      drawSingleArrow();
      if (mode === "shadow") {
        ctx.fillStyle = "#111116";
        ctx.fill();
      } else if (mode === "stroke") {
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = strokeW * 2;
        ctx.lineJoin = "round";
        ctx.stroke();
      } else {
        ctx.fillStyle = fillColor;
        ctx.fill();
      }
      ctx.restore();
    }
  };

  ctx.save();
  ctx.rotate(-0.18);
  if (shadowOff > 0) {
    ctx.save();
    ctx.translate(-shadowOff * 0.7, shadowOff);
    renderPair("shadow");
    ctx.restore();
  }
  renderPair("stroke");
  renderPair("fill");
  ctx.restore();
}

/** Draws a miniature UNO card icon (used for +2 and Wild +4 fanned cards). */
function drawMiniCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fillHex: string,
  rot: number,
  shadowOff: number
) {
  const r = Math.max(2, w * 0.16);
  const border = Math.max(1.6, w * 0.11);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);

  // Hard offset black drop shadow
  if (shadowOff > 0) {
    drawRoundedRect(
      ctx,
      -w / 2 - shadowOff * 0.6,
      -h / 2 + shadowOff * 0.9,
      w,
      h,
      r
    );
    ctx.fillStyle = "#111116";
    ctx.fill();
  }

  // White card stock + thick black outline
  drawRoundedRect(ctx, -w / 2, -h / 2, w, h, r);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.strokeStyle = "#111116";
  ctx.lineWidth = Math.max(1.5, w * 0.08);
  ctx.stroke();

  // Inner colored face
  drawRoundedRect(
    ctx,
    -w / 2 + border,
    -h / 2 + border,
    w - border * 2,
    h - border * 2,
    Math.max(1, r - border * 0.5)
  );
  ctx.fillStyle = fillHex;
  ctx.fill();

  ctx.restore();
}

/** Draws UNO Flip's Skip Everyone glyph (bold double concentric prohibition ring + diagonal slash). */
function drawSkipEveryoneGlyph(
  ctx: CanvasRenderingContext2D,
  r: number,
  fillColor: string,
  strokeColor: string,
  strokeW: number,
  shadowOff: number
) {
  ctx.save();
  // Outer thin double ring
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.08, 0, Math.PI * 2);
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = strokeW * 2.1;
  ctx.stroke();
  ctx.strokeStyle = fillColor;
  ctx.lineWidth = Math.max(2, r * 0.14);
  ctx.stroke();

  // Inner classic welded Skip glyph
  drawSkipGlyph(ctx, r * 0.78, fillColor, strokeColor, strokeW * 0.9, shadowOff * 0.85);
  ctx.restore();
}

/** Draws UNO Flip's iconic Flip glyph (twin curved vertical arrows around a two-tone light/dark card!). */
function drawFlipGlyph(
  ctx: CanvasRenderingContext2D,
  size: number,
  fillColor: string,
  strokeColor: string,
  strokeW: number,
  shadowOff: number,
  isDark: boolean
) {
  ctx.save();
  // Two curved orbiting arrows top-right and bottom-left
  for (const rot of [0, Math.PI]) {
    ctx.save();
    ctx.rotate(rot);
    if (shadowOff > 0) {
      ctx.save();
      ctx.translate(-shadowOff * 0.55, shadowOff * 0.8);
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.76, -Math.PI * 0.78, -Math.PI * 0.14);
      ctx.strokeStyle = "#111116";
      ctx.lineWidth = Math.max(2.6, size * 0.2);
      ctx.lineCap = "round";
      ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.76, -Math.PI * 0.78, -Math.PI * 0.14);
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(3, size * 0.22 + strokeW);
    ctx.lineCap = "round";
    ctx.stroke();
    ctx.strokeStyle = fillColor;
    ctx.lineWidth = Math.max(2, size * 0.15);
    ctx.stroke();

    // Arrowhead at end of arc (-0.14 * PI)
    const tipAng = -Math.PI * 0.14;
    const tipX = Math.cos(tipAng) * size * 0.76;
    const tipY = Math.sin(tipAng) * size * 0.76;
    ctx.save();
    ctx.translate(tipX, tipY);
    ctx.rotate(tipAng + Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(size * 0.24, 0);
    ctx.lineTo(-size * 0.1, -size * 0.2);
    ctx.lineTo(-size * 0.05, 0);
    ctx.lineTo(-size * 0.1, size * 0.2);
    ctx.closePath();
    ctx.fillStyle = fillColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(1.4, strokeW * 0.8);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.restore();
  }

  // Center tilted split Light/Dark mini-card icon
  const cw = size * 0.68;
  const ch = size * 0.92;
  ctx.rotate(0.14);
  drawRoundedRect(ctx, -cw / 2, -ch / 2, cw, ch, Math.max(2, cw * 0.18));
  ctx.fillStyle = isDark ? "#FFFFFF" : "#14141D";
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = isDark ? "#14141D" : "#FFFFFF";
  ctx.beginPath();
  ctx.moveTo(-cw / 2, -ch / 2);
  ctx.lineTo(cw / 2, -ch / 2);
  ctx.lineTo(-cw / 2, ch / 2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  drawRoundedRect(ctx, -cw / 2, -ch / 2, cw, ch, Math.max(2, cw * 0.18));
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = Math.max(1.5, strokeW * 0.9);
  ctx.stroke();
  ctx.restore();
}

/** Draws the iconic 4-quadrant tilted Wild oval (Light: R/B/Y/G or Dark: Pink/Teal/Orange/Purple). */
function drawWildQuadOval(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  angle: number,
  rimWidth: number,
  isDark = false
) {
  ctx.save();
  ctx.rotate(angle);

  // Outer rim + crisp ink edge
  ctx.beginPath();
  ctx.ellipse(0, 0, rx + rimWidth, ry + rimWidth, 0, 0, Math.PI * 2);
  ctx.fillStyle = isDark ? "#14131D" : "#FFFFFF";
  ctx.fill();
  ctx.strokeStyle = isDark ? "#FFFFFF" : "#111116";
  ctx.lineWidth = Math.max(1.2, rimWidth * 0.45);
  ctx.stroke();

  // Clip inside inner oval and paint the 4 official Mattel quadrants
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();

  const s = Math.max(rx, ry) * 1.4;
  const q1 = isDark ? UNO_COLOR_HEX.pink.main : UNO_COLOR_HEX.red.main;
  const q2 = isDark ? UNO_COLOR_HEX.teal.main : UNO_COLOR_HEX.blue.main;
  const q3 = isDark ? UNO_COLOR_HEX.orange.main : UNO_COLOR_HEX.yellow.main;
  const q4 = isDark ? UNO_COLOR_HEX.purple.main : UNO_COLOR_HEX.green.main;

  ctx.fillStyle = q1;
  ctx.fillRect(-s, -s, s, s);
  ctx.fillStyle = q2;
  ctx.fillRect(0, -s, s, s);
  ctx.fillStyle = q3;
  ctx.fillRect(-s, 0, s, s);
  ctx.fillStyle = q4;
  ctx.fillRect(0, 0, s, s);

  // Subtle crisp ink dividers between quadrants
  ctx.strokeStyle = "#16161C";
  ctx.lineWidth = Math.max(1, rx * 0.045);
  ctx.beginPath();
  ctx.moveTo(-s, 0);
  ctx.lineTo(s, 0);
  ctx.moveTo(0, -s);
  ctx.lineTo(0, s);
  ctx.stroke();

  ctx.restore();
  ctx.restore();
}

/** Draws bold shadowed UNO numeral / text with thick black outline and hard 3D drop shadow. */
function drawUnoOutlinedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  fontPx: number,
  fillHex: string,
  opts?: {
    italic?: boolean;
    strokeWidth?: number;
    shadowOff?: number;
    underline?: boolean;
  }
) {
  const italic = opts?.italic ?? true;
  const strokeW = opts?.strokeWidth ?? Math.max(2, fontPx * 0.12);
  const shadowOff = opts?.shadowOff ?? Math.max(1.5, fontPx * 0.075);

  ctx.save();
  ctx.font = `${italic ? "italic " : ""}900 ${Math.round(fontPx)}px "Arial Black", "Helvetica Neue", Impact, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  // Hard offset 3D comic drop shadow (classic UNO extrusion)
  if (shadowOff > 0) {
    ctx.fillStyle = "#111116";
    ctx.strokeStyle = "#111116";
    ctx.lineWidth = strokeW;
    ctx.strokeText(text, x - shadowOff * 0.72, y + shadowOff);
    ctx.fillText(text, x - shadowOff * 0.72, y + shadowOff);
  }

  // Thick black ink contour
  ctx.strokeStyle = "#111116";
  ctx.lineWidth = strokeW;
  ctx.strokeText(text, x, y);

  // Crisp bright face fill
  ctx.fillStyle = fillHex;
  ctx.fillText(text, x, y);

  // Official UNO underline directly under 6 and 9
  if (opts?.underline) {
    const barW = fontPx * 0.56;
    const barH = Math.max(2, fontPx * 0.1);
    const barY = y + fontPx * 0.43;

    if (shadowOff > 0) {
      ctx.fillStyle = "#111116";
      drawRoundedRect(
        ctx,
        x - barW / 2 - shadowOff * 0.65,
        barY + shadowOff * 0.85,
        barW,
        barH,
        barH * 0.4
      );
      ctx.fill();
    }

    drawRoundedRect(ctx, x - barW / 2, barY, barW, barH, barH * 0.4);
    ctx.fillStyle = fillHex;
    ctx.fill();
    ctx.strokeStyle = "#111116";
    ctx.lineWidth = Math.max(1.2, strokeW * 0.55);
    ctx.stroke();
  }

  ctx.restore();
}

/** Draws a single corner index (top-left upright; call again rotated 180deg for bottom-right). */
function drawCornerIndex(
  ctx: CanvasRenderingContext2D,
  card: UnoArtCardSpec,
  w: number,
  h: number,
  isDark: boolean
) {
  const cx = w * 0.185;
  const cy = h * 0.14;
  const cornerFont = w * 0.21;
  const ink = isDark ? UNO_COLOR_HEX[card.color].light : "#FFFFFF";
  const fg = card.color === "wild" ? "#FFFFFF" : isDark ? "#FFF8F0" : "#FFFFFF";

  if (card.value === "skip") {
    ctx.save();
    ctx.translate(cx, cy);
    drawSkipGlyph(ctx, w * 0.088, fg, "#111116", Math.max(1.2, w * 0.015), w * 0.016);
    ctx.restore();
  } else if (card.value === "skip_everyone") {
    ctx.save();
    ctx.translate(cx, cy);
    drawSkipEveryoneGlyph(ctx, w * 0.086, fg, "#111116", Math.max(1.1, w * 0.013), w * 0.014);
    ctx.restore();
  } else if (card.value === "reverse") {
    ctx.save();
    ctx.translate(cx, cy);
    drawReverseGlyph(ctx, w * 0.115, fg, "#111116", Math.max(1.1, w * 0.013), w * 0.014);
    ctx.restore();
  } else if (card.value === "flip") {
    ctx.save();
    ctx.translate(cx + w * 0.01, cy);
    drawFlipGlyph(ctx, w * 0.1, fg, "#111116", Math.max(1, w * 0.012), w * 0.012, isDark);
    ctx.restore();
  } else if (
    card.value === "draw1" ||
    card.value === "draw2" ||
    card.value === "draw5" ||
    card.value === "wild_draw2" ||
    card.value === "wild_draw4"
  ) {
    const lbl =
      card.value === "draw1"
        ? "+1"
        : card.value === "draw2" || card.value === "wild_draw2"
          ? "+2"
          : card.value === "wild_draw4"
            ? "+4"
            : "+5";
    drawUnoOutlinedText(ctx, lbl, cx + w * 0.03, cy, cornerFont * 0.92, fg, {
      strokeWidth: Math.max(1.8, w * 0.028),
      shadowOff: Math.max(1, w * 0.016),
    });
  } else if (card.value === "wild") {
    ctx.save();
    ctx.translate(cx + w * 0.01, cy);
    drawWildQuadOval(ctx, w * 0.075, w * 0.105, 0.46, Math.max(1.3, w * 0.016), isDark);
    ctx.restore();
  } else if (card.value === "wild_draw_color") {
    drawUnoOutlinedText(ctx, "+M", cx + w * 0.04, cy, cornerFont * 0.85, "#3AE4F2", {
      strokeWidth: Math.max(1.8, w * 0.028),
      shadowOff: Math.max(1, w * 0.016),
    });
  } else {
    drawUnoOutlinedText(ctx, card.value, cx, cy, cornerFont, isDark ? ink : fg, {
      strokeWidth: Math.max(1.8, w * 0.028),
      shadowOff: Math.max(1, w * 0.016),
      underline: card.value === "6" || card.value === "9",
    });
  }
}

/**
 * Core renderer for any Classic UNO or UNO Flip! (Light / Dark) card face.
 * Draws inside `(0, 0, w, h)` in local coordinates.
 */
function paintUnoCardFaceLocal(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  card: UnoArtCardSpec,
  side?: UnoArtSide
) {
  const isDark =
    side === "dark" ||
    isDarkSideColor(card.color) ||
    card.value === "draw5" ||
    card.value === "skip_everyone" ||
    card.value === "wild_draw_color";
  const palette = UNO_COLOR_HEX[card.color];
  const outerR = Math.max(6, w * 0.095);
  const inset = Math.max(3, w * 0.058);
  const innerR = Math.max(4, outerR - inset * 0.45);

  ctx.save();

  // 1. Card stock: Crisp White on Light Side, Deep Obsidian Black on Dark Side!
  drawRoundedRect(ctx, 0.75, 0.75, w - 1.5, h - 1.5, outerR);
  ctx.fillStyle = isDark ? "#111019" : "#FFFFFF";
  ctx.fill();
  ctx.strokeStyle = isDark ? "#393354" : "#18181F";
  ctx.lineWidth = Math.max(1.4, w * 0.015);
  ctx.stroke();

  // 2. Inner colored field (clipped)
  ctx.save();
  drawRoundedRect(ctx, inset, inset, w - inset * 2, h - inset * 2, innerR);
  ctx.fillStyle = isDark && card.color === "wild" ? "#1A1429" : palette.main;
  ctx.fill();
  ctx.clip();

  // Subtle flat cel-shaded inner highlight wedge at upper-left
  ctx.fillStyle = palette.light;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w * 0.82, 0);
  ctx.lineTo(0, h * 0.56);
  ctx.closePath();
  ctx.globalAlpha = card.color === "wild" ? 0.3 : isDark ? 0.18 : 0.22;
  ctx.fill();
  ctx.globalAlpha = 1;

  // 3. Sweeping Tilted Oval (White ring on Light Side; Obsidian filled oval + bright rim on Dark Side!)
  const cx = w * 0.5;
  const cy = h * 0.5;
  const ovalRx = w * 0.355;
  const ovalRy = h * 0.395;
  const ovalAngle = 0.52;

  if (card.value === "wild") {
    ctx.save();
    ctx.translate(cx, cy);
    drawWildQuadOval(ctx, ovalRx * 0.94, ovalRy * 0.92, ovalAngle, Math.max(3.5, w * 0.045), isDark);
    ctx.restore();
  } else if (isDark) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ovalAngle);
    ctx.beginPath();
    ctx.ellipse(0, 0, ovalRx, ovalRy, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#111019";
    ctx.fill();
    ctx.strokeStyle = card.color === "wild" ? "#3AE4F2" : palette.light;
    ctx.lineWidth = Math.max(3, w * 0.042);
    ctx.stroke();
    ctx.restore();
  } else {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ovalAngle);
    ctx.beginPath();
    ctx.ellipse(0, 0, ovalRx, ovalRy, 0, 0, Math.PI * 2);
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = Math.max(3.2, w * 0.048);
    ctx.stroke();
    ctx.restore();
  }

  const glyphColor = isDark && card.color !== "wild" ? palette.light : "#FFFFFF";

  // 4. Center Symbol / Number Artwork
  if (card.value === "skip") {
    ctx.save();
    ctx.translate(cx, cy);
    drawSkipGlyph(
      ctx,
      w * 0.265,
      glyphColor,
      "#111116",
      Math.max(2.2, w * 0.028),
      Math.max(2.5, w * 0.036)
    );
    ctx.restore();
  } else if (card.value === "skip_everyone") {
    ctx.save();
    ctx.translate(cx, cy);
    drawSkipEveryoneGlyph(
      ctx,
      w * 0.265,
      glyphColor,
      "#111116",
      Math.max(2.1, w * 0.026),
      Math.max(2.2, w * 0.032)
    );
    ctx.restore();
  } else if (card.value === "reverse") {
    ctx.save();
    ctx.translate(cx, cy);
    drawReverseGlyph(
      ctx,
      w * 0.35,
      glyphColor,
      "#111116",
      Math.max(2, w * 0.025),
      Math.max(2.5, w * 0.035)
    );
    ctx.restore();
  } else if (card.value === "flip") {
    ctx.save();
    ctx.translate(cx, cy);
    drawFlipGlyph(
      ctx,
      w * 0.33,
      glyphColor,
      "#111116",
      Math.max(2, w * 0.025),
      Math.max(2.2, w * 0.03),
      isDark
    );
    ctx.restore();
  } else if (card.value === "draw1") {
    const mw = w * 0.34;
    const mh = h * 0.3;
    const sh = Math.max(2, w * 0.03);
    drawMiniCard(ctx, cx, cy, mw, mh, palette.main, 0.16, sh);
  } else if (card.value === "draw2") {
    const mw = w * 0.31;
    const mh = h * 0.27;
    const sh = Math.max(2, w * 0.03);
    drawMiniCard(ctx, cx - w * 0.1, cy + h * 0.065, mw, mh, palette.main, 0.18, sh);
    drawMiniCard(ctx, cx + w * 0.1, cy - h * 0.065, mw, mh, palette.main, 0.18, sh);
  } else if (card.value === "draw5") {
    // Dramatic 5-card fanned Dark Side +5 cluster!
    const mw = w * 0.24;
    const mh = h * 0.21;
    const sh = Math.max(1.8, w * 0.024);
    drawMiniCard(ctx, cx - w * 0.17, cy + h * 0.09, mw, mh, palette.main, -0.14, sh);
    drawMiniCard(ctx, cx - w * 0.08, cy - h * 0.09, mw, mh, palette.light, 0.05, sh);
    drawMiniCard(ctx, cx, cy + h * 0.03, mw, mh, palette.main, 0.14, sh);
    drawMiniCard(ctx, cx + w * 0.09, cy - h * 0.07, mw, mh, palette.light, 0.22, sh);
    drawMiniCard(ctx, cx + w * 0.17, cy + h * 0.08, mw, mh, palette.main, 0.3, sh);
  } else if (card.value === "wild_draw2") {
    const mw = w * 0.31;
    const mh = h * 0.27;
    const sh = Math.max(2, w * 0.03);
    drawMiniCard(ctx, cx - w * 0.1, cy + h * 0.065, mw, mh, UNO_COLOR_HEX.red.main, 0.16, sh);
    drawMiniCard(ctx, cx + w * 0.1, cy - h * 0.065, mw, mh, UNO_COLOR_HEX.blue.main, 0.16, sh);
  } else if (card.value === "wild_draw4") {
    const mw = w * 0.275;
    const mh = h * 0.245;
    const sh = Math.max(2, w * 0.028);
    drawMiniCard(ctx, cx - w * 0.155, cy + h * 0.085, mw, mh, UNO_COLOR_HEX.blue.main, 0.16, sh);
    drawMiniCard(ctx, cx - w * 0.045, cy - h * 0.075, mw, mh, UNO_COLOR_HEX.red.main, 0.16, sh);
    drawMiniCard(ctx, cx + w * 0.065, cy + h * 0.045, mw, mh, UNO_COLOR_HEX.yellow.main, 0.16, sh);
    drawMiniCard(ctx, cx + w * 0.165, cy - h * 0.095, mw, mh, UNO_COLOR_HEX.green.main, 0.16, sh);
  } else if (card.value === "wild_draw_color") {
    // Dark Side 4-color neon fanned burst (Pink, Teal, Orange, Purple)!
    const mw = w * 0.275;
    const mh = h * 0.245;
    const sh = Math.max(2, w * 0.028);
    drawMiniCard(ctx, cx - w * 0.155, cy + h * 0.085, mw, mh, UNO_COLOR_HEX.teal.main, 0.16, sh);
    drawMiniCard(ctx, cx - w * 0.045, cy - h * 0.075, mw, mh, UNO_COLOR_HEX.pink.main, 0.16, sh);
    drawMiniCard(ctx, cx + w * 0.065, cy + h * 0.045, mw, mh, UNO_COLOR_HEX.orange.main, 0.16, sh);
    drawMiniCard(ctx, cx + w * 0.165, cy - h * 0.095, mw, mh, UNO_COLOR_HEX.purple.main, 0.16, sh);
  } else if (card.value !== "wild") {
    drawUnoOutlinedText(ctx, card.value, cx, cy, w * 0.62, glyphColor, {
      italic: true,
      strokeWidth: Math.max(3, w * 0.048),
      shadowOff: Math.max(3, w * 0.048),
      underline: card.value === "6" || card.value === "9",
    });
  }

  // 5. Corner Indices: Top-Left (upright) & Bottom-Right (180° inverted)
  drawCornerIndex(ctx, card, w, h, isDark);
  ctx.save();
  ctx.translate(w, h);
  ctx.rotate(Math.PI);
  drawCornerIndex(ctx, card, w, h, isDark);
  ctx.restore();

  ctx.restore(); // end inner clip

  drawRoundedRect(ctx, inset, inset, w - inset * 2, h - inset * 2, innerR);
  ctx.strokeStyle = isDark ? "rgba(255, 255, 255, 0.16)" : "rgba(20, 20, 28, 0.24)";
  ctx.lineWidth = Math.max(1, w * 0.008);
  ctx.stroke();

  ctx.restore();
}

export type UnoCardBackVariant = "classic" | "flip_light" | "flip_dark";

/**
 * Core renderer for Classic UNO & UNO Flip! (Light / Dark) Card Backs.
 */
function paintUnoCardBackLocal(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  variant: UnoCardBackVariant = "classic"
) {
  const outerR = Math.max(6, w * 0.095);
  const inset = Math.max(3, w * 0.058);
  const innerR = Math.max(4, outerR - inset * 0.45);
  const cx = w * 0.5;
  const cy = h * 0.5;
  const isDarkFlip = variant === "flip_dark";
  const isFlip = variant !== "classic";

  ctx.save();

  // Outer card stock
  drawRoundedRect(ctx, 0.75, 0.75, w - 1.5, h - 1.5, outerR);
  ctx.fillStyle = isDarkFlip ? "#141222" : "#FFFFFF";
  ctx.fill();
  ctx.strokeStyle = isDarkFlip ? "#7B2CBF" : "#18181F";
  ctx.lineWidth = Math.max(1.4, w * 0.015);
  ctx.stroke();

  // Inner background
  ctx.save();
  drawRoundedRect(ctx, inset, inset, w - inset * 2, h - inset * 2, innerR);
  ctx.fillStyle = isDarkFlip ? "#1A0F2E" : "#14141A";
  ctx.fill();
  ctx.clip();

  // Sweeping tilted oval
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(0.52);
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.37, h * 0.41, 0, 0, Math.PI * 2);
  ctx.fillStyle = isDarkFlip
    ? UNO_COLOR_HEX.purple.main
    : variant === "flip_light"
      ? UNO_COLOR_HEX.teal.main
      : UNO_COLOR_HEX.red.main;
  ctx.fill();
  if (isDarkFlip) {
    ctx.strokeStyle = UNO_COLOR_HEX.pink.light;
    ctx.lineWidth = Math.max(2, w * 0.024);
    ctx.stroke();
  }
  ctx.restore();

  // Slanted golden-yellow "UNO" wordmark
  ctx.save();
  ctx.translate(cx, cy - (isFlip ? h * 0.04 : 0));
  ctx.rotate(-0.32);
  const logoPx = w * 0.34;
  ctx.font = `italic 900 ${Math.round(logoPx)}px "Arial Black", Impact, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";

  for (let step = 4; step >= 1; step--) {
    const ox = -step * (w * 0.011);
    const oy = step * (w * 0.014);
    ctx.strokeStyle = "#111116";
    ctx.lineWidth = Math.max(2.6, w * 0.05);
    ctx.strokeText("UNO", ox, oy);
    ctx.fillStyle = "#111116";
    ctx.fillText("UNO", ox, oy);
  }

  ctx.strokeStyle = "#111116";
  ctx.lineWidth = Math.max(2.6, w * 0.046);
  ctx.strokeText("UNO", 0, 0);
  ctx.fillStyle = UNO_COLOR_HEX.yellow.light;
  ctx.fillText("UNO", 0, 0);
  ctx.fillStyle = "#FFF8CC";
  ctx.fillText("UNO", w * 0.005, -h * 0.004);
  ctx.fillStyle = UNO_COLOR_HEX.yellow.main;
  ctx.fillText("UNO", 0, h * 0.003);

  if (isFlip) {
    // Crisp "FLIP!" ribbon pill underneath UNO
    const pillW = w * 0.52;
    const pillH = h * 0.13;
    const pillY = h * 0.16;
    drawRoundedRect(ctx, -pillW / 2, pillY - pillH / 2, pillW, pillH, pillH * 0.45);
    ctx.fillStyle = isDarkFlip ? "#E2298B" : "#14141A";
    ctx.fill();
    ctx.strokeStyle = isDarkFlip ? "#3AE4F2" : "#F8E334";
    ctx.lineWidth = Math.max(1.4, w * 0.018);
    ctx.stroke();
    ctx.font = `900 ${Math.round(w * 0.13)}px "Arial Black", sans-serif`;
    ctx.fillStyle = isDarkFlip ? "#FFFFFF" : "#F8E334";
    ctx.fillText("FLIP!", 0, pillY + 0.5);
  }
  ctx.restore();

  ctx.restore();
  ctx.restore();
}

/**
 * Draws a cached, razor-sharp UNO Classic or UNO Flip! card face at `(x, y, w, h)`.
 */
export function drawUnoCard2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  card: UnoArtCardSpec,
  opts?: {
    side?: UnoArtSide;
    highlighted?: boolean;
    dimmed?: boolean;
    activeGlowColor?: string;
  }
) {
  const dpr = typeof window !== "undefined" ? Math.min(2, window.devicePixelRatio || 1) : 2;
  const faceKey = getUnoCardFaceKey(card, opts?.side);
  const cacheKey = getCardCacheKey(faceKey, w, h, dpr);

  let sprite = cardSpriteCache.get(cacheKey);
  if (!sprite && typeof document !== "undefined") {
    const bw = Math.max(40, Math.round(w / 4) * 4);
    const bh = Math.max(60, Math.round(h / 4) * 4);
    const d = Math.min(2, Math.round(dpr * 2) / 2);
    sprite = document.createElement("canvas");
    sprite.width = Math.round(bw * d);
    sprite.height = Math.round(bh * d);
    const sctx = sprite.getContext("2d");
    if (sctx) {
      sctx.scale(d, d);
      paintUnoCardFaceLocal(sctx, bw, bh, card, opts?.side);
    }
    setCardSpriteCache(cacheKey, sprite);
  }

  ctx.save();
  if (opts?.highlighted) {
    const outerR = Math.max(6, w * 0.095);
    drawRoundedRect(ctx, x - 3, y - 3, w + 6, h + 6, outerR + 3);
    ctx.strokeStyle = opts.activeGlowColor ?? "#FFD43B";
    ctx.lineWidth = 3.5;
    ctx.stroke();
  }

  if (sprite) {
    ctx.drawImage(sprite, x, y, w, h);
  } else {
    ctx.translate(x, y);
    paintUnoCardFaceLocal(ctx, w, h, card, opts?.side);
  }

  if (opts?.dimmed) {
    const outerR = Math.max(6, w * 0.095);
    drawRoundedRect(ctx, x, y, w, h, outerR);
    ctx.fillStyle = "rgba(10, 10, 16, 0.48)";
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draws a cached, razor-sharp UNO Classic or UNO Flip! card back at `(x, y, w, h)`.
 */
export function drawUnoCardBack2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  variant: UnoCardBackVariant = "classic"
) {
  const dpr = typeof window !== "undefined" ? Math.min(2, window.devicePixelRatio || 1) : 2;
  const cacheKey = getCardCacheKey(`card_back_${variant}`, w, h, dpr);

  let sprite = cardSpriteCache.get(cacheKey);
  if (!sprite && typeof document !== "undefined") {
    const bw = Math.max(40, Math.round(w / 4) * 4);
    const bh = Math.max(60, Math.round(h / 4) * 4);
    const d = Math.min(2, Math.round(dpr * 2) / 2);
    sprite = document.createElement("canvas");
    sprite.width = Math.round(bw * d);
    sprite.height = Math.round(bh * d);
    const sctx = sprite.getContext("2d");
    if (sctx) {
      sctx.scale(d, d);
      paintUnoCardBackLocal(sctx, bw, bh, variant);
    }
    setCardSpriteCache(cacheKey, sprite);
  }

  if (sprite) {
    ctx.drawImage(sprite, x, y, w, h);
  } else {
    ctx.save();
    ctx.translate(x, y);
    paintUnoCardBackLocal(ctx, w, h, variant);
    ctx.restore();
  }
}

/**
 * Renders the complete 55-card Classic UNO deck grid onto a single Canvas (for sprite export or preview).
 * Layout: 4 rows of 13 colored cards (0–9, Skip, Reverse, +2) + Row 5 with Wild, Wild +4, Card Back.
 */
export function renderUnoFullDeckSheet(
  ctx: CanvasRenderingContext2D,
  cardW = 140,
  cardH = 216,
  gap = 14,
  pad = 24
): { width: number; height: number } {
  const cols = 13;
  const rows = 5;
  const width = pad * 2 + cols * cardW + (cols - 1) * gap;
  const height = pad * 2 + rows * cardH + (rows - 1) * gap;

  ctx.fillStyle = "#16141F";
  ctx.fillRect(0, 0, width, height);

  UNO_COLORS.forEach((color, r) => {
    UNO_COLORED_VALUES.forEach((value, c) => {
      const x = pad + c * (cardW + gap);
      const y = pad + r * (cardH + gap);
      ctx.save();
      ctx.translate(x, y);
      paintUnoCardFaceLocal(ctx, cardW, cardH, { color, value });
      ctx.restore();
    });
  });

  // Row 5: Wild, Wild +4, Card Back
  const specials: Array<
    | { kind: "face"; card: UnoArtCardSpec }
    | { kind: "back" }
  > = [
    { kind: "face", card: { color: "wild", value: "wild" } },
    { kind: "face", card: { color: "wild", value: "wild_draw4" } },
    { kind: "back" },
  ];

  specials.forEach((item, idx) => {
    const x = pad + idx * (cardW + gap);
    const y = pad + 4 * (cardH + gap);
    ctx.save();
    ctx.translate(x, y);
    if (item.kind === "back") {
      paintUnoCardBackLocal(ctx, cardW, cardH);
    } else {
      paintUnoCardFaceLocal(ctx, cardW, cardH, item.card);
    }
    ctx.restore();
  });

  return { width, height };
}
