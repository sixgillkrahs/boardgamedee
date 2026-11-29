export type DixitPlaceholderMotif =
  | "moon_ladder"
  | "floating_island"
  | "clockwork_owl"
  | "paper_boat"
  | "mirror_forest"
  | "lantern_whale"
  | "hourglass_desert"
  | "starry_umbrella"
  | "crystal_cage"
  | "bridge_clouds"
  | "violin_tree"
  | "keyhole_ocean"
  | "balloon_castle"
  | "spiral_lighthouse";

export interface DixitCardDef {
  id: string;
  number: number; // 1..84
  sheetIndex: number; // 0..6 (sheet-1.webp .. sheet-7.webp)
  col: number; // 0..3
  row: number; // 0..2
  titleVi: string;
  cluesVi: readonly [string, string, string];
  tags: readonly string[];
  motif: DixitPlaceholderMotif;
  palette: readonly [string, string, string, string]; // Fallback procedural palette
}

export interface DixitRabbitStyle {
  seatIndex: number; // 0..5
  colorHex: string;
  lightHex: string;
  darkHex: string;
  nameVi: string;
}

export const DIXIT_SHEET_COUNT = 7;
export const DIXIT_SHEET_COLS = 4;
export const DIXIT_SHEET_ROWS = 3;
export const DIXIT_CARDS_PER_SHEET = DIXIT_SHEET_COLS * DIXIT_SHEET_ROWS; // 12
export const DIXIT_TOTAL_CARDS = DIXIT_SHEET_COUNT * DIXIT_CARDS_PER_SHEET; // 84
export const DIXIT_WIN_SCORE = 30;

export const DIXIT_RABBIT_STYLES: readonly DixitRabbitStyle[] = [
  {
    seatIndex: 0,
    colorHex: "#f43f5e",
    lightHex: "#fda4af",
    darkHex: "#9f1239",
    nameVi: "Thỏ Hồng Hạc",
  },
  {
    seatIndex: 1,
    colorHex: "#f59e0b",
    lightHex: "#fde68a",
    darkHex: "#92400e",
    nameVi: "Thỏ Nắng Mai",
  },
  {
    seatIndex: 2,
    colorHex: "#10b981",
    lightHex: "#6ee7b7",
    darkHex: "#065f46",
    nameVi: "Thỏ Lục Bảo",
  },
  {
    seatIndex: 3,
    colorHex: "#38bdf8",
    lightHex: "#bae6fd",
    darkHex: "#075985",
    nameVi: "Thỏ Thiên Thanh",
  },
  {
    seatIndex: 4,
    colorHex: "#a855f7",
    lightHex: "#d8b4fe",
    darkHex: "#581c87",
    nameVi: "Thỏ Oải Hương",
  },
  {
    seatIndex: 5,
    colorHex: "#f1f5f9",
    lightHex: "#ffffff",
    darkHex: "#64748b",
    nameVi: "Thỏ Bạch Ngọc",
  },
];

interface RawCardSeed {
  titleVi: string;
  cluesVi: readonly [string, string, string];
  tags: readonly string[];
  motif: DixitPlaceholderMotif;
  palette: readonly [string, string, string, string];
}

const RAW_CARD_SEEDS: readonly RawCardSeed[] = [
  // ==================== SHEET 1 (1..12) ====================
  {
    titleVi: "Cầu Thang Lên Cánh Cửa Xanh",
    cluesVi: ["Bước vào miền bí ẩn", "Thế giới sau cánh cửa", "Lối đi trên mặt nước"],
    tags: ["cầu thang", "cửa", "xanh", "mây", "quý ông", "bước"],
    motif: "moon_ladder",
    palette: ["#1d4ed8", "#60a5fa", "#e0f2fe", "#0f172a"],
  },
  {
    titleVi: "Cuộc Vượt Ngục Vỏ Ốc",
    cluesVi: ["Thoát khỏi vỏ bọc", "Chậm mà vẫn trốn", "Tự do sau song sắt"],
    tags: ["ốc sên", "vượt ngục", "dây", "xích", "tự do", "nhà tù"],
    motif: "crystal_cage",
    palette: ["#78716c", "#eab308", "#fef08a", "#292524"],
  },
  {
    titleVi: "Thang Xoắn Giữa Đồi Xanh",
    cluesVi: ["Đường dài tới đỉnh", "Chậm rãi mà bền bỉ", "Vòng xoáy lên trời"],
    tags: ["cầu thang", "xoắn", "đồi", "ốc sên", "xanh", "cao"],
    motif: "spiral_lighthouse",
    palette: ["#065f46", "#38bdf8", "#fde68a", "#1e3a5f"],
  },
  {
    titleVi: "Nhạc Trưởng Của Bầy Chim",
    cluesVi: ["Bản hòa tấu thiên nhiên", "Chỉ huy giai điệu", "Giữa biển lúa vàng"],
    tags: ["nhạc trưởng", "chim", "nhạc", "nốt nhạc", "cây", "vàng"],
    motif: "violin_tree",
    palette: ["#1e3a8a", "#f59e0b", "#fef3c7", "#0f172a"],
  },
  {
    titleVi: "Đoàn Lính Chì Kéo Xe",
    cluesVi: ["Ông hoàng bé con", "Đi trên thảm đỏ", "Thế giới đồ chơi"],
    tags: ["lính chì", "xe", "thảm đỏ", "đồ chơi", "hoàng gia", "cậu bé"],
    motif: "balloon_castle",
    palette: ["#7f1d1d", "#d97706", "#fef08a", "#1c1917"],
  },
  {
    titleVi: "Mặt Trời Nhìn Biển Ô Dù",
    cluesVi: ["Trốn nắng hay trốn mưa", "Đám đông nhiều màu", "Ánh nhìn từ trên cao"],
    tags: ["mặt trời", "ô", "dù", "vàng", "xanh", "đám đông"],
    motif: "starry_umbrella",
    palette: ["#0369a1", "#38bdf8", "#fde047", "#1e1b4b"],
  },
  {
    titleVi: "Những Chiếc Mặt Nạ Kịch",
    cluesVi: ["Trăm bộ mặt cuộc đời", "Cười đấy mà khóc đấy", "Sân khấu cảm xúc"],
    tags: ["mặt nạ", "kịch", "cười", "buồn", "cảm xúc", "sân khấu"],
    motif: "mirror_forest",
    palette: ["#450a0a", "#78350f", "#fde68a", "#1c1917"],
  },
  {
    titleVi: "Giọt Thủy Tinh Chứa Thế Giới",
    cluesVi: ["Mỗi giọt một số phận", "Ký ức treo lơ lửng", "Thế giới thu nhỏ"],
    tags: ["giọt nước", "đỏ", "thủy tinh", "lửa", "cây", "rắn"],
    motif: "lantern_whale",
    palette: ["#7f1d1d", "#dc2626", "#fde047", "#450a0a"],
  },
  {
    titleVi: "Hai Chú Kiến Đấu Kiếm",
    cluesVi: ["Tranh giành vinh quang", "Đỉnh cao ngọt ngào", "Cuộc chiến tí hon"],
    tags: ["kiến", "kiếm", "đấu", "bánh", "vàng", "chiến đấu"],
    motif: "hourglass_desert",
    palette: ["#7c2d12", "#f59e0b", "#fef08a", "#292524"],
  },
  {
    titleVi: "Đấu Trường Ốc Sên",
    cluesVi: ["Trận đấu chậm nhất lịch sử", "Không khoan nhượng", "Giữa khán đài cổ"],
    tags: ["ốc sên", "đấu trường", "chiến đấu", "xanh", "cát", "đối đầu"],
    motif: "bridge_clouds",
    palette: ["#78350f", "#3b82f6", "#fde68a", "#1e293b"],
  },
  {
    titleVi: "Đôi Hoa Tai Hình Nhân",
    cluesVi: ["Kẻ bị treo lơ lửng", "Lời thì thầm bên tai", "Trong tầm kiểm soát"],
    tags: ["cô gái", "hoa tai", "hình nhân", "búp bê", "mắt", "điều khiển"],
    motif: "crystal_cage",
    palette: ["#0f766e", "#f59e0b", "#fef3c7", "#0f172a"],
  },
  {
    titleVi: "Gã Khổng Lồ Ăn Thành Phố",
    cluesVi: ["Lòng tham không đáy", "Cơn đói khổng lồ", "Ngôi nhà chỉ là món ăn"],
    tags: ["khổng lồ", "nhà", "thành phố", "ăn", "túi", "tham lam"],
    motif: "balloon_castle",
    palette: ["#78350f", "#ca8a04", "#fed7aa", "#292524"],
  },

  // ==================== SHEET 2 (13..24) ====================
  {
    titleVi: "Đôi Giày Múa Ba-Lê Hồng",
    cluesVi: ["Giấc mơ vũ công bị bỏ quên", "Nhịp điệu đã ngừng", "Dải ruy-băng hồng"],
    tags: ["giày", "múa", "hồng", "mạng nhện", "nghệ thuật", "ký ức"],
    motif: "violin_tree",
    palette: ["#1e1b4b", "#f472b6", "#fce7f3", "#270a0a"],
  },
  {
    titleVi: "Thỏ Hiệp Sĩ Trước Ba Cánh Cửa",
    cluesVi: ["Chọn lối nào bây giờ", "Ngã ba định mệnh", "Dũng cảm bước tới"],
    tags: ["thỏ", "hiệp sĩ", "kiếm", "cửa", "lựa chọn", "phiêu lưu"],
    motif: "keyhole_ocean",
    palette: ["#92400e", "#dc2626", "#fde68a", "#1e293b"],
  },
  {
    titleVi: "Bù Nhìn Giữa Đồng Hướng Dương",
    cluesVi: ["Người gác cánh đồng nắng", "Cười suốt cả mùa hè", "Đứng một mình giữa hoa"],
    tags: ["bù nhìn", "hướng dương", "hoa", "vàng", "cánh đồng", "nắng"],
    motif: "floating_island",
    palette: ["#0284c7", "#eab308", "#fef08a", "#14532d"],
  },
  {
    titleVi: "Bước Khỏi Rừng Cây Ăn Thịt",
    cluesVi: ["Thoát hiểm trong gang tấc", "Nguy hiểm ngay sau lưng", "Đi về phía hoàng hôn"],
    tags: ["cây ăn thịt", "hoàng hôn", "cậu bé", "nguy hiểm", "cam", "bước đi"],
    motif: "mirror_forest",
    palette: ["#9a3412", "#f59e0b", "#bbf7d0", "#064e3b"],
  },
  {
    titleVi: "Đóng Cánh Cho Bồ Câu Trắng",
    cluesVi: ["Kiến tạo tự do", "Chạm tay vào bầu trời", "Khởi đầu bay cao"],
    tags: ["thang", "chim", "bồ câu", "bướm", "trời", "tự do"],
    motif: "moon_ladder",
    palette: ["#1d4ed8", "#60a5fa", "#ffffff", "#0f172a"],
  },
  {
    titleVi: "Chiếc Túi Tham Ăn Đồ Đạc",
    cluesVi: ["Mớ hỗn độn bí mật", "Đổ hết tâm tư ra ngoài", "Chiếc túi biết cười"],
    tags: ["túi", "đồ đạc", "hỗn độn", "miệng", "cười", "bí mật"],
    motif: "lantern_whale",
    palette: ["#0e7490", "#67e8f9", "#fde68a", "#292524"],
  },
  {
    titleVi: "Đồng Hồ Cát Tuổi Tác",
    cluesVi: ["Thời gian không chờ ai", "Trẻ già cách nhau một dòng cát", "Mắc kẹt trong khoảnh khắc"],
    tags: ["đồng hồ cát", "thời gian", "bà cụ", "trẻ em", "cát", "đỏ"],
    motif: "hourglass_desert",
    palette: ["#7f1d1d", "#ea580c", "#fde68a", "#450a0a"],
  },
  {
    titleVi: "Bức Tượng Nhà Vua Hóa Thật",
    cluesVi: ["Trái tim bằng đá thức tỉnh", "Phép màu sống dậy", "Quyền uy hóa dịu dàng"],
    tags: ["vua", "tượng", "vương miện", "phép thuật", "đá", "sao"],
    motif: "floating_island",
    palette: ["#0369a1", "#93c5fd", "#fef08a", "#1e293b"],
  },
  {
    titleVi: "Cưỡi Ngựa Trắng Qua Cầu Vồng",
    cluesVi: ["Vượt qua vực thẳm khô cằn", "Hy vọng nối hai bờ", "Miền đất hứa xanh tươi"],
    tags: ["ngựa", "cầu vồng", "vực", "hy vọng", "xanh", "phiêu lưu"],
    motif: "bridge_clouds",
    palette: ["#15803d", "#38bdf8", "#fde047", "#422006"],
  },
  {
    titleVi: "Đỉnh Cao Chồng Sách Cổ Tích",
    cluesVi: ["Tri thức mở ra phép màu", "Lạc vào trang truyện", "Cúi nhìn điều kỳ diệu"],
    tags: ["sách", "cô tiên", "đọc", "tri thức", "cổ tích", "cao"],
    motif: "moon_ladder",
    palette: ["#44403c", "#d97706", "#fef08a", "#1c1917"],
  },
  {
    titleVi: "Nhiệt Kế Vỡ Giữa Đêm Trăng",
    cluesVi: ["Nóng giận tràn bờ", "Áp lực vượt giới hạn", "Vết thương đêm lạnh"],
    tags: ["nhiệt kế", "đỏ", "máu", "trăng", "nóng", "vỡ"],
    motif: "spiral_lighthouse",
    palette: ["#0f172a", "#1e3a5f", "#ef4444", "#450a0a"],
  },
  {
    titleVi: "Cánh Cổng Đá Mở Ra Bầu Trời",
    cluesVi: ["Lối thoát tới tự do", "Bên kia bức tường", "Bầu trời trong tầm mắt"],
    tags: ["cổng", "tường đá", "trời", "mây", "tự do", "xanh"],
    motif: "keyhole_ocean",
    palette: ["#334155", "#38bdf8", "#f8fafc", "#0f172a"],
  },

  // ==================== SHEET 3 (25..36) ====================
  {
    titleVi: "Vòng Đu Quay Dây Cót",
    cluesVi: ["Vòng lặp tuổi thơ", "Quay mãi không dừng", "Lễ hội hoàng hôn"],
    tags: ["đu quay", "ngựa gỗ", "lễ hội", "tuổi thơ", "dây cót", "vàng"],
    motif: "balloon_castle",
    palette: ["#b45309", "#0e7490", "#fef08a", "#1e293b"],
  },
  {
    titleVi: "Tủ Kính Cửa Hàng Đồ Chơi",
    cluesVi: ["Ước mơ sau lớp kính", "Chờ người đón về", "Ký ức trẻ thơ"],
    tags: ["đồ chơi", "búp bê", "xe cứu hỏa", "thỏ", "cửa sổ", "tuổi thơ"],
    motif: "crystal_cage",
    palette: ["#0e7490", "#facc15", "#f472b6", "#1e293b"],
  },
  {
    titleVi: "Bóng Con Sói Trên Tường",
    cluesVi: ["Nỗi sợ lớn hơn sự thật", "Chạy trốn bóng tối", "Sát cánh bên nhau"],
    tags: ["sói", "bóng tối", "trẻ em", "sợ hãi", "chạy", "đêm"],
    motif: "mirror_forest",
    palette: ["#1e293b", "#475569", "#cbd5e1", "#020617"],
  },
  {
    titleVi: "Mê Cung Hóa Bướm",
    cluesVi: ["Đi qua thử thách để trưởng thành", "Lối ra cho kẻ kiên nhẫn", "Biến hóa kỳ diệu"],
    tags: ["mê cung", "sâu", "bướm", "chim", "đường đi", "thử thách"],
    motif: "bridge_clouds",
    palette: ["#0f172a", "#ca8a04", "#f87171", "#1e293b"],
  },
  {
    titleVi: "Chú Chuột Thôi Miên Rắn",
    cluesVi: ["Kẻ yếu làm chủ cuộc chơi", "Nghìn lẻ một đêm", "Giai điệu mê hoặc"],
    tags: ["chuột", "rắn", "sáo", "cung điện", "nhạc", "thảm"],
    motif: "violin_tree",
    palette: ["#9a3412", "#38bdf8", "#fde68a", "#1e3a5f"],
  },
  {
    titleVi: "Hiệp Sĩ Tí Hon Trước Rồng Xanh",
    cluesVi: ["Lấy nhỏ thắng lớn", "Can đảm trước gã khổng lồ", "Cuộc đối đầu không cân sức"],
    tags: ["rồng", "hiệp sĩ", "kiếm", "dũng cảm", "xanh", "đỏ"],
    motif: "lantern_whale",
    palette: ["#991b1b", "#0284c7", "#fde047", "#1e3a5f"],
  },
  {
    titleVi: "Chiếc Nôi Giữa Rừng Tối",
    cluesVi: ["Sự ngây thơ nơi hoang vắng", "Bắt đầu hành trình cổ tích", "Ánh trắng giữa bóng đêm"],
    tags: ["nôi", "rừng", "em bé", "tối", "cây", "cô độc"],
    motif: "mirror_forest",
    palette: ["#1e293b", "#3f3f46", "#f8fafc", "#090d16"],
  },
  {
    titleVi: "Đôi Uyên Ương Trong Lồng Chim",
    cluesVi: ["Hạnh phúc hay giam cầm", "Ánh nhìn rình rập", "Hôn nhân trong chiếc lồng"],
    tags: ["lồng chim", "cô dâu", "mèo", "trăng", "tình yêu", "đêm"],
    motif: "crystal_cage",
    palette: ["#1e1b4b", "#312e81", "#fde047", "#0f172a"],
  },
  {
    titleVi: "Trái Tim Bốc Cháy Trong Lồng Kính",
    cluesVi: ["Đam mê bị kìm nén", "Nóng bỏng mà dễ vỡ", "Bảo vệ tình yêu"],
    tags: ["trái tim", "lửa", "kính", "đỏ", "yêu", "cháy"],
    motif: "crystal_cage",
    palette: ["#450a0a", "#991b1b", "#fde047", "#270a0a"],
  },
  {
    titleVi: "Thổi Bong Bóng Hành Tinh",
    cluesVi: ["Tạo ra cả vũ trụ riêng", "Ước mơ bay lên trời đêm", "Nhẹ tênh như bong bóng"],
    tags: ["bong bóng", "hành tinh", "đêm", "sao", "đồi", "ước mơ"],
    motif: "floating_island",
    palette: ["#0f172a", "#065f46", "#fbcfe8", "#1e1b4b"],
  },
  {
    titleVi: "Mèo Tiên Tri Và Bể Cá Vàng",
    cluesVi: ["Nhìn thấy tương lai ngon miệng", "Cám dỗ ngay trước mắt", "Quả cầu tiên tri"],
    tags: ["mèo", "cá vàng", "quả cầu", "tiên tri", "sao", "phép thuật"],
    motif: "lantern_whale",
    palette: ["#312e81", "#ea580c", "#bae6fd", "#1e1b4b"],
  },
  {
    titleVi: "Chú Mèo Họa Sĩ Vẽ Cá",
    cluesVi: ["Vẽ nên ước mơ của chính mình", "Nghệ thuật bước ra đời thực", "Tác phẩm sống động"],
    tags: ["mèo", "họa sĩ", "vẽ", "cá", "tranh", "nghệ thuật"],
    motif: "paper_boat",
    palette: ["#0f766e", "#38bdf8", "#fb923c", "#1e293b"],
  },

  // ==================== SHEET 4 (37..48) ====================
  {
    titleVi: "Bàn Tính Các Hành Tinh",
    cluesVi: ["Đếm sao trên trời", "Tính toán cả vũ trụ", "Sắp đặt định mệnh"],
    tags: ["bàn tính", "hành tinh", "vũ trụ", "sao", "toán", "đêm"],
    motif: "clockwork_owl",
    palette: ["#1e1b4b", "#1d4ed8", "#fb923c", "#0f172a"],
  },
  {
    titleVi: "Đầu Hươu Treo Tường Và Mèo Trắng",
    cluesVi: ["Ánh nhìn từ trên cao", "Chiến lợi phẩm buồn bã", "Im lặng đối diện"],
    tags: ["hươu", "mèo", "tường", "nhà", "nhìn", "trắng"],
    motif: "mirror_forest",
    palette: ["#78350f", "#d6d3d1", "#fef3c7", "#292524"],
  },
  {
    titleVi: "Ngồi Ghế Công Viên Đọc Bầu Trời",
    cluesVi: ["Bản tin của những vì sao", "Một mình giữa đêm yên", "Đọc vị tương lai"],
    tags: ["ghế", "đêm", "sao", "đọc báo", "một mình", "xanh"],
    motif: "moon_ladder",
    palette: ["#1e1b4b", "#0f766e", "#fde68a", "#0f172a"],
  },
  {
    titleVi: "Vén Lá Cỏ Bốn Lá",
    cluesVi: ["Đi tìm điều may mắn", "Thế giới tí hon trong đám cỏ", "Tò mò khám phá"],
    tags: ["cỏ bốn lá", "may mắn", "xanh", "lá", "nhìn", "khám phá"],
    motif: "keyhole_ocean",
    palette: ["#14532d", "#22c55e", "#fef08a", "#052e16"],
  },
  {
    titleVi: "Bím Tóc Đen Và Chiếc Vòng Vàng",
    cluesVi: ["Sợi dây ràng buộc quý giá", "Gắn kết bền chặt", "Vẻ đẹp dịu dàng"],
    tags: ["tóc", "vòng vàng", "vàng", "xanh ngọc", "gắn kết", "nhẫn"],
    motif: "crystal_cage",
    palette: ["#0f766e", "#eab308", "#fef08a", "#1c1917"],
  },
  {
    titleVi: "Mỏ Neo Giữa Sa Mạc Vàng",
    cluesVi: ["Đặt nhầm chỗ", "Mắc cạn giữa đời", "Biển xưa nay hóa cát"],
    tags: ["mỏ neo", "sa mạc", "cát", "vàng", "biển", "lạc chỗ"],
    motif: "hourglass_desert",
    palette: ["#0284c7", "#f59e0b", "#fef08a", "#0f172a"],
  },
  {
    titleVi: "Phù Thủy Nhỏ Trong Bóng Đèn",
    cluesVi: ["Ý tưởng chợt lóe sáng", "Tự thắp sáng bóng tối", "Ngọn nến hy vọng"],
    tags: ["bóng đèn", "phù thủy", "nến", "ánh sáng", "ý tưởng", "tối"],
    motif: "lantern_whale",
    palette: ["#0f172a", "#334155", "#fef08a", "#020617"],
  },
  {
    titleVi: "Nhà Giả Kim Pha Chế Tình Yêu",
    cluesVi: ["Công thức bí mật", "Phép màu trong phòng thí nghiệm", "Liều thuốc trái tim"],
    tags: ["giả kim", "thuốc", "phép thuật", "trái tim", "sách", "đỏ"],
    motif: "clockwork_owl",
    palette: ["#7f1d1d", "#b45309", "#fef08a", "#1c1917"],
  },
  {
    titleVi: "Chú Hề Buồn Dưới Đèn Sân Khấu",
    cluesVi: ["Cô đơn giữa ánh hào quang", "Tâm điểm của mọi ánh nhìn", "Nỗi buồn thầm lặng"],
    tags: ["chú hề", "đèn", "sân khấu", "cô đơn", "vàng", "trắng"],
    motif: "spiral_lighthouse",
    palette: ["#1c1917", "#eab308", "#fef9c3", "#090d16"],
  },
  {
    titleVi: "Khu Phố Của Những Quả Trứng",
    cluesVi: ["Thành phố mỏng manh", "Ấp ủ sự sống mới", "Những mái nhà lạ lùng"],
    tags: ["trứng", "nhà", "cửa sổ", "thành phố", "đèn", "sự sống"],
    motif: "balloon_castle",
    palette: ["#1e293b", "#f97316", "#fef08a", "#0f172a"],
  },
  {
    titleVi: "Vỏ Sò Khổng Lồ Bên Bờ Biển",
    cluesVi: ["Kho báu vừa mới mở", "Lời gọi từ đại dương", "Khám phá bất ngờ"],
    tags: ["vỏ sò", "biển", "cậu bé", "kho báu", "bãi biển", "xanh"],
    motif: "paper_boat",
    palette: ["#1d4ed8", "#d6d3d1", "#fde68a", "#0f172a"],
  },
  {
    titleVi: "Cơn Lốc Xoáy Trên Lòng Bàn Tay",
    cluesVi: ["Nắm giữ bão tố", "Sức mạnh hủy diệt trong tay", "Cơn giận sắp bùng nổ"],
    tags: ["lốc xoáy", "bàn tay", "bão", "gió", "cam", "sức mạnh"],
    motif: "spiral_lighthouse",
    palette: ["#c2410c", "#64748b", "#fed7aa", "#1e293b"],
  },

  // ==================== SHEET 5 (49..60) ====================
  {
    titleVi: "Giơ Cao Ngọn Đuốc Giữa Biển Sóng",
    cluesVi: ["Không bao giờ tắt hy vọng", "Kêu cứu giữa đại dương", "Ánh lửa kiên cường"],
    tags: ["đuốc", "lửa", "biển", "sóng", "cánh tay", "hy vọng"],
    motif: "spiral_lighthouse",
    palette: ["#1e3a8a", "#38bdf8", "#fde047", "#0f172a"],
  },
  {
    titleVi: "Váy Khung Lồng Dưới Đáy Biển",
    cluesVi: ["Đẹp lộng lẫy mà bị ràng buộc", "Bơi giữa những rào cản", "Nàng tiên cá hiện đại"],
    tags: ["váy", "lồng", "biển", "cá", "cô gái", "xanh"],
    motif: "crystal_cage",
    palette: ["#0c4a6e", "#155e75", "#fb923c", "#082f49"],
  },
  {
    titleVi: "Bông Cúc Trắng Trên Đất Nứt",
    cluesVi: ["Sức sống mãnh liệt", "Yêu hay không yêu", "Vươn lên từ khô cằn"],
    tags: ["hoa cúc", "trắng", "đất nứt", "hy vọng", "mạnh mẽ", "cánh hoa"],
    motif: "floating_island",
    palette: ["#0f172a", "#0f766e", "#ffffff", "#042f2e"],
  },
  {
    titleVi: "Bàn Tiệc Thịnh Soạn Đổ Tràn",
    cluesVi: ["No nê quá mức", "Tàn tiệc rồi ai dọn", "Xa hoa và lãng phí"],
    tags: ["bàn tiệc", "đồ ăn", "rượu", "nến", "lễ hội", "xa hoa"],
    motif: "balloon_castle",
    palette: ["#7f1d1d", "#0284c7", "#fde047", "#1e293b"],
  },
  {
    titleVi: "Lâu Đài Treo Dưới Khinh Khí Cầu",
    cluesVi: ["Xây lâu đài trên không", "Ngôi nhà biết bay", "Ước mơ vươn cao"],
    tags: ["lâu đài", "khinh khí cầu", "bay", "mây", "trời", "xanh"],
    motif: "balloon_castle",
    palette: ["#0369a1", "#38bdf8", "#f8fafc", "#0c4a6e"],
  },
  {
    titleVi: "Gà Cảnh Sát Và Quả Trứng Khổng Lồ",
    cluesVi: ["Chào đón thành viên đặc biệt", "Trật tự đội ngũ", "Bất ngờ sắp nở"],
    tags: ["gà", "trứng", "cảnh sát", "gà con", "vàng", "gia đình"],
    motif: "clockwork_owl",
    palette: ["#1e3a8a", "#f59e0b", "#fef08a", "#14532d"],
  },
  {
    titleVi: "Ngôi Nhà Búp Bê Nhiều Phòng",
    cluesVi: ["Cuộc sống trong khung nhỏ", "Một mình giữa căn nhà lớn", "Mái ấm tuổi thơ"],
    tags: ["nhà búp bê", "nhà", "cô bé", "phòng", "hồng", "gia đình"],
    motif: "floating_island",
    palette: ["#0e7490", "#fb7185", "#fde68a", "#4c0519"],
  },
  {
    titleVi: "Con Rối Gỗ Trên Ghế Vương Giả",
    cluesVi: ["Kẻ bù nhìn bị giật dây", "Quyền lực không thật", "Chờ được làm người"],
    tags: ["con rối", "gỗ", "ghế", "dây", "điều khiển", "vàng"],
    motif: "clockwork_owl",
    palette: ["#3b0764", "#ca8a04", "#fef08a", "#1c1917"],
  },
  {
    titleVi: "Kính Lúp Soi Đường Chỉ Tay",
    cluesVi: ["Đọc vị số phận", "Dòng sông trên bàn tay", "Chi tiết quyết định tương lai"],
    tags: ["bàn tay", "kính lúp", "chỉ tay", "định mệnh", "đỏ", "xanh"],
    motif: "keyhole_ocean",
    palette: ["#7f1d1d", "#fb923c", "#38bdf8", "#450a0a"],
  },
  {
    titleVi: "Con Dao Bị Dây Leo Quấn Chặt",
    cluesVi: ["Thiên nhiên hóa giải bạo lực", "Vũ khí bị lãng quên", "Bị trói buộc giữa rừng xanh"],
    tags: ["dao", "dây leo", "xanh", "rừng", "trói", "bị kẹt"],
    motif: "mirror_forest",
    palette: ["#052e16", "#16a34a", "#e2e8f0", "#022c22"],
  },
  {
    titleVi: "Ngọn Nến Cháy Dưới Sợi Dây Thừng",
    cluesVi: ["Ngàn cân treo sợi tóc", "Đếm ngược từng giây", "Nguy hiểm cận kề"],
    tags: ["nến", "lửa", "dây thừng", "nguy hiểm", "thời gian", "tối"],
    motif: "spiral_lighthouse",
    palette: ["#1c1917", "#78350f", "#fde047", "#090d16"],
  },
  {
    titleVi: "Chiếc La Bàn Cổ Trên Bản Đồ Rách",
    cluesVi: ["Tìm lại phương hướng", "Bắt đầu chuyến hải trình", "Đừng đánh mất kim chỉ nam"],
    tags: ["la bàn", "bản đồ", "du lịch", "phiêu lưu", "hướng đi", "cổ"],
    motif: "paper_boat",
    palette: ["#451a03", "#0284c7", "#fde68a", "#1c1917"],
  },

  // ==================== SHEET 6 (61..72) ====================
  {
    titleVi: "Giọt Mưa Chứa Hòn Đảo Xanh",
    cluesVi: ["Cả thiên đường trong giọt nước", "Mầm sống từ cơn mưa", "Thế giới trong veo"],
    tags: ["giọt mưa", "đảo", "nước", "xanh", "nhà", "mưa"],
    motif: "floating_island",
    palette: ["#1e3a8a", "#38bdf8", "#bbf7d0", "#0f172a"],
  },
  {
    titleVi: "Cô Gái Chơi Đàn Đại Hồ Cầm",
    cluesVi: ["Âm nhạc nhảy múa", "Giai điệu mang lại niềm vui", "Nốt nhạc có linh hồn"],
    tags: ["đàn", "cello", "nhạc", "cô gái", "nốt nhạc", "vui"],
    motif: "violin_tree",
    palette: ["#0f766e", "#b45309", "#fde68a", "#292524"],
  },
  {
    titleVi: "Cây Cổ Thụ Giấu Bó Hoa Sau Lưng",
    cluesVi: ["Món quà bất ngờ", "Vẻ ngoài khô khan nhưng ấm áp", "Lời tỏ tình ngại ngùng"],
    tags: ["cây", "hoa", "quà", "bất ngờ", "đường đá", "yêu"],
    motif: "violin_tree",
    palette: ["#1e3a8a", "#10b981", "#fde047", "#334155"],
  },
  {
    titleVi: "Bông Hoa Trắng Giữa Rừng Anh Túc Đỏ",
    cluesVi: ["Khác biệt giữa đám đông", "Một mình một lối", "Tinh khôi giữa rực rỡ"],
    tags: ["hoa", "trắng", "đỏ", "khác biệt", "cánh đồng", "xanh"],
    motif: "starry_umbrella",
    palette: ["#14532d", "#dc2626", "#ffffff", "#052e16"],
  },
  {
    titleVi: "Người Tù Nhân Mơ Mộng Trong Xà Lim",
    cluesVi: ["Thân bị giam nhưng tâm tự do", "Tia nắng cuối phòng tối", "Chờ ngày trở về"],
    tags: ["nhà tù", "xiềng xích", "cửa sổ", "nắng", "tự do", "buồn"],
    motif: "keyhole_ocean",
    palette: ["#1e293b", "#0e7490", "#fde68a", "#0f172a"],
  },
  {
    titleVi: "Mở Khóa Tâm Trí Tỏa Sáng",
    cluesVi: ["Chìa khóa của tri thức", "Mở mang đầu óc", "Ý tưởng bay ra ngoài"],
    tags: ["chìa khóa", "đầu", "tâm trí", "ánh sáng", "ý tưởng", "vàng"],
    motif: "keyhole_ocean",
    palette: ["#7f1d1d", "#eab308", "#fef9c3", "#450a0a"],
  },
  {
    titleVi: "Đồng Hồ Quả Quýt Bầu Trời Đêm",
    cluesVi: ["Thời gian ngừng trôi", "Đêm không có hồi kết", "Giữ cả bầu trời trong túi"],
    tags: ["đồng hồ", "trời đêm", "sao", "thời gian", "vàng", "vô tận"],
    motif: "clockwork_owl",
    palette: ["#78350f", "#0f172a", "#fef08a", "#1c1917"],
  },
  {
    titleVi: "Cây Mây Chứa Các Hành Tinh",
    cluesVi: ["Cây đời vươn tới vũ trụ", "Chinh phục bầu trời", "Khởi hành tới miền mới"],
    tags: ["cây", "mây", "hành tinh", "đại bàng", "cờ", "vàng"],
    motif: "floating_island",
    palette: ["#ca8a04", "#38bdf8", "#fef9c3", "#422006"],
  },
  {
    titleVi: "Ván Cờ Vua Dưới Cánh Hoa Rơi",
    cluesVi: ["Tình yêu là một ván cờ", "Đối đầu đầy lãng mạn", "Nước đi quyết định"],
    tags: ["cờ vua", "đôi nam nữ", "đèn", "hoa", "đối đầu", "lãng mạn"],
    motif: "bridge_clouds",
    palette: ["#1e293b", "#64748b", "#fde047", "#0f172a"],
  },
  {
    titleVi: "Sân Khấu Múa Rối Trong Tạp Dề",
    cluesVi: ["Câu chuyện của bà", "Hậu trường vui nhộn", "Ai đang kể chuyện ai"],
    tags: ["bà cụ", "sân khấu", "múa rối", "cổ tích", "cam", "kể chuyện"],
    motif: "balloon_castle",
    palette: ["#c2410c", "#15803d", "#fef08a", "#450a0a"],
  },
  {
    titleVi: "Chiếc Cân Lông Vũ Và Túi Vàng",
    cluesVi: ["Cái gì nhẹ mà lại nặng hơn", "Tiền không mua được tất cả", "Cân đong giá trị thật"],
    tags: ["cân", "lông vũ", "tiền", "vàng", "công lý", "nhẹ"],
    motif: "hourglass_desert",
    palette: ["#4a044e", "#78350f", "#fce7f3", "#1e1b4b"],
  },
  {
    titleVi: "Ngôi Nhà Hộp Nhạc Giữa Tuyết",
    cluesVi: ["Giai điệu mùa đông", "Ngôi nhà ấm áp giữa trời lạnh", "Quay ngược ký ức"],
    tags: ["hộp nhạc", "nhà", "tuyết", "xanh", "nhạc", "đông"],
    motif: "violin_tree",
    palette: ["#0369a1", "#bae6fd", "#ef4444", "#0c4a6e"],
  },

  // ==================== SHEET 7 (73..84) ====================
  {
    titleVi: "Nàng Tiên Kéo Cậu Bé Khỏi Quái Vật",
    cluesVi: ["Giải cứu phút chót", "Ranh giới sinh tử", "Phép màu cứu rỗi"],
    tags: ["quái vật", "nàng tiên", "cứu", "răng", "nguy hiểm", "xanh"],
    motif: "lantern_whale",
    palette: ["#064e3b", "#10b981", "#fde047", "#022c22"],
  },
  {
    titleVi: "Cô Gái Bên Trái Táo Vàng Khổng Lồ",
    cluesVi: ["Cám dỗ quá lớn", "Bất ngờ choáng ngợp", "Trái cấm trong truyện cổ"],
    tags: ["táo", "vàng", "cô gái", "váy", "đỏ", "cám dỗ"],
    motif: "floating_island",
    palette: ["#991b1b", "#ea580c", "#fef08a", "#450a0a"],
  },
  {
    titleVi: "Người Khổng Lồ Ngủ Trên Biển",
    cluesVi: ["Giấc ngủ bình yên", "Biển lặng lúc bình minh", "Thiên nhiên ôm ấp"],
    tags: ["ngủ", "biển", "thuyền", "bình minh", "khổng lồ", "bình yên"],
    motif: "paper_boat",
    palette: ["#0369a1", "#f59e0b", "#fef9c3", "#1e3a5f"],
  },
  {
    titleVi: "Cô Gái Áo Xanh Giữa Tuyết Trắng",
    cluesVi: ["Bước đi lạnh lẽo", "Chút hơi ấm giữa mùa đông", "Vết đỏ trên nền tuyết"],
    tags: ["tuyết", "cô gái", "lạnh", "hoa đỏ", "đông", "xanh"],
    motif: "mirror_forest",
    palette: ["#1e3a8a", "#e0f2fe", "#ef4444", "#0f172a"],
  },
  {
    titleVi: "Ngôi Nhà Bọ Rùa Khổng Lồ",
    cluesVi: ["Căn nhà di động", "Bí mật dưới lớp vỏ", "Quan sát từ bên trong"],
    tags: ["bọ rùa", "đỏ", "lá", "kính viễn vọng", "nhà", "côn trùng"],
    motif: "balloon_castle",
    palette: ["#15803d", "#dc2626", "#fde047", "#1c1917"],
  },
  {
    titleVi: "Ông Lão Mùa Thu Bằng Lá Vàng",
    cluesVi: ["Hòa làm một với mùa thu", "Lữ khách cô đơn", "Dấu vết của thời gian"],
    tags: ["lá vàng", "mùa thu", "ông lão", "núi", "đỏ", "đi bộ"],
    motif: "mirror_forest",
    palette: ["#7f1d1d", "#ea580c", "#fde047", "#1c1917"],
  },
  {
    titleVi: "Rơi Ngược Chiều Giữa Không Trung",
    cluesVi: ["Trái dấu hút nhau", "Lạc nhịp trong giây lát", "Thả mình rơi tự do"],
    tags: ["rơi", "bay", "đôi nam nữ", "ngược", "hồng", "tự do"],
    motif: "bridge_clouds",
    palette: ["#9f1239", "#fb7185", "#bae6fd", "#1e293b"],
  },
  {
    titleVi: "Cô Bé Trong Quả Cầu Tuyết",
    cluesVi: ["Thế giới an toàn nhưng chật hẹp", "Mùa hè giữa đêm đông", "Muốn bước ra ngoài"],
    tags: ["quả cầu tuyết", "nhà", "cô bé", "tuyết", "đêm", "kính"],
    motif: "crystal_cage",
    palette: ["#1e1b4b", "#38bdf8", "#fef08a", "#0f172a"],
  },
  {
    titleVi: "Trang Sách Hiệp Sĩ Và Quái Vật",
    cluesVi: ["Câu chuyện bước ra đời thật", "Cuộc chiến giữa thiện và ác", "Đọc sách như phiêu lưu"],
    tags: ["sách", "hiệp sĩ", "ngựa", "quái vật", "cổ tích", "phiêu lưu"],
    motif: "paper_boat",
    palette: ["#1e3a8a", "#e2e8f0", "#f59e0b", "#0f172a"],
  },
  {
    titleVi: "Con Quỷ Chui Ra Từ Viên Xúc Xắc",
    cluesVi: ["Trò chơi may rủi nguy hiểm", "Cạm bẫy của cờ bạc", "Mở chiếc hộp Pandora"],
    tags: ["xúc xắc", "quỷ", "đen", "may rủi", "cam", "nguy hiểm"],
    motif: "spiral_lighthouse",
    palette: ["#c2410c", "#f97316", "#fef3c7", "#090d16"],
  },
  {
    titleVi: "Cậu Bé Và Chú Gấu Bông Khóc",
    cluesVi: ["Lời tạm biệt tuổi thơ", "Làm tổn thương người bạn cũ", "Giọt nước mắt thầm lặng"],
    tags: ["gấu bông", "khóc", "cậu bé", "buồn", "tuổi thơ", "cam"],
    motif: "starry_umbrella",
    palette: ["#9a3412", "#ea580c", "#38bdf8", "#431407"],
  },
  {
    titleVi: "Người Giấy Bay Trong Gió",
    cluesVi: ["Tan biến theo cơn gió", "Mỏng manh như tờ giấy", "Bỏ lại từng trang quá khứ"],
    tags: ["giấy", "gió", "trắng", "người", "bay", "tan biến"],
    motif: "paper_boat",
    palette: ["#1e293b", "#64748b", "#f8fafc", "#0f172a"],
  },
];

export const DIXIT_CARDS: readonly DixitCardDef[] = RAW_CARD_SEEDS.map(
  (seed, idx) => {
    const num = idx + 1;
    const sheetIndex = Math.floor(idx / DIXIT_CARDS_PER_SHEET);
    const slotInSheet = idx % DIXIT_CARDS_PER_SHEET;
    return {
      id: `dixit_${String(num).padStart(2, "0")}`,
      number: num,
      sheetIndex,
      col: slotInSheet % DIXIT_SHEET_COLS,
      row: Math.floor(slotInSheet / DIXIT_SHEET_COLS),
      titleVi: seed.titleVi,
      cluesVi: seed.cluesVi,
      tags: seed.tags,
      motif: seed.motif,
      palette: seed.palette,
    };
  }
);

export const DIXIT_CARD_BY_ID: Record<string, DixitCardDef> =
  Object.fromEntries(DIXIT_CARDS.map((card) => [card.id, card]));

export function getDixitCardDef(cardId: string): DixitCardDef | undefined {
  return DIXIT_CARD_BY_ID[cardId];
}

export function getRabbitStyleForSeatIndex(index: number): DixitRabbitStyle {
  return DIXIT_RABBIT_STYLES[
    ((index % DIXIT_RABBIT_STYLES.length) + DIXIT_RABBIT_STYLES.length) %
      DIXIT_RABBIT_STYLES.length
  ];
}
