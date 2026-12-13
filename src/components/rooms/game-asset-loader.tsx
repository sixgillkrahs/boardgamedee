"use client";

import React, { useEffect, useState } from "react";

interface AssetItem {
  url: string;
  labelVi: string;
}

interface CartridgeAssetPack {
  titleVi: string;
  assets: AssetItem[];
}

const CARTRIDGE_ASSETS: Record<string, CartridgeAssetPack> = {
  carcassonne: {
    titleVi: "Carcassonne",
    assets: [
      { url: "/sprites/carcassonne-tiles.webp", labelVi: "Bản đồ 84 mảnh đất & sông" },
      { url: "/sprites/carcassonne-meeples.png", labelVi: "Bộ quân Meeple & Tu viện trưởng" },
      { url: "/sprites/carcassonne-tile-back.png", labelVi: "Mặt lưng chồng mảnh đất" },
      { url: "/sprites/carcassonne-lobby-bg.webp", labelVi: "Ảnh nền sảnh Carcassonne" },
    ],
  },
  "one-night-werewolf": {
    titleVi: "One Night Ultimate Werewolf",
    assets: [
      { url: "/sprites/onuw-cards-pixel.png", labelVi: "Bộ 12 vai trò & mặt lưng thẻ" },
      { url: "/covers/one-night-werewolf-cover.jpg", labelVi: "Ảnh bìa Ma Sói Một Đêm" },
    ],
  },
  "sky-team": {
    titleVi: "Sky Team",
    assets: [
      { url: "/sprites/sky-team-board.png", labelVi: "Bảng điều khiển buồng lái" },
      { url: "/sprites/sky-team-airports.png", labelVi: "Bản đồ đường bay & sân bay" },
      { url: "/sprites/sky-team-altitude.png", labelVi: "Thước độ cao hạ cánh" },
      { url: "/sprites/sky-team-dice.png", labelVi: "Bộ xúc xắc Cơ trưởng & Cơ phó" },
      { url: "/sprites/sky-team-role-pilot.png", labelVi: "Bảng vai trò Cơ trưởng" },
      { url: "/sprites/sky-team-role-copilot.png", labelVi: "Bảng vai trò Cơ phó" },
      { url: "/sprites/sky-team-bg.jpg", labelVi: "Nền buồng lái" },
      { url: "/sprites/sky-team-axis-plane.png", labelVi: "Mô hình thăng bằng cánh" },
      { url: "/sprites/sky-team-switch.png", labelVi: "Công tắc hệ thống" },
      { url: "/sprites/sky-team-tokens.png", labelVi: "Token Cà phê & Đổi xúc xắc" },
      { url: "/sprites/sky-team-markers.png", labelVi: "Điểm đánh dấu phanh & cánh tà" },
      { url: "/sprites/sky-team-fuel.png", labelVi: "Module nhiên liệu" },
      { url: "/sprites/sky-team-fuel-marker.png", labelVi: "Kim nhiên liệu" },
      { url: "/sprites/sky-team-wind.png", labelVi: "Module gió ngang" },
      { url: "/sprites/sky-team-wind-plane.png", labelVi: "Biểu tượng hướng gió" },
      { url: "/sprites/sky-team-intern.png", labelVi: "Module thực tập sinh" },
      { url: "/sprites/sky-team-intern-badges.png", labelVi: "Huy hiệu thực tập sinh" },
      { url: "/sprites/sky-team-intern-marker.png", labelVi: "Điểm thực tập sinh" },
    ],
  },
  "king-of-tokyo-duel": {
    titleVi: "King of Tokyo: Duel",
    assets: [
      { url: "/sprites/kot-duel-board-map-pixel.png", labelVi: "Bản đồ Tokyo" },
      { url: "/sprites/kot-duel-boards-pixel.png", labelVi: "Bảng quái thú Kaiju" },
      { url: "/sprites/kot-duel-power-cards-vi.webp", labelVi: "Thẻ sức mạnh Việt hóa" },
      { url: "/sprites/kot-duel-monsters-pixel.png", labelVi: "Nhân vật Kaiju" },
      { url: "/sprites/kot-duel-buzz-tiles-pixel.png", labelVi: "Mảnh Buzz đặc biệt" },
      { url: "/sprites/kot-duel-hp-dials-pixel.png", labelVi: "Đồng hồ máu HP" },
      { url: "/sprites/kot-duel-card-back-pixel.png", labelVi: "Mặt lưng thẻ bài" },
      { url: "/sprites/kot-duel-lobby-bg.webp", labelVi: "Ảnh nền sảnh Tokyo" },
      { url: "/sprites/kot-duel-match-bg.webp", labelVi: "Ảnh nền trận đấu" },
      { url: "/sprites/kot-duel-buzz-medallions-pixel.png", labelVi: "Huy hiệu Buzz" },
      { url: "/sprites/kot-duel-dice-pixel.png", labelVi: "Xúc xắc Đỏ & Trắng" },
      { url: "/sprites/kot-duel-energy-cube-pixel.png", labelVi: "Khối năng lượng" },
      { url: "/sprites/kot-duel-icons-pixel.png", labelVi: "Biểu tượng chiến đấu" },
      { url: "/sprites/kot-duel-tokens-pixel.png", labelVi: "Token đặc biệt" },
    ],
  },
  heat: {
    titleVi: "Heat: Pedal to the Metal",
    assets: [
      { url: "/sprites/heat-cards-atlas.jpg", labelVi: "Bộ bài tốc độ & nhiệt" },
      { url: "/sprites/heat-player-mat.jpg", labelVi: "Bảng điều khiển xe đua" },
      { url: "/sprites/heat-track-usa.jpg", labelVi: "Đường đua USA" },
      { url: "/sprites/heat-track-south-africa.jpg", labelVi: "Đường đua South Africa" },
      { url: "/sprites/heat-track-deutschland.jpg", labelVi: "Đường đua Deutschland" },
    ],
  },
  "imploding-kittens": {
    titleVi: "Imploding Kittens",
    assets: [
      { url: "/sprites/ik-atlas-core.webp", labelVi: "Bộ bài Mèo Nổ gốc" },
      { url: "/sprites/ik-atlas-zombie.webp", labelVi: "Bản mở rộng Zombie" },
      { url: "/sprites/ik-atlas-barking.webp", labelVi: "Bản mở rộng Barking" },
      { url: "/sprites/ik-atlas-good-vs-evil.webp", labelVi: "Bản mở rộng Good vs. Evil" },
      { url: "/sprites/ik-atlas-imploding.webp", labelVi: "Bản mở rộng Imploding" },
      { url: "/sprites/ik-atlas-streaking.webp", labelVi: "Bản mở rộng Streaking" },
      { url: "/sprites/ik-atlas-pokepri.webp", labelVi: "Bản mở rộng Pokepri" },
      { url: "/sprites/ik-lobby-bg.webp", labelVi: "Ảnh nền sảnh Mèo Nổ" },
      { url: "/sprites/ik-player-cats.webp", labelVi: "Nhân vật Mèo ngồi đánh bài" },
      { url: "/sprites/ik-explode-rocket-cat.webp", labelVi: "Hiệu ứng Mèo Nổ lao ra" },
      { url: "/sprites/imploding-kittens-logo.jpg", labelVi: "Biểu tượng trò chơi" },
    ],
  },
  "splendor-duel": {
    titleVi: "Splendor Duel",
    assets: [
      { url: "/sprites/splendor-duel-cards-pixel.png", labelVi: "Bộ thẻ đá quý & quý tộc" },
      { url: "/sprites/splendor-duel-tokens-pixel.png", labelVi: "Ngọc trai & token đá quý" },
    ],
  },
  "dead-mans-draw": {
    titleVi: "Dead Man's Draw",
    assets: [
      { url: "/sprites/dead-mans-draw-cards-pixel.png", labelVi: "Bộ 60 lá kho báu hải tặc" },
    ],
  },
  coup: {
    titleVi: "Coup",
    assets: [
      { url: "/sprites/coup-cards-pixel.png", labelVi: "Bộ thẻ nhân vật hoàng gia" },
      { url: "/sprites/coup-coin-pixel.png", labelVi: "Xu vàng kho bạc" },
    ],
  },
  splendor: {
    titleVi: "Splendor",
    assets: [
      { url: "/sprites/splendor-bg.webp", labelVi: "Ảnh nền bàn chơi Splendor" },
      { url: "/sprites/splendor-cards-pixel.webp", labelVi: "Bộ tranh lá bài & mặt lưng Splendor" },
      { url: "/sprites/splendor-nobles-pixel.webp", labelVi: "Chân dung 10 Quý Tộc Splendor" },
      { url: "/sprites/splendor-gems-pixel.webp", labelVi: "Bộ đá quý & xu Splendor" },
      { url: "/sprites/splendor-ui-pixel.webp", labelVi: "Ô màu chi phí & số điểm Splendor" },
    ],
  },
  patchwork: {
    titleVi: "Patchwork",
    assets: [
      { url: "/sprites/patchwork-match-bg.webp", labelVi: "Ảnh nền bàn thợ may Patchwork" },
      { url: "/sprites/patchwork-timeboard.webp", labelVi: "Bàn thời gian Cổ Điển" },
      { url: "/sprites/patchwork-timeboard-americana.webp", labelVi: "Bàn thời gian Americana" },
      { url: "/sprites/patchwork-timeboard-halloween.webp", labelVi: "Bàn thời gian Halloween" },
      { url: "/sprites/patchwork-quiltboard.webp", labelVi: "Bàn chăn 9×9 chính chủ" },
      { url: "/sprites/patchwork-price-tag.webp", labelVi: "Bộ 3 thẻ giá Patchwork" },
      { url: "/sprites/patchwork-sprites-pixel.webp", labelVi: "Bộ token 3 chủ đề & 13 chất liệu vải 16-bit" },
    ],
  },
  werewolf: {
    titleVi: "Làng Ma Sói",
    assets: [{ url: "/covers/werewolf-cover.webp", labelVi: "Tài nguyên Làng Ma Sói" }],
  },
  "seven-wonders-duel": {
    titleVi: "7 Wonders Duel",
    assets: [
      {
        url: "/sprites/swd-match-bg.webp",
        labelVi: "Ảnh nền Đền Thờ 2D Cel-Shaded",
      },
      {
        url: "/sprites/swd-buildings-cel.webp",
        labelVi: "73 Công Trình & Hội Phường 2D Cel-Shaded",
      },
      {
        url: "/sprites/swd-wonders-cel.webp",
        labelVi: "12 Kỳ Quan Cổ Đại 2D Cel-Shaded",
      },
      {
        url: "/sprites/swd-tokens-cel.webp",
        labelVi: "10 Token Tiến Bộ 2D Cel-Shaded",
      },
      {
        url: "/sprites/swd-board-cel.webp",
        labelVi: "Bàn Quân Sự & Tiến Bộ",
      },
      {
        url: "/sprites/swd-sprites-cel.webp",
        labelVi: "Quân Khiên, Token Phạt & Tài Nguyên",
      },
      {
        url: "/sprites/swd-pantheon-cel.webp",
        labelVi: "15 Vị Thần & Cánh Cổng Pantheon 2D Cel-Shaded",
      },
      {
        url: "/covers/seven-wonders-duel-cover.webp",
        labelVi: "Bìa 7 Wonders Duel",
      },
    ],
  },
  dixit: {
    titleVi: "Dixit",
    assets: [
      { url: "/covers/dixit-cover.webp?v=2", labelVi: "Bìa Dixit cổ tích" },
      { url: "/sprites/dixit/lobby-bg.webp", labelVi: "Ảnh nền phòng chờ Dixit" },
      { url: "/sprites/dixit/sheet-1.webp?v=2", labelVi: "Bộ tranh Dixit 1/7" },
      { url: "/sprites/dixit/sheet-2.webp?v=2", labelVi: "Bộ tranh Dixit 2/7" },
      { url: "/sprites/dixit/sheet-3.webp?v=2", labelVi: "Bộ tranh Dixit 3/7" },
      { url: "/sprites/dixit/sheet-4.webp?v=2", labelVi: "Bộ tranh Dixit 4/7" },
      { url: "/sprites/dixit/sheet-5.webp?v=2", labelVi: "Bộ tranh Dixit 5/7" },
      { url: "/sprites/dixit/sheet-6.webp?v=2", labelVi: "Bộ tranh Dixit 6/7" },
      { url: "/sprites/dixit/sheet-7.webp?v=2", labelVi: "Bộ tranh Dixit 7/7" },
      { url: "/sprites/dixit/back.webp?v=2", labelVi: "Mặt lưng bài Dixit" },
    ],
  },
  "ark-nova": {
    titleVi: "Ark Nova",
    assets: [
      { url: "/covers/ark-nova-cover.webp", labelVi: "Bìa sở thú Ark Nova" },
      {
        url: "/sprites/ark-nova-cards-pixel.webp",
        labelVi: "Bộ 48 Sprite Pixel Động Vật, Nhà Tài Trợ & Công Trình",
      },
      {
        url: "/sprites/ark-nova-tokens.webp",
        labelVi: "Bộ Token, Biểu Tượng, Sở Thú Đối Tác & Đại Học",
      },
      {
        url: "/sprites/ark-nova-map-bg.webp",
        labelVi: "Bản Đồ Sở Thú Lục Giác Ark Nova",
      },
      {
        url: "/sprites/ark-nova-map-border.webp",
        labelVi: "Khung Viền Bản Đồ Sở Thú",
      },
      {
        url: "/sprites/ark-nova-break-steps.webp",
        labelVi: "Bảng Quy Trình Nghỉ Giải Lao (Break 1–6)",
      },
      {
        url: "/sprites/ark-nova-buildings.webp",
        labelVi: "Mảnh Chuồng Lục Giác, Kiosk, Pavilion, Nhà Bò Sát & Vườn Chim",
      },
      {
        url: "/sprites/ark-nova-cylinders.webp",
        labelVi: "Quân Cờ Gỗ Người Chơi Ark Nova",
      },
      {
        url: "/sprites/ark-nova-table-bg.webp",
        labelVi: "Mặt Bàn Gỗ Ark Nova",
      },
      {
        url: "/sprites/ark-nova-card-bgs.webp",
        labelVi: "Nền Thẻ Bài Động Vật, Tài Trợ, Dự Án & Mặt Lưng Bài",
      },
      {
        url: "/sprites/ark-nova-card-bonus.webp",
        labelVi: "Thẻ Thưởng Hấp Dẫn, Bảo Tồn & Uy Tín Trên Lá Bài",
      },
      {
        url: "/sprites/ark-nova-projects.webp",
        labelVi: "Bộ Tranh Dự Án Bảo Tồn & Tính Điểm Cuối Ván",
      },
      {
        url: "/sprites/ark-nova-buildings-help.webp",
        labelVi: "Bảng Chọn Nhanh Công Trình (Buildings Help)",
      },
      {
        url: "/sprites/ark-nova-sp-235.webp",
        labelVi: "Tranh 2D Thẻ Sponsorship: Elephants (#235)",
      },
      {
        url: "/sprites/ark-nova-sp-231.webp",
        labelVi: "Tranh 2D Thẻ Sponsorship: Primates (#231)",
      },
      {
        url: "/sprites/ark-nova-sp-281.webp",
        labelVi: "Tranh 2D Thẻ Promo Pinball Arcade (#281)",
      },
      {
        url: "/sprites/ark-nova-an-424.webp",
        labelVi: "Tranh 2D Thẻ Gấu Mèo Raccoon (#424)",
      },
    ],
  },
  jaipur: {
    titleVi: "Jaipur",
    assets: [
      { url: "/covers/jaipur-cover.webp", labelVi: "Bìa hộp game Jaipur" },
      {
        url: "/sprites/jaipur-board-cel.webp",
        labelVi: "Bàn Chợ Hoàng Gia Jaipur 2D Cel-Shaded",
      },
      {
        url: "/sprites/jaipur-tokens-cel.webp?v=3",
        labelVi: "Bộ 12 Token Hàng Hóa, Thưởng & Ấn Tín 2D Cel-Shaded",
      },
      {
        url: "/sprites/jaipur-cards-cel.webp",
        labelVi: "Bộ 8 Lá Bài Hàng Hóa, Lạc Đà & Mặt Lưng 2D Cel-Shaded",
      },
      {
        url: "/sprites/jaipur-bonus-values-cel.webp?v=2",
        labelVi: "Bộ 9 Xu Vàng Điểm Thưởng (1–10) 2D Cel-Shaded",
      },
      {
        url: "/sprites/jaipur-discard-under.webp",
        labelVi: "Khung Chồng Bài Đã Bán (Discard Pile)",
      },
    ],
  },
  uno: {
    titleVi: "UNO (Luật 7–0)",
    assets: [
      { url: "/covers/uno-cover.jpg", labelVi: "Ảnh bìa & bộ bài UNO 108 lá" },
    ],
  },
  azul: {
    titleVi: "Azul • Gạch Gốm Hoàng Gia",
    assets: [
      { url: "/covers/azul-cover.webp", labelVi: "Ảnh bìa hộp Azul 2D Cel-Shaded" },
      { url: "/sprites/azul-bg-cel.webp", labelVi: "Nền bàn gạch gốm Azulejo" },
      { url: "/sprites/azul-factory-cel.webp", labelVi: "Đĩa gốm Factory Display 2D" },
      { url: "/sprites/azul-tiles-cel.webp", labelVi: "Bộ 6 gạch gốm Azulejo & thẻ ①" },
      { url: "/sprites/azul-bag-cel.webp", labelVi: "Túi rút gạch gốm Azul" },
      { url: "/sprites/azul-crest-cel.webp", labelVi: "Khung huy hiệu nghệ nhân" },
    ],
  },
  "ticket-to-ride": {
    titleVi: "Ticket to Ride • Chuyến Tàu Huyền Thoại",
    assets: [
      { url: "/covers/ticket-to-ride-cover.webp", labelVi: "Bìa hộp Ticket to Ride" },
      { url: "/sprites/ttr-map.webp", labelVi: "Bản đồ đường sắt Bắc Mỹ 36 thành phố" },
      { url: "/sprites/ttr-cards.webp", labelVi: "Bộ 9 thẻ Toa Tàu & Đầu Máy Cầu Vồng" },
      { url: "/sprites/ttr-deck-train.webp", labelVi: "Chồng bài Toa Tàu" },
      { url: "/sprites/ttr-deck-ticket.webp", labelVi: "Chồng thẻ Vé Đích" },
      { url: "/sprites/ttr-destinations.webp", labelVi: "Bộ 30 thẻ Vé Đích Bắc Mỹ" },
      { url: "/sprites/ttr-city-beacons.webp", labelVi: "Đèn hiệu thành phố" },
      { url: "/sprites/ttr-train-icons.webp", labelVi: "Biểu tượng toa tàu 5 màu" },
      { url: "/sprites/ttr-wagons-red.webp", labelVi: "Bộ toa tàu 3D màu Đỏ" },
      { url: "/sprites/ttr-wagons-blue.webp", labelVi: "Bộ toa tàu 3D màu Xanh Lam" },
      { url: "/sprites/ttr-wagons-green.webp", labelVi: "Bộ toa tàu 3D màu Xanh Lá" },
      { url: "/sprites/ttr-wagons-yellow.webp", labelVi: "Bộ toa tàu 3D màu Vàng" },
      { url: "/sprites/ttr-wagons-black.webp", labelVi: "Bộ toa tàu 3D màu Đen" },
    ],
  },
  "sushi-go": {
    titleVi: "Sushi Go! • Băng Chuyền Sushi",
    assets: [
      { url: "/covers/sushi-go-cover.webp", labelVi: "Ảnh bìa hộp Sushi Go! 2D Cel-Shaded" },
      { url: "/sprites/sushi-go-chars-cel.webp", labelVi: "Bộ 12 linh vật Sushi Go! 2D Cel-Shaded" },
      { url: "/sprites/sushi-go-back-cel.webp", labelVi: "Mặt lưng lá bài Sushi Go!" },
      { url: "/sprites/sushi-go-mat-cel.webp", labelVi: "Chiếu tre cuốn Sushi 2D" },
      { url: "/sprites/sushi-go-fridge-open.webp", labelVi: "Tủ lạnh Pudding (Mở)" },
      { url: "/sprites/sushi-go-fridge-closed.webp", labelVi: "Tủ lạnh Pudding (Đóng)" },
      { url: "/sprites/sushi-go-fridge-door.webp", labelVi: "Cửa kính tủ lạnh Pudding" },
    ],
  },
  "king-of-tokyo": {
    titleVi: "King of Tokyo",
    assets: [
      { url: "/covers/king-of-tokyo-cover.webp", labelVi: "Ảnh bìa hộp King of Tokyo 2D" },
      { url: "/sprites/kot-arena-board.webp", labelVi: "Đấu trường Tokyo City & Bay 16:9" },
      { url: "/sprites/kot-monsters-sheet.png", labelVi: "Chân dung 6 Quái Thú Kaiju" },
      { url: "/sprites/kot-monsters-standees.png", labelVi: "Mô hình đứng 6 Quái Thú Kaiju" },
      { url: "/sprites/kot-dice-sheet.png", labelVi: "Bộ xúc xắc Đen & Xanh Lá" },
      { url: "/sprites/kot-keep-cards.webp", labelVi: "Bộ 48 tranh thẻ Giữ (Keep)" },
      { url: "/sprites/kot-discard-cards.webp", labelVi: "Bộ 18 tranh thẻ Bỏ (Discard)" },
      { url: "/sprites/kot-card-back.png", labelVi: "Mặt lưng chồng bài Power Cards" },
      { url: "/sprites/kot-tokens-sheet.png", labelVi: "Token Độc, Thu Nhỏ, Khói & Mimic" },
      { url: "/sprites/kot-energy-cube.png", labelVi: "Khối Năng Lượng xanh phát sáng" },
      { url: "/sprites/kot-icons.png", labelVi: "Biểu tượng chiến đấu Tokyo" },
    ],
  },
  "citadels-duel": {
    titleVi: "Citadels Duel",
    assets: [
      { url: "/covers/citadels-duel-cover.webp?v=3", labelVi: "Ảnh bìa Citadels Duel" },
      { url: "/sprites/citadels-duel-council-board.webp", labelVi: "Bàn Hội đồng 9 ghế" },
      { url: "/sprites/citadels-duel-council-tokens.png", labelVi: "Quân Hoa Hồng Trắng & Đen" },
      { url: "/sprites/citadels-duel-kings-guard.png", labelVi: "Tượng Cận Vệ Hoàng gia" },
      { url: "/sprites/citadels-duel-gold.png", labelVi: "Đồng vàng ngân khố" },
      { url: "/sprites/citadels-duel-characters-vi.webp", labelVi: "Bộ 9 lá Nhân vật Việt hóa" },
      { url: "/sprites/citadels-duel-districts-vi.webp", labelVi: "Bộ 60 ô Công trình 2 phe Việt hóa" },
      { url: "/sprites/citadels-duel-small-chars.webp", labelVi: "Chân dung 9 Nhân vật" },
    ],
  },
  catan: {
    titleVi: "Catan • Những Người Khai Hoang",
    assets: [
      { url: "/covers/catan-cover.webp?v=3", labelVi: "Ảnh bìa hộp Catan chính thức" },
      { url: "/sprites/catan-lobby-bg.webp", labelVi: "Ảnh nền sảnh hoàng hôn Catan" },
      { url: "/sprites/catan-hexes.webp", labelVi: "Đảo 19 ô địa hình & khung biển 4 biến thể" },
      { url: "/sprites/catan-harbors.png", labelVi: "Bộ 7 tàu Cảng giao thương biển" },
      { url: "/sprites/catan-numbers.png", labelVi: "Bộ 10 thẻ số xác suất (2–12)" },
      { url: "/sprites/catan-robber.png", labelVi: "Quân Tên Cướp gỗ nguyên bản" },
      { url: "/sprites/catan-icons.webp", labelVi: "Biểu tượng tài nguyên & quân gỗ 3D 8 màu" },
      { url: "/sprites/catan-cards-vi.webp", labelVi: "Bộ thẻ Tài nguyên & Phát triển Việt hóa" },
      { url: "/sprites/catan-summary-vi.webp?v=4", labelVi: "Bảng Chi Phí Xây Dựng Việt hóa" },
      { url: "/sprites/catan-trade-icon.png", labelVi: "Biểu tượng Giao thương" },
    ],
  },
  "zuc-zac": {
    titleVi: "Zuc Zac • Tiệc Tùng 5 Xúc Xắc",
    assets: [
      { url: "/covers/zuc-zac-cover.webp?v=2", labelVi: "Ảnh bìa hộp Zuc Zac" },
      { url: "/sprites/zuc-zac-lobby-bg.webp", labelVi: "Ảnh nền sảnh Zuc Zac" },
      { url: "/sprites/zuc-zac-table-bg.webp", labelVi: "Mặt bàn nỉ xanh Zuc Zac" },
      { url: "/sprites/zuc-zac-card-bg.png", labelVi: "Khung nền thẻ bài Zuc Zac" },
      { url: "/sprites/zuc-zac-dice.png", labelVi: "Bộ sprite xúc xắc Zuc Zac" },
      { url: "/sprites/zuc-zac-numbers.png", labelVi: "Bộ chữ số điểm Zuc Zac" },
      { url: "/sprites/zuc-zac-sum-cluster.png", labelVi: "Biểu tượng cụm 5 xúc xắc lá Tổng" },
    ],
  },
  "carcassonne-hg": {
    titleVi: "Carcassonne: Thợ Săn & Hái Lượm",
    assets: [
      { url: "/covers/carcassonne-hg-cover.webp?v=3", labelVi: "Ảnh bìa Carcassonne Thợ Săn & Hái Lượm" },
      { url: "/sprites/carcassonne-hg-lobby-bg.webp", labelVi: "Phong cảnh sảnh chờ thời tiền sử" },
      { url: "/sprites/carcassonne-hg-tiles.webp", labelVi: "Bộ 95 mảnh địa hình Rừng, Sông & Menhir" },
      { url: "/sprites/carcassonne-hg-back.png", labelVi: "Mặt sau mảnh đất thường" },
      { url: "/sprites/carcassonne-hg-back-menhir.png", labelVi: "Mặt sau mảnh Menhir đặc biệt" },
      { url: "/sprites/carcassonne-hg-meeples.png", labelVi: "Bộ quân Thành viên, Thợ săn & Chòi cá 5 màu" },
      { url: "/sprites/carcassonne-hg-slot.png", labelVi: "Khung vị trí đặt mảnh đất" },
    ],
  },
  "phuc-dung": {
    titleVi: "Phục Dựng • Điện Kiến Trung",
    assets: [
      { url: "/covers/phuc-dung-cover.webp?v=2", labelVi: "Ảnh bìa Điện Kiến Trung" },
      { url: "/sprites/phuc-dung/board-admin.webp", labelVi: "Bảng Quản Trị & Thanh Danh Tiếng" },
      { url: "/sprites/phuc-dung/board-main.webp", labelVi: "Xưởng Gốm Chính (A)" },
      { url: "/sprites/phuc-dung/board-aux-b.webp", labelVi: "Xưởng Gốm Phụ (B)" },
      { url: "/sprites/phuc-dung/board-aux-c.webp", labelVi: "Xưởng Gốm Phụ (C)" },
      { url: "/sprites/phuc-dung/board-aux-d.webp", labelVi: "Xưởng Gốm Phụ (D)" },
      { url: "/sprites/phuc-dung/board-aux-e.webp", labelVi: "Xưởng Gốm Phụ (E)" },
      { url: "/sprites/phuc-dung/player-mat.webp", labelVi: "Bảng Cá Nhân & Ban Điều Hành" },
      { url: "/sprites/phuc-dung/first-player.webp", labelVi: "Token Người Chơi Đầu Tiên" },
      { url: "/sprites/phuc-dung/scorepad.webp", labelVi: "Bảng Tính Điểm Thành Tựu" },
      { url: "/sprites/phuc-dung/events-sheet.webp", labelVi: "Bộ 6 Thẻ Sự Kiện 3 Giai Đoạn" },
      { url: "/sprites/phuc-dung/construction-front.webp", labelVi: "Bộ 24 Thẻ Công Trình (Mặt Bản Vẽ)" },
      { url: "/sprites/phuc-dung/construction-back.webp", labelVi: "Bộ 24 Thẻ Công Trình (Ảnh Hoàn Thiện)" },
      { url: "/sprites/phuc-dung/manager-front.webp", labelVi: "Bộ 30 Thẻ Quản Lý" },
      { url: "/sprites/phuc-dung/manager-back.webp", labelVi: "Mặt Lưng Thẻ Quản Lý" },
    ],
  },
  friday: {
    titleVi: "Friday: Đảo Hoang Robinson",
    assets: [
      { url: "/covers/friday-cover.png", labelVi: "Ảnh bìa đảo hoang Friday" },
      { url: "/sprites/friday-hazards.webp?v=2", labelVi: "Bộ tranh 5 Hiểm Họa & Tàu Hải Tặc" },
      { url: "/sprites/friday-skills.webp?v=2", labelVi: "Bộ tranh 12 Kỹ Năng Robinson" },
      { url: "/sprites/friday-states.webp?v=2", labelVi: "Bộ tranh Lão Hóa & Mặt Lưng Bài" },
      { url: "/sprites/friday-phases.webp", labelVi: "3 Thẻ Giai Đoạn (Xanh, Vàng, Đỏ)" },
      { url: "/sprites/friday-pirates.webp", labelVi: "Bộ 10 Thẻ Tàu Hải Tặc" },
      { url: "/sprites/friday-robinson.webp", labelVi: "Bộ 5 Thẻ Robinson Khởi Đầu" },
    ],
  },
};

/** Session-level cache so re-entering or re-rendering an already loaded game is instant */
const preloadedCartridgeCache = new Set<string>();

function preloadSingleImage(url: string, timeoutMs = 12000): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve();
      return;
    }
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve();
    };
    const timer = window.setTimeout(finish, timeoutMs);

    const img = new Image();
    img.onload = () => {
      if (typeof img.decode === "function") {
        img.decode().then(finish).catch(finish);
      } else {
        finish();
      }
    };
    img.onerror = finish;
    img.src = url;
  });
}

export interface GameAssetLoaderState {
  ready: boolean;
  percent: number;
  messageVi: string;
  loadedCount: number;
  totalCount: number;
  titleVi: string;
}

export function useGameAssetPreloader(
  cartridgeId: string | null,
  hasSnapshot: boolean
): GameAssetLoaderState {
  const pack = cartridgeId ? CARTRIDGE_ASSETS[cartridgeId] : undefined;
  const alreadyCached = Boolean(
    hasSnapshot && cartridgeId && preloadedCartridgeCache.has(cartridgeId)
  );

  const [state, setState] = useState<{
    cartridgeId: string | null;
    ready: boolean;
    percent: number;
    messageVi: string;
    loadedCount: number;
    totalCount: number;
  }>(() => ({
    cartridgeId,
    ready: alreadyCached,
    percent: alreadyCached ? 100 : 6,
    messageVi: alreadyCached
      ? "Sẵn sàng vào bàn!"
      : "Đang kết nối tới phòng chơi…",
    loadedCount: alreadyCached ? (pack?.assets.length ?? 0) : 0,
    totalCount: pack?.assets.length ?? 0,
  }));

  useEffect(() => {
    if (!hasSnapshot || !cartridgeId) return;
    if (preloadedCartridgeCache.has(cartridgeId)) return;

    let cancelled = false;
    const assets = CARTRIDGE_ASSETS[cartridgeId]?.assets ?? [];
    const total = assets.length;
    let completed = 0;
    let doneTimer: number | null = null;

    if (total === 0) {
      preloadedCartridgeCache.add(cartridgeId);
      doneTimer = window.setTimeout(() => {
        if (cancelled) return;
        setState({
          cartridgeId,
          ready: true,
          percent: 100,
          messageVi: "Sẵn sàng vào bàn!",
          loadedCount: 0,
          totalCount: 0,
        });
      }, 0);
      return () => {
        cancelled = true;
        if (doneTimer !== null) window.clearTimeout(doneTimer);
      };
    }

    Promise.all(
      assets.map((asset) =>
        preloadSingleImage(asset.url).then(() => {
          if (cancelled) return;
          completed += 1;
          const pct = Math.min(99, 12 + Math.round((completed / total) * 87));
          setState({
            cartridgeId,
            ready: false,
            percent: completed >= total ? 100 : pct,
            messageVi:
              completed >= total
                ? "Hoàn tất tải tài nguyên! Đang vào bàn chơi…"
                : `Đã tải ${asset.labelVi} (${completed}/${total})`,
            loadedCount: completed,
            totalCount: total,
          });
        })
      )
    ).then(() => {
      if (cancelled) return;
      preloadedCartridgeCache.add(cartridgeId);
      setState({
        cartridgeId,
        ready: false,
        percent: 100,
        messageVi: "Hoàn tất tải tài nguyên! Đang vào bàn chơi…",
        loadedCount: total,
        totalCount: total,
      });
      doneTimer = window.setTimeout(() => {
        if (cancelled) return;
        setState((prev) => ({ ...prev, ready: true, percent: 100 }));
      }, 220);
    });

    return () => {
      cancelled = true;
      if (doneTimer !== null) window.clearTimeout(doneTimer);
    };
  }, [cartridgeId, hasSnapshot]);

  const isMatched = state.cartridgeId === cartridgeId && hasSnapshot;
  const firstAssetLabel = pack?.assets[0]?.labelVi;
  const defaultPendingMsg =
    hasSnapshot && firstAssetLabel
      ? `Đang tải ${firstAssetLabel}… (0/${pack.assets.length})`
      : "Đang kết nối tới phòng chơi…";
  return {
    ready: alreadyCached || (isMatched && state.ready),
    percent: alreadyCached ? 100 : isMatched ? state.percent : hasSnapshot ? 12 : 6,
    messageVi: alreadyCached
      ? "Sẵn sàng vào bàn!"
      : isMatched
        ? state.messageVi
        : defaultPendingMsg,
    loadedCount: isMatched ? state.loadedCount : 0,
    totalCount: pack?.assets.length ?? state.totalCount,
    titleVi: pack?.titleVi ?? "BoardGameDee",
  };
}

export function GameLoadingOverlay({
  loader,
}: {
  loader: GameAssetLoaderState;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 text-[#1d1a4a]"
      style={{
        backgroundColor: "#f7f5ff",
        backgroundImage:
          "radial-gradient(#d5cffc 1.25px, transparent 1.25px)",
        backgroundSize: "22px 22px",
      }}
    >
      <div className="w-full max-w-md rounded-[20px] border-[3px] border-[#1d1a4a] bg-white p-6 [@media(max-height:500px)]:p-4 shadow-[7px_8px_0_#b8b3ff] text-center space-y-4 [@media(max-height:500px)]:space-y-2.5">
        <div className="space-y-1.5">
          <span className="inline-block rounded-md border-[2px] border-[#1d1a4a] bg-[#ff5fa8] px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">
            Đang tải trò chơi
          </span>
          <h2 className="text-lg sm:text-xl font-black text-[#1d1a4a] tracking-wide">
            {loader.titleVi}
          </h2>
          <p className="text-xs font-semibold text-[#5e588c] min-h-[18px]">
            {loader.messageVi}
          </p>
        </div>

        {/* Sakuga Ink-and-Paper Progress Bar */}
        <div className="space-y-2">
          <div className="w-full h-4 rounded-full bg-[#f1eeff] border-[2.4px] border-[#1d1a4a] overflow-hidden p-0.5 shadow-[inset_0_2px_0_rgba(29,26,74,0.08)]">
            <div
              style={{ width: `${Math.max(4, Math.min(100, loader.percent))}%` }}
              className="h-full rounded-full bg-gradient-to-r from-[#ff5fa8] via-[#5a4fd8] to-[#facc15] transition-[width] duration-200 ease-out"
            />
          </div>

          <div className="flex items-center justify-between text-[11px] font-mono">
            <span className="font-bold text-[#5e588c]">
              {loader.totalCount > 0
                ? `Tài nguyên: ${loader.loadedCount}/${loader.totalCount}`
                : "Đang khởi tạo…"}
            </span>
            <span className="rounded-lg border-[2px] border-[#1d1a4a] bg-[#fef08a] px-2 py-0.5 font-black text-[#1d1a4a] text-xs shadow-[2px_2px_0_#1d1a4a]">
              {loader.percent}%
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
