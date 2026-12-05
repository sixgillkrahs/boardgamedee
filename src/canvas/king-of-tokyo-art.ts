import {
  KOT_MONSTERS,
  type KotDieFace,
  type KotMonsterId,
} from "@/cartridges/king-of-tokyo";

/**
 * Plug-in sprite registry for King of Tokyo (2-6P).
 * Drop painted 2D cel-shaded artwork into `public/sprites/` and register the URLs here —
 * Canvas rendering automatically switches from crisp procedural cel-shaded placeholders
 * to the custom sprite artwork without touching game or layout code.
 */
export interface KotCustomArtMap {
  /** 16:9 Tokyo City + Tokyo Bay arena board */
  arenaBoardUrl?: string;
  /** 3x2 grid of the 6 Kaiju circular-ready aura portraits */
  monstersSheetUrl?: string;
  /** 3x2 grid of the 6 Kaiju transparent full-body standees */
  monstersStandeesUrl?: string;
  /** 6x2 grid of dice faces (row 0 = black die neon-green icon, row 1 = green die dark icon: 1,2,3,claw,heart,energy) */
  diceSheetUrl?: string;
  /** 4x1 grid of tokens: poison, shrink, smoke, mimic */
  tokensSheetUrl?: string;
  /** Single green energy cube icon */
  energyCubeUrl?: string;
  /** Power card back */
  cardBackUrl?: string;
  /** 10x5 grid of Keep power card illustrations (132x185 per cell) */
  keepCardsSheetUrl?: string;
  /** 10x2 grid of Discard power card illustrations (132x185 per cell) */
  discardCardsSheetUrl?: string;
  /** 8x1 strip of King of Tokyo UI icons */
  iconsSheetUrl?: string;
}

export const KOT_CUSTOM_ART: KotCustomArtMap = {
  arenaBoardUrl: "/sprites/kot-arena-board.webp",
  monstersSheetUrl: "/sprites/kot-monsters-sheet.png",
  monstersStandeesUrl: "/sprites/kot-monsters-standees.png",
  diceSheetUrl: "/sprites/kot-dice-sheet.png",
  tokensSheetUrl: "/sprites/kot-tokens-sheet.png",
  energyCubeUrl: "/sprites/kot-energy-cube.png",
  cardBackUrl: "/sprites/kot-card-back.png",
  keepCardsSheetUrl: "/sprites/kot-keep-cards.webp",
  discardCardsSheetUrl: "/sprites/kot-discard-cards.webp",
  iconsSheetUrl: "/sprites/kot-icons.png",
};

export interface KotCardArtSlot {
  sheet: "keep" | "discard";
  col: number;
  row: number;
}

/**
 * Exact 1-to-1 artwork mapping for all 66 Power Cards in KOT_CARDS
 * against `kot-keep-cards.webp` (10x5) and `kot-discard-cards.webp` (10x2).
 */
export const KOT_CARD_ART_MAP: Record<string, KotCardArtSlot> = {
  // Keep Cards (45 -> kot-keep-cards.webp 10x5)
  acid_attack: { sheet: "keep", col: 0, row: 0 },
  alien_metabolism: { sheet: "keep", col: 1, row: 0 },
  alpha_monster: { sheet: "keep", col: 2, row: 0 },
  armor_plating: { sheet: "keep", col: 3, row: 0 },
  background_dweller: { sheet: "keep", col: 4, row: 0 },
  burrowing: { sheet: "keep", col: 5, row: 0 },
  camouflage: { sheet: "keep", col: 6, row: 0 },
  complete_destruction: { sheet: "keep", col: 7, row: 0 },
  dedicated_news_team: { sheet: "keep", col: 8, row: 0 },
  eater_of_the_dead: { sheet: "keep", col: 9, row: 0 },

  energy_hoarder: { sheet: "keep", col: 0, row: 1 },
  even_bigger: { sheet: "keep", col: 1, row: 1 },
  extra_head_1: { sheet: "keep", col: 2, row: 1 },
  extra_head_2: { sheet: "keep", col: 3, row: 1 },
  fire_breathing: { sheet: "keep", col: 4, row: 1 },
  freeze_time: { sheet: "keep", col: 5, row: 1 },
  friend_of_children: { sheet: "keep", col: 6, row: 1 },
  giant_brain: { sheet: "keep", col: 7, row: 1 },
  gourmet: { sheet: "keep", col: 8, row: 1 },
  healing_ray: { sheet: "keep", col: 9, row: 1 },

  herbivore: { sheet: "keep", col: 0, row: 2 },
  herd_culler: { sheet: "keep", col: 1, row: 2 },
  it_has_a_child: { sheet: "keep", col: 2, row: 2 },
  jets: { sheet: "keep", col: 3, row: 2 },
  made_in_a_lab: { sheet: "keep", col: 4, row: 2 },
  metamorph: { sheet: "keep", col: 5, row: 2 },
  mimic: { sheet: "keep", col: 6, row: 2 },
  nova_breath: { sheet: "keep", col: 8, row: 2 },

  opportunist: { sheet: "keep", col: 0, row: 3 },
  parasitic_tentacles: { sheet: "keep", col: 1, row: 3 },
  plot_twist: { sheet: "keep", col: 2, row: 3 },
  poison_quills: { sheet: "keep", col: 3, row: 3 },
  poison_spit: { sheet: "keep", col: 4, row: 3 },
  psychic_probe: { sheet: "keep", col: 5, row: 3 },
  rapid_healing: { sheet: "keep", col: 6, row: 3 },
  regeneration: { sheet: "keep", col: 7, row: 3 },
  rooting_for_the_underdog: { sheet: "keep", col: 8, row: 3 },
  shrink_ray: { sheet: "keep", col: 9, row: 3 },

  smoke_clouds: { sheet: "keep", col: 0, row: 4 },
  solar_powered: { sheet: "keep", col: 1, row: 4 },
  spiked_tail: { sheet: "keep", col: 2, row: 4 },
  stretchy: { sheet: "keep", col: 3, row: 4 },
  urbavore: { sheet: "keep", col: 5, row: 4 },
  were_only_making_it_stronger: { sheet: "keep", col: 6, row: 4 },
  wings: { sheet: "keep", col: 7, row: 4 },

  // Discard Cards (18 -> kot-discard-cards.webp 10x2 + 3 unique keep-sheet art slots)
  apartment_building: { sheet: "discard", col: 0, row: 0 },
  commuter_train: { sheet: "discard", col: 1, row: 0 },
  corner_store: { sheet: "discard", col: 2, row: 0 },
  death_from_above: { sheet: "discard", col: 3, row: 0 },
  energize: { sheet: "discard", col: 4, row: 0 },
  evacuation_orders_1: { sheet: "discard", col: 5, row: 0 },
  evacuation_orders_2: { sheet: "discard", col: 6, row: 0 },
  fire_blast: { sheet: "discard", col: 7, row: 0 },
  frenzy: { sheet: "discard", col: 8, row: 0 },
  gas_refinery: { sheet: "discard", col: 9, row: 0 },

  heal: { sheet: "discard", col: 0, row: 1 },
  high_altitude_bombing: { sheet: "discard", col: 1, row: 1 },
  jet_fighters: { sheet: "discard", col: 2, row: 1 },
  national_guard: { sheet: "discard", col: 3, row: 1 },
  nuclear_power_plant: { sheet: "discard", col: 4, row: 1 },
  skyscraper: { sheet: "discard", col: 5, row: 1 },
  tanks: { sheet: "discard", col: 6, row: 1 },
  vast_storm: { sheet: "discard", col: 7, row: 1 },

  // Remaining 3 unique illustrations from keep sheet
  battery_monster: { sheet: "keep", col: 7, row: 2 },
  media_blitz: { sheet: "keep", col: 4, row: 4 },
  drop_from_high_altitude: { sheet: "keep", col: 9, row: 2 },
};

export type KotTokenKind = "poison" | "shrink" | "smoke" | "mimic";

export function drawKotToken(
  ctx: CanvasRenderingContext2D,
  kind: KotTokenKind,
  cx: number,
  cy: number,
  size: number
): void {
  const sheet = getKotLoadedImage(KOT_CUSTOM_ART.tokensSheetUrl);
  const idx =
    kind === "poison" ? 0 : kind === "shrink" ? 1 : kind === "smoke" ? 2 : 3;
  if (sheet) {
    const cw = sheet.naturalWidth / 4;
    const ch = sheet.naturalHeight;
    ctx.drawImage(
      sheet,
      idx * cw,
      0,
      cw,
      ch,
      cx - size / 2,
      cy - size / 2,
      size,
      size
    );
  }
}

const imgCache = new Map<string, HTMLImageElement | null>();

export function getKotLoadedImage(url?: string): HTMLImageElement | null {
  if (!url || typeof window === "undefined") return null;
  if (imgCache.has(url)) {
    const cached = imgCache.get(url);
    return cached && cached.complete && cached.naturalWidth > 0 ? cached : null;
  }
  const img = new Image();
  img.src = url;
  imgCache.set(url, img);
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function drawKotRoundedRect(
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

export function drawKotArenaBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number
): void {
  const customBg = getKotLoadedImage(KOT_CUSTOM_ART.arenaBoardUrl);
  if (customBg) {
    // Aspect-preserving cover crop so the 16:9 Tokyo arena never stretches on portrait/ultrawide screens
    const imgRatio = customBg.naturalWidth / customBg.naturalHeight;
    const boxRatio = w / h;
    let sx = 0;
    let sy = 0;
    let sw = customBg.naturalWidth;
    let sh = customBg.naturalHeight;
    if (boxRatio > imgRatio) {
      sh = customBg.naturalWidth / boxRatio;
      sy = (customBg.naturalHeight - sh) * 0.42;
    } else {
      sw = customBg.naturalHeight * boxRatio;
      sx = (customBg.naturalWidth - sw) * 0.5;
    }
    ctx.drawImage(customBg, sx, sy, sw, sh, 0, 0, w, h);

    // Subtle dark atmospheric vignette along bottom so dice tray pops crisply
    const vig = ctx.createLinearGradient(0, h * 0.55, 0, h);
    vig.addColorStop(0, "rgba(2, 6, 23, 0)");
    vig.addColorStop(1, "rgba(2, 6, 23, 0.52)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, h * 0.55, w, h * 0.45);
    return;
  }

  // Vibrant anime night-skyline Tokyo backdrop (procedural placeholder)
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#0b1026");
  sky.addColorStop(0.55, "#1b1442");
  sky.addColorStop(1, "#0f172a");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Subtle manga halftone glow behind Tokyo Tower
  const glow = ctx.createRadialGradient(
    w * 0.5,
    h * 0.4,
    10,
    w * 0.5,
    h * 0.4,
    Math.max(w, h) * 0.55
  );
  glow.addColorStop(0, "rgba(236, 72, 153, 0.24)");
  glow.addColorStop(0.5, "rgba(99, 102, 241, 0.14)");
  glow.addColorStop(1, "rgba(15, 23, 42, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Stylized Tokyo skyline silhouette along the horizon
  const horizonY = h * 0.72;
  ctx.save();
  ctx.fillStyle = "rgba(15, 23, 42, 0.75)";
  const buildings = [
    [0.02, 0.06, 0.22],
    [0.09, 0.05, 0.31],
    [0.16, 0.07, 0.18],
    [0.24, 0.06, 0.26],
    [0.71, 0.06, 0.25],
    [0.78, 0.07, 0.33],
    [0.86, 0.05, 0.21],
    [0.92, 0.06, 0.28],
  ];
  for (const [bx, bw, bh] of buildings) {
    ctx.fillRect(bx * w, horizonY - bh * h, bw * w, bh * h + h * 0.3);
  }
  // Subtle animated searchlight beams
  const sweep = Math.sin(timeSec * 0.7) * 0.16;
  ctx.globalAlpha = 0.08;
  ctx.fillStyle = "#38bdf8";
  ctx.beginPath();
  ctx.moveTo(w * 0.2, h);
  ctx.lineTo(w * (0.34 + sweep), 0);
  ctx.lineTo(w * (0.42 + sweep), 0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#f472b6";
  ctx.beginPath();
  ctx.moveTo(w * 0.8, h);
  ctx.lineTo(w * (0.66 - sweep), 0);
  ctx.lineTo(w * (0.58 - sweep), 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawKotMonsterAvatar(
  ctx: CanvasRenderingContext2D,
  monsterId: KotMonsterId | null,
  cx: number,
  cy: number,
  radius: number,
  opts?: {
    eliminated?: boolean;
    active?: boolean;
    inTokyo?: boolean;
  }
): void {
  const def = monsterId ? KOT_MONSTERS[monsterId] : null;
  const sheet = getKotLoadedImage(KOT_CUSTOM_ART.monstersSheetUrl);

  ctx.save();
  if (opts?.eliminated) {
    ctx.globalAlpha = 0.4;
  }

  // Outer ink shadow + colored badge
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  if (def) {
    const grad = ctx.createRadialGradient(
      cx - radius * 0.3,
      cy - radius * 0.3,
      radius * 0.1,
      cx,
      cy,
      radius
    );
    grad.addColorStop(0, def.accentHex);
    grad.addColorStop(0.55, def.primaryHex);
    grad.addColorStop(1, def.secondaryHex);
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = "#334155";
  }
  ctx.fill();

  if (sheet && def) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius - 2, 0, Math.PI * 2);
    ctx.clip();
    const cw = sheet.naturalWidth / 3;
    const ch = sheet.naturalHeight / 2;
    ctx.drawImage(
      sheet,
      def.sheetCol * cw,
      def.sheetRow * ch,
      cw,
      ch,
      cx - radius,
      cy - radius,
      radius * 2,
      radius * 2
    );
    ctx.restore();
  } else {
    // Crisp cel-shaded kaiju placeholder emblem (silhouetted horns/crest + monogram)
    ctx.fillStyle = "rgba(15, 23, 42, 0.28)";
    ctx.beginPath();
    ctx.arc(cx, cy + radius * 0.12, radius * 0.62, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `900 ${Math.max(11, Math.round(radius * 0.62))}px system-ui, sans-serif`;
    const initials = def
      ? def.name
          .split(/\s+/)
          .map((w) => w[0])
          .join("")
          .slice(0, 2)
          .toUpperCase()
      : "?";
    ctx.fillText(initials, cx, cy + 1);
  }

  // Cel-shaded outline ring
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.lineWidth = opts?.active ? 3.4 : opts?.inTokyo ? 2.8 : 2.2;
  ctx.strokeStyle = opts?.active
    ? "#fde047"
    : opts?.inTokyo
      ? "#fb7185"
      : "#0f172a";
  ctx.stroke();

  if (opts?.eliminated) {
    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - radius * 0.55, cy - radius * 0.55);
    ctx.lineTo(cx + radius * 0.55, cy + radius * 0.55);
    ctx.moveTo(cx + radius * 0.55, cy - radius * 0.55);
    ctx.lineTo(cx - radius * 0.55, cy + radius * 0.55);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawKotDie(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  face: KotDieFace,
  opts: {
    isGreen?: boolean;
    locked?: boolean;
    hovered?: boolean;
    clickable?: boolean;
  }
): void {
  const sheet = getKotLoadedImage(KOT_CUSTOM_ART.diceSheetUrl);
  const faceOrder: KotDieFace[] = ["1", "2", "3", "claw", "heart", "energy"];
  const col = faceOrder.indexOf(face);

  ctx.save();
  if (opts.locked) {
    ctx.shadowColor = "rgba(250, 204, 21, 0.75)";
    ctx.shadowBlur = 12;
  } else if (opts.hovered) {
    ctx.shadowColor = "rgba(56, 189, 248, 0.7)";
    ctx.shadowBlur = 10;
  } else {
    ctx.shadowColor = "rgba(2, 6, 23, 0.6)";
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 3;
  }

  const r = Math.max(7, size * 0.19);
  drawKotRoundedRect(ctx, x, y, size, size, r);
  const bgGrad = ctx.createLinearGradient(x, y, x + size, y + size);
  if (opts.isGreen) {
    // Bright authentic King of Tokyo translucent neon-green Extra Die
    bgGrad.addColorStop(0, "#bef264");
    bgGrad.addColorStop(0.5, "#84cc16");
    bgGrad.addColorStop(1, "#4d7c0f");
  } else {
    // Authentic obsidian-charcoal Black Die
    bgGrad.addColorStop(0, "#27272a");
    bgGrad.addColorStop(0.55, "#18181b");
    bgGrad.addColorStop(1, "#09090b");
  }
  ctx.fillStyle = bgGrad;
  ctx.fill();

  ctx.shadowColor = "transparent";
  ctx.lineWidth = opts.locked ? 3 : opts.hovered ? 2.4 : 1.8;
  ctx.strokeStyle = opts.locked
    ? "#fde047"
    : opts.hovered
      ? "#38bdf8"
      : opts.isGreen
        ? "#dcfce7"
        : "#52525b";
  ctx.stroke();

  if (sheet && col >= 0) {
    const cw = sheet.naturalWidth / 6;
    const ch = sheet.naturalHeight / 2;
    const row = opts.isGreen ? 1 : 0;
    const pad = Math.max(3, size * 0.1);
    ctx.drawImage(
      sheet,
      col * cw,
      row * ch,
      cw,
      ch,
      x + pad,
      y + pad,
      size - pad * 2,
      size - pad * 2
    );
  } else {
    const cx = x + size / 2;
    const cy = y + size / 2;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    if (face === "1" || face === "2" || face === "3") {
      ctx.fillStyle = "#f8fafc";
      ctx.font = `900 ${Math.round(size * 0.56)}px system-ui, sans-serif`;
      ctx.fillText(face, cx, cy + 1);
    } else if (face === "claw") {
      // Three bold anime slash claws
      ctx.strokeStyle = "#fb7185";
      ctx.lineWidth = Math.max(2.4, size * 0.085);
      ctx.lineCap = "round";
      for (const offset of [-0.22, 0, 0.22]) {
        ctx.beginPath();
        ctx.moveTo(cx + offset * size - size * 0.14, cy - size * 0.24);
        ctx.quadraticCurveTo(
          cx + offset * size + size * 0.04,
          cy,
          cx + offset * size + size * 0.14,
          cy + size * 0.24
        );
        ctx.stroke();
      }
    } else if (face === "heart") {
      // Bold cel-shaded heart
      const s = size * 0.26;
      ctx.fillStyle = "#f43f5e";
      ctx.beginPath();
      ctx.moveTo(cx, cy + s * 0.95);
      ctx.bezierCurveTo(cx - s * 1.4, cy + s * 0.1, cx - s * 1.1, cy - s * 1.15, cx, cy - s * 0.35);
      ctx.bezierCurveTo(cx + s * 1.1, cy - s * 1.15, cx + s * 1.4, cy + s * 0.1, cx, cy + s * 0.95);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#fecdd3";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    } else if (face === "energy") {
      // Neon green lightning bolt
      const s = size * 0.28;
      ctx.fillStyle = "#4ade80";
      ctx.beginPath();
      ctx.moveTo(cx + s * 0.18, cy - s * 1.05);
      ctx.lineTo(cx - s * 0.7, cy + s * 0.08);
      ctx.lineTo(cx - s * 0.04, cy + s * 0.08);
      ctx.lineTo(cx - s * 0.22, cy + s * 1.08);
      ctx.lineTo(cx + s * 0.72, cy - s * 0.1);
      ctx.lineTo(cx + s * 0.06, cy - s * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#dcfce7";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  // Tiny crisp LOCK badge on top-right when locked
  if (opts.locked) {
    const bw = Math.max(24, size * 0.56);
    const bh = 13;
    drawKotRoundedRect(ctx, x + (size - bw) / 2, y - 6, bw, bh, 5);
    ctx.fillStyle = "#fde047";
    ctx.fill();
    ctx.fillStyle = "#0f172a";
    ctx.font = "900 8px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("GIỮ", x + size / 2, y + 0.5);
  }

  ctx.restore();
}
