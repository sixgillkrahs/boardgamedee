import { drawRoundedRect } from "@/canvas/engine";
import {
  PHUC_DUNG_SPRITE_MANIFEST,
  type AuxSlotPosition,
  type AuxWorkshopId,
  type GateId,
  type WorkshopId,
} from "@/cartridges/phuc-dung";

const imgCache = new Map<string, HTMLImageElement>();

function getImage(src: string): HTMLImageElement | null {
  if (typeof window === "undefined") return null;
  let img = imgCache.get(src);
  if (!img) {
    img = new Image();
    img.src = src;
    imgCache.set(src, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function getPhucDungImages() {
  return {
    cover: getImage(PHUC_DUNG_SPRITE_MANIFEST.cover),
    boardAdmin: getImage(PHUC_DUNG_SPRITE_MANIFEST.boardAdmin),
    boardMain: getImage(PHUC_DUNG_SPRITE_MANIFEST.boardMain),
    boardAux: {
      B: getImage(PHUC_DUNG_SPRITE_MANIFEST.boardAux.B),
      C: getImage(PHUC_DUNG_SPRITE_MANIFEST.boardAux.C),
      D: getImage(PHUC_DUNG_SPRITE_MANIFEST.boardAux.D),
      E: getImage(PHUC_DUNG_SPRITE_MANIFEST.boardAux.E),
    } satisfies Record<AuxWorkshopId, HTMLImageElement | null>,
    playerMat: getImage(PHUC_DUNG_SPRITE_MANIFEST.playerMat),
    firstPlayer: getImage(PHUC_DUNG_SPRITE_MANIFEST.firstPlayer),
    scorepad: getImage(PHUC_DUNG_SPRITE_MANIFEST.scorepad),
    eventsSheet: getImage(PHUC_DUNG_SPRITE_MANIFEST.eventsSheet.url),
    constructionFront: getImage(PHUC_DUNG_SPRITE_MANIFEST.constructionFront.url),
    constructionBack: getImage(PHUC_DUNG_SPRITE_MANIFEST.constructionBack.url),
    managerFront: getImage(PHUC_DUNG_SPRITE_MANIFEST.managerFront.url),
    managerBack: getImage(PHUC_DUNG_SPRITE_MANIFEST.managerBack),
  };
}

export function drawSpriteGridCell(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  index: number,
  cols: number,
  cellW: number,
  cellH: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number
): boolean {
  if (!img) return false;
  const col = index % cols;
  const row = Math.floor(index / cols);
  ctx.drawImage(
    img,
    col * cellW,
    row * cellH,
    cellW,
    cellH,
    dx,
    dy,
    dw,
    dh
  );
  return true;
}

export function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
): void {
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  if (!iw || !ih) return;
  const scale = Math.max(dw / iw, dh / ih);
  const sw = dw / scale;
  const sh = dh / scale;
  const sx = (iw - sw) / 2;
  const sy = (ih - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

export type PhucDungLayoutMode = "desktop" | "landscape" | "portrait";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PhucDungBoardLayout {
  mode: PhucDungLayoutMode;
  adminRect: Rect;
  workshopUnit: number;
  workshops: Record<AuxSlotPosition | "A", Rect>;
  gates: Record<GateId, { x: number; y: number; r: number }>;
  constructions: Rect[];
  constructionsZone: Rect;
  workshopsZone: Rect;
}

export function computePhucDungLayout(
  width: number,
  height: number
): PhucDungBoardLayout {
  const isLandscape = width > height && height <= 500;
  const isPortrait = !isLandscape && (width < 700 || height > width * 1.05);
  const mode: PhucDungLayoutMode = isLandscape
    ? "landscape"
    : isPortrait
      ? "portrait"
      : "desktop";

  const pad = mode === "landscape" ? 6 : 10;

  let adminRect: Rect;
  let workshopsBox: Rect;
  let constBox: Rect;

  if (mode === "desktop") {
    const adminW = Math.min(250, Math.max(170, width * 0.22));
    const constW = Math.min(310, Math.max(200, width * 0.27));
    adminRect = {
      x: pad,
      y: pad,
      w: adminW,
      h: height - pad * 2,
    };
    constBox = {
      x: width - constW - pad,
      y: pad,
      w: constW,
      h: height - pad * 2,
    };
    workshopsBox = {
      x: adminRect.x + adminRect.w + pad,
      y: pad,
      w: constBox.x - (adminRect.x + adminRect.w) - pad * 2,
      h: height - pad * 2,
    };
  } else if (mode === "landscape") {
    // Compact 3-column layout for 320-430px height
    const adminW = Math.min(145, Math.max(115, width * 0.17));
    const constW = Math.min(220, Math.max(155, width * 0.26));
    adminRect = {
      x: pad,
      y: pad,
      w: adminW,
      h: height - pad * 2,
    };
    constBox = {
      x: width - constW - pad,
      y: pad,
      w: constW,
      h: height - pad * 2,
    };
    workshopsBox = {
      x: adminRect.x + adminRect.w + pad,
      y: pad,
      w: constBox.x - (adminRect.x + adminRect.w) - pad * 2,
      h: height - pad * 2,
    };
  } else {
    // Portrait: top = workshops (56%), middle = 4 construction tiles (28%), bottom = compact admin bar (16%)
    const wsH = Math.round((height - pad * 4) * 0.56);
    const constH = Math.round((height - pad * 4) * 0.27);
    const adminH = Math.max(64, height - pad * 4 - wsH - constH);
    workshopsBox = {
      x: pad,
      y: pad,
      w: width - pad * 2,
      h: wsH,
    };
    constBox = {
      x: pad,
      y: workshopsBox.y + workshopsBox.h + pad,
      w: width - pad * 2,
      h: constH,
    };
    adminRect = {
      x: pad,
      y: constBox.y + constBox.h + pad,
      w: width - pad * 2,
      h: adminH,
    };
  }

  // Fit 3:2 workshop cluster inside workshopsBox
  const unit = Math.max(
    42,
    Math.min(workshopsBox.w / 3, workshopsBox.h / 2)
  );
  const clusterW = unit * 3;
  const clusterH = unit * 2;
  const ox = workshopsBox.x + (workshopsBox.w - clusterW) / 2;
  const oy = workshopsBox.y + (workshopsBox.h - clusterH) / 2;

  const workshops: Record<AuxSlotPosition | "A", Rect> = {
    TL: { x: ox, y: oy, w: unit, h: unit },
    BL: { x: ox, y: oy + unit, w: unit, h: unit },
    A: { x: ox + unit, y: oy, w: unit, h: unit * 2 },
    TR: { x: ox + unit * 2, y: oy, w: unit, h: unit },
    BR: { x: ox + unit * 2, y: oy + unit, w: unit, h: unit },
  };

  const gateR = Math.max(15, Math.min(26, unit * 0.17));
  const gates: Record<GateId, { x: number; y: number; r: number }> = {
    "TL-A": { x: ox + unit, y: oy + unit * 0.5, r: gateR },
    "BL-A": { x: ox + unit, y: oy + unit * 1.5, r: gateR },
    "A-TR": { x: ox + unit * 2, y: oy + unit * 0.5, r: gateR },
    "A-BR": { x: ox + unit * 2, y: oy + unit * 1.5, r: gateR },
    "TL-BL": { x: ox + unit * 0.5, y: oy + unit, r: gateR },
    "TR-BR": { x: ox + unit * 2.5, y: oy + unit, r: gateR },
  };

  // Fit 4 construction tiles (2x2 in desktop/landscape, 4x1 row in portrait)
  const constructions: Rect[] = [];
  if (mode === "portrait") {
    const gap = 6;
    const cardW = Math.min(
      (constBox.w - gap * 3) / 4,
      constBox.h * 0.834
    );
    const cardH = cardW / 0.834;
    const totalW = cardW * 4 + gap * 3;
    const startX = constBox.x + (constBox.w - totalW) / 2;
    const startY = constBox.y + (constBox.h - cardH) / 2;
    for (let i = 0; i < 4; i++) {
      constructions.push({
        x: startX + i * (cardW + gap),
        y: startY,
        w: cardW,
        h: cardH,
      });
    }
  } else {
    const gap = mode === "landscape" ? 6 : 10;
    const cardW = Math.min(
      (constBox.w - gap) / 2,
      ((constBox.h - gap) / 2) * 0.834
    );
    const cardH = cardW / 0.834;
    const totalW = cardW * 2 + gap;
    const totalH = cardH * 2 + gap;
    const startX = constBox.x + (constBox.w - totalW) / 2;
    const startY = constBox.y + (constBox.h - totalH) / 2;
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        constructions.push({
          x: startX + c * (cardW + gap),
          y: startY + r * (cardH + gap),
          w: cardW,
          h: cardH,
        });
      }
    }
  }

  // Fit adminRect inside its natural aspect ratio (900/1139 = 0.79) for non-portrait
  let fittedAdmin = adminRect;
  if (mode !== "portrait") {
    const aspect = 900 / 1139;
    const aw = Math.min(adminRect.w, adminRect.h * aspect);
    const ah = aw / aspect;
    fittedAdmin = {
      x: adminRect.x + (adminRect.w - aw) / 2,
      y: adminRect.y + (adminRect.h - ah) / 2,
      w: aw,
      h: ah,
    };
  }

  return {
    mode,
    adminRect: fittedAdmin,
    workshopUnit: unit,
    workshops,
    gates,
    constructions,
    constructionsZone: constBox,
    workshopsZone: { x: ox, y: oy, w: clusterW, h: clusterH },
  };
}

const MAIN_SPACE_NORM: readonly [number, number][] = [
  [0.28, 0.37],
  [0.5, 0.37],
  [0.72, 0.37],
  [0.72, 0.5],
  [0.72, 0.625],
  [0.72, 0.75],
  [0.72, 0.875],
  [0.5, 0.875],
  [0.28, 0.875],
  [0.28, 0.75],
  [0.28, 0.625],
  [0.28, 0.5],
];

const AUX_SPACE_NORM: readonly [number, number][] = [
  [0.28, 0.28],
  [0.5, 0.28],
  [0.72, 0.28],
  [0.72, 0.5],
  [0.72, 0.72],
  [0.5, 0.72],
  [0.28, 0.72],
  [0.28, 0.5],
];

export function getWorkshopSpaceScreenPos(
  workshopId: WorkshopId,
  spaceIndex: number,
  rect: Rect,
  rotation: 0 | 1 | 2 | 3 = 0
): { x: number; y: number } {
  if (workshopId === "A") {
    const [nx, ny] = MAIN_SPACE_NORM[spaceIndex % 12] ?? [0.5, 0.5];
    return { x: rect.x + nx * rect.w, y: rect.y + ny * rect.h };
  }
  const [bx, by] = AUX_SPACE_NORM[spaceIndex % 8] ?? [0.5, 0.5];
  const dx = bx - 0.5;
  const dy = by - 0.5;
  const angle = (rotation * Math.PI) / 2;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const rx = 0.5 + dx * cos - dy * sin;
  const ry = 0.5 + dx * sin + dy * cos;
  return { x: rect.x + rx * rect.w, y: rect.y + ry * rect.h };
}

export function getConstructionSlotScreenPos(
  tileRect: Rect,
  totalSlots: number,
  slotIndex: number
): { x: number; y: number } {
  const rowFromTop = Math.max(0, totalSlots - 1 - slotIndex);
  const ny = 0.115 + rowFromTop * 0.154;
  return {
    x: tileRect.x + tileRect.w * 0.295,
    y: tileRect.y + tileRect.h * ny,
  };
}

export function drawWorkerMeeple(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  fill: string,
  stroke: string,
  isArtisan = false
): void {
  ctx.save();
  ctx.translate(x, y);
  const r = size * 0.5;

  // Soft drop shadow
  ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
  ctx.beginPath();
  ctx.ellipse(0, r * 0.88, r * 0.65, r * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();

  const bodyFill = isArtisan ? "#facc15" : fill;
  const bodyStroke = isArtisan ? "#713f12" : stroke;

  // Conical hat (Nón lá)
  ctx.fillStyle = bodyFill;
  ctx.strokeStyle = bodyStroke;
  ctx.lineWidth = Math.max(1.3, size * 0.09);
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.92);
  ctx.lineTo(r * 0.72, -r * 0.25);
  ctx.lineTo(-r * 0.72, -r * 0.25);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Body cloak
  ctx.beginPath();
  ctx.moveTo(-r * 0.42, -r * 0.2);
  ctx.lineTo(r * 0.42, -r * 0.2);
  ctx.lineTo(r * 0.58, r * 0.82);
  ctx.lineTo(-r * 0.58, r * 0.82);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (isArtisan) {
    ctx.fillStyle = "#92400e";
    ctx.font = `900 ${Math.max(8, Math.round(r * 0.72))}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("★", 0, r * 0.34);
  }
  ctx.restore();
}

export function drawProductionTokenBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  highlighted = false
): void {
  ctx.save();
  const half = size / 2;
  if (highlighted) {
    ctx.shadowColor = "#fde047";
    ctx.shadowBlur = 12;
  }
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  drawRoundedRect(ctx, x - half + 1.5, y - half + 2, size, size, 4);
  ctx.fill();

  ctx.fillStyle = highlighted ? "#f59e0b" : "#92400e";
  ctx.strokeStyle = highlighted ? "#fef08a" : "#fde68a";
  ctx.lineWidth = highlighted ? 2.4 : 1.6;
  drawRoundedRect(ctx, x - half, y - half, size, size, 4);
  ctx.fill();
  ctx.stroke();

  // Inner wood-carved square seal
  ctx.fillStyle = highlighted ? "#fef3c7" : "#d97706";
  drawRoundedRect(
    ctx,
    x - half * 0.48,
    y - half * 0.48,
    size * 0.48,
    size * 0.48,
    2
  );
  ctx.fill();
  ctx.restore();
}
