export const ARK_NOVA_ATLAS_URL = "/sprites/ark-nova-cards-pixel.webp";
export const ARK_NOVA_COVER_URL = "/covers/ark-nova-cover.webp";

export const ARK_TILE_SIZE = 128;
export const ARK_ATLAS_COLS = 8;
export const ARK_ATLAS_ROWS = 6;

export interface ArkSpriteRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

const SPRITE_GRID: Record<string, readonly [number, number]> = {
  // Sheet 1 -> Rows 0..1
  lion: [0, 0],
  cheetah: [1, 0],
  elephant: [2, 0],
  rhino: [3, 0],
  zebra: [4, 0],
  giraffe: [5, 0],
  gorilla: [6, 0],
  monkey: [7, 0],
  meerkat: [0, 1],
  flamingo: [1, 1],
  snake: [2, 1],
  jaguar: [3, 1],
  bear: [4, 1],
  eagle: [5, 1],
  capybara: [6, 1],
  bison: [7, 1],

  // Sheet 2 -> Rows 2..3
  parrot: [0, 2],
  turtle: [1, 2],
  alpaca: [2, 2],
  croc: [3, 2],
  raccoon: [4, 2],
  panda: [5, 2],
  tiger: [6, 2],
  leopard: [7, 2],
  red_panda: [0, 3],
  orangutan: [1, 3],
  lizard: [2, 3],
  peacock: [3, 3],
  kangaroo: [4, 3],
  koala: [5, 3],
  platypus: [6, 3],
  wolf: [7, 3],

  // Sheet 3 -> Rows 4..5
  deer: [0, 4],
  goat: [1, 4],
  sheep: [2, 4],
  rabbit: [3, 4],
  otter: [4, 4],
  owl: [5, 4],
  sponsor_science: [6, 4],
  sponsor_expert: [7, 4],
  sponsor_vet: [0, 5],
  sponsor_money: [1, 5],
  sponsor_media: [2, 5],
  sponsor_conservation: [3, 5],
  kiosk: [4, 5],
  pavilion: [5, 5],
  reptile_house: [6, 5],
  large_bird_aviary: [7, 5],

  // Aliases for themed sponsors, projects, final scoring, petting zoo
  petting_zoo: [1, 4],
  sponsor_predator: [0, 0],
  sponsor_herbivore: [2, 0],
  sponsor_bird: [5, 1],
  sponsor_reptile: [2, 3],
  sponsor_primate: [6, 0],
  sponsor_water: [4, 4],
  project_species: [3, 5],
  project_continent: [7, 4],
  project_predator: [6, 2],
  project_herbivore: [3, 0],
  project_bird: [1, 1],
  project_reptile: [1, 2],
  project_primate: [1, 3],
  project_science: [6, 4],
  project_release: [3, 5],
  scoring_large: [2, 0],
  scoring_small: [0, 1],
  scoring_continent: [7, 4],
  scoring_species: [3, 5],
  scoring_science: [6, 4],
  scoring_nature: [4, 4],
  scoring_sponsor: [1, 5],
  scoring_arch: [5, 5],
};

export function getArkSpriteRect(spriteKey: string): ArkSpriteRect {
  const [col, row] = SPRITE_GRID[spriteKey] ?? [3, 5];
  return {
    sx: col * ARK_TILE_SIZE,
    sy: row * ARK_TILE_SIZE,
    sw: ARK_TILE_SIZE,
    sh: ARK_TILE_SIZE,
  };
}

export function getArkSpriteBgStyle(spriteKey: string): React.CSSProperties {
  const [col, row] = SPRITE_GRID[spriteKey] ?? [3, 5];
  const posX = (col / (ARK_ATLAS_COLS - 1)) * 100;
  const posY = (row / (ARK_ATLAS_ROWS - 1)) * 100;
  return {
    backgroundImage: `url(${ARK_NOVA_ATLAS_URL})`,
    backgroundSize: `${ARK_ATLAS_COLS * 100}% ${ARK_ATLAS_ROWS * 100}%`,
    backgroundPosition: `${posX}% ${posY}%`,
    backgroundRepeat: "no-repeat",
    imageRendering: "pixelated",
  };
}

let cachedAtlasImg: HTMLImageElement | null = null;
let atlasLoaded = false;
const atlasListeners = new Set<() => void>();

export function getArkNovaPixelAtlas(
  onLoad?: () => void
): HTMLImageElement | null {
  if (typeof window === "undefined") return null;
  if (atlasLoaded && cachedAtlasImg) return cachedAtlasImg;
  if (onLoad) atlasListeners.add(onLoad);
  if (!cachedAtlasImg) {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      atlasLoaded = true;
      atlasListeners.forEach((fn) => fn());
      atlasListeners.clear();
    };
    img.src = ARK_NOVA_ATLAS_URL;
    cachedAtlasImg = img;
  }
  return atlasLoaded ? cachedAtlasImg : null;
}

export function preloadArkNovaAssets(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  return new Promise((resolve) => {
    const img = getArkNovaPixelAtlas(() => resolve());
    if (img) resolve();
  });
}
