export type TtrTrainColor =
  | "pink"
  | "white"
  | "blue"
  | "yellow"
  | "orange"
  | "black"
  | "red"
  | "green";

export type TtrCardColor = TtrTrainColor | "wild";
export type TtrRouteColor = TtrTrainColor | "gray";

export const TTR_TRAIN_COLORS: readonly TtrTrainColor[] = [
  "pink",
  "white",
  "blue",
  "yellow",
  "orange",
  "black",
  "red",
  "green",
];

export const TTR_CARD_COLORS: readonly TtrCardColor[] = [
  ...TTR_TRAIN_COLORS,
  "wild",
];

export const TTR_COLOR_LABEL_VI: Record<TtrCardColor | "gray", string> = {
  pink: "Hồng Tím",
  white: "Trắng",
  blue: "Xanh Lam",
  yellow: "Vàng",
  orange: "Cam",
  black: "Đen",
  red: "Đỏ",
  green: "Xanh Lá",
  wild: "Đầu Máy",
  gray: "Xám (Màu bất kỳ)",
};

export type TtrPlayerColor = "red" | "blue" | "green" | "yellow" | "black";

export const TTR_PLAYER_COLORS: readonly TtrPlayerColor[] = [
  "red",
  "blue",
  "green",
  "yellow",
  "black",
];

export const TTR_PLAYER_COLOR_HEX: Record<TtrPlayerColor, string> = {
  red: "#E11D48",
  blue: "#2563EB",
  green: "#16A34A",
  yellow: "#EAB308",
  black: "#1E293B",
};

/** Official Days of Wonder Ticket to Ride Route Length -> Points */
export const TTR_ROUTE_POINTS: Record<number, number> = {
  1: 1,
  2: 2,
  3: 4,
  4: 7,
  5: 10,
  6: 15,
};

export const TTR_MAP_W = 1000;
export const TTR_MAP_H = 645;

export interface TtrCityDef {
  id: string;
  name: string;
  /** Logical map coordinates on 1000 x 645 board (exact 1744x1125 map ratio) */
  x: number;
  y: number;
  labelOffset?: { dx: number; dy: number; align?: "left" | "center" | "right" };
}

export interface TtrRouteDef {
  id: string;
  from: string;
  to: string;
  length: 1 | 2 | 3 | 4 | 5 | 6;
  color: TtrRouteColor;
  /** Non-null if part of a parallel Double Route (shared pair key) */
  doubleGroup: string | null;
  /** -1 or +1 perpendicular offset for rendering parallel tracks cleanly */
  parallelSign: -1 | 0 | 1;
  /** Quadratic Bézier perpendicular bend (logical px along right-hand normal of from->to) */
  curve: number;
}

export interface TtrTicketDef {
  id: string;
  from: string;
  to: string;
  points: number;
  /** 0..29 cell index in ttr-destinations.webp (10 cols x 3 rows) */
  spriteIdx: number;
}

export interface TtrRouteSlot {
  x: number;
  y: number;
  angle: number;
  segLen: number;
}

/** All 36 official North American cities calibrated to ttr-map.webp (1000 x 645) */
export const TTR_CITIES: readonly TtrCityDef[] = [
  { id: "vancouver", name: "Vancouver", x: 80, y: 78, labelOffset: { dx: -14, dy: -6, align: "right" } },
  { id: "seattle", name: "Seattle", x: 75, y: 133, labelOffset: { dx: -14, dy: 0, align: "right" } },
  { id: "portland", name: "Portland", x: 53, y: 185, labelOffset: { dx: 12, dy: 16, align: "left" } },
  { id: "san_francisco", name: "San Francisco", x: 38, y: 392, labelOffset: { dx: 14, dy: 12, align: "left" } },
  { id: "los_angeles", name: "Los Angeles", x: 119, y: 500, labelOffset: { dx: -12, dy: 14, align: "right" } },
  { id: "las_vegas", name: "Las Vegas", x: 187, y: 443, labelOffset: { dx: 12, dy: 14, align: "left" } },
  { id: "phoenix", name: "Phoenix", x: 246, y: 508, labelOffset: { dx: -12, dy: 14, align: "right" } },
  { id: "salt_lake_city", name: "Salt Lake City", x: 245, y: 325, labelOffset: { dx: -14, dy: -12, align: "right" } },
  { id: "helena", name: "Helena", x: 321, y: 196, labelOffset: { dx: -14, dy: 12, align: "right" } },
  { id: "calgary", name: "Calgary", x: 215, y: 57, labelOffset: { dx: -12, dy: -12, align: "right" } },
  { id: "winnipeg", name: "Winnipeg", x: 452, y: 66, labelOffset: { dx: 12, dy: -12, align: "left" } },
  { id: "duluth", name: "Duluth", x: 567, y: 191, labelOffset: { dx: -14, dy: -12, align: "right" } },
  { id: "sault_st_marie", name: "Sault St. Marie", x: 700, y: 119, labelOffset: { dx: -8, dy: -16, align: "center" } },
  { id: "toronto", name: "Toronto", x: 815, y: 144, labelOffset: { dx: 14, dy: 0, align: "left" } },
  { id: "montreal", name: "Montréal", x: 902, y: 52, labelOffset: { dx: 14, dy: -10, align: "left" } },
  { id: "boston", name: "Boston", x: 971, y: 112, labelOffset: { dx: -14, dy: 2, align: "right" } },
  { id: "new_york", name: "New York", x: 920, y: 192, labelOffset: { dx: 14, dy: 4, align: "left" } },
  { id: "pittsburgh", name: "Pittsburgh", x: 832, y: 238, labelOffset: { dx: 14, dy: 4, align: "left" } },
  { id: "washington", name: "Washington", x: 927, y: 285, labelOffset: { dx: 14, dy: 12, align: "left" } },
  { id: "raleigh", name: "Raleigh", x: 868, y: 356, labelOffset: { dx: 14, dy: 4, align: "left" } },
  { id: "charleston", name: "Charleston", x: 897, y: 422, labelOffset: { dx: 14, dy: 4, align: "left" } },
  { id: "miami", name: "Miami", x: 930, y: 591, labelOffset: { dx: 12, dy: 14, align: "left" } },
  { id: "atlanta", name: "Atlanta", x: 800, y: 420, labelOffset: { dx: 14, dy: 0, align: "left" } },
  { id: "nashville", name: "Nashville", x: 748, y: 380, labelOffset: { dx: 12, dy: 2, align: "left" } },
  { id: "chicago", name: "Chicago", x: 698, y: 252, labelOffset: { dx: 14, dy: 14, align: "left" } },
  { id: "saint_louis", name: "Saint Louis", x: 653, y: 342, labelOffset: { dx: 14, dy: 10, align: "left" } },
  { id: "omaha", name: "Omaha", x: 537, y: 285, labelOffset: { dx: 14, dy: 8, align: "left" } },
  { id: "kansas_city", name: "Kansas City", x: 562, y: 342, labelOffset: { dx: 14, dy: 14, align: "left" } },
  { id: "denver", name: "Denver", x: 381, y: 359, labelOffset: { dx: 14, dy: -8, align: "left" } },
  { id: "santa_fe", name: "Santa Fe", x: 375, y: 454, labelOffset: { dx: -14, dy: -8, align: "right" } },
  { id: "el_paso", name: "El Paso", x: 368, y: 548, labelOffset: { dx: -14, dy: 14, align: "right" } },
  { id: "oklahoma_city", name: "Oklahoma City", x: 537, y: 430, labelOffset: { dx: -14, dy: -12, align: "right" } },
  { id: "dallas", name: "Dallas", x: 560, y: 520, labelOffset: { dx: 14, dy: -4, align: "left" } },
  { id: "houston", name: "Houston", x: 600, y: 563, labelOffset: { dx: 12, dy: 14, align: "left" } },
  { id: "little_rock", name: "Little Rock", x: 633, y: 432, labelOffset: { dx: 14, dy: 14, align: "left" } },
  { id: "new_orleans", name: "New Orleans", x: 701, y: 553, labelOffset: { dx: 0, dy: 18, align: "center" } },
];

export const TTR_CITY_MAP: ReadonlyMap<string, TtrCityDef> = new Map(
  TTR_CITIES.map((c) => [c.id, c])
);

type RawRouteTuple = [
  from: string,
  to: string,
  length: 1 | 2 | 3 | 4 | 5 | 6,
  colors: TtrRouteColor[],
  curve?: number,
  signs?: readonly (-1 | 1)[],
];

/** All official USA railway connections (expanded into 100 playable route tracks) calibrated to ttr-map.webp */
const RAW_ROUTES: readonly RawRouteTuple[] = [
  // Pacific & Rockies
  ["vancouver", "seattle", 1, ["gray", "gray"], 0],
  ["vancouver", "calgary", 3, ["gray"], 0],
  ["seattle", "calgary", 4, ["gray"], 64],
  ["seattle", "portland", 1, ["gray", "gray"], 0],
  ["seattle", "helena", 6, ["yellow"], 0],
  ["portland", "san_francisco", 5, ["green", "pink"], 52, [1, -1]],
  ["portland", "salt_lake_city", 6, ["blue"], -90],
  ["san_francisco", "los_angeles", 3, ["yellow", "pink"], 30, [1, -1]],
  ["san_francisco", "salt_lake_city", 5, ["orange", "white"], 0, [-1, 1]],
  ["los_angeles", "las_vegas", 2, ["gray"], -12],
  ["los_angeles", "phoenix", 3, ["gray"], -16],
  ["los_angeles", "el_paso", 6, ["black"], 68],
  ["las_vegas", "salt_lake_city", 3, ["orange"], 42],
  ["salt_lake_city", "helena", 3, ["pink"], 0],
  ["salt_lake_city", "denver", 3, ["red", "yellow"], 0, [-1, 1]],
  ["phoenix", "santa_fe", 3, ["gray"], 0],
  ["phoenix", "el_paso", 3, ["gray"], 0],
  ["phoenix", "denver", 5, ["white"], -44],
  ["calgary", "helena", 4, ["gray"], 0],
  ["calgary", "winnipeg", 6, ["white"], -68],
  ["helena", "winnipeg", 4, ["blue"], 0],
  ["helena", "duluth", 6, ["orange"], 0],
  ["helena", "omaha", 5, ["red"], 0],
  ["helena", "denver", 4, ["green"], 0],
  ["denver", "santa_fe", 2, ["gray"], 0],
  ["denver", "omaha", 4, ["pink"], -40],
  ["denver", "kansas_city", 4, ["black", "orange"], 36, [-1, 1]],
  ["denver", "oklahoma_city", 4, ["red"], 56],
  ["santa_fe", "el_paso", 2, ["gray"], 0],
  ["santa_fe", "oklahoma_city", 3, ["blue"], 0],
  ["el_paso", "oklahoma_city", 5, ["yellow"], 52],
  ["el_paso", "dallas", 4, ["red"], 0],
  ["el_paso", "houston", 6, ["green"], 64],

  // Midwest & South
  ["winnipeg", "duluth", 4, ["black"], 0],
  ["winnipeg", "sault_st_marie", 6, ["gray"], 0],
  ["duluth", "sault_st_marie", 3, ["gray"], 0],
  ["duluth", "toronto", 6, ["pink"], 0],
  ["duluth", "chicago", 3, ["red"], 18],
  ["duluth", "omaha", 2, ["gray", "gray"], 0],
  ["omaha", "chicago", 4, ["blue"], -28],
  ["omaha", "kansas_city", 1, ["gray", "gray"], 0],
  ["kansas_city", "saint_louis", 2, ["blue", "pink"], 0, [-1, 1]],
  ["kansas_city", "oklahoma_city", 2, ["gray", "gray"], 0],
  ["oklahoma_city", "little_rock", 2, ["gray"], 0],
  ["oklahoma_city", "dallas", 2, ["gray", "gray"], 0],
  ["dallas", "little_rock", 2, ["gray"], 0],
  ["dallas", "houston", 1, ["gray", "gray"], 0],
  ["houston", "new_orleans", 2, ["gray"], 0],
  ["little_rock", "saint_louis", 2, ["gray"], 0],
  ["little_rock", "nashville", 3, ["white"], 34],
  ["little_rock", "new_orleans", 3, ["green"], 0],
  ["saint_louis", "chicago", 2, ["green", "white"], 0, [-1, 1]],
  ["saint_louis", "pittsburgh", 5, ["green"], 0],
  ["saint_louis", "nashville", 2, ["gray"], 0],
  ["new_orleans", "atlanta", 4, ["yellow", "orange"], -28, [-1, 1]],
  ["new_orleans", "miami", 6, ["red"], -96],

  // Great Lakes & East Coast
  ["sault_st_marie", "montreal", 5, ["black"], -44],
  ["sault_st_marie", "toronto", 2, ["gray"], 0],
  ["toronto", "montreal", 3, ["gray"], -26],
  ["toronto", "pittsburgh", 2, ["gray"], 0],
  ["toronto", "chicago", 4, ["white"], 28],
  ["chicago", "pittsburgh", 3, ["orange", "black"], -24, [-1, 1]],
  ["montreal", "boston", 2, ["gray", "gray"], 0],
  ["montreal", "new_york", 3, ["blue"], 0],
  ["boston", "new_york", 2, ["yellow", "red"], 0, [1, -1]],
  ["new_york", "pittsburgh", 2, ["white", "green"], 0, [1, -1]],
  ["new_york", "washington", 2, ["orange", "black"], 0, [1, -1]],
  ["pittsburgh", "washington", 2, ["gray"], 0],
  ["pittsburgh", "raleigh", 2, ["gray"], 0],
  ["pittsburgh", "nashville", 4, ["yellow"], 30],
  ["washington", "raleigh", 2, ["gray", "gray"], 0],
  ["raleigh", "nashville", 3, ["black"], 38],
  ["raleigh", "atlanta", 2, ["gray", "gray"], 0],
  ["raleigh", "charleston", 2, ["gray"], -36],
  ["nashville", "atlanta", 1, ["gray"], 0],
  ["atlanta", "charleston", 2, ["gray"], 0],
  ["atlanta", "miami", 5, ["blue"], 0],
  ["charleston", "miami", 4, ["pink"], 30],
];

export const TTR_ROUTES: readonly TtrRouteDef[] = RAW_ROUTES.flatMap(
  ([from, to, length, colors, curve = 0, signs]) => {
    const isDouble = colors.length === 2;
    const pairKey = `${from}__${to}`;
    return colors.map((color, idx) => ({
      id: isDouble ? `${pairKey}_${idx + 1}` : pairKey,
      from,
      to,
      length,
      color,
      doubleGroup: isDouble ? pairKey : null,
      parallelSign: isDouble ? (signs ? signs[idx] : idx === 0 ? -1 : 1) : 0,
      curve,
    }));
  }
);

export const TTR_ROUTE_MAP: ReadonlyMap<string, TtrRouteDef> = new Map(
  TTR_ROUTES.map((r) => [r.id, r])
);

const TRACK_HALF_GAP = 7.4;

/** Compute arc-length-spaced train-car slot positions and tangent angles along a route */
export function getRouteSlots(route: TtrRouteDef): TtrRouteSlot[] {
  const from = TTR_CITY_MAP.get(route.from);
  const to = TTR_CITY_MAP.get(route.to);
  if (!from || !to) return [];

  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const chord = Math.hypot(dx, dy) || 1;
  const nx = -dy / chord;
  const ny = dx / chord;

  // Quadratic Bézier control point
  const cx = (from.x + to.x) * 0.5 + nx * route.curve;
  const cy = (from.y + to.y) * 0.5 + ny * route.curve;

  // Build dense arc-length lookup table (48 samples)
  const STEPS = 48;
  const pts: { x: number; y: number; s: number }[] = [];
  let totalArc = 0;
  let prevX = from.x;
  let prevY = from.y;
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS;
    const mt = 1 - t;
    const px = mt * mt * from.x + 2 * mt * t * cx + t * t * to.x;
    const py = mt * mt * from.y + 2 * mt * t * cy + t * t * to.y;
    if (i > 0) totalArc += Math.hypot(px - prevX, py - prevY);
    pts.push({ x: px, y: py, s: totalArc });
    prevX = px;
    prevY = py;
  }

  const evalAtArc = (targetS: number) => {
    const s = Math.max(0, Math.min(totalArc, targetS));
    let lo = 0;
    let hi = STEPS;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (pts[mid].s < s) lo = mid;
      else hi = mid;
    }
    const p0 = pts[lo];
    const p1 = pts[hi];
    const span = Math.max(1e-5, p1.s - p0.s);
    const f = (s - p0.s) / span;
    const t = (lo + f) / STEPS;
    const mt = 1 - t;
    const x = mt * mt * from.x + 2 * mt * t * cx + t * t * to.x;
    const y = mt * mt * from.y + 2 * mt * t * cy + t * t * to.y;
    // Derivative for tangent
    const dtx = 2 * mt * (cx - from.x) + 2 * t * (to.x - cx);
    const dty = 2 * mt * (cy - from.y) + 2 * t * (to.y - cy);
    const dLen = Math.hypot(dtx, dty) || 1;
    const tx = dtx / dLen;
    const ty = dty / dLen;
    return { x, y, tx, ty };
  };

  // Inset cleanly from city station circles (~15px on each end)
  const pad = Math.min(16, totalArc * 0.16);
  const usable = Math.max(10, totalArc - pad * 2);
  const step = usable / route.length;
  const segLen = Math.min(35, Math.max(20, step - 4.2));
  const offset = route.parallelSign * TRACK_HALF_GAP;

  const slots: TtrRouteSlot[] = [];
  for (let i = 0; i < route.length; i++) {
    const s = pad + step * (i + 0.5);
    const p = evalAtArc(s);
    // Local normal (-ty, tx)
    const sx = p.x + -p.ty * offset;
    const sy = p.y + p.tx * offset;
    slots.push({
      x: sx,
      y: sy,
      angle: Math.atan2(p.ty, p.tx),
      segLen,
    });
  }
  return slots;
}

/** All 30 official Days of Wonder Ticket to Ride (USA) Destination Tickets */
export const TTR_DESTINATION_TICKETS: readonly TtrTicketDef[] = [
  { id: "denver_el_paso", from: "denver", to: "el_paso", points: 4, spriteIdx: 6 },
  { id: "kansas_city_houston", from: "kansas_city", to: "houston", points: 5, spriteIdx: 11 },
  { id: "new_york_atlanta", from: "new_york", to: "atlanta", points: 6, spriteIdx: 17 },
  { id: "calgary_salt_lake_city", from: "calgary", to: "salt_lake_city", points: 7, spriteIdx: 2 },
  { id: "chicago_new_orleans", from: "chicago", to: "new_orleans", points: 7, spriteIdx: 3 },
  { id: "duluth_houston", from: "duluth", to: "houston", points: 8, spriteIdx: 9 },
  { id: "helena_los_angeles", from: "helena", to: "los_angeles", points: 8, spriteIdx: 10 },
  { id: "sault_st_marie_nashville", from: "sault_st_marie", to: "nashville", points: 8, spriteIdx: 21 },
  { id: "chicago_santa_fe", from: "chicago", to: "santa_fe", points: 9, spriteIdx: 4 },
  { id: "montreal_atlanta", from: "montreal", to: "atlanta", points: 9, spriteIdx: 15 },
  { id: "sault_st_marie_oklahoma_city", from: "sault_st_marie", to: "oklahoma_city", points: 9, spriteIdx: 22 },
  { id: "seattle_los_angeles", from: "seattle", to: "los_angeles", points: 9, spriteIdx: 23 },
  { id: "duluth_el_paso", from: "duluth", to: "el_paso", points: 10, spriteIdx: 8 },
  { id: "toronto_miami", from: "toronto", to: "miami", points: 10, spriteIdx: 25 },
  { id: "dallas_new_york", from: "dallas", to: "new_york", points: 11, spriteIdx: 5 },
  { id: "denver_pittsburgh", from: "denver", to: "pittsburgh", points: 11, spriteIdx: 7 },
  { id: "portland_phoenix", from: "portland", to: "phoenix", points: 11, spriteIdx: 19 },
  { id: "winnipeg_little_rock", from: "winnipeg", to: "little_rock", points: 11, spriteIdx: 29 },
  { id: "boston_miami", from: "boston", to: "miami", points: 12, spriteIdx: 0 },
  { id: "winnipeg_houston", from: "winnipeg", to: "houston", points: 12, spriteIdx: 28 },
  { id: "calgary_phoenix", from: "calgary", to: "phoenix", points: 13, spriteIdx: 1 },
  { id: "montreal_new_orleans", from: "montreal", to: "new_orleans", points: 13, spriteIdx: 16 },
  { id: "vancouver_santa_fe", from: "vancouver", to: "santa_fe", points: 13, spriteIdx: 27 },
  { id: "los_angeles_chicago", from: "los_angeles", to: "chicago", points: 16, spriteIdx: 12 },
  { id: "portland_nashville", from: "portland", to: "nashville", points: 17, spriteIdx: 18 },
  { id: "san_francisco_atlanta", from: "san_francisco", to: "atlanta", points: 17, spriteIdx: 20 },
  { id: "los_angeles_miami", from: "los_angeles", to: "miami", points: 20, spriteIdx: 13 },
  { id: "vancouver_montreal", from: "vancouver", to: "montreal", points: 20, spriteIdx: 26 },
  { id: "los_angeles_new_york", from: "los_angeles", to: "new_york", points: 21, spriteIdx: 14 },
  { id: "seattle_new_york", from: "seattle", to: "new_york", points: 22, spriteIdx: 24 },
];

export const TTR_TICKET_MAP: ReadonlyMap<string, TtrTicketDef> = new Map(
  TTR_DESTINATION_TICKETS.map((t) => [t.id, t])
);

export function getCityName(cityId: string): string {
  return TTR_CITY_MAP.get(cityId)?.name ?? cityId;
}
