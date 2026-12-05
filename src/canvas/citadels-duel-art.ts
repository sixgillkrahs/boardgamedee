import { getCdDistrict, type CdFaction } from "@/cartridges/citadels-duel";

export const CD_SPRITES = {
  councilBoard: "/sprites/citadels-duel-council-board.webp",
  councilTokens: "/sprites/citadels-duel-council-tokens.png",
  kingsGuard: "/sprites/citadels-duel-kings-guard.png",
  gold: "/sprites/citadels-duel-gold.png",
  charactersVi: "/sprites/citadels-duel-characters-vi.webp",
  districtsVi: "/sprites/citadels-duel-districts-vi.webp",
  smallChars: "/sprites/citadels-duel-small-chars.webp",
  cover: "/covers/citadels-duel-cover.webp",
} as const;

const imgCache = new Map<string, HTMLImageElement>();

export function getCdImage(url: string): HTMLImageElement | null {
  if (typeof window === "undefined") return null;
  const existing = imgCache.get(url);
  if (existing) {
    return existing.complete && existing.naturalWidth > 0 ? existing : null;
  }
  const img = new Image();
  img.src = url;
  imgCache.set(url, img);
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function drawCdRoundedRect(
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

export function drawCdOctagonPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  chamferFrac = 0.22
): void {
  const c = size * chamferFrac;
  ctx.beginPath();
  ctx.moveTo(x + c, y);
  ctx.lineTo(x + size - c, y);
  ctx.lineTo(x + size, y + c);
  ctx.lineTo(x + size, y + size - c);
  ctx.lineTo(x + size - c, y + size);
  ctx.lineTo(x + c, y + size);
  ctx.lineTo(x, y + size - c);
  ctx.lineTo(x, y + c);
  ctx.closePath();
}

/** Exact normalized centers for the 9 carved-rose seats on councilBoard.png (750x1168) */
export const CD_COUNCIL_SEAT_COORDS: ReadonlyArray<{ x: number; y: number }> = [
  { x: 0.755, y: 0.268 }, // 0: top-right (Black)
  { x: 0.552, y: 0.232 }, // 1: top-center (Black)
  { x: 0.348, y: 0.265 }, // 2: top-left (Black)
  { x: 0.195, y: 0.365 }, // 3: upper-left (Black)
  { x: 0.145, y: 0.498 }, // 4: middle-left (Neutral tie-breaker)
  { x: 0.195, y: 0.634 }, // 5: lower-left (White)
  { x: 0.348, y: 0.731 }, // 6: bottom-left (White)
  { x: 0.552, y: 0.764 }, // 7: bottom-center (White)
  { x: 0.755, y: 0.728 }, // 8: bottom-right (White)
];

export function drawCdCouncilToken(
  ctx: CanvasRenderingContext2D,
  faction: CdFaction,
  cx: number,
  cy: number,
  diameter: number
): void {
  const sheet = getCdImage(CD_SPRITES.councilTokens);
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;
  if (sheet) {
    const sx = faction === "white" ? 0 : sheet.naturalWidth / 2;
    ctx.drawImage(
      sheet,
      sx,
      0,
      sheet.naturalWidth / 2,
      sheet.naturalHeight,
      cx - diameter / 2,
      cy - diameter / 2,
      diameter,
      diameter
    );
  } else {
    ctx.beginPath();
    ctx.arc(cx, cy, diameter / 2, 0, Math.PI * 2);
    ctx.fillStyle = faction === "white" ? "#f8fafc" : "#18181b";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = faction === "white" ? "#cbd5e1" : "#52525b";
    ctx.stroke();
  }
  ctx.restore();
}

export function drawCdKingsGuard(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  pulse = 0
): void {
  const img = getCdImage(CD_SPRITES.kingsGuard);
  ctx.save();
  // Warm golden royal aura beneath miniature
  const aura = ctx.createRadialGradient(cx, cy, size * 0.1, cx, cy, size * 0.68);
  aura.addColorStop(0, `rgba(250, 204, 21, ${0.45 + pulse * 0.2})`);
  aura.addColorStop(1, "rgba(250, 204, 21, 0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.68, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowColor = "rgba(0, 0, 0, 0.68)";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  if (img) {
    ctx.drawImage(img, cx - size / 2, cy - size / 2, size, size);
  } else {
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = "#eab308";
    ctx.fill();
    ctx.strokeStyle = "#fef08a";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawCdDistrictTile(
  ctx: CanvasRenderingContext2D,
  districtId: string,
  owner: CdFaction,
  x: number,
  y: number,
  size: number
): void {
  const def = getCdDistrict(districtId);
  const sheet = getCdImage(CD_SPRITES.districtsVi);
  if (!def) return;

  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
  ctx.shadowBlur = 7;
  ctx.shadowOffsetY = 3;

  if (sheet) {
    const cellW = sheet.naturalWidth / 8;
    const cellH = sheet.naturalHeight / 8;
    const srcRow = def.row + (owner === "black" ? 4 : 0);
    ctx.drawImage(
      sheet,
      def.col * cellW,
      srcRow * cellH,
      cellW,
      cellH,
      x,
      y,
      size,
      size
    );
  } else {
    drawCdOctagonPath(ctx, x, y, size);
    ctx.fillStyle = owner === "white" ? "#e2e8f0" : "#1e293b";
    ctx.fill();
    ctx.strokeStyle = "#eab308";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawCdGoldBadge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  coinSize: number,
  count: number
): void {
  if (count <= 0) return;
  const img = getCdImage(CD_SPRITES.gold);
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.7)";
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 2;

  const stackShown = Math.min(count, 3);
  for (let i = 0; i < stackShown; i++) {
    const ox = cx - coinSize / 2 + i * 2.5;
    const oy = cy - coinSize / 2 - i * 2.5;
    if (img) {
      ctx.drawImage(img, ox, oy, coinSize, coinSize);
    } else {
      ctx.beginPath();
      ctx.arc(ox + coinSize / 2, oy + coinSize / 2, coinSize / 2, 0, Math.PI * 2);
      ctx.fillStyle = "#facc15";
      ctx.fill();
    }
  }

  // Crisp gold count badge on top
  ctx.shadowColor = "transparent";
  const badgeR = Math.max(8, coinSize * 0.42);
  const bx = cx + coinSize * 0.34;
  const by = cy - coinSize * 0.3;
  ctx.beginPath();
  ctx.arc(bx, by, badgeR, 0, Math.PI * 2);
  ctx.fillStyle = "#0f172a";
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = "#fde047";
  ctx.stroke();

  ctx.fillStyle = "#fef08a";
  ctx.font = `900 ${Math.max(9, Math.round(badgeR * 1.25))}px ui-monospace, monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`+${count}`, bx, by + 0.5);
  ctx.restore();
}
