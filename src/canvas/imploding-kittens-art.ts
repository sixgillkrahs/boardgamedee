import { drawRoundedRect, getCanvasFontFamilies } from "@/canvas/engine";
import {
  IK_CARD_ATLAS_SLOTS,
  IK_CARD_BACK_SLOT,
  getIkCardAtlasImageForPack,
  getIkCardAtlasSlot,
  getIkCardSpriteBgStyle,
  preloadIkCardAtlases,
} from "@/canvas/imploding-kittens-atlas";
import {
  IK_CARD_META,
  type IkCard,
  type IkCardType,
} from "@/cartridges/imploding-kittens";

export {
  getIkCardAtlasImageForPack,
  getIkCardAtlasSlot,
  getIkCardSpriteBgStyle,
  preloadIkCardAtlases,
};

let cachedIkLogoImg: HTMLImageElement | null = null;
let ikLogoLoaded = false;

export const IK_LOBBY_BG_URL = "/sprites/ik-lobby-bg.webp";
let cachedIkLobbyBgImg: HTMLImageElement | null = null;
let ikLobbyBgLoaded = false;

export const IK_PLAYER_CATS_ATLAS_URL = "/sprites/ik-player-cats.webp";
const IK_PLAYER_CATS_COLS = 4;
const IK_PLAYER_CATS_TILE = 256;
const IK_PLAYER_CATS_COUNT = 8;
let cachedIkPlayerCatsImg: HTMLImageElement | null = null;
let ikPlayerCatsLoaded = false;

export function getIkPlayerCatsAtlasImage(): HTMLImageElement | null {
  if (typeof window === "undefined") return null;
  if (
    ikPlayerCatsLoaded &&
    cachedIkPlayerCatsImg &&
    cachedIkPlayerCatsImg.naturalWidth > 0
  ) {
    return cachedIkPlayerCatsImg;
  }
  if (!cachedIkPlayerCatsImg) {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      ikPlayerCatsLoaded = true;
    };
    img.src = IK_PLAYER_CATS_ATLAS_URL;
    cachedIkPlayerCatsImg = img;
  }
  return null;
}

export function preloadIkPlayerCatsAtlas(): void {
  getIkPlayerCatsAtlasImage();
}

export function getIkLobbyBgImage(): HTMLImageElement | null {
  if (typeof window === "undefined") return null;
  if (ikLobbyBgLoaded && cachedIkLobbyBgImg) return cachedIkLobbyBgImg;
  if (!cachedIkLobbyBgImg) {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      ikLobbyBgLoaded = true;
    };
    img.src = IK_LOBBY_BG_URL;
    cachedIkLobbyBgImg = img;
  }
  return null;
}

/**
 * Renders the vibrant 2D cel-shaded Imploding Kittens lobby splash illustration
 * (screaming black cat hugging the exploding Earth) with subtle breathing camera zoom,
 * rising 2D comic embers, and top/bottom readability vignettes.
 */
export function drawIkLobbyBackground2D(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  now: number
) {
  ctx.save();

  // Deep crimson fallback backdrop before WebP finishes decoding
  const fallbackGrad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.42,
    24,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.78
  );
  fallbackGrad.addColorStop(0, "#991b1b");
  fallbackGrad.addColorStop(0.55, "#5c0b12");
  fallbackGrad.addColorStop(1, "#1e050a");
  ctx.fillStyle = fallbackGrad;
  ctx.fillRect(0, 0, width, height);

  const bgImg = getIkLobbyBgImage();
  if (bgImg && bgImg.naturalWidth > 0 && bgImg.naturalHeight > 0) {
    const imgRatio = bgImg.naturalWidth / bgImg.naturalHeight;
    const canvasRatio = width / Math.max(1, height);
    const breathe = 1.015 + Math.sin(now / 2800) * 0.014;

    let drawW: number;
    let drawH: number;
    if (canvasRatio > imgRatio) {
      drawW = width * breathe;
      drawH = drawW / imgRatio;
    } else {
      drawH = height * breathe;
      drawW = drawH * imgRatio;
    }

    const dx = (width - drawW) * 0.5;
    // Frame slightly toward upper-center so the screaming cat & Earth stay clearly visible above the Lobby card
    const dy = (height - drawH) * 0.32;

    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(bgImg, dx, dy, drawW, drawH);
    ctx.imageSmoothingEnabled = prevSmooth;
  }

  // Subtle animated 2D comic embers drifting upward around the explosion
  for (let i = 0; i < 18; i++) {
    const speed = 0.025 + (i % 5) * 0.009;
    const prog = ((now * speed) / 100 + i * 0.19) % 1;
    const ex =
      ((i * 173.3) % width) + Math.sin(now / 700 + i * 1.4) * 18;
    const ey = height * (0.95 - prog * 0.92);
    const alpha = Math.sin(prog * Math.PI) * 0.72;
    const r = 1.8 + (i % 3) * 1.1;
    ctx.fillStyle =
      i % 3 === 0
        ? `rgba(254, 240, 138, ${alpha})`
        : i % 3 === 1
          ? `rgba(251, 146, 60, ${alpha})`
          : `rgba(255, 255, 255, ${alpha * 0.85})`;
    ctx.beginPath();
    ctx.arc(ex, ey, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft top vignette for crisp title contrast
  const topVig = ctx.createLinearGradient(0, 0, 0, Math.min(140, height * 0.28));
  topVig.addColorStop(0, "rgba(15, 5, 10, 0.72)");
  topVig.addColorStop(1, "rgba(15, 5, 10, 0)");
  ctx.fillStyle = topVig;
  ctx.fillRect(0, 0, width, Math.min(140, height * 0.28));

  // Soft bottom vignette so the floating Lobby panel sits cleanly over the art
  const botStart = height * 0.56;
  const botVig = ctx.createLinearGradient(0, botStart, 0, height);
  botVig.addColorStop(0, "rgba(10, 6, 14, 0)");
  botVig.addColorStop(0.6, "rgba(10, 6, 14, 0.55)");
  botVig.addColorStop(1, "rgba(9, 10, 18, 0.88)");
  ctx.fillStyle = botVig;
  ctx.fillRect(0, botStart, width, height - botStart);

  ctx.restore();
}

/**
 * Pure 2D Pixel-Grid procedural fallback renderer for TACOCAT matching the official card layout:
 * - Off-white card base with rounded grey border
 * - Top-left & upside-down bottom-right navy medallion + golden Taco-Cat silhouette + "TACOCAT"
 * - Pixel speech bubble: "I AM A PALINDROME!"
 * - Pixel golden-orange Taco shell body with pointy cat ears, shredded green lettuce & brown beef on the left,
 *   derpy shining eyes, triangle nose/mouth, U-shaped front paws, dangling feet, and floor shadow!
 */
export function drawTacocatPixelCardFallback2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const fonts = getCanvasFontFamilies();
  const r = Math.max(6, Math.round(w * 0.08));

  ctx.save();
  // Card white/off-white background
  drawRoundedRect(ctx, x, y, w, h, r);
  ctx.fillStyle = "#e5e7eb";
  ctx.fill();

  // Inner light grey border frame
  drawRoundedRect(
    ctx,
    x + w * 0.055,
    y + h * 0.04,
    w * 0.89,
    h * 0.92,
    Math.max(4, r - 2)
  );
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = Math.max(1.5, w * 0.022);
  ctx.stroke();

  // Helper to draw the corner Taco-Cat badge + "TACOCAT" text (used at top-left and rotated 180deg at bottom-right)
  const drawCornerBadge = () => {
    const br = w * 0.072;
    const bx = w * 0.155;
    const by = h * 0.115;
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();

    // Mini golden taco-cat inside circle
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.arc(bx, by + br * 0.25, br * 0.72, Math.PI * 1.05, Math.PI * 1.95);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#0f172a";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = `900 ${Math.max(8, Math.round(w * 0.105))}px ${fonts.pixel}`;
    ctx.fillText("TACOCAT", bx + br + w * 0.03, by + 1);
  };

  ctx.save();
  ctx.translate(x, y);
  drawCornerBadge();
  ctx.restore();

  ctx.save();
  ctx.translate(x + w, y + h);
  ctx.rotate(Math.PI);
  drawCornerBadge();
  ctx.restore();

  // Speech bubble: "I AM A PALINDROME!"
  const sbx = x + w * 0.53;
  const sby = y + h * 0.275;
  const sbw = w * 0.31;
  const sbh = h * 0.095;
  ctx.fillStyle = "#f8fafc";
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = Math.max(1.2, w * 0.015);
  ctx.beginPath();
  ctx.ellipse(sbx, sby, sbw, sbh, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#0f172a";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 ${Math.max(6, Math.round(w * 0.068))}px ${fonts.mono}`;
  ctx.fillText("I AM A", sbx + w * 0.03, sby - sbh * 0.38);
  ctx.font = `900 ${Math.max(7, Math.round(w * 0.088))}px ${fonts.sans}`;
  ctx.fillText("PALINDROME!", sbx + w * 0.02, sby + sbh * 0.24);

  // Floor shadow under Tacocat
  ctx.fillStyle = "rgba(148, 163, 184, 0.55)";
  ctx.beginPath();
  ctx.ellipse(
    x + w * 0.54,
    y + h * 0.75,
    w * 0.33,
    h * 0.055,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  // Left shredded green lettuce & brown beef filling peeking from taco shell
  const tx = x + w * 0.49;
  const ty = y + h * 0.67;
  const tr = w * 0.34;

  // Brown taco meat pixels on left edge
  ctx.fillStyle = "#78350f";
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = Math.max(1.2, w * 0.016);
  ctx.beginPath();
  ctx.arc(tx - w * 0.03, ty, tr * 0.96, Math.PI * 1.02, Math.PI * 1.48);
  ctx.fill();
  ctx.stroke();

  // Spiky bright green lettuce pixels
  ctx.fillStyle = "#a3e635";
  for (const ang of [1.06, 1.22, 1.38]) {
    const lx = tx + Math.cos(Math.PI * ang) * tr * 0.98;
    const ly = ty + Math.sin(Math.PI * ang) * tr * 0.95;
    ctx.beginPath();
    ctx.arc(lx, ly, w * 0.045, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Main Golden-Orange Taco Shell Dome with pixel-style gradient
  const shellGrad = ctx.createRadialGradient(
    tx + tr * 0.15,
    ty - tr * 0.45,
    tr * 0.1,
    tx,
    ty - tr * 0.2,
    tr * 1.05
  );
  shellGrad.addColorStop(0, "#fde047");
  shellGrad.addColorStop(0.55, "#f59e0b");
  shellGrad.addColorStop(1, "#ea580c");

  ctx.fillStyle = shellGrad;
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = Math.max(1.6, w * 0.02);
  ctx.beginPath();
  ctx.arc(tx, ty, tr, Math.PI * 1.02, Math.PI * 1.98);
  ctx.quadraticCurveTo(tx, ty - h * 0.02, tx - tr, ty);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Two pointy cat ears on top of the taco shell
  const earY = ty - tr * 0.92;
  ctx.fillStyle = "#f59e0b";
  // Left ear
  ctx.beginPath();
  ctx.moveTo(tx - tr * 0.36, earY + 4);
  ctx.lineTo(tx - tr * 0.42, earY - h * 0.045);
  ctx.lineTo(tx - tr * 0.22, earY + 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Right ear
  ctx.beginPath();
  ctx.moveTo(tx + tr * 0.1, earY + 1);
  ctx.lineTo(tx + tr * 0.16, earY - h * 0.048);
  ctx.lineTo(tx + tr * 0.24, earY + 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cute derpy eyes with white shine dots
  const eyeY = ty - tr * 0.72;
  const eyeR = Math.max(2.2, w * 0.028);
  for (const ex of [tx - tr * 0.22, tx + tr * 0.14]) {
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(ex, eyeY, eyeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(ex - eyeR * 0.32, eyeY - eyeR * 0.2, eyeR * 0.38, 0, Math.PI * 2);
    ctx.fill();
  }

  // Triangle nose & happy open mouth
  const noseX = tx - tr * 0.04;
  const noseY = eyeY + eyeR * 1.1;
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.moveTo(noseX - eyeR * 0.6, noseY - eyeR * 0.4);
  ctx.lineTo(noseX + eyeR * 0.6, noseY - eyeR * 0.4);
  ctx.lineTo(noseX, noseY + eyeR * 0.5);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.arc(noseX, noseY + eyeR * 1.1, eyeR * 0.85, 0, Math.PI);
  ctx.fill();

  // Two U-shaped front paws on belly & two dangling bottom feet
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = Math.max(1.4, w * 0.018);
  for (const px of [tx - tr * 0.45, tx + tr * 0.52]) {
    ctx.beginPath();
    ctx.arc(px, ty - tr * 0.36, eyeR * 0.75, 0, Math.PI);
    ctx.stroke();
  }
  for (const fx of [tx - tr * 0.58, tx + tr * 0.68]) {
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.ellipse(fx, ty + h * 0.022, eyeR * 0.7, h * 0.032, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

export function getIkLogoImage(): HTMLImageElement | null {
  if (typeof window === "undefined") return null;
  if (ikLogoLoaded && cachedIkLogoImg) return cachedIkLogoImg;
  if (!cachedIkLogoImg) {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      ikLogoLoaded = true;
    };
    img.src = "/sprites/imploding-kittens-logo.jpg";
    cachedIkLogoImg = img;
  }
  return null;
}

/**
 * Hand-crafted 2D vector renderer for the signature Oatmeal-style Grey Kitten biting a hand grenade pin!
 */
export function drawGrenadeKitten2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Soft crimson glow behind the kitten
  const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 42);
  glow.addColorStop(0, "rgba(239, 68, 68, 0.38)");
  glow.addColorStop(1, "rgba(239, 68, 68, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 42, 0, Math.PI * 2);
  ctx.fill();

  // Curled cat tail on the right
  ctx.strokeStyle = "#090d16";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(16, 8);
  ctx.bezierCurveTo(25, 2, 22, -16, 28, -20);
  ctx.stroke();
  ctx.strokeStyle = "#4b5563";
  ctx.lineWidth = 3.8;
  ctx.stroke();

  // Loaf cat body
  ctx.fillStyle = "#4b5563";
  ctx.strokeStyle = "#090d16";
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.ellipse(3, 5, 19, 13, 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cat head with two pointy ears
  ctx.fillStyle = "#52525b";
  ctx.beginPath();
  ctx.arc(-8, -3, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Left ear & right ear
  ctx.beginPath();
  ctx.moveTo(-17, -9);
  ctx.lineTo(-10, -21);
  ctx.lineTo(-4, -13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-3, -12);
  ctx.lineTo(7, -15);
  ctx.lineTo(2, -6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Big derpy white cartoon eyes with black pupils
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(-14, -4, 4.2, 0, Math.PI * 2);
  ctx.arc(-5, -3.5, 4.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#090d16";
  ctx.beginPath();
  ctx.arc(-14.5, -4, 2, 0, Math.PI * 2);
  ctx.arc(-5.5, -3.5, 2.1, 0, Math.PI * 2);
  ctx.fill();

  // Little white fangs biting the grenade pull-ring!
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(-13, 2.5, 6, 3);
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(-12, 6, 3.2, 0, Math.PI * 2);
  ctx.stroke();

  // Segmented pineapple hand grenade held between paws
  ctx.fillStyle = "#3f3f46";
  ctx.strokeStyle = "#090d16";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(-4, 15, 10, 8, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Grenade waffle grid ribs
  ctx.strokeStyle = "#18181b";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-12, 13);
  ctx.lineTo(4, 13);
  ctx.moveTo(-12, 17);
  ctx.lineTo(4, 17);
  ctx.moveTo(-7, 8);
  ctx.lineTo(-7, 22);
  ctx.moveTo(-1, 8);
  ctx.lineTo(-1, 22);
  ctx.stroke();

  // Front paws hugging the grenade
  ctx.fillStyle = "#52525b";
  ctx.strokeStyle = "#090d16";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(-14, 12, 4, 3, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(4, 11, 4.5, 3, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws the flaming "EXPLODING KITTENS" 2D vector typography matching the uploaded cover art.
 */
export function drawExplodingKittensTitle2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1,
  subtitle = "KITTENS"
) {
  const fonts = getCanvasFontFamilies();
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Flame tongues rising from top of "EXPLODING"
  ctx.fillStyle = "#f97316";
  for (let i = -5; i <= 5; i++) {
    const fx = i * 16;
    ctx.beginPath();
    ctx.moveTo(fx - 5, -18);
    ctx.quadraticCurveTo(fx + 2, -32 - (Math.abs(i) % 3) * 4, fx + 6, -18);
    ctx.closePath();
    ctx.fill();
  }

  // Gold-to-crimson vertical gradient for "EXPLODING"
  const expGrad = ctx.createLinearGradient(0, -26, 0, 2);
  expGrad.addColorStop(0, "#fde047");
  expGrad.addColorStop(0.55, "#f97316");
  expGrad.addColorStop(1, "#dc2626");
  ctx.fillStyle = expGrad;
  ctx.font = `900 26px ${fonts.sans}`;
  ctx.fillText("EXPLODING", 0, -10);

  // Crisp white bold "KITTENS" below
  ctx.fillStyle = "#f8fafc";
  ctx.font = `900 31px ${fonts.sans}`;
  ctx.fillText(subtitle, 0, 18);

  ctx.restore();
}

interface IkCachedStaticBg {
  key: string;
  canvas: HTMLCanvasElement;
}

let cachedIkStaticBg: IkCachedStaticBg | null = null;

/**
 * Builds a crisp 96x96 seamless neoprene wallpaper motif featuring
 * embossed Exploding Kittens silhouettes: Cat Head, Round Bomb with Fuse, Paw Print & Comic Star.
 */
function buildIkPlaymatMotifPattern(
  ctx: CanvasRenderingContext2D,
  faceUpImplodingInDeck: boolean
): CanvasPattern | null {
  if (typeof document === "undefined") return null;
  const tile = document.createElement("canvas");
  const s = 96;
  tile.width = s;
  tile.height = s;
  const t = tile.getContext("2d");
  if (!t) return null;

  // Fine subtle neoprene cloth cross-weave
  t.strokeStyle = faceUpImplodingInDeck
    ? "rgba(255, 255, 255, 0.022)"
    : "rgba(255, 235, 210, 0.024)";
  t.lineWidth = 1;
  for (let i = 0; i < s; i += 8) {
    t.beginPath();
    t.moveTo(0, i + 0.5);
    t.lineTo(s, i + 0.5);
    t.stroke();
    t.beginPath();
    t.moveTo(i + 0.5, 0);
    t.lineTo(i + 0.5, s);
    t.stroke();
  }

  const inkDark = faceUpImplodingInDeck
    ? "rgba(8, 2, 20, 0.24)"
    : "rgba(24, 2, 4, 0.22)";
  const inkLight = faceUpImplodingInDeck
    ? "rgba(216, 180, 254, 0.065)"
    : "rgba(254, 215, 170, 0.06)";

  // 1. Top-left: Cartoon Cat Head silhouette with pointy ears & tiny whiskers
  t.save();
  t.translate(24, 26);
  t.rotate(-0.14);
  t.fillStyle = inkDark;
  t.beginPath();
  t.arc(0, 2, 9.5, 0, Math.PI * 2);
  t.moveTo(-8.5, -2);
  t.lineTo(-9.5, -13);
  t.lineTo(-1.5, -6.5);
  t.moveTo(8.5, -2);
  t.lineTo(9.5, -13);
  t.lineTo(1.5, -6.5);
  t.fill();
  t.strokeStyle = inkLight;
  t.lineWidth = 1.1;
  // Tiny whiskers
  t.beginPath();
  t.moveTo(-11, 1);
  t.lineTo(-16, 0);
  t.moveTo(-11, 4);
  t.lineTo(-15.5, 5.5);
  t.moveTo(11, 1);
  t.lineTo(16, 0);
  t.moveTo(11, 4);
  t.lineTo(15.5, 5.5);
  t.stroke();
  t.restore();

  // 2. Bottom-right: Classic Round Bomb with curved fuse & spark
  t.save();
  t.translate(72, 72);
  t.rotate(0.18);
  t.fillStyle = inkDark;
  t.beginPath();
  t.arc(0, 3, 9, 0, Math.PI * 2);
  t.fill();
  t.fillRect(-3.2, -8, 6.4, 3.8);
  t.strokeStyle = inkLight;
  t.lineWidth = 1.4;
  t.beginPath();
  t.moveTo(0, -8);
  t.quadraticCurveTo(3, -14, 9, -12.5);
  t.stroke();
  // Little 4-point spark at tip of fuse
  t.fillStyle = inkLight;
  t.beginPath();
  t.moveTo(9, -16);
  t.lineTo(10.2, -13.5);
  t.lineTo(12.8, -12.5);
  t.lineTo(10.2, -11.3);
  t.lineTo(9, -8.8);
  t.lineTo(7.8, -11.3);
  t.lineTo(5.2, -12.5);
  t.lineTo(7.8, -13.5);
  t.closePath();
  t.fill();
  t.restore();

  // 3. Top-right: Cat Paw Print
  t.save();
  t.translate(72, 24);
  t.rotate(0.24);
  t.fillStyle = inkDark;
  t.beginPath();
  t.ellipse(0, 4, 6.2, 4.8, 0, 0, Math.PI * 2);
  t.fill();
  const toes = [
    [-6.5, -2.5],
    [-2.4, -5.8],
    [2.4, -5.8],
    [6.5, -2.5],
  ];
  for (const [tx, ty] of toes) {
    t.beginPath();
    t.ellipse(tx, ty, 2.3, 3.0, 0, 0, Math.PI * 2);
    t.fill();
  }
  t.restore();

  // 4. Bottom-left: Comic 4-point Burst Star
  t.save();
  t.translate(24, 72);
  t.fillStyle = inkLight;
  t.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? 7.2 : 2.6;
    const a = (i * Math.PI) / 4;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) t.moveTo(px, py);
    else t.lineTo(px, py);
  }
  t.closePath();
  t.fill();
  t.restore();

  return ctx.createPattern(tile, "repeat");
}

/**
 * Renders the static wooden table frame, stitched neoprene Exploding Kittens playmat,
 * embossed motif wallpaper, subtle center battle-zone stadium, and overhead lighting onto an offscreen canvas.
 * Re-renders ONLY when viewport size, arena center Y, or Imploding Kitten alert state changes -> 60 FPS!
 */
function getOrBuildIkStaticBg(
  width: number,
  height: number,
  faceUpImplodingInDeck: boolean,
  arenaCy: number
): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const rw = Math.max(1, Math.round(width));
  const rh = Math.max(1, Math.round(height));
  const rCy = Math.round(arenaCy);
  const key = `${rw}x${rh}:${faceUpImplodingInDeck ? 1 : 0}:${rCy}`;
  if (cachedIkStaticBg && cachedIkStaticBg.key === key) {
    return cachedIkStaticBg.canvas;
  }

  const canvas = cachedIkStaticBg?.canvas ?? document.createElement("canvas");
  canvas.width = rw;
  canvas.height = rh;
  const c = canvas.getContext("2d");
  if (!c) return null;

  const cx = rw * 0.5;
  const cy = rCy;

  // 1. OUTER DARK BOARD-GAME WOODEN TABLE PERIMETER
  const woodGrad = c.createLinearGradient(0, 0, rw, rh);
  if (faceUpImplodingInDeck) {
    woodGrad.addColorStop(0, "#120c1f");
    woodGrad.addColorStop(0.5, "#0b0714");
    woodGrad.addColorStop(1, "#160d24");
  } else {
    woodGrad.addColorStop(0, "#24140d");
    woodGrad.addColorStop(0.5, "#150b07");
    woodGrad.addColorStop(1, "#22120b");
  }
  c.fillStyle = woodGrad;
  c.fillRect(0, 0, rw, rh);

  // Subtle horizontal woodgrain lines on outer table rim
  c.strokeStyle = faceUpImplodingInDeck
    ? "rgba(192, 132, 252, 0.045)"
    : "rgba(251, 191, 36, 0.04)";
  c.lineWidth = 1;
  for (let y = 3; y < rh; y += 7) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(rw, y + Math.sin(y * 0.08) * 1.5);
    c.stroke();
  }

  // 2. BEVELED NEOPRENE PLAYMAT SURFACE
  const pad = Math.max(6, Math.min(16, Math.round(Math.min(rw, rh) * 0.02)));
  const matX = pad;
  const matY = pad;
  const matW = Math.max(40, rw - pad * 2);
  const matH = Math.max(40, rh - pad * 2);
  const matR = Math.max(12, Math.min(24, Math.round(Math.min(rw, rh) * 0.035)));

  // Soft outer drop shadow of the thick neoprene mat on the wooden table
  c.save();
  c.shadowColor = "rgba(0, 0, 0, 0.72)";
  c.shadowBlur = 16;
  c.shadowOffsetY = 4;
  drawRoundedRect(c, matX, matY, matW, matH, matR);
  c.fillStyle = "#09040a";
  c.fill();
  c.restore();

  // Clip inside playmat for radial felt, embossed wallpaper motif, arena zone & lighting
  c.save();
  drawRoundedRect(c, matX, matY, matW, matH, matR);
  c.clip();

  // Rich radial neoprene felt illumination centered on the arena
  const feltGrad = c.createRadialGradient(
    cx,
    cy,
    Math.min(rw, rh) * 0.04,
    cx,
    cy,
    Math.max(rw, rh) * 0.76
  );
  if (faceUpImplodingInDeck) {
    feltGrad.addColorStop(0, "#4c1d95");
    feltGrad.addColorStop(0.38, "#311068");
    feltGrad.addColorStop(0.75, "#1b0938");
    feltGrad.addColorStop(1, "#0b0418");
  } else {
    feltGrad.addColorStop(0, "#9f1d24");
    feltGrad.addColorStop(0.36, "#741118");
    feltGrad.addColorStop(0.74, "#47080e");
    feltGrad.addColorStop(1, "#220307");
  }
  c.fillStyle = feltGrad;
  c.fillRect(matX, matY, matW, matH);

  // Seamless Exploding Kittens embossed wallpaper motif (Cat, Bomb, Paw, Star)
  const motif = buildIkPlaymatMotifPattern(c, faceUpImplodingInDeck);
  if (motif) {
    c.fillStyle = motif;
    c.fillRect(matX, matY, matW, matH);
  }

  // Subtle warm top-down tabletop spotlight glow over the Draw/Discard arena
  const spotR = Math.max(140, Math.min(rw * 0.44, rh * 0.38));
  const spotGrad = c.createRadialGradient(cx, cy, 8, cx, cy, spotR);
  if (faceUpImplodingInDeck) {
    spotGrad.addColorStop(0, "rgba(216, 180, 254, 0.16)");
    spotGrad.addColorStop(0.55, "rgba(168, 85, 247, 0.06)");
    spotGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
  } else {
    spotGrad.addColorStop(0, "rgba(254, 240, 138, 0.14)");
    spotGrad.addColorStop(0.55, "rgba(251, 146, 60, 0.05)");
    spotGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
  }
  c.fillStyle = spotGrad;
  c.fillRect(matX, matY, matW, matH);

  // 3. CENTER BATTLE-ZONE PLAYMAT STADIUM & EMBOSSED CAT-BOMB CREST
  const arenaRx = Math.max(96, Math.min(matW * 0.42, 340));
  const arenaRy = Math.max(54, Math.min(matH * 0.24, 152));

  // Faint darkened inner arena felt bed so cards & piles pop with crisp contrast
  c.save();
  c.beginPath();
  c.ellipse(cx, cy, arenaRx, arenaRy, 0, 0, Math.PI * 2);
  c.fillStyle = faceUpImplodingInDeck
    ? "rgba(15, 5, 36, 0.34)"
    : "rgba(32, 3, 7, 0.28)";
  c.fill();

  // Outer arena rim line
  c.strokeStyle = faceUpImplodingInDeck
    ? "rgba(216, 180, 254, 0.26)"
    : "rgba(253, 224, 71, 0.22)";
  c.lineWidth = 2;
  c.stroke();

  // Inner concentric fine gold/violet ring
  c.beginPath();
  c.ellipse(cx, cy, Math.max(20, arenaRx - 7), Math.max(16, arenaRy - 6), 0, 0, Math.PI * 2);
  c.strokeStyle = faceUpImplodingInDeck
    ? "rgba(192, 132, 252, 0.14)"
    : "rgba(251, 191, 36, 0.13)";
  c.lineWidth = 1;
  c.stroke();
  c.restore();

  // Subtle embossed Center Crest (Pointy-eared Cat Bomb emblem watermark)
  const crestR = Math.max(26, Math.min(arenaRy * 0.56, 58));
  c.save();
  c.translate(cx, cy);
  c.fillStyle = faceUpImplodingInDeck
    ? "rgba(216, 180, 254, 0.065)"
    : "rgba(254, 240, 138, 0.065)";
  c.strokeStyle = faceUpImplodingInDeck
    ? "rgba(216, 180, 254, 0.11)"
    : "rgba(253, 186, 116, 0.10)";
  c.lineWidth = 2;
  // Emblem ring
  c.beginPath();
  c.arc(0, 0, crestR, 0, Math.PI * 2);
  c.stroke();
  // Cat-ear bomb silhouette inside emblem
  c.beginPath();
  c.arc(0, crestR * 0.1, crestR * 0.46, 0, Math.PI * 2);
  c.moveTo(-crestR * 0.42, -crestR * 0.08);
  c.lineTo(-crestR * 0.46, -crestR * 0.58);
  c.lineTo(-crestR * 0.08, -crestR * 0.30);
  c.moveTo(crestR * 0.42, -crestR * 0.08);
  c.lineTo(crestR * 0.46, -crestR * 0.58);
  c.lineTo(crestR * 0.08, -crestR * 0.30);
  c.fill();
  // Two bright pinpoint eyes inside crest
  c.fillStyle = faceUpImplodingInDeck
    ? "rgba(15, 5, 36, 0.42)"
    : "rgba(38, 4, 8, 0.36)";
  c.beginPath();
  c.arc(-crestR * 0.16, crestR * 0.06, crestR * 0.09, 0, Math.PI * 2);
  c.arc(crestR * 0.16, crestR * 0.06, crestR * 0.09, 0, Math.PI * 2);
  c.fill();
  c.restore();

  // Gentle edge vignette inside playmat for rich depth
  const vigGrad = c.createRadialGradient(
    cx,
    cy,
    Math.min(rw, rh) * 0.32,
    cx,
    cy,
    Math.max(rw, rh) * 0.72
  );
  vigGrad.addColorStop(0, "rgba(0, 0, 0, 0)");
  vigGrad.addColorStop(1, "rgba(5, 2, 6, 0.48)");
  c.fillStyle = vigGrad;
  c.fillRect(matX, matY, matW, matH);

  // Stitched inner border seam around the neoprene playmat
  const stitchInset = 7;
  c.save();
  drawRoundedRect(
    c,
    matX + stitchInset,
    matY + stitchInset,
    matW - stitchInset * 2,
    matH - stitchInset * 2,
    Math.max(8, matR - 5)
  );
  c.strokeStyle = faceUpImplodingInDeck
    ? "rgba(216, 180, 254, 0.28)"
    : "rgba(251, 191, 36, 0.26)";
  c.lineWidth = 1.4;
  c.setLineDash([7, 6]);
  c.stroke();
  c.setLineDash([]);
  c.restore();

  // Decorative brass/violet corner L-brackets inside the playmat
  const brLen = Math.max(14, Math.min(26, Math.round(Math.min(rw, rh) * 0.032)));
  const brOff = 13;
  c.save();
  c.strokeStyle = faceUpImplodingInDeck
    ? "rgba(216, 180, 254, 0.42)"
    : "rgba(253, 224, 71, 0.36)";
  c.lineWidth = 2;
  c.lineCap = "round";
  const corners: [number, number, number, number][] = [
    [matX + brOff, matY + brOff, 1, 1],
    [matX + matW - brOff, matY + brOff, -1, 1],
    [matX + brOff, matY + matH - brOff, 1, -1],
    [matX + matW - brOff, matY + matH - brOff, -1, -1],
  ];
  for (const [bx, by, dx, dy] of corners) {
    c.beginPath();
    c.moveTo(bx + dx * brLen, by);
    c.lineTo(bx, by);
    c.lineTo(bx, by + dy * brLen);
    c.stroke();
  }
  c.restore();

  c.restore(); // End playmat clip

  // Crisp outer matte piping stroke around the playmat edge
  drawRoundedRect(c, matX, matY, matW, matH, matR);
  c.strokeStyle = faceUpImplodingInDeck
    ? "rgba(192, 132, 252, 0.45)"
    : "rgba(217, 119, 6, 0.42)";
  c.lineWidth = 2;
  c.stroke();

  cachedIkStaticBg = { key, canvas };
  return canvas;
}

/**
 * Draws the detailed 2D Imploding Kittens tabletop playmat background:
 * - Offscreen-cached dark wood table frame + stitched neoprene mat + embossed Cat/Bomb/Paw motif
 *   + central battle-zone crest (single fast drawImage blit per frame!)
 * - Lightweight live animated Cone of Shame direction compass & gentle ambient embers/stardust.
 */
export function drawIkBackground2D(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  now: number,
  direction: 1 | -1,
  faceUpImplodingInDeck: boolean,
  arenaCenterY?: number
) {
  getIkLogoImage();
  const cx = width * 0.5;
  const cy = arenaCenterY ?? height * 0.43;

  const staticLayer = getOrBuildIkStaticBg(
    width,
    height,
    faceUpImplodingInDeck,
    cy
  );
  if (staticLayer) {
    ctx.drawImage(staticLayer, 0, 0, width, height);
  } else {
    ctx.fillStyle = faceUpImplodingInDeck ? "#1b0938" : "#47080e";
    ctx.fillRect(0, 0, width, height);
  }

  // Subtle ambient drifting embers (normal) or cosmic stardust (Imploding Face-Up alert!)
  ctx.save();
  const moteCount = 10;
  for (let i = 0; i < moteCount; i++) {
    const speed = 0.014 + (i % 4) * 0.004;
    const prog = ((now * speed) / 100 + i * 0.17) % 1;
    const angle = i * 0.628 + now * 0.00025 * direction;
    const mx = faceUpImplodingInDeck
      ? cx + Math.cos(angle) * (Math.min(width, height) * (0.18 + (i % 3) * 0.09))
      : ((i * 157.3 + width * 0.13) % width) + Math.sin(now / 1100 + i) * 14;
    const my = faceUpImplodingInDeck
      ? cy + Math.sin(angle) * (Math.min(width, height) * (0.11 + (i % 3) * 0.05))
      : height * (0.86 - prog * 0.72);
    const alpha = faceUpImplodingInDeck
      ? 0.22 + Math.sin(now / 520 + i) * 0.14
      : Math.sin(prog * Math.PI) * 0.34;
    const r = 1.4 + (i % 3) * 0.75;
    ctx.fillStyle = faceUpImplodingInDeck
      ? i % 2 === 0
        ? `rgba(232, 121, 249, ${alpha})`
        : `rgba(192, 132, 252, ${alpha})`
      : i % 2 === 0
        ? `rgba(254, 240, 138, ${alpha})`
        : `rgba(251, 146, 60, ${alpha})`;
    ctx.beginPath();
    ctx.arc(mx, my, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Rotating Cone of Shame Turn-Direction Compass Ring centered on the Arena
  const ringR = Math.max(54, Math.min(width * 0.27, height * 0.21, 162));
  const rotSpeed = (now / 2800) * direction;

  ctx.save();
  ctx.translate(cx, cy);

  // Soft pulsing aura when Imploding Kitten is face-up in deck
  if (faceUpImplodingInDeck) {
    const pulse = 0.5 + 0.5 * Math.sin(now / 420);
    ctx.strokeStyle = `rgba(232, 121, 249, ${0.14 + pulse * 0.14})`;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, ringR + 5, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.rotate(rotSpeed);

  // Primary dashed direction orbit
  ctx.strokeStyle = faceUpImplodingInDeck
    ? "rgba(216, 180, 254, 0.38)"
    : "rgba(253, 186, 116, 0.30)";
  ctx.lineWidth = 2.4;
  ctx.setLineDash([18, 12]);
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Secondary inner fine counter-accent ring
  ctx.strokeStyle = faceUpImplodingInDeck
    ? "rgba(192, 132, 252, 0.2)"
    : "rgba(254, 240, 138, 0.16)";
  ctx.lineWidth = 1.2;
  ctx.setLineDash([4, 10]);
  ctx.beginPath();
  ctx.arc(0, 0, ringR - 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // 4 Crisp Directional Chevrons along the ring
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.save();
    ctx.rotate(a);
    ctx.translate(0, -ringR);
    ctx.fillStyle = faceUpImplodingInDeck
      ? "rgba(232, 121, 249, 0.72)"
      : "rgba(253, 224, 71, 0.65)";
    ctx.beginPath();
    if (direction === 1) {
      ctx.moveTo(9, 0);
      ctx.lineTo(-4, -5.5);
      ctx.lineTo(-1.5, 0);
      ctx.lineTo(-4, 5.5);
    } else {
      ctx.moveTo(-9, 0);
      ctx.lineTo(4, -5.5);
      ctx.lineTo(1.5, 0);
      ctx.lineTo(4, 5.5);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Draws a detailed 2D Oatmeal-style cartoon illustration inside an Imploding Kittens card face.
 */
function drawCardCenterIllustration(
  ctx: CanvasRenderingContext2D,
  type: IkCardType,
  cx: number,
  cy: number,
  r: number,
  now: number
) {
  const meta = IK_CARD_META[type];
  ctx.save();
  ctx.translate(cx, cy);

  // Cream/warm comic illustration medallion disk
  const diskGrad = ctx.createRadialGradient(-r * 0.2, -r * 0.2, 2, 0, 0, r);
  if (type === "imploding_kitten") {
    diskGrad.addColorStop(0, "#3b0764");
    diskGrad.addColorStop(1, "#090414");
  } else if (type === "exploding_kitten" || type === "catomic_bomb") {
    diskGrad.addColorStop(0, "#7f1d1d");
    diskGrad.addColorStop(1, "#1c0406");
  } else {
    diskGrad.addColorStop(0, "rgba(255, 251, 235, 0.22)");
    diskGrad.addColorStop(1, "rgba(15, 23, 42, 0.72)");
  }
  ctx.fillStyle = diskGrad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = meta.colorHex;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  if (type === "exploding_kitten") {
    // Draw the signature Grey Kitten biting the hand grenade right inside the Exploding Kitten card!
    drawGrenadeKitten2D(ctx, 2, 1, r / 30);
    ctx.restore();
    return;
  }

  if (type === "imploding_kitten") {
    // Swirling violet-black singularity vortex pulling a wide-eyed cat inward!
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.rotate((now / 420) * (i % 2 === 0 ? 1 : -1) + i);
      ctx.strokeStyle = i === 0 ? "#f0abfc" : "#a855f7";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, r * (0.38 + i * 0.2), 0, Math.PI * 1.4);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = "#030008";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
    // Cat eyes inside black hole
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(-r * 0.12, -2, r * 0.1, 0, Math.PI * 2);
    ctx.arc(r * 0.12, -2, r * 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#c084fc";
    ctx.beginPath();
    ctx.arc(-r * 0.12, -2, r * 0.04, 0, Math.PI * 2);
    ctx.arc(r * 0.12, -2, r * 0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (type === "catomic_bomb") {
    // Nuclear mushroom cloud with pointy cat ears & glowing eyes!
    ctx.fillStyle = "#f97316";
    ctx.beginPath();
    ctx.arc(0, -r * 0.2, r * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-r * 0.18, -r * 0.1, r * 0.36, r * 0.55);
    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.arc(-r * 0.16, -r * 0.22, r * 0.09, 0, Math.PI * 2);
    ctx.arc(r * 0.16, -r * 0.22, r * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Draw derpy cartoon cat ears silhouette behind the card's signature emoji emblem
  ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
  ctx.beginPath();
  ctx.arc(0, 2, r * 0.52, 0, Math.PI * 2);
  ctx.moveTo(-r * 0.45, -r * 0.1);
  ctx.lineTo(-r * 0.52, -r * 0.68);
  ctx.lineTo(-r * 0.1, -r * 0.42);
  ctx.moveTo(r * 0.45, -r * 0.1);
  ctx.lineTo(r * 0.52, -r * 0.68);
  ctx.lineTo(r * 0.1, -r * 0.42);
  ctx.fill();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `${Math.round(r * 1.12)}px sans-serif`;
  ctx.fillText(meta.emoji, 0, 2);

  ctx.restore();
}

/**
 * Draws a 2D Imploding Kittens card:
 * - Card Back (`card === null`) features the authentic crimson Exploding Kittens logo + Grenade-Biting Kitten!
 * - Face-up cards feature bold comic borders, corner type badges, and custom 2D cartoon cat illustrations.
 */
export function drawIkCard2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  card: IkCard | null,
  options?: {
    selected?: boolean;
    hovered?: boolean;
    blinded?: boolean;
    blindIndex?: number;
    now?: number;
  }
) {
  const fonts = getCanvasFontFamilies();
  const r = Math.max(7, Math.round(w * 0.1));
  const now = options?.now ?? 0;

  ctx.save();

  // Drop shadow
  ctx.fillStyle = options?.selected
    ? "rgba(250, 204, 21, 0.45)"
    : "rgba(0, 0, 0, 0.5)";
  drawRoundedRect(ctx, x + 2, y + 3, w, h, r);
  ctx.fill();

  if (!card || options?.blinded) {
    const isBlind = Boolean(options?.blinded);
    const atlasImg = getIkCardAtlasImageForPack(IK_CARD_BACK_SLOT.pack);
    const cx = x + w * 0.5;

    if (atlasImg) {
      drawRoundedRect(ctx, x, y, w, h, r);
      ctx.save();
      ctx.clip();
      const prevSmooth = ctx.imageSmoothingEnabled;
      const prevQuality = ctx.imageSmoothingQuality;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(
        atlasImg,
        IK_CARD_BACK_SLOT.sx,
        IK_CARD_BACK_SLOT.sy,
        IK_CARD_BACK_SLOT.sw,
        IK_CARD_BACK_SLOT.sh,
        x,
        y,
        w,
        h
      );
      ctx.imageSmoothingEnabled = prevSmooth;
      ctx.imageSmoothingQuality = prevQuality;
      if (isBlind) {
        ctx.fillStyle = "rgba(190, 18, 60, 0.25)";
        ctx.fillRect(x, y, w, h);
      }
      ctx.restore();

      drawRoundedRect(ctx, x, y, w, h, r);
      ctx.strokeStyle = options?.selected
        ? "#fde047"
        : isBlind
          ? "#fb7185"
          : options?.hovered
            ? "#fde047"
            : "#fca5a5";
      ctx.lineWidth = options?.selected ? 2.8 : options?.hovered ? 2.2 : 1.4;
      ctx.stroke();
    } else {
      const bg = ctx.createRadialGradient(
        x + w * 0.5,
        y + h * 0.48,
        4,
        x + w * 0.5,
        y + h * 0.5,
        Math.max(w, h) * 0.72
      );
      if (isBlind) {
        bg.addColorStop(0, "#be123c");
        bg.addColorStop(1, "#4c0519");
      } else {
        bg.addColorStop(0, "#b91c1c");
        bg.addColorStop(0.6, "#7f1d1d");
        bg.addColorStop(1, "#3b0508");
      }

      drawRoundedRect(ctx, x, y, w, h, r);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = options?.selected
        ? "#fde047"
        : isBlind
          ? "#fb7185"
          : "#f97316";
      ctx.lineWidth = options?.selected ? 2.6 : 1.6;
      ctx.stroke();

      // Inner crimson frame
      drawRoundedRect(ctx, x + 4, y + 4, w - 8, h - 8, Math.max(4, r - 2));
      ctx.strokeStyle = "rgba(253, 186, 116, 0.28)";
      ctx.lineWidth = 1;
      ctx.stroke();

      if (w >= 48) {
        drawExplodingKittensTitle2D(ctx, cx, y + h * 0.3, w / 215);
        drawGrenadeKitten2D(ctx, cx + 2, y + h * 0.68, w / 108);
      } else {
        drawGrenadeKitten2D(ctx, cx, y + h * 0.52, w / 68);
      }
    }

    if (isBlind) {
      drawRoundedRect(ctx, x + 4, y + h - 18, w - 8, 14, 4);
      ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
      ctx.fill();
      ctx.fillStyle = "#fda4af";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `900 8.5px ${fonts.sans}`;
      ctx.fillText(
        `MÙ #${(options?.blindIndex ?? 0) + 1}`,
        cx,
        y + h - 11
      );
    }

    ctx.restore();
    return;
  }

  const meta = IK_CARD_META[card.type];
  const isFaceUpImploding =
    card.type === "imploding_kitten" && Boolean(card.faceUp);

  // Crisp 2D Cel-Shaded full-card rendering from per-pack Sprite Atlases!
  if (card.type in IK_CARD_ATLAS_SLOTS) {
    const slot = getIkCardAtlasSlot(card.type, card.id);
    const atlasImg = getIkCardAtlasImageForPack(slot.pack);
    if (atlasImg) {
      drawRoundedRect(ctx, x, y, w, h, r);
      ctx.save();
      ctx.clip();
      const prevSmooth = ctx.imageSmoothingEnabled;
      const prevQuality = ctx.imageSmoothingQuality;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(
        atlasImg,
        slot.sx,
        slot.sy,
        slot.sw,
        slot.sh,
        x,
        y,
        w,
        h
      );
      ctx.imageSmoothingEnabled = prevSmooth;
      ctx.imageSmoothingQuality = prevQuality;
      ctx.restore();

      drawRoundedRect(ctx, x, y, w, h, r);
      ctx.strokeStyle = options?.selected
        ? "#fde047"
        : options?.hovered
          ? meta.colorHex
          : "#cbd5e1";
      ctx.lineWidth = options?.selected ? 3 : options?.hovered ? 2.2 : 1.4;
      ctx.stroke();

      if (card.marked) {
        drawRoundedRect(ctx, x + 5, y + 24, w - 10, 14, 4);
        ctx.fillStyle = "rgba(234, 179, 8, 0.94)";
        ctx.fill();
        ctx.fillStyle = "#090d16";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = `900 8px ${fonts.sans}`;
        ctx.fillText("ĐÃ BỊ LỘ", x + w * 0.5, y + 31);
      }

      if (options?.selected) {
        drawRoundedRect(ctx, x + 5, y + h - 18, w - 10, 14, 4);
        ctx.fillStyle = "#fde047";
        ctx.fill();
        ctx.fillStyle = "#090d16";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = `900 8.5px ${fonts.sans}`;
        ctx.fillText("✓ ĐÃ CHỌN", x + w * 0.5, y + h - 11);
      }

      ctx.restore();
      return;
    }
  }

  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, meta.secondaryHex);
  grad.addColorStop(1, "#090d16");

  drawRoundedRect(ctx, x, y, w, h, r);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.strokeStyle = options?.selected
    ? "#fde047"
    : isFaceUpImploding
      ? "#ffffff"
      : options?.hovered
        ? "#f8fafc"
        : meta.colorHex;
  ctx.lineWidth =
    options?.selected || isFaceUpImploding
      ? 3
      : options?.hovered
        ? 2.2
        : 1.5;
  ctx.stroke();

  // Top Corner Header Ribbon
  drawRoundedRect(
    ctx,
    x + 4,
    y + 4,
    w - 8,
    Math.round(h * 0.2),
    Math.max(4, r - 2)
  );
  ctx.fillStyle = isFaceUpImploding
    ? "#f8fafc"
    : "rgba(15, 23, 42, 0.82)";
  ctx.fill();

  ctx.fillStyle = isFaceUpImploding ? "#581c87" : meta.colorHex;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `900 ${Math.max(8.5, Math.round(w * 0.135))}px ${fonts.sans}`;
  ctx.fillText(
    isFaceUpImploding ? "ĐÃ LẬT NGỬA!" : meta.shortVi.toUpperCase(),
    x + w * 0.5,
    y + h * 0.14,
    w - 12
  );

  // Center 2D Cartoon Cat Illustration
  drawCardCenterIllustration(
    ctx,
    card.type,
    x + w * 0.5,
    y + h * 0.5,
    Math.min(w, h) * 0.26,
    now
  );

  // Bottom Rule Summary Strip
  drawRoundedRect(
    ctx,
    x + 4,
    y + h * 0.76,
    w - 8,
    h * 0.2,
    Math.max(3, r - 3)
  );
  ctx.fillStyle = "rgba(9, 13, 22, 0.84)";
  ctx.fill();

  ctx.fillStyle = "#e2e8f0";
  ctx.font = `700 ${Math.max(7.5, Math.round(w * 0.11))}px ${fonts.sans}`;
  ctx.fillText(meta.subtitleVi, x + w * 0.5, y + h * 0.86, w - 12);

  if (card.marked) {
    drawRoundedRect(ctx, x + 5, y + 24, w - 10, 14, 4);
    ctx.fillStyle = "rgba(234, 179, 8, 0.94)";
    ctx.fill();
    ctx.fillStyle = "#090d16";
    ctx.font = `900 8px ${fonts.sans}`;
    ctx.fillText("ĐÃ BỊ LỘ", x + w * 0.5, y + 31);
  }

  if (options?.selected) {
    drawRoundedRect(ctx, x + 5, y + h - 18, w - 10, 14, 4);
    ctx.fillStyle = "#fde047";
    ctx.fill();
    ctx.fillStyle = "#090d16";
    ctx.font = `900 8.5px ${fonts.sans}`;
    ctx.fillText("✓ ĐÃ CHỌN", x + w * 0.5, y + h - 11);
  }

  ctx.restore();
}

export interface IkCatPlayerDrawOptions {
  seatNo: number;
  avatarSeed?: string;
  handCount: number;
  markedColors?: string[];
  alive: boolean;
  eliminatedBy?: "exploding" | "imploding" | "barking" | "devilcat" | null;
  isActing: boolean;
  isNext: boolean;
  isTarget: boolean;
  isBlind: boolean;
  hasGodcat?: boolean;
  hasTower?: boolean;
  barkingFaceUp?: boolean;
  now: number;
}

interface IkCatPalette {
  fur: string;
  furShade: string;
  belly: string;
  earInner: string;
  stripe: string;
  pattern: "tabby" | "tuxedo" | "calico" | "siamese" | "solid" | "cow";
}

const IK_CAT_PALETTES: readonly IkCatPalette[] = [
  {
    // Orange Tabby
    fur: "#f59e0b",
    furShade: "#d97706",
    belly: "#fef3c7",
    earInner: "#fda4af",
    stripe: "#b45309",
    pattern: "tabby",
  },
  {
    // Tuxedo Black
    fur: "#334155",
    furShade: "#1e293b",
    belly: "#f8fafc",
    earInner: "#f9a8d4",
    stripe: "#0f172a",
    pattern: "tuxedo",
  },
  {
    // Calico Cream
    fur: "#fef3c7",
    furShade: "#fde68a",
    belly: "#ffffff",
    earInner: "#fda4af",
    stripe: "#ea580c",
    pattern: "calico",
  },
  {
    // Russian Blue
    fur: "#64748b",
    furShade: "#475569",
    belly: "#cbd5e1",
    earInner: "#f472b6",
    stripe: "#334155",
    pattern: "solid",
  },
  {
    // Siamese Seal Point
    fur: "#f5e6c8",
    furShade: "#e7d3ad",
    belly: "#fffbeb",
    earInner: "#fda4af",
    stripe: "#573b26",
    pattern: "siamese",
  },
  {
    // Peach Cream
    fur: "#fb7185",
    furShade: "#e11d48",
    belly: "#ffe4e6",
    earInner: "#fecdd3",
    stripe: "#be123c",
    pattern: "tabby",
  },
  {
    // Cow Cat
    fur: "#f1f5f9",
    furShade: "#cbd5e1",
    belly: "#ffffff",
    earInner: "#fda4af",
    stripe: "#1e293b",
    pattern: "cow",
  },
  {
    // Cocoa Tabby
    fur: "#a16207",
    furShade: "#854d0e",
    belly: "#fef08a",
    earInner: "#fda4af",
    stripe: "#713f12",
    pattern: "tabby",
  },
];

function getCatSpriteHash(seatNo: number, avatarSeed?: string): number {
  let hash = Math.abs(seatNo) * 31;
  if (avatarSeed) {
    for (let i = 0; i < avatarSeed.length; i++) {
      hash = (hash * 33 + avatarSeed.charCodeAt(i)) >>> 0;
    }
  }
  return hash;
}

function getCatPalette(seatNo: number, avatarSeed?: string): IkCatPalette {
  return IK_CAT_PALETTES[
    getCatSpriteHash(seatNo, avatarSeed) % IK_CAT_PALETTES.length
  ];
}

function drawIkCatStatusOverlays2D(
  ctx: CanvasRenderingContext2D,
  opts: IkCatPlayerDrawOptions
) {
  const { now, alive, isTarget, isBlind } = opts;

  if (isBlind && alive) {
    drawRoundedRect(ctx, -11, -11.5, 22, 6, 2.5);
    ctx.fillStyle = "#fef3c7";
    ctx.fill();
    ctx.strokeStyle = "#090d16";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#090d16";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 5.5px sans-serif";
    ctx.fillText("?", 0, -8.3);
  }

  if (alive && isTarget) {
    const dropBob = Math.sin(now / 180) * 1.2;
    ctx.fillStyle = "#38bdf8";
    ctx.strokeStyle = "#090d16";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(13.5, -13 + dropBob);
    ctx.quadraticCurveTo(16.5, -8 + dropBob, 13.5, -6.5 + dropBob);
    ctx.quadraticCurveTo(10.5, -8 + dropBob, 13.5, -13 + dropBob);
    ctx.fill();
    ctx.stroke();
  }

  if (opts.hasGodcat && alive) {
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, -21.5, 8.8, 2.4, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (opts.hasTower && alive) {
    ctx.fillStyle = "#facc15";
    ctx.strokeStyle = "#090d16";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-5, -17.5);
    ctx.lineTo(-6, -23.5);
    ctx.lineTo(-2, -20);
    ctx.lineTo(0, -24.5);
    ctx.lineTo(2, -20);
    ctx.lineTo(6, -23.5);
    ctx.lineTo(5, -17.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  if (opts.barkingFaceUp && alive) {
    ctx.fillStyle = "#f97316";
    ctx.strokeStyle = "#090d16";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(-16, -13.5, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 6px sans-serif";
    ctx.fillText("!", -16, -13.3);
  }

  if (!alive) {
    if (opts.eliminatedBy === "devilcat") {
      ctx.fillStyle = "#ef4444";
      ctx.strokeStyle = "#090d16";
      ctx.lineWidth = 1.2;
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(sx * 4, -15.5);
        ctx.lineTo(sx * 7.5, -22);
        ctx.lineTo(sx * 1.5, -16.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (opts.eliminatedBy === "exploding") {
      ctx.fillStyle = "rgba(148, 163, 184, 0.78)";
      ctx.beginPath();
      ctx.arc(-4, -19, 3.2, 0, Math.PI * 2);
      ctx.arc(2, -21, 4, 0, Math.PI * 2);
      ctx.arc(6, -18, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    // Crisp crimson X badge across dead sprite
    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 2.8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-7, -7);
    ctx.lineTo(7, 7);
    ctx.moveTo(7, -7);
    ctx.lineTo(-7, 7);
    ctx.stroke();
  }

  if (alive && opts.markedColors && opts.markedColors.length > 0) {
    const shown = opts.markedColors.slice(0, 4);
    const totalW = shown.length * 6;
    shown.forEach((hex, idx) => {
      const mx = -totalW * 0.5 + idx * 6 + 3;
      ctx.fillStyle = hex;
      ctx.strokeStyle = "#090d16";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(mx, 14, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  }
}

/**
 * Draws an expressive Oatmeal / Exploding Kittens-style sitting cat playing cards.
 * Uses the sharp 2D illustrated WebP sprite atlas when decoded, falling back to procedural vector art.
 */
export function drawIkCatPlayer2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  opts: IkCatPlayerDrawOptions
) {
  const { now, alive, isActing, isNext, isTarget } = opts;
  const spriteAtlas = getIkPlayerCatsAtlasImage();

  if (spriteAtlas) {
    const spriteIdx =
      getCatSpriteHash(opts.seatNo, opts.avatarSeed) % IK_PLAYER_CATS_COUNT;
    const col = spriteIdx % IK_PLAYER_CATS_COLS;
    const row = Math.floor(spriteIdx / IK_PLAYER_CATS_COLS);

    const bobY = !alive
      ? 0
      : isActing
        ? Math.sin(now / 190 + opts.seatNo) * 1.6
        : isNext
          ? Math.sin(now / 320 + opts.seatNo) * 0.8
          : Math.sin(now / 740 + opts.seatNo * 1.3) * 0.35;
    const shiverX =
      alive && isTarget ? Math.sin(now / 45 + opts.seatNo) * 0.85 : 0;
    const tilt = !alive
      ? 0
      : isActing
        ? Math.sin(now / 250 + opts.seatNo) * 0.045
        : 0;
    const breath = !alive
      ? 1
      : isActing
        ? 1 + Math.sin(now / 210 + opts.seatNo) * 0.032
        : 1;

    ctx.save();
    ctx.translate(cx + shiverX, cy + bobY);
    ctx.scale(scale * breath, scale * (2 - breath));
    ctx.rotate(tilt);

    if (!alive) {
      ctx.globalAlpha = 0.5;
    }

    const prevSmooth = ctx.imageSmoothingEnabled;
    const prevQuality = ctx.imageSmoothingQuality;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    const spriteSize = 46;
    ctx.drawImage(
      spriteAtlas,
      col * IK_PLAYER_CATS_TILE,
      row * IK_PLAYER_CATS_TILE,
      IK_PLAYER_CATS_TILE,
      IK_PLAYER_CATS_TILE,
      -spriteSize * 0.5,
      -spriteSize * 0.5 + 1,
      spriteSize,
      spriteSize
    );

    ctx.imageSmoothingEnabled = prevSmooth;
    ctx.imageSmoothingQuality = prevQuality;

    if (!alive) {
      ctx.globalAlpha = 0.9;
    }
    drawIkCatStatusOverlays2D(ctx, opts);
    ctx.restore();
    return;
  }

  const pal = getCatPalette(opts.seatNo, opts.avatarSeed);
  const { isBlind } = opts;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  if (!alive) {
    ctx.globalAlpha = 0.65;
  }

  const headBob = !alive
    ? 0
    : isActing
      ? Math.sin(now / 220 + opts.seatNo) * 1.4
      : isNext
        ? Math.sin(now / 360 + opts.seatNo) * 0.7
        : Math.sin(now / 700 + opts.seatNo * 1.3) * 0.35;

  const tailWag = !alive
    ? -0.25
    : isActing
      ? Math.sin(now / 150 + opts.seatNo) * 0.42
      : isNext
        ? Math.sin(now / 240 + opts.seatNo) * 0.25
        : Math.sin(now / 620 + opts.seatNo) * 0.12;

  // 1. Swishing Tail on the right side
  ctx.save();
  ctx.translate(10, 9);
  ctx.rotate(tailWag);
  ctx.lineCap = "round";
  ctx.strokeStyle = "#090d16";
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(10, -1, 12, -13, 8, -18);
  ctx.stroke();
  ctx.strokeStyle = pal.pattern === "siamese" ? pal.stripe : pal.furShade;
  ctx.lineWidth = 3.6;
  ctx.stroke();
  ctx.restore();

  // 2. Seated Cat Torso
  ctx.fillStyle = pal.fur;
  ctx.strokeStyle = "#090d16";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(0, 6.5, 13.5, 11.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Soft Chest / Belly Patch
  ctx.fillStyle = pal.belly;
  ctx.beginPath();
  ctx.ellipse(0, 7.5, 8.2, 8.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // 3. Cat Head + Pointy Ears
  ctx.save();
  ctx.translate(0, -6.5 + headBob);

  const earTilt = isTarget ? 0.16 : isActing || isNext ? -0.04 : 0;

  // Left Ear
  ctx.save();
  ctx.rotate(-earTilt);
  ctx.fillStyle = pal.pattern === "siamese" || pal.pattern === "cow" ? pal.stripe : pal.fur;
  ctx.strokeStyle = "#090d16";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-11, -3);
  ctx.lineTo(-14, -15.5);
  ctx.lineTo(-3.5, -10.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = pal.earInner;
  ctx.beginPath();
  ctx.moveTo(-10, -5);
  ctx.lineTo(-12.2, -12.6);
  ctx.lineTo(-5.5, -9.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Right Ear
  ctx.save();
  ctx.rotate(earTilt);
  ctx.fillStyle =
    pal.pattern === "siamese" || pal.pattern === "calico" ? pal.stripe : pal.fur;
  ctx.strokeStyle = "#090d16";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(11, -3);
  ctx.lineTo(14, -15.5);
  ctx.lineTo(3.5, -10.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = pal.earInner;
  ctx.beginPath();
  ctx.moveTo(10, -5);
  ctx.lineTo(12.2, -12.6);
  ctx.lineTo(5.5, -9.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Main Head Circle/Oval
  ctx.fillStyle = pal.fur;
  ctx.strokeStyle = "#090d16";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 13.5, 11.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Pattern Markings on Head
  if (pal.pattern === "tabby") {
    ctx.strokeStyle = pal.stripe;
    ctx.lineWidth = 1.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-3.5, -9);
    ctx.lineTo(-2.5, -5.5);
    ctx.moveTo(0, -9.5);
    ctx.lineTo(0, -5.2);
    ctx.moveTo(3.5, -9);
    ctx.lineTo(2.5, -5.5);
    ctx.stroke();
  } else if (pal.pattern === "tuxedo") {
    ctx.fillStyle = pal.belly;
    ctx.beginPath();
    ctx.ellipse(0, 4.5, 8.5, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (pal.pattern === "calico") {
    ctx.fillStyle = pal.stripe;
    ctx.beginPath();
    ctx.arc(-7.5, -4, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#334155";
    ctx.beginPath();
    ctx.arc(8, -3, 3.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (pal.pattern === "siamese") {
    ctx.fillStyle = pal.stripe;
    ctx.beginPath();
    ctx.ellipse(0, 1.5, 8.8, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (pal.pattern === "cow") {
    ctx.fillStyle = pal.stripe;
    ctx.beginPath();
    ctx.arc(7, -4.5, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Facial Expressions
  const isBlinking = alive && !isTarget && (now + opts.seatNo * 1370) % 3800 < 120;

  if (!alive) {
    // Dizzy X eyes
    ctx.strokeStyle = "#090d16";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    for (const ex of [-5, 5]) {
      ctx.beginPath();
      ctx.moveTo(ex - 2.4, -3.4);
      ctx.lineTo(ex + 2.4, 1.2);
      ctx.moveTo(ex + 2.4, -3.4);
      ctx.lineTo(ex - 2.4, 1.2);
      ctx.stroke();
    }
    // Wavy dizzy mouth
    ctx.beginPath();
    ctx.moveTo(-3.5, 5);
    ctx.quadraticCurveTo(0, 3.2, 3.5, 5);
    ctx.stroke();
  } else if (isBlind) {
    // Blindfold / Paper-bag band across eyes
    drawRoundedRect(ctx, -11.5, -4.8, 23, 6.5, 2.5);
    ctx.fillStyle = "#fef3c7";
    ctx.fill();
    ctx.strokeStyle = "#090d16";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = "#090d16";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 5.5px sans-serif";
    ctx.fillText("?", 0, -1.4);
  } else if (isBlinking) {
    ctx.strokeStyle = "#090d16";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    for (const ex of [-5, 5]) {
      ctx.beginPath();
      ctx.moveTo(ex - 2.5, -1);
      ctx.quadraticCurveTo(ex, -2.8, ex + 2.5, -1);
      ctx.stroke();
    }
  } else {
    // Crisp Oatmeal Cartoon White Sclera + Black Pupils
    const eyeR = isTarget || isNext ? 3.9 : 3.4;
    for (const ex of [-5, 5]) {
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#090d16";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(ex, -1.2, eyeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#090d16";
      ctx.beginPath();
      ctx.arc(ex + (isActing ? 0.5 : 0), -1.1, isTarget ? 1.3 : 1.75, 0, Math.PI * 2);
      ctx.fill();

      // Catchlight sparkle
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(ex - 0.7, -2.0, 0.75, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Cute Nose & ":3" Whisker Mouth
  ctx.fillStyle = pal.pattern === "tuxedo" ? "#f472b6" : "#fb7185";
  ctx.beginPath();
  ctx.moveTo(-2, 2.2);
  ctx.lineTo(2, 2.2);
  ctx.lineTo(0, 4.2);
  ctx.closePath();
  ctx.fill();

  if (alive) {
    ctx.strokeStyle = "#090d16";
    ctx.lineWidth = 1.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(-1.8, 4.7, 1.8, 0, Math.PI * 0.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(1.8, 4.7, 1.8, Math.PI * 0.1, Math.PI);
    ctx.stroke();
  }

  // Tiny Whiskers
  ctx.strokeStyle = "rgba(15, 23, 42, 0.55)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-10.5, 1.5);
  ctx.lineTo(-16, 0.2);
  ctx.moveTo(-10.5, 3.8);
  ctx.lineTo(-15.5, 4.6);
  ctx.moveTo(10.5, 1.5);
  ctx.lineTo(16, 0.2);
  ctx.moveTo(10.5, 3.8);
  ctx.lineTo(15.5, 4.6);
  ctx.stroke();

  // Sweat drop if Targeted
  if (alive && isTarget) {
    const dropBob = Math.sin(now / 180) * 1.2;
    ctx.fillStyle = "#38bdf8";
    ctx.strokeStyle = "#090d16";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(13, -7 + dropBob);
    ctx.quadraticCurveTo(16.2, -2 + dropBob, 13, -0.5 + dropBob);
    ctx.quadraticCurveTo(9.8, -2 + dropBob, 13, -7 + dropBob);
    ctx.fill();
    ctx.stroke();
  }

  // Status Accessories (Godcat halo / Tower crown / Devil horns / Bark bubble)
  if (opts.hasGodcat && alive) {
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, -17.5, 8.5, 2.4, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (opts.hasTower && alive) {
    ctx.fillStyle = "#facc15";
    ctx.strokeStyle = "#090d16";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-5, -10.5);
    ctx.lineTo(-6, -16.5);
    ctx.lineTo(-2, -13);
    ctx.lineTo(0, -17.5);
    ctx.lineTo(2, -13);
    ctx.lineTo(6, -16.5);
    ctx.lineTo(5, -10.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  if (!alive && opts.eliminatedBy === "devilcat") {
    ctx.fillStyle = "#ef4444";
    ctx.strokeStyle = "#090d16";
    ctx.lineWidth = 1.2;
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(sx * 4, -10.5);
      ctx.lineTo(sx * 7.5, -17);
      ctx.lineTo(sx * 1.5, -11.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (!alive && opts.eliminatedBy === "exploding") {
    // Little smoke puff
    ctx.fillStyle = "rgba(148, 163, 184, 0.7)";
    ctx.beginPath();
    ctx.arc(-4, -16, 3.2, 0, Math.PI * 2);
    ctx.arc(2, -18, 4, 0, Math.PI * 2);
    ctx.arc(6, -15, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  if (opts.barkingFaceUp && alive) {
    ctx.fillStyle = "#f97316";
    ctx.strokeStyle = "#090d16";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(-15.5, -11.5, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 6px sans-serif";
    ctx.fillText("!", -15.5, -11.3);
  }

  ctx.restore(); // end head

  // 4. Subtle Card-Table Rim right beneath the cat
  ctx.strokeStyle = "rgba(250, 204, 21, 0.25)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 28, 22, Math.PI * 1.22, Math.PI * 1.78);
  ctx.stroke();

  // 5. Fanned Mini Playing Cards Held by the Sitting Cat
  const fanCount = alive ? Math.min(5, Math.max(0, opts.handCount)) : 0;
  if (fanCount > 0) {
    const cardW = 8.4;
    const cardH = 12.2;
    const spread = fanCount === 1 ? 0 : Math.min(0.68, (fanCount - 1) * 0.2);
    for (let i = 0; i < fanCount; i++) {
      const frac = fanCount === 1 ? 0 : i / (fanCount - 1) - 0.5;
      const wiggle = isActing ? Math.sin(now / 210 + i * 0.7) * 0.06 : 0;
      const angle = frac * spread + wiggle;
      const px = frac * (fanCount * 4.2);
      const py = 12.5 + Math.abs(frac) * 2.4;
      const markedColor = opts.markedColors?.[i];

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(angle);

      drawRoundedRect(ctx, -cardW * 0.5, -cardH * 0.5, cardW, cardH, 1.8);
      ctx.fillStyle = markedColor ?? "#dc2626";
      ctx.fill();
      ctx.strokeStyle = "#090d16";
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // Inner card back trim
      drawRoundedRect(
        ctx,
        -cardW * 0.5 + 1.5,
        -cardH * 0.5 + 1.5,
        cardW - 3,
        cardH - 3,
        1
      );
      ctx.strokeStyle = markedColor ? "#fef08a" : "rgba(254, 240, 138, 0.75)";
      ctx.lineWidth = 0.8;
      ctx.stroke();

      ctx.restore();
    }
  }

  // 6. Two Cute Paws Gripping the Cards (or Resting on Table Rim)
  for (const side of [-1, 1]) {
    ctx.fillStyle = pal.pattern === "tuxedo" ? pal.belly : pal.fur;
    ctx.strokeStyle = "#090d16";
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.ellipse(side * 8.5, 13.8, 3.8, 2.7, side * -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

