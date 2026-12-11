export const LEGACY_DEFAULT_GUEST_NAMES = new Set([
  "Lữ Khách",
  "Khách Chơi",
  "Người Chơi",
]);

export const GUEST_NOUNS = [
  "Mèo",
  "Cáo",
  "Gấu",
  "Thỏ",
  "Sóc",
  "Cú",
  "Vịt",
  "Cún",
  "Hổ",
  "Sói",
  "Rồng",
  "Cừu",
  "Khỉ",
  "Hươu",
  "Voi",
  "Nai",
  "Cua",
  "Ếch",
  "Rùa",
  "Nhím",
  "Tôm",
  "Ong",
  "Báo",
  "Chim",
  "Gà",
  "Vẹt",
  "Bò",
  "Heo",
  "Hạc",
  "Công",
] as const;

export const GUEST_ADJECTIVES = [
  "Mập",
  "Ngáo",
  "Lém",
  "Lười",
  "Quậy",
  "Béo",
  "Nhanh",
  "Ngầu",
  "Xịn",
  "Hài",
  "Xoắn",
  "Mơ",
  "Gắt",
  "Hên",
  "Tỉnh",
  "Lầy",
  "Mượt",
  "Đỉnh",
  "Vui",
  "Kỳ",
  "Chảnh",
  "Lanh",
  "Nhây",
  "Tròn",
  "Nhí",
  "Cưng",
  "Sành",
  "Bảnh",
  "Rực",
  "Chớp",
] as const;

const GUEST_NOUN_SET = new Set<string>(GUEST_NOUNS);
const GUEST_ADJ_SET = new Set<string>(GUEST_ADJECTIVES);

function defaultRandomUnit(): number {
  if (
    typeof globalThis !== "undefined" &&
    globalThis.crypto &&
    typeof globalThis.crypto.getRandomValues === "function"
  ) {
    const buf = new Uint32Array(1);
    globalThis.crypto.getRandomValues(buf);
    return buf[0] / 0x1_0000_0000;
  }
  return Math.random();
}

function pickRandomItem<T>(items: readonly T[], rng: () => number): T {
  const raw = Math.floor(rng() * items.length);
  const idx = Math.max(0, Math.min(items.length - 1, raw));
  return items[idx];
}

/**
 * Generates a short, fun Vietnamese guest nickname (e.g. "Mèo Ngáo", "Cáo Lém").
 */
export function generateRandomGuestName(options?: {
  exclude?: Iterable<string>;
  rng?: () => number;
}): string {
  const rng = options?.rng ?? defaultRandomUnit;
  const excluded = new Set(options?.exclude ?? []);

  for (let attempt = 0; attempt < 24; attempt++) {
    const noun = pickRandomItem(GUEST_NOUNS, rng);
    const adj = pickRandomItem(GUEST_ADJECTIVES, rng);
    const candidate = `${noun} ${adj}`;
    if (!excluded.has(candidate)) {
      return candidate;
    }
  }

  const base = `${pickRandomItem(GUEST_NOUNS, rng)} ${pickRandomItem(GUEST_ADJECTIVES, rng)}`;
  const suffix = Math.floor(rng() * 98) + 2;
  return `${base} #${suffix}`.slice(0, 28);
}

/**
 * Returns true if the display name was auto-generated or a legacy placeholder,
 * so Google sign-in can smoothly adopt the user's real profile name.
 */
export function isDefaultGuestName(name: string): boolean {
  const trimmed = name.trim();
  if (!trimmed) return true;
  if (LEGACY_DEFAULT_GUEST_NAMES.has(trimmed)) return true;

  const withoutSuffix = trimmed.replace(/\s+#\d{1,3}$/, "");
  const parts = withoutSuffix.split(/\s+/);
  if (parts.length !== 2) return false;
  return GUEST_NOUN_SET.has(parts[0]) && GUEST_ADJ_SET.has(parts[1]);
}
