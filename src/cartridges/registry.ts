import type { GameCartridge } from "@/cartridges/types";
import { werewolfCartridge } from "@/cartridges/werewolf";
import { coupCartridge } from "@/cartridges/coup";
import { splendorCartridge } from "@/cartridges/splendor";
import { splendorDuelCartridge } from "@/cartridges/splendor-duel";
import { deadMansDrawCartridge } from "@/cartridges/dead-mans-draw";
import { kingOfTokyoDuelCartridge } from "@/cartridges/king-of-tokyo-duel";
import { heatCartridge } from "@/cartridges/heat";
import { implodingKittensCartridge } from "@/cartridges/imploding-kittens";
import { skyTeamCartridge } from "@/cartridges/sky-team";
import { carcassonneCartridge } from "@/cartridges/carcassonne";
import { carcassonneHgCartridge } from "@/cartridges/carcassonne-hg";
import { oneNightWerewolfCartridge } from "@/cartridges/one-night-werewolf";
import { patchworkCartridge } from "@/cartridges/patchwork";
import { sevenWondersDuelCartridge } from "@/cartridges/seven-wonders-duel";
import { dixitCartridge } from "@/cartridges/dixit";
import { arkNovaCartridge } from "@/cartridges/ark-nova";
import { jaipurCartridge } from "@/cartridges/jaipur";
import { seaSaltPaperCartridge } from "@/cartridges/sea-salt-paper";
import { unoCartridge } from "@/cartridges/uno";
import { azulCartridge } from "@/cartridges/azul";
import { ticketToRideCartridge } from "@/cartridges/ticket-to-ride";
import { sushiGoCartridge } from "@/cartridges/sushi-go";
import { kingOfTokyoCartridge } from "@/cartridges/king-of-tokyo";
import { citadelsDuelCartridge } from "@/cartridges/citadels-duel";
import { catanCartridge } from "@/cartridges/catan";
import { zucZacCartridge } from "@/cartridges/zuc-zac";
import { phucDungCartridge } from "@/cartridges/phuc-dung";
import { fridayCartridge } from "@/cartridges/friday";
import { tsuroCartridge } from "@/cartridges/tsuro";

export type CatalogCategory =
  | "duel"
  | "strategy"
  | "party"
  | "card"
  | "coop";

export interface CatalogEntry {
  cartridgeId: string;
  title: string;
  genreVi: string;
  categories: CatalogCategory[];
  subtitle: string;
  description: string;
  minSeats: number;
  maxSeats: number;
  seatsLabelVi?: string;
  available: boolean;
  badgeVi: string;
  accentColor: string;
  coverImage?: string;
  hidden?: boolean;
}

const CARTRIDGES = new Map<string, GameCartridge<any, any, any, any>>([
  [werewolfCartridge.cartridgeId, werewolfCartridge],
  [coupCartridge.cartridgeId, coupCartridge],
  [splendorCartridge.cartridgeId, splendorCartridge],
  [splendorDuelCartridge.cartridgeId, splendorDuelCartridge],
  [deadMansDrawCartridge.cartridgeId, deadMansDrawCartridge],
  [kingOfTokyoDuelCartridge.cartridgeId, kingOfTokyoDuelCartridge],
  [heatCartridge.cartridgeId, heatCartridge],
  [implodingKittensCartridge.cartridgeId, implodingKittensCartridge],
  [skyTeamCartridge.cartridgeId, skyTeamCartridge],
  [carcassonneCartridge.cartridgeId, carcassonneCartridge],
  [carcassonneHgCartridge.cartridgeId, carcassonneHgCartridge],
  [oneNightWerewolfCartridge.cartridgeId, oneNightWerewolfCartridge],
  [patchworkCartridge.cartridgeId, patchworkCartridge],
  [sevenWondersDuelCartridge.cartridgeId, sevenWondersDuelCartridge],
  [dixitCartridge.cartridgeId, dixitCartridge],
  [arkNovaCartridge.cartridgeId, arkNovaCartridge],
  [jaipurCartridge.cartridgeId, jaipurCartridge],
  [seaSaltPaperCartridge.cartridgeId, seaSaltPaperCartridge],
  [unoCartridge.cartridgeId, unoCartridge],
  [azulCartridge.cartridgeId, azulCartridge],
  [ticketToRideCartridge.cartridgeId, ticketToRideCartridge],
  [sushiGoCartridge.cartridgeId, sushiGoCartridge],
  [kingOfTokyoCartridge.cartridgeId, kingOfTokyoCartridge],
  [citadelsDuelCartridge.cartridgeId, citadelsDuelCartridge],
  [catanCartridge.cartridgeId, catanCartridge],
  [zucZacCartridge.cartridgeId, zucZacCartridge],
  [phucDungCartridge.cartridgeId, phucDungCartridge],
  [fridayCartridge.cartridgeId, fridayCartridge],
  [tsuroCartridge.cartridgeId, tsuroCartridge],
]);

export function getCartridge(
  cartridgeId: string
): GameCartridge<any, any, any, any> | null {
  return CARTRIDGES.get(cartridgeId) ?? null;
}

export function registerCartridge(
  cartridge: GameCartridge<any, any, any, any>
): void {
  CARTRIDGES.set(cartridge.cartridgeId, cartridge);
}

export function listCartridges(): CatalogEntry[] {
  const entries: CatalogEntry[] = [
    {
      cartridgeId: werewolfCartridge.cartridgeId,
      title: werewolfCartridge.title,
      genreVi: "Suy luận xã hội • Ẩn vai trò",
      categories: ["party"],
      subtitle: werewolfCartridge.subtitle,
      description: werewolfCartridge.description,
      minSeats: werewolfCartridge.minSeats,
      maxSeats: werewolfCartridge.maxSeats,
      available: true,
      badgeVi: "Đang mở • Canvas 2D",
      accentColor: "#f59e0b",
      coverImage: "/covers/werewolf-cover.webp",
    },
    {
      cartridgeId: coupCartridge.cartridgeId,
      title: coupCartridge.title,
      genreVi: "Đấu trí • Thao túng",
      categories: ["party", "card"],
      subtitle: coupCartridge.subtitle,
      description: coupCartridge.description,
      minSeats: coupCartridge.minSeats,
      maxSeats: coupCartridge.maxSeats,
      available: true,
      badgeVi: "Đang mở • Canvas 2D",
      accentColor: "#a855f7",
      coverImage: "/covers/coup-pixel.png",
    },
    {
      cartridgeId: splendorCartridge.cartridgeId,
      title: splendorCartridge.title,
      genreVi: "Chiến thuật • Thu thập đá quý",
      categories: ["strategy"],
      subtitle: splendorCartridge.subtitle,
      description: splendorCartridge.description,
      minSeats: splendorCartridge.minSeats,
      maxSeats: splendorCartridge.maxSeats,
      available: true,
      badgeVi: "Đang mở • Pixel 2D",
      accentColor: "#10b981",
      coverImage: "/covers/splendor-pixel.png",
    },
    {
      cartridgeId: splendorDuelCartridge.cartridgeId,
      title: splendorDuelCartridge.title,
      genreVi: "Đối kháng 1v1 • Đá quý 5×5",
      categories: ["duel", "strategy"],
      subtitle: splendorDuelCartridge.subtitle,
      description: splendorDuelCartridge.description,
      minSeats: splendorDuelCartridge.minSeats,
      maxSeats: splendorDuelCartridge.maxSeats,
      available: true,
      badgeVi: "Đang mở • Pixel 2D",
      accentColor: "#ec4899",
      coverImage: "/covers/splendor-duel-pixel.png",
    },
    {
      cartridgeId: deadMansDrawCartridge.cartridgeId,
      title: deadMansDrawCartridge.title,
      genreVi: "Cược may rủi • Hải tặc",
      categories: ["card"],
      subtitle: deadMansDrawCartridge.subtitle,
      description: deadMansDrawCartridge.description,
      minSeats: deadMansDrawCartridge.minSeats,
      maxSeats: deadMansDrawCartridge.maxSeats,
      available: true,
      badgeVi: "Đang mở • Pixel 2D",
      accentColor: "#f59e0b",
      coverImage: "/covers/dead-mans-draw-cover.webp",
    },
    {
      cartridgeId: kingOfTokyoDuelCartridge.cartridgeId,
      title: kingOfTokyoDuelCartridge.title,
      genreVi: "Đối kháng 1v1 • Kaiju Xúc Xắc",
      categories: ["duel"],
      subtitle: kingOfTokyoDuelCartridge.subtitle,
      description: kingOfTokyoDuelCartridge.description,
      minSeats: kingOfTokyoDuelCartridge.minSeats,
      maxSeats: kingOfTokyoDuelCartridge.maxSeats,
      available: true,
      badgeVi: "Đang mở • Pixel 2D",
      accentColor: "#f97316",
      coverImage: "/covers/king-of-tokyo-duel-pixel.png",
    },
    {
      cartridgeId: heatCartridge.cartridgeId,
      title: heatCartridge.title,
      genreVi: "Đua xe F1 • Quản lý nhiệt & Núp gió",
      categories: ["strategy", "card"],
      subtitle: heatCartridge.subtitle,
      description: heatCartridge.description,
      minSeats: heatCartridge.minSeats,
      maxSeats: heatCartridge.maxSeats,
      available: true,
      badgeVi: "Đang mở • Canvas 2D",
      accentColor: "#ef4444",
      coverImage: "/covers/heat-pixel.png",
    },
    {
      cartridgeId: implodingKittensCartridge.cartridgeId,
      title: implodingKittensCartridge.title,
      genreVi: "Rút bài sinh tồn • 6 Bản mở rộng Mèo Nổ",
      categories: ["card", "party"],
      subtitle: implodingKittensCartridge.subtitle,
      description: implodingKittensCartridge.description,
      minSeats: implodingKittensCartridge.minSeats,
      maxSeats: implodingKittensCartridge.maxSeats,
      available: true,
      badgeVi: "Đang mở • Full 5 DLC",
      accentColor: "#a855f7",
      coverImage: "/covers/imploding-kittens-pixel.png",
    },
    {
      cartridgeId: skyTeamCartridge.cartridgeId,
      title: skyTeamCartridge.title,
      genreVi: "Hợp tác 2 người • Hạ cánh máy bay",
      categories: ["coop", "strategy"],
      subtitle: skyTeamCartridge.subtitle,
      description: skyTeamCartridge.description,
      minSeats: skyTeamCartridge.minSeats,
      maxSeats: skyTeamCartridge.maxSeats,
      available: true,
      badgeVi: "Đang mở • Canvas 2D",
      accentColor: "#38bdf8",
      coverImage: "/covers/sky-team-cover.jpg",
    },
    {
      cartridgeId: carcassonneCartridge.cartridgeId,
      title: carcassonneCartridge.title,
      genreVi: "Xếp bản đồ • Chiến thuật trung cổ",
      categories: ["strategy"],
      subtitle: carcassonneCartridge.subtitle,
      description: carcassonneCartridge.description,
      minSeats: carcassonneCartridge.minSeats,
      maxSeats: carcassonneCartridge.maxSeats,
      available: true,
      badgeVi: "Đang mở • Bản C3 (Sông & Tu viện trưởng)",
      accentColor: "#84cc16",
      coverImage: "/covers/carcassonne-cover.jpg",
    },
    {
      cartridgeId: oneNightWerewolfCartridge.cartridgeId,
      title: oneNightWerewolfCartridge.title,
      genreVi: "Suy luận tốc độ • Tráo vai 1 đêm",
      categories: ["party"],
      subtitle: oneNightWerewolfCartridge.subtitle,
      description: oneNightWerewolfCartridge.description,
      minSeats: oneNightWerewolfCartridge.minSeats,
      maxSeats: oneNightWerewolfCartridge.maxSeats,
      available: true,
      badgeVi: "Đang mở • 16 Vai Trò Gốc",
      accentColor: "#c084fc",
      coverImage: "/covers/one-night-werewolf-cover.jpg",
    },
    {
      cartridgeId: patchworkCartridge.cartridgeId,
      title: patchworkCartridge.title,
      genreVi: "Đối kháng 1v1 • Ghép Chăn Polyomino",
      categories: ["duel", "strategy"],
      subtitle: patchworkCartridge.subtitle,
      description: patchworkCartridge.description,
      minSeats: patchworkCartridge.minSeats,
      maxSeats: patchworkCartridge.maxSeats,
      available: true,
      badgeVi: "Đang mở • Pixel 2D",
      accentColor: "#f59e0b",
      coverImage: "/covers/patchwork-cover.webp",
    },
    {
      cartridgeId: sevenWondersDuelCartridge.cartridgeId,
      title: sevenWondersDuelCartridge.title,
      genreVi: "Đối kháng 1v1 • Đế Chế & Kỳ Quan",
      categories: ["duel", "strategy"],
      subtitle: sevenWondersDuelCartridge.subtitle,
      description: sevenWondersDuelCartridge.description,
      minSeats: sevenWondersDuelCartridge.minSeats,
      maxSeats: sevenWondersDuelCartridge.maxSeats,
      available: true,
      badgeVi: "Đang mở • 2D Cel-Shaded + Pantheon",
      accentColor: "#f59e0b",
      coverImage: "/covers/seven-wonders-duel-cover.webp",
    },
    {
      cartridgeId: dixitCartridge.cartridgeId,
      title: dixitCartridge.title,
      genreVi: "Kể chuyện siêu thực • Đoán ý",
      categories: ["party"],
      subtitle: dixitCartridge.subtitle,
      description: dixitCartridge.description,
      minSeats: dixitCartridge.minSeats,
      maxSeats: dixitCartridge.maxSeats,
      available: true,
      badgeVi: "Đang mở • Dixit Classic 3-6 Người",
      accentColor: "#a855f7",
      coverImage: "/covers/dixit-cover.webp?v=2",
    },
    {
      cartridgeId: arkNovaCartridge.cartridgeId,
      title: arkNovaCartridge.title,
      genreVi: "Chiến thuật Euro • Xây Sở Thú & Bảo Tồn",
      categories: ["strategy", "card"],
      subtitle: arkNovaCartridge.subtitle,
      description: arkNovaCartridge.description,
      minSeats: arkNovaCartridge.minSeats,
      maxSeats: arkNovaCartridge.maxSeats,
      available: true,
      badgeVi: "Đang mở • Pixel 2D • 4 Bản Đồ",
      accentColor: "#10b981",
      coverImage: "/covers/ark-nova-cover.webp",
    },
    {
      cartridgeId: jaipurCartridge.cartridgeId,
      title: jaipurCartridge.title,
      genreVi: "Đối kháng 1v1 • Chợ Giao Thương",
      categories: ["duel", "card", "strategy"],
      subtitle: jaipurCartridge.subtitle,
      description: jaipurCartridge.description,
      minSeats: jaipurCartridge.minSeats,
      maxSeats: jaipurCartridge.maxSeats,
      available: true,
      badgeVi: "Đang mở • Canvas 2D • Best of 3",
      accentColor: "#d97706",
      coverImage: "/covers/jaipur-cover.webp",
    },
    {
      cartridgeId: seaSaltPaperCartridge.cartridgeId,
      title: seaSaltPaperCartridge.title,
      genreVi: "Đối kháng 2–4 người • Thu thập & Điểm dừng",
      categories: ["duel", "card", "strategy"],
      subtitle: seaSaltPaperCartridge.subtitle,
      description: seaSaltPaperCartridge.description,
      minSeats: seaSaltPaperCartridge.minSeats,
      maxSeats: seaSaltPaperCartridge.maxSeats,
      available: true,
      badgeVi: "Đang mở • Canvas 2D • 58 Lá",
      accentColor: "#0d9488",
    },
    {
      cartridgeId: unoCartridge.cartridgeId,
      title: unoCartridge.title,
      genreVi: "Bài Tiệc Tùng • Luật 7–0 & UNO Flip!",
      categories: ["party", "card"],
      subtitle: unoCartridge.subtitle,
      description: unoCartridge.description,
      minSeats: unoCartridge.minSeats,
      maxSeats: unoCartridge.maxSeats,
      available: true,
      badgeVi: "Đang mở • Classic 7–0 & UNO Flip!",
      accentColor: "#D72600",
      coverImage: "/covers/uno-cover.jpg",
    },
    {
      cartridgeId: azulCartridge.cartridgeId,
      title: azulCartridge.title,
      genreVi: "Chiến thuật trừu tượng • Ốp Gạch Azulejo",
      categories: ["strategy"],
      subtitle: azulCartridge.subtitle,
      description: azulCartridge.description,
      minSeats: azulCartridge.minSeats,
      maxSeats: azulCartridge.maxSeats,
      available: true,
      badgeVi: "Đang mở • Tường Màu & Tường Xám",
      accentColor: "#0284c7",
      coverImage: "/covers/azul-cover.webp",
    },
    {
      cartridgeId: ticketToRideCartridge.cartridgeId,
      title: ticketToRideCartridge.title,
      genreVi: "Chiến thuật • Nối Đường Ray Bắc Mỹ",
      categories: ["strategy", "card"],
      subtitle: ticketToRideCartridge.subtitle,
      description: ticketToRideCartridge.description,
      minSeats: ticketToRideCartridge.minSeats,
      maxSeats: ticketToRideCartridge.maxSeats,
      available: true,
      badgeVi: "Đang mở • Bản đồ 36 Thành Phố",
      accentColor: "#d97706",
      coverImage: "/covers/ticket-to-ride-cover.webp",
    },
    {
      cartridgeId: sushiGoCartridge.cartridgeId,
      title: sushiGoCartridge.title,
      genreVi: "Chọn & Chuyền Bài • Tiệc Tùng 2D Kawaii",
      categories: ["card", "party"],
      subtitle: sushiGoCartridge.subtitle,
      description: sushiGoCartridge.description,
      minSeats: sushiGoCartridge.minSeats,
      maxSeats: sushiGoCartridge.maxSeats,
      available: true,
      badgeVi: "Mới • 108 Lá Chính Thức",
      accentColor: "#ef4444",
      coverImage: "/covers/sushi-go-cover.webp",
    },
    {
      cartridgeId: kingOfTokyoCartridge.cartridgeId,
      title: kingOfTokyoCartridge.title,
      genreVi: "Đại Chiến Kaiju • 2–6 Người & 66 Thẻ Power",
      categories: ["party", "strategy", "card"],
      subtitle: kingOfTokyoCartridge.subtitle,
      description: kingOfTokyoCartridge.description,
      minSeats: kingOfTokyoCartridge.minSeats,
      maxSeats: kingOfTokyoCartridge.maxSeats,
      available: true,
      badgeVi: "Mới • 2–6P • 66 Thẻ 2nd Ed",
      accentColor: "#f43f5e",
      coverImage: "/covers/king-of-tokyo-cover.webp",
      hidden: true,
    },
    {
      cartridgeId: citadelsDuelCartridge.cartridgeId,
      title: citadelsDuelCartridge.title,
      genreVi: "Đối kháng 1v1 • Thành Phố 4×4 & Hội Đồng 9 Ghế",
      categories: ["duel", "strategy", "card"],
      subtitle: citadelsDuelCartridge.subtitle,
      description: citadelsDuelCartridge.description,
      minSeats: citadelsDuelCartridge.minSeats,
      maxSeats: citadelsDuelCartridge.maxSeats,
      available: true,
      badgeVi: "Mới • Việt Hóa 100% • 1v1",
      accentColor: "#eab308",
      coverImage: "/covers/citadels-duel-cover.webp?v=3",
    },
    {
      cartridgeId: catanCartridge.cartridgeId,
      title: catanCartridge.title,
      genreVi: "Chiến thuật kinh điển • Khai hoang, Giao thương & Xây dựng",
      categories: ["strategy", "party"],
      subtitle: catanCartridge.subtitle,
      description: catanCartridge.description,
      minSeats: catanCartridge.minSeats,
      maxSeats: catanCartridge.maxSeats,
      available: true,
      badgeVi: "Mới • Việt Hóa 100% • 2–4P",
      accentColor: "#f59e0b",
      coverImage: "/covers/catan-cover.webp?v=3",
    },
    {
      cartridgeId: zucZacCartridge.cartridgeId,
      title: zucZacCartridge.title,
      genreVi: "Tiệc tùng thuần Việt • 5 Xúc Xắc & 38 Lá Bài Mục Tiêu",
      categories: ["party", "card"],
      subtitle: zucZacCartridge.subtitle,
      description: zucZacCartridge.description,
      minSeats: zucZacCartridge.minSeats,
      maxSeats: zucZacCartridge.maxSeats,
      available: true,
      badgeVi: "Mới • 1–6P • 4 Chế Độ",
      accentColor: "#f59e0b",
      coverImage: "/covers/zuc-zac-cover.webp?v=2",
    },
    {
      cartridgeId: carcassonneHgCartridge.cartridgeId,
      title: carcassonneHgCartridge.title,
      genreVi: "Đặt Mảnh Tiền Sử • Rừng Menhir, Chòi Cá & Thợ Săn",
      categories: ["strategy"],
      subtitle: carcassonneHgCartridge.subtitle,
      description: carcassonneHgCartridge.description,
      minSeats: carcassonneHgCartridge.minSeats,
      maxSeats: carcassonneHgCartridge.maxSeats,
      available: true,
      badgeVi: "Mới • 95 Mảnh • 2nd Edition",
      accentColor: "#16a34a",
      coverImage: "/covers/carcassonne-hg-cover.webp?v=3",
    },
    {
      cartridgeId: phucDungCartridge.cartridgeId,
      title: phucDungCartridge.title,
      genreVi: "Chiến thuật Euro Việt Nam • Điện Kiến Trung & Xưởng Gốm",
      categories: ["strategy", "card"],
      subtitle: phucDungCartridge.subtitle,
      description: phucDungCartridge.description,
      minSeats: phucDungCartridge.minSeats,
      maxSeats: phucDungCartridge.maxSeats,
      available: true,
      badgeVi: "Mới • Việt Hóa 100% • 2–4P",
      accentColor: "#b45309",
      coverImage: "/covers/phuc-dung-cover.webp?v=2",
    },
    {
      cartridgeId: fridayCartridge.cartridgeId,
      title: fridayCartridge.title,
      genreVi: "Xây bộ bài Solo • Sinh tồn đảo hoang",
      categories: ["strategy", "card"],
      subtitle: fridayCartridge.subtitle,
      description: fridayCartridge.description,
      minSeats: fridayCartridge.minSeats,
      maxSeats: fridayCartridge.maxSeats,
      seatsLabelVi: "1 người (Solo)",
      available: true,
      badgeVi: "Đang mở • Solo Sakuga 2D",
      accentColor: "#16a34a",
      coverImage: "/covers/friday-cover.png",
    },
    {
      cartridgeId: tsuroCartridge.cartridgeId,
      title: tsuroCartridge.title,
      genreVi: "Chiến thuật trừu tượng • Nối Đường & Loại Quân",
      categories: ["strategy"],
      subtitle: tsuroCartridge.subtitle,
      description: tsuroCartridge.description,
      minSeats: tsuroCartridge.minSeats,
      maxSeats: tsuroCartridge.maxSeats,
      available: true,
      badgeVi: "Mới • 2–8P • 6×6 & 35 Mảnh Đường",
      accentColor: "#0d9488",
      coverImage: "/covers/tsuro-cover.png",
    },
  ];
  return entries.filter((entry) => !entry.hidden);
}
