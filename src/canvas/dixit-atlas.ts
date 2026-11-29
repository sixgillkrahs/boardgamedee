import {
  DIXIT_SHEET_COLS,
  DIXIT_SHEET_COUNT,
  DIXIT_SHEET_ROWS,
  getDixitCardDef,
} from "@/cartridges/dixit/data";

export const DIXIT_ASSET_VERSION = "2";
export const DIXIT_CARD_BACK_URL = `/sprites/dixit/back.webp?v=${DIXIT_ASSET_VERSION}`;

export function getDixitSheetUrl(sheetIndex: number): string {
  return `/sprites/dixit/sheet-${sheetIndex + 1}.webp?v=${DIXIT_ASSET_VERSION}`;
}

export const DIXIT_ALL_SHEET_URLS: readonly string[] = Array.from(
  { length: DIXIT_SHEET_COUNT },
  (_, idx) => getDixitSheetUrl(idx)
);

type AssetStatus = "idle" | "loading" | "loaded" | "missing";

interface CachedImageEntry {
  status: AssetStatus;
  img: HTMLImageElement | null;
}

const imageCache = new Map<string, CachedImageEntry>();
const listeners = new Set<() => void>();

function notifyListeners() {
  for (const fn of listeners) {
    try {
      fn();
    } catch {
      // ignore
    }
  }
}

export function subscribeDixitAtlas(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function requestImage(url: string): CachedImageEntry {
  const existing = imageCache.get(url);
  if (existing) return existing;

  const entry: CachedImageEntry = { status: "loading", img: null };
  imageCache.set(url, entry);

  if (typeof window === "undefined") {
    entry.status = "missing";
    return entry;
  }

  const img = new Image();
  img.decoding = "async";
  img.onload = () => {
    entry.status = "loaded";
    entry.img = img;
    notifyListeners();
  };
  img.onerror = () => {
    entry.status = "missing";
    entry.img = null;
    notifyListeners();
  };
  img.src = url;
  return entry;
}

export function preloadDixitAtlases(): void {
  if (typeof window === "undefined") return;
  for (const url of DIXIT_ALL_SHEET_URLS) {
    requestImage(url);
  }
  requestImage(DIXIT_CARD_BACK_URL);
}

export function isDixitCardSpriteReady(cardId: string): boolean {
  const def = getDixitCardDef(cardId);
  if (!def) return false;
  const entry = requestImage(getDixitSheetUrl(def.sheetIndex));
  return entry.status === "loaded" && entry.img !== null;
}

export function drawDixitCardFaceFromAtlas(
  ctx: CanvasRenderingContext2D,
  cardId: string,
  x: number,
  y: number,
  w: number,
  h: number
): boolean {
  const def = getDixitCardDef(cardId);
  if (!def) return false;
  const entry = requestImage(getDixitSheetUrl(def.sheetIndex));
  if (entry.status !== "loaded" || !entry.img) return false;

  const img = entry.img;
  const cellW = img.naturalWidth / DIXIT_SHEET_COLS;
  const cellH = img.naturalHeight / DIXIT_SHEET_ROWS;
  const sx = def.col * cellW;
  const sy = def.row * cellH;
  ctx.drawImage(img, sx, sy, cellW, cellH, x, y, w, h);
  return true;
}

export function drawDixitCardBackFromAtlas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): boolean {
  const entry = requestImage(DIXIT_CARD_BACK_URL);
  if (entry.status !== "loaded" || !entry.img) return false;
  ctx.drawImage(entry.img, x, y, w, h);
  return true;
}

export function getDixitCardCssStyle(cardId: string): {
  backgroundImage: string;
  backgroundSize: string;
  backgroundPosition: string;
} | null {
  const def = getDixitCardDef(cardId);
  if (!def) return null;
  const url = getDixitSheetUrl(def.sheetIndex);
  const entry = requestImage(url);
  if (entry.status !== "loaded") return null;
  const xPct = (def.col / (DIXIT_SHEET_COLS - 1)) * 100;
  const yPct = (def.row / (DIXIT_SHEET_ROWS - 1)) * 100;
  return {
    backgroundImage: `url(${url})`,
    backgroundSize: `${DIXIT_SHEET_COLS * 100}% ${DIXIT_SHEET_ROWS * 100}%`,
    backgroundPosition: `${xPct}% ${yPct}%`,
  };
}
