import React from "react";

export const ARK_TOKENS_SHEET_URL = "/sprites/ark-nova-tokens.webp";
export const ARK_TOKENS_SHEET_W = 1024;
export const ARK_TOKENS_SHEET_H = 512;

export const ARK_CYLINDERS_SHEET_URL = "/sprites/ark-nova-cylinders.webp";
export const ARK_CYLINDER_TILE = 72;
export const ARK_CYLINDER_COUNT = 10;

// 7 equal panels in /sprites/ark-nova-card-bgs.webp:
// 0 = Action II (Pink), 1 = Action I (Blue), 2 = Cream Linen, 3 = Official Zoo Card Back,
// 4 = Animal (Warm Sand), 5 = Conservation Project (Sage Green), 6 = Sponsor (Cool Blue)
export const ARK_CARD_BGS_URL = "/sprites/ark-nova-card-bgs.webp";
export type ArkCardBgPanel = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export function getArkCardBgStyle(panel: ArkCardBgPanel): React.CSSProperties {
  const posX = (panel / 6) * 100;
  return {
    backgroundImage: `url(${ARK_CARD_BGS_URL})`,
    backgroundSize: "700% 100%",
    backgroundPosition: `${posX}% 0%`,
    backgroundRepeat: "no-repeat",
  };
}

// 6x6 Official Conservation Project & Final Scoring photo atlas (/sprites/ark-nova-projects.webp)
export const ARK_PROJECTS_ATLAS_URL = "/sprites/ark-nova-projects.webp";
const PROJECT_PHOTO_GRID: Record<string, readonly [number, number]> = {
  // 12 Conservation Projects
  pr_101: [0, 0], // Species Diversity (Elephant + Zebras + Antelopes)
  pr_102: [1, 0], // Habitat Diversity (World Continents Map)
  pr_103: [3, 1], // Predator Breeding (Lion Pride)
  pr_104: [4, 1], // Herbivore Breeding (Stags)
  pr_105: [5, 1], // Bird Breeding (Flying Birds)
  pr_106: [2, 1], // Reptile Breeding (Snake)
  pr_107: [1, 1], // Primate Breeding (Monkeys)
  pr_108: [1, 5], // Research Alliance (Lab Microscope)
  pr_109: [2, 0], // Release Africa (Baobab Savanna)
  pr_110: [5, 0], // Release Asia (Karst River Mountains)
  pr_111: [5, 3], // Release Predators (Tigers)
  pr_112: [3, 4], // Zoo Sponsorship Initiative (Waterfall Habitat)

  // 8 Final Scoring Cards
  fs_01: [0, 0], // Large Animal Zoo
  fs_02: [1, 4], // Small Animal Zoo (Red Pandas)
  fs_03: [1, 0], // Diverse Continents Zoo
  fs_04: [4, 3], // Diverse Species Zoo (Flamingos)
  fs_05: [1, 5], // Research Zoo (Microscope)
  fs_06: [0, 1], // Naturalists' Zoo (Fjord Water & Rock)
  fs_07: [5, 4], // Sponsored Zoo (Hummingbird & Flower)
  fs_08: [3, 4], // Architectural Zoo (Waterfall Sanctuary)
};

export function getArkProjectPhotoStyle(
  cardId: string
): React.CSSProperties | null {
  const cell = PROJECT_PHOTO_GRID[cardId];
  if (!cell) return null;
  const [col, row] = cell;
  const posX = (col / 5) * 100;
  const posY = (row / 5) * 100;
  return {
    backgroundImage: `url(${ARK_PROJECTS_ATLAS_URL})`,
    backgroundSize: "600% 600%",
    backgroundPosition: `${posX}% ${posY}%`,
    backgroundRepeat: "no-repeat",
  };
}

// 10 wooden cylinders in sheet order: 0=green, 1=blue, 2=brown, 3=black, 4=grey, 5=white, 6=yellow, 7=red, 8=purple, 9=orange
// Classic 4-player Ark Nova colors: P1 Green, P2 Yellow, P3 Blue, P4 Red
export const PLAYER_CYLINDER_INDICES = [0, 6, 1, 7] as const;

export function ArkCylinderIcon({
  playerIndex,
  size = 18,
  className = "",
  title,
}: {
  playerIndex: number;
  size?: number;
  className?: string;
  title?: string;
}) {
  const spriteIdx =
    PLAYER_CYLINDER_INDICES[
      Math.max(0, playerIndex) % PLAYER_CYLINDER_INDICES.length
    ];
  const scale = size / ARK_CYLINDER_TILE;
  return (
    <span
      role="img"
      aria-label={title ?? `Quân cờ người chơi ${playerIndex + 1}`}
      title={title}
      className={`inline-block shrink-0 align-middle ${className}`}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        backgroundImage: `url(${ARK_CYLINDERS_SHEET_URL})`,
        backgroundRepeat: "no-repeat",
        backgroundSize: `${ARK_CYLINDER_TILE * ARK_CYLINDER_COUNT * scale}px ${size}px`,
        backgroundPosition: `${-spriteIdx * size}px 0px`,
      }}
    />
  );
}

export function ArkSvgCylinder({
  playerIndex,
  cx,
  cy,
  size,
  highlightSelf = false,
  badgeText,
}: {
  playerIndex: number;
  cx: number;
  cy: number;
  size: number;
  highlightSelf?: boolean;
  badgeText?: string;
}) {
  const spriteIdx =
    PLAYER_CYLINDER_INDICES[
      Math.max(0, playerIndex) % PLAYER_CYLINDER_INDICES.length
    ];
  const sx = spriteIdx * ARK_CYLINDER_TILE;
  const half = size * 0.5;
  return (
    <g>
      {highlightSelf && (
        <circle
          cx={cx}
          cy={cy - size * 0.04}
          r={half + 2.4}
          fill="none"
          stroke="#FDE047"
          strokeWidth={2.2}
        />
      )}
      <svg
        x={cx - half}
        y={cy - half}
        width={size}
        height={size}
        viewBox={`${sx} 0 ${ARK_CYLINDER_TILE} ${ARK_CYLINDER_TILE}`}
        preserveAspectRatio="xMidYMid meet"
      >
        <image
          href={ARK_CYLINDERS_SHEET_URL}
          x={0}
          y={0}
          width={ARK_CYLINDER_TILE * ARK_CYLINDER_COUNT}
          height={ARK_CYLINDER_TILE}
        />
      </svg>
      {badgeText && (
        <text
          x={cx - size * 0.04}
          y={cy - size * 0.1}
          textAnchor="middle"
          dominantBaseline="central"
          fill="#FFFFFF"
          stroke="#0F172A"
          strokeWidth={2.2}
          paintOrder="stroke"
          fontSize={Math.max(8.5, size * 0.36)}
          fontWeight={900}
          fontFamily="ui-sans-serif, system-ui, sans-serif"
        >
          {badgeText}
        </text>
      )}
    </g>
  );
}

export interface ArkTokenRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const ARK_TOKEN_RECTS = {
  // Row 0 — Partner Zoos & Interactive / Map icons
  partner_africa: { x: 63, y: 7, w: 94, h: 75 },
  partner_americas: { x: 164, y: 7, w: 93, h: 75 },
  partner_asia: { x: 264, y: 7, w: 94, h: 75 },
  partner_australia: { x: 365, y: 7, w: 93, h: 75 },
  partner_europe: { x: 465, y: 7, w: 94, h: 75 },
  species_wheel: { x: 710, y: 5, w: 66, h: 71 },
  tower: { x: 780, y: 5, w: 35, h: 70 },
  constriction: { x: 820, y: 5, w: 64, h: 63 },
  hypnosis: { x: 888, y: 5, w: 64, h: 63 },

  // Row 1 — Action Icons, Tracks, Tokens
  pilfering: { x: 5, y: 116, w: 63, h: 64 },
  venom: { x: 73, y: 116, w: 63, h: 64 },
  action_animals: { x: 141, y: 116, w: 59, h: 60 },
  action_association: { x: 205, y: 116, w: 59, h: 60 },
  action_build: { x: 269, y: 116, w: 59, h: 60 },
  action_cards: { x: 333, y: 116, w: 59, h: 60 },
  action_sponsors: { x: 397, y: 116, w: 59, h: 60 },
  appeal_ticket: { x: 461, y: 116, w: 46, h: 60 },
  break_mug: { x: 517, y: 122, w: 48, h: 54 },
  conservation_shield: { x: 577, y: 117, w: 56, h: 59 },
  hand_cards: { x: 644, y: 126, w: 50, h: 41 },
  final_scoring: { x: 708, y: 126, w: 50, h: 41 },
  reputation_cap: { x: 768, y: 122, w: 59, h: 47 },
  spiral_mug: { x: 837, y: 122, w: 48, h: 54 },
  spiral_tile: { x: 895, y: 116, w: 60, h: 60 },
  x_token: { x: 959, y: 116, w: 60, h: 60 },

  // Row 2 — Upgrades, Workers, Multiplier, Project Cube
  worker_plus: { x: 243, y: 187, w: 60, h: 57 },
  clever_1: { x: 307, y: 184, w: 43, h: 60 },
  multiplier_x2: { x: 402, y: 184, w: 60, h: 60 },
  bonus_pentagon: { x: 466, y: 185, w: 59, h: 58 },
  project_cube: { x: 961, y: 184, w: 51, h: 59 },

  // Row 3 — Universities, Continents, Kiosk, Petting Zoo
  kiosk_hex: { x: 5, y: 248, w: 66, h: 59 },
  continents_wheel: { x: 557, y: 248, w: 62, h: 57 },
  uni_hand_5: { x: 629, y: 253, w: 64, h: 46 },
  uni_sci_rep: { x: 706, y: 253, w: 64, h: 46 },
  uni_sci_2: { x: 784, y: 253, w: 64, h: 46 },
  petting_hex_3: { x: 912, y: 248, w: 53, h: 53 },

  // Row 4 — Meeple & Enclosures
  worker_meeple: { x: 5, y: 314, w: 50, h: 49 },
  hex_empty: { x: 59, y: 311, w: 58, h: 51 },
  hex_enclosure: { x: 121, y: 311, w: 58, h: 51 },
  hex_reptile_house: { x: 656, y: 311, w: 45, h: 50 },
  hex_aviary: { x: 705, y: 311, w: 62, h: 51 },

  // Row 5 — Upgrade II, Rock, Water
  upgrade_ii: { x: 5, y: 367, w: 42, h: 46 },
  rock_icon: { x: 537, y: 367, w: 58, h: 30 },
  water_icon: { x: 600, y: 367, w: 58, h: 30 },
} as const satisfies Record<string, ArkTokenRect>;

export type ArkTokenId = keyof typeof ARK_TOKEN_RECTS;

export function ArkTokenIcon({
  id,
  size = 18,
  className = "",
  title,
}: {
  id: ArkTokenId;
  size?: number;
  className?: string;
  title?: string;
}) {
  const rect = ARK_TOKEN_RECTS[id];
  const scale = size / Math.max(rect.w, rect.h);
  const w = Math.max(8, Math.round(rect.w * scale));
  const h = Math.max(8, Math.round(rect.h * scale));

  return (
    <span
      role="img"
      aria-label={title ?? id}
      title={title}
      className={`inline-block shrink-0 align-middle ${className}`}
      style={{
        width: `${w}px`,
        height: `${h}px`,
        backgroundImage: `url(${ARK_TOKENS_SHEET_URL})`,
        backgroundRepeat: "no-repeat",
        backgroundSize: `${ARK_TOKENS_SHEET_W * scale}px ${ARK_TOKENS_SHEET_H * scale}px`,
        backgroundPosition: `${-rect.x * scale}px ${-rect.y * scale}px`,
      }}
    />
  );
}

/** Inline SVG sprite crop for embedding exact official tokens inside SVG boards (Association / Tracks) */
export function ArkSvgToken({
  id,
  x,
  y,
  width,
  height,
}: {
  id: ArkTokenId;
  x: number;
  y: number;
  width: number;
  height: number;
}) {
  const rect = ARK_TOKEN_RECTS[id];
  return (
    <svg
      x={x}
      y={y}
      width={width}
      height={height}
      viewBox={`${rect.x} ${rect.y} ${rect.w} ${rect.h}`}
      preserveAspectRatio="xMidYMid meet"
    >
      <image
        href={ARK_TOKENS_SHEET_URL}
        x={0}
        y={0}
        width={ARK_TOKENS_SHEET_W}
        height={ARK_TOKENS_SHEET_H}
      />
    </svg>
  );
}

export const ARK_CARD_BONUS_URL = "/sprites/ark-nova-card-bonus.webp";
export const ARK_CARD_BONUS_SHEET_W = 777;
export const ARK_CARD_BONUS_SHEET_H = 295;
export const ARK_CARD_BONUS_SLOT_W = 259;

export type ArkCardBonusKind = "appeal" | "conservation" | "reputation";

const ARK_CARD_BONUS_INDEX: Record<ArkCardBonusKind, number> = {
  appeal: 0,
  conservation: 1,
  reputation: 2,
};

/** Official Ark Nova bottom-right Zoo Card Bonus tab (Appeal Ticket / Conservation Shield / Reputation Cap) */
export function ArkCardBonusTab({
  kind,
  value,
  height = 44,
  className = "",
  title,
}: {
  kind: ArkCardBonusKind;
  value: number;
  height?: number;
  className?: string;
  title?: string;
}) {
  const slotIdx = ARK_CARD_BONUS_INDEX[kind];
  const width = Math.round((ARK_CARD_BONUS_SLOT_W / ARK_CARD_BONUS_SHEET_H) * height);
  const posX = slotIdx === 0 ? "0%" : slotIdx === 1 ? "50%" : "100%";
  const fontSize = Math.max(9, Math.round(height * 0.36));

  return (
    <span
      role="img"
      aria-label={title ?? `${kind} +${value}`}
      title={title ?? `${kind} +${value}`}
      className={`relative inline-flex shrink-0 items-start justify-center select-none ${className}`}
      style={{
        width: `${width}px`,
        height: `${height}px`,
        backgroundImage: `url(${ARK_CARD_BONUS_URL})`,
        backgroundRepeat: "no-repeat",
        backgroundSize: "300% 100%",
        backgroundPosition: `${posX} 0%`,
      }}
    >
      <span
        className={`font-sans font-black leading-none ${
          kind === "reputation"
            ? "text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.9)]"
            : kind === "conservation"
              ? "text-emerald-950 [text-shadow:0_1px_0_rgba(255,255,255,0.85)]"
              : "text-slate-950 [text-shadow:0_1px_0_rgba(255,255,255,0.55)]"
        }`}
        style={{
          fontSize: `${fontSize}px`,
          marginTop:
            kind === "appeal"
              ? `${Math.round(height * 0.21)}px`
              : kind === "conservation"
                ? `${Math.round(height * 0.24)}px`
                : `${Math.round(height * 0.22)}px`,
          marginLeft: `${Math.round(width * 0.04)}px`,
        }}
      >
        {value}
      </span>
    </span>
  );
}

let cachedTokensImg: HTMLImageElement | null = null;
let tokensLoaded = false;

export function getArkTokensSheetImage(): HTMLImageElement | null {
  if (typeof window === "undefined") return null;
  if (tokensLoaded && cachedTokensImg) return cachedTokensImg;
  if (!cachedTokensImg) {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      tokensLoaded = true;
    };
    img.src = ARK_TOKENS_SHEET_URL;
    cachedTokensImg = img;
  }
  return tokensLoaded ? cachedTokensImg : null;
}
