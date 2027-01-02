"use client";

import React, { Suspense, use, useEffect, useRef, useState } from "react";
import type { RoomSnapshotForActor } from "@/platform/coordinator";
import type {
  RoomLivePreviewEvent,
  RoomPingEvent,
  RoomPingKind,
} from "@/platform/event-bus";
import { RoomChatDrawer } from "@/components/rooms/room-chat-drawer";
import {
  RoomVoiceExpandedButton,
  RoomVoiceFloatingHud,
  RoomVoiceHeaderControl,
} from "@/components/rooms/room-voice-controls";
import { useRoomVoice } from "@/platform/use-room-voice";
import type { VoiceBusEvent } from "@/platform/voice-bus";
import {
  GameLoadingOverlay,
  useGameAssetPreloader,
} from "@/components/rooms/game-asset-loader";
import {
  KingOfTokyoDuelConfigContent,
  KingOfTokyoDuelRoom,
  KingOfTokyoDuelRulesContent,
} from "@/components/rooms/king-of-tokyo-duel-room";
import {
  PatchworkConfigContent,
  PatchworkRoom,
  PatchworkRulesContent,
} from "@/components/rooms/patchwork-room";
import {
  SevenWondersDuelConfigContent,
  SevenWondersDuelRoom,
  SevenWondersDuelRulesContent,
} from "@/components/rooms/seven-wonders-duel-room";
import {
  DixitConfigContent,
  DixitRoom,
  DixitRulesContent,
} from "@/components/rooms/dixit-room";
import {
  HeatConfigContent,
  HeatRoom,
  HeatRulesContent,
} from "@/components/rooms/heat-room";
import {
  ImplodingKittensConfigContent,
  ImplodingKittensRoom,
  ImplodingKittensRulesContent,
} from "@/components/rooms/imploding-kittens-room";
import {
  SkyTeamConfigContent,
  SkyTeamRoom,
  SkyTeamRulesContent,
} from "@/components/rooms/sky-team-room";
import {
  CarcassonneConfigContent,
  CarcassonneRoom,
  CarcassonneRulesContent,
} from "@/components/rooms/carcassonne-room";
import {
  CarcassonneHgConfigContent,
  CarcassonneHgRoom,
  CarcassonneHgRulesContent,
} from "@/components/rooms/carcassonne-hg-room";
import {
  OnuwConfigContent,
  OnuwRoom,
  OnuwRulesContent,
} from "@/components/rooms/onuw-room";
import {
  DeadMansDrawConfigContent,
  DeadMansDrawRoom,
  DeadMansDrawRulesContent,
} from "@/components/rooms/dead-mans-draw-room";
import {
  SplendorDuelConfigContent,
  SplendorDuelRoom,
  SplendorDuelRulesContent,
} from "@/components/rooms/splendor-duel-room";
import {
  SplendorConfigContent,
  SplendorRoom,
  SplendorRulesContent,
} from "@/components/rooms/splendor-room";
import {
  CoupConfigContent,
  CoupRoom,
  CoupRulesContent,
} from "@/components/rooms/coup-room";
import {
  WerewolfConfigContent,
  WerewolfRoom,
  WerewolfRulesContent,
} from "@/components/rooms/werewolf-room";
import {
  ArkNovaConfigContent,
  ArkNovaRoom,
  ArkNovaRulesContent,
} from "@/components/rooms/ark-nova-room";
import {
  JaipurConfigContent,
  JaipurRoom,
  JaipurRulesContent,
} from "@/components/rooms/jaipur-room";
import {
  SeaSaltPaperConfigContent,
  SeaSaltPaperRoom,
  SeaSaltPaperRulesContent,
} from "@/components/rooms/sea-salt-paper-room";
import {
  UnoConfigContent,
  UnoRoom,
  UnoRulesContent,
} from "@/components/rooms/uno-room";
import {
  AzulConfigContent,
  AzulRoom,
  AzulRulesContent,
} from "@/components/rooms/azul-room";
import {
  TicketToRideConfigContent,
  TicketToRideRoom,
  TicketToRideRulesContent,
} from "@/components/rooms/ticket-to-ride-room";
import {
  SushiGoConfigContent,
  SushiGoRoom,
  SushiGoRulesContent,
} from "@/components/rooms/sushi-go-room";
import {
  KingOfTokyoConfigContent,
  KingOfTokyoRoom,
  KingOfTokyoRulesContent,
} from "@/components/rooms/king-of-tokyo-room";
import {
  CitadelsDuelConfigContent,
  CitadelsDuelRoom,
  CitadelsDuelRulesContent,
} from "@/components/rooms/citadels-duel-room";
import {
  CatanConfigContent,
  CatanRoom,
  CatanRulesContent,
} from "@/components/rooms/catan-room";
import {
  ZucZacConfigContent,
  ZucZacRoom,
  ZucZacRulesContent,
} from "@/components/rooms/zuc-zac-room";
import {
  PhucDungConfigContent,
  PhucDungRoom,
  PhucDungRulesContent,
} from "@/components/rooms/phuc-dung-room";
import {
  FridayConfigContent,
  FridayRoom,
  FridayRulesContent,
} from "@/components/rooms/friday-room";
import {
  TsuroConfigContent,
  TsuroRoom,
  TsuroRulesContent,
} from "@/components/rooms/tsuro-room";
import type { GameRoomModuleProps } from "@/components/rooms/types";

const RULES_MODAL_META: Record<string, { title: string; subtitle: string }> = {
  friday: {
    title: "Luật Chơi Friday (Đảo Hoang Robinson • Solo 1 Người)",
    subtitle:
      "3 Giai Đoạn Hiểm Họa (Xanh → Vàng → Đỏ) • Thanh Lọc Bài Yếu • Lão Hóa & 2 Hải Tặc",
  },
  "phuc-dung": {
    title: "Luật Chơi Phục Dựng (Điện Kiến Trung • 2–4 Người)",
    subtitle:
      "5 Xưởng Gốm Rondel • 24 Thẻ Công Trình • 30 Thẻ Quản Lý • 6 Sự Kiện (2019–2024)",
  },
  tsuro: {
    title: "Luật Chơi Tsuro: Đường Đi (6×6 • 2–8 Người)",
    subtitle:
      "35 Mảnh Đường Duy Nhất • Mỗi Người 3 Mảnh • Đi Theo Đường Cong • Đẩy Quân Ra Mép Bàn Hoặc Va Chạm Để Loại",
  },
  "zuc-zac": {
    title: "Luật Chơi Zuc Zac (Tiệc Tùng Xúc Xắc • 1–6 Người)",
    subtitle:
      "5 Xúc Xắc • 38 Lá Bài Mục Tiêu • Xu Vàng +15đ & Xu Đỏ -5đ • 4 Chế Độ: Cơ Bản, Cướp Bài, Combo x2, Đấu Trường",
  },
  catan: {
    title: "Luật Chơi Catan (Những Người Khai Hoang • 2–4 Người)",
    subtitle:
      "Đảo 19 Ô Lục Giác & 9 Cảng Biển • Xúc Xắc 2d6 • Giao Thương Ngân Hàng & Người Chơi • 25 Thẻ Phát Triển • Biến Thể 2P Trung Lập",
  },
  "citadels-duel": {
    title: "Luật Chơi Citadels Duel (Đối Kháng 1v1 • Việt Hóa)",
    subtitle:
      "Hoa Hồng Trắng vs Hoa Hồng Đen • 9 Nhân Vật • Thành Phố Chung 4×4 • Bàn Hội Đồng 9 Ghế • Cận Vệ Hoàng Gia",
  },
  "king-of-tokyo": {
    title: "Luật Chơi King of Tokyo (2nd Edition • 2–6 Người)",
    subtitle:
      "6 Kaiju • 6 Xúc Xắc Đen + 2 Xúc Xắc Xanh • Tokyo City & Tokyo Bay • 66 Thẻ Power Cards • Đạt 20★ hoặc Sống Sót Cuối Cùng",
  },
  "sushi-go": {
    title: "Luật Chơi Sushi Go! (Băng Chuyền Sushi • 2–5 Người)",
    subtitle:
      "108 Lá Chính Thức • Chọn & Chuyền Đồng Thời • 3 Ván Đại Tiệc • Wasabi ×3, Đũa Thần & Bánh Pudding",
  },
  "ticket-to-ride": {
    title: "Luật Chơi Ticket to Ride (Chuyến Tàu Huyền Thoại • 2–5 Người)",
    subtitle:
      "Bản đồ 36 Thành Phố Mỹ • 110 Thẻ Toa Tàu & Đầu Máy • 30 Vé Đích • Thưởng +10 Tuyến Dài Nhất",
  },
  azul: {
    title: "Luật Chơi Azul (Gạch Gốm Hoàng Gia • 2–4 Người)",
    subtitle:
      "100 Gạch Azulejo • 5/7/9 Đĩa Gốm • Tường Màu Chuẩn & Tường Xám Tự Do • Thưởng +2 / +7 / +10",
  },
  uno: {
    title: "Luật Chơi UNO (Classic 7–0 & UNO Flip! 2 Mặt)",
    subtitle:
      "Classic 108 Lá (Luật 7–0) • UNO Flip! 112 Lá 2 Mặt Sáng/Tối (+1/+5, Cấm Tất Cả, Lật Bàn & Wild Rút Màu)",
  },
  jaipur: {
    title: "Luật Chơi Jaipur (Đối Kháng 1v1 • Best of 3)",
    subtitle:
      "55 Lá Hàng & Lạc Đà • 38 Token Hàng Hóa • 18 Token Thưởng Bí Mật • 2 Ấn Tín Hoàng Gia",
  },
  "sea-salt-paper": {
    title: "Luật Chơi Sea, Salt & Paper (Thu thập & Đoán thời điểm dừng)",
    subtitle:
      "58 Lá • 4 bộ Duo (Có Còng/Tàu/Cá/Ngư Sư & Cá Mập) • 4 bộ Thu thập • 4 bộ Nhân Số • 4 Băng Duyên • 4 Nàng Thiên Nga",
  },
  "ark-nova": {
    title: "Luật Chơi Ark Nova (1–4 Người • Solo 27 Lượt & Bot AI)",
    subtitle:
      "Bản Đồ Lục Giác • 5 Thẻ Hành Động Nâng Cấp • 104 Lá Động Vật/Tài Trợ/Dự Án • Sức Hút & Bảo Tồn",
  },
  dixit: {
    title: "Luật Chơi Dixit Classic (3–6 Người Chơi)",
    subtitle:
      "84 Lá Tranh Siêu Thực • Đường Chạy Thỏ 0-30 • Luật 3 Người Nộp 2 Lá Mồi & Tính Điểm Hộp Gốc",
  },
  "seven-wonders-duel": {
    title: "Luật Chơi 7 Wonders Duel (Đối Kháng 1v1 • 3 Kỷ Nguyên)",
    subtitle:
      "66 Công Trình & 7 Hội Phường • 12 Kỳ Quan • 10 Token Tiến Bộ • Thắng Quân Sự, Khoa Học hoặc Dân Sự",
  },
  patchwork: {
    title: "Luật Chơi Patchwork (Đối Kháng 1v1 • 33 Mảnh Vải)",
    subtitle:
      "Khâu chăn 9×9 • Bàn thời gian 54 ô • 9 mốc thu hoạch nút, 5 miếng da 1×1 & Thưởng 7×7",
  },
  "one-night-werewolf": {
    title: "Luật Chơi One Night Ultimate Werewolf (3–10 Người Chơi)",
    subtitle:
      "16 Vai Trò Gốc Bezier Games • 1 Đêm Duy Nhất • 3 Lá Giữa Bàn & Tráo Vai",
  },
  carcassonne: {
    title: "Luật Chơi Carcassonne (Bản C3 • 2–5 Người Chơi)",
    subtitle:
      "72 Mảnh Đất + 12 Mảnh Sông • Meeple, Tu Viện Trưởng, Vườn Hoa & Nông Dân",
  },
  "carcassonne-hg": {
    title: "Luật Chơi Carcassonne: Thợ Săn & Hái Lượm (2nd Ed • 2–5 Người)",
    subtitle:
      "79 Mảnh Đất + 16 Mảnh Thưởng Menhir • 6 Thành Viên, 3 Chòi Cá & Săn Thú Thảo Nguyên",
  },
  "sky-team": {
    title: "Luật Chơi Sky Team (Hợp Tác 2 Người • Cơ Trưởng & Cơ Phó)",
    subtitle:
      "7 vòng hạ độ cao (6000 ft → 0 ft) • Im lặng vô tuyến • Thăng bằng cánh, Càng, Cánh tà & Phanh",
  },
  "imploding-kittens": {
    title: "Luật Chơi Imploding Kittens (2–6 Người Chơi • Full 5 Bản Mở Rộng)",
    subtitle:
      "Mèo Nổ & Mèo Hố Đen (Imploding) • Streaking • Barking • Zombie • Good vs. Evil",
  },
  heat: {
    title: "Luật Chơi Heat: Pedal to the Metal (2–6 Tay Đua)",
    subtitle:
      "Hộp số 4 cấp • Quản lý nhiệt Engine (Heat) • Làm mát, Núp gió & 3 Bản đồ USA / South Africa / Deutschland",
  },
  "king-of-tokyo-duel": {
    title: "Luật Chơi King of Tokyo: Duel (Đối Kháng 1v1)",
    subtitle:
      "Đối kháng 1v1 • 6 Xúc Xắc Đỏ + 2 Xúc Xắc Trắng • Kéo co Danh Vọng & Phá Hủy + Token Buzz",
  },
  "dead-mans-draw": {
    title: "Luật Chơi Dead Man's Draw (2–4 Hải Tặc)",
    subtitle:
      "60 lá kho báu • 10 kỹ năng liên hoàn • Cược may rủi hoặc Cháy bài mất trắng",
  },
  "splendor-duel": {
    title: "Luật Chơi Splendor Duel (Đối Kháng 1v1)",
    subtitle: "Bàn 5×5, Ngọc Trai, Đặc Quyền & 3 Cách Thắng",
  },
  splendor: {
    title: "Luật Chơi Splendor (2–4 Người Chơi)",
    subtitle: "Thu thập đá quý, đầu tư mỏ & mời Quý Tộc",
  },
  coup: {
    title: "Luật Chơi Coup (3–6 Người Chơi)",
    subtitle: "Bảng tham chiếu hành động (Play) • Nói dối, Bắt bài & Chặn",
  },
  werewolf: {
    title: "Luật Chơi Làng Ma Sói (4–16 Người Chơi)",
    subtitle: "Các vai trò, quy trình Đêm/Ngày và điều kiện thắng",
  },
};

export default function RoomPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div
          className="min-h-screen text-[#1d1a4a] flex items-center justify-center p-4"
          style={{
            backgroundColor: "#f7f5ff",
            backgroundImage:
              "radial-gradient(#d5cffc 1.25px, transparent 1.25px)",
            backgroundSize: "22px 22px",
          }}
        >
          <div className="rounded-[18px] border-[3px] border-[#1d1a4a] bg-white px-6 py-4 shadow-[6px_7px_0_#b8b3ff] text-center space-y-1.5">
            <span className="inline-block rounded-md border-[2px] border-[#1d1a4a] bg-[#ff5fa8] px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">
              Đang kết nối
            </span>
            <p className="text-sm font-black text-[#1d1a4a]">
              Đang tải bàn chơi…
            </p>
          </div>
        </div>
      }
    >
      <RoomPageContent params={params} />
    </Suspense>
  );
}

function RoomPageContent({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = use(params);
  const normalizedCode = code.toUpperCase();

  const [snapshot, setSnapshot] = useState<RoomSnapshotForActor | null>(null);
  const [actor, setActor] = useState<{
    id: string;
    displayName: string;
    isGuest: boolean;
    email?: string | null;
    avatarUrl?: string | null;
  } | null>(null);
  const [, setConnected] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [iosPwaHintOpen, setIosPwaHintOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isExpanded, setIsExpanded] = useState(false);
  const [expandedBarOpen, setExpandedBarOpen] = useState(true);

  useEffect(() => {
    if (!isExpanded) {
      setExpandedBarOpen(true);
      return;
    }
    const isMobileViewport =
      window.innerWidth < 640 || window.innerHeight <= 500;
    setExpandedBarOpen(!isMobileViewport);
  }, [isExpanded]);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const seenMessageIdsRef = useRef<Set<string>>(new Set());
  const hasInitializedChatRef = useRef(false);
  const leavingRef = useRef(false);
  const eventSourceRef = useRef<EventSource | null>(null);
  const [configModalOpen, setConfigModalOpen] = useState(false);
  const [rulesModalOpen, setRulesModalOpen] = useState(false);
  const [incomingPing, setIncomingPing] = useState<RoomPingEvent | null>(null);
  const [livePreview, setLivePreview] = useState<RoomLivePreviewEvent | null>(null);
  const [incomingPings, setIncomingPings] = useState<RoomPingEvent[]>([]);

  const voice = useRoomVoice({
    roomCode: normalizedCode,
    actor,
    viewerSeatNo: snapshot?.viewerSeatNo ?? null,
    pttDisabled: drawerOpen || configModalOpen || rulesModalOpen,
  });
  const voiceRef = useRef(voice);
  voiceRef.current = voice;

  const pushIncomingPing = (ping: RoomPingEvent) => {
    setIncomingPing(ping);
    setIncomingPings((prev) => {
      if (prev.some((p) => p.id === ping.id)) return prev;
      return [...prev.slice(-7), ping];
    });
  };

  // Surface any Google OAuth callback status when returning directly to this room
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const authError = params.get("authError");
    const authSuccess = params.get("authSuccess");
    if (authError) {
      setErrorMsg(
        authError === "google_not_configured"
          ? "Chưa cấu hình GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET trong .env."
          : authError === "cancelled"
            ? "Bạn đã hủy liên kết tài khoản Google."
            : "Liên kết tài khoản Google không thành công. Vui lòng thử lại."
      );
    }
    if (authError || authSuccess) {
      params.delete("authError");
      params.delete("authSuccess");
      const next = params.toString();
      window.history.replaceState(
        {},
        "",
        next ? `${window.location.pathname}?${next}` : window.location.pathname
      );
    }
  }, []);

  // Connect to Real-Time SSE stream
  useEffect(() => {
    const es = new EventSource(`/api/rooms/${normalizedCode}/stream`);
    eventSourceRef.current = es;

    es.onopen = () => {
      setConnected(true);
    };

    es.onmessage = (event) => {
      if (leavingRef.current) return;
      try {
        const data = JSON.parse(event.data);
        if (data.error) {
          setErrorMsg(data.error);
          if (data.fatal) {
            es.close();
          }
          return;
        }
        if (data.snapshot) {
          setSnapshot((prev) => {
            if (
              prev &&
              prev.room.activeMatchId &&
              prev.room.activeMatchId === data.snapshot.room.activeMatchId &&
              prev.matchVersion !== null &&
              data.snapshot.matchVersion !== null &&
              data.snapshot.matchVersion < prev.matchVersion
            ) {
              return prev;
            }
            return data.snapshot;
          });
        }
        if (data.actor) {
          setActor(data.actor);
        }
        if (data.ping) {
          pushIncomingPing(data.ping as RoomPingEvent);
        }
        if (data.voice) {
          voiceRef.current.handleVoiceBusEvent(data.voice as VoiceBusEvent);
        }
        if ("livePreview" in data) {
          setLivePreview((data.livePreview as RoomLivePreviewEvent | null) ?? null);
        }
      } catch {
        // ignore malformed frame
      }
    };

    es.onerror = () => {
      setConnected(false);
    };

    return () => {
      es.close();
      if (eventSourceRef.current === es) {
        eventSourceRef.current = null;
      }
    };
  }, [normalizedCode]);

  const sendRoomAction = async (payload: Record<string, unknown>) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/rooms/${normalizedCode}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Thao tác thất bại");
      }
      if (!leavingRef.current) {
        if (data.snapshot) setSnapshot(data.snapshot);
        if (data.actor) setActor(data.actor);
      }
    } catch (err: unknown) {
      if (!leavingRef.current) {
        setErrorMsg(err instanceof Error ? err.message : "Có lỗi xảy ra");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const openDrawer = () => {
    if (snapshot?.messages) {
      for (const m of snapshot.messages) {
        seenMessageIdsRef.current.add(String(m.id));
      }
    }
    setUnreadChatCount(0);
    setDrawerOpen(true);
  };

  // Track unread incoming chat messages whenever the Chat drawer is closed
  useEffect(() => {
    const msgs = snapshot?.messages;
    if (!msgs) return;

    if (!hasInitializedChatRef.current) {
      hasInitializedChatRef.current = true;
      for (const m of msgs) {
        seenMessageIdsRef.current.add(String(m.id));
      }
      setUnreadChatCount(0);
      return;
    }

    if (drawerOpen) {
      for (const m of msgs) {
        seenMessageIdsRef.current.add(String(m.id));
      }
      setUnreadChatCount(0);
      return;
    }

    let unread = 0;
    for (const m of msgs) {
      const key = String(m.id);
      if (seenMessageIdsRef.current.has(key)) continue;
      if (
        snapshot.viewerSeatNo !== null &&
        m.senderSeatNo === snapshot.viewerSeatNo
      ) {
        seenMessageIdsRef.current.add(key);
        continue;
      }
      unread += 1;
    }
    setUnreadChatCount(unread);
  }, [snapshot?.messages, snapshot?.viewerSeatNo, drawerOpen]);

  const wasNativeFsRef = useRef(false);

  // Sync native fullscreen exits (e.g. pressing ESC on desktop/Android)
  useEffect(() => {
    const onFsChange = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element };
      const activeFs = Boolean(
        document.fullscreenElement || doc.webkitFullscreenElement
      );
      if (activeFs) {
        wasNativeFsRef.current = true;
      } else if (wasNativeFsRef.current) {
        wasNativeFsRef.current = false;
        setIsExpanded(false);
      }
    };
    document.addEventListener("fullscreenchange", onFsChange);
    document.addEventListener("webkitfullscreenchange", onFsChange);
    return () => {
      document.removeEventListener("fullscreenchange", onFsChange);
      document.removeEventListener("webkitfullscreenchange", onFsChange);
    };
  }, []);

  // Hybrid Fullscreen: Native Fullscreen API on Desktop/Android + Immersive Zen Fullscreen fallback on iPhone Safari
  const handleToggleExpand = async () => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element;
      webkitExitFullscreen?: () => Promise<void> | void;
      webkitFullscreenEnabled?: boolean;
    };
    const docEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };

    const inNativeFs = Boolean(
      document.fullscreenElement || doc.webkitFullscreenElement
    );

    if (inNativeFs || isExpanded) {
      wasNativeFsRef.current = false;
      setIsExpanded(false);
      setIosPwaHintOpen(false);
      if (inNativeFs) {
        try {
          if (document.exitFullscreen) {
            await document.exitFullscreen();
          } else if (doc.webkitExitFullscreen) {
            await doc.webkitExitFullscreen();
          }
        } catch {
          // ignore
        }
      }
      return;
    }

    // Activate immersive fullscreen immediately so webviews/iOS never stall
    setIsExpanded(true);

    const canNativeFs = Boolean(
      document.fullscreenEnabled || doc.webkitFullscreenEnabled
    );
    if (canNativeFs) {
      try {
        const req = docEl.requestFullscreen
          ? docEl.requestFullscreen()
          : docEl.webkitRequestFullscreen
            ? docEl.webkitRequestFullscreen()
            : null;
        if (req && typeof (req as Promise<void>).then === "function") {
          void (req as Promise<void>)
            .then(() => {
              if (document.fullscreenElement || doc.webkitFullscreenElement) {
                wasNativeFsRef.current = true;
              }
            })
            .catch(() => {
              // Zen fullscreen remains active
            });
        }
      } catch {
        // Zen fullscreen remains active
      }
    }

    window.scrollTo(0, 1);

    // If opened inside iPhone browser tab (not yet launched as Home Screen PWA), show a quick 1-tap hint
    const nav = navigator as Navigator & { standalone?: boolean };
    const isIphone = /iPhone|iPod/i.test(navigator.userAgent);
    const isStandalone =
      Boolean(nav.standalone) ||
      window.matchMedia?.("(display-mode: standalone)").matches;
    if (isIphone && !isStandalone) {
      setIosPwaHintOpen(true);
    }
  };

  const cartridgeId = snapshot?.room.cartridgeId ?? "werewolf";
  const assetLoader = useGameAssetPreloader(
    snapshot?.room.cartridgeId ?? null,
    Boolean(snapshot)
  );
  const isLobby =
    !snapshot || snapshot.room.status === "lobby" || !snapshot.playerView;

  const sendRoomPing = async (payload: {
    kind: RoomPingKind;
    wx?: number;
    wy?: number;
    phraseVi?: string;
  }) => {
    try {
      const res = await fetch(`/api/rooms/${normalizedCode}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "SEND_PING",
          ...payload,
          senderSeatNo: snapshot?.viewerSeatNo ?? null,
          senderName: actor?.displayName ?? undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        return {
          ok: false,
          retryAfterMs: data.retryAfterMs as number | undefined,
          error: (data.error as string | undefined) ?? "Không thể gửi Ping.",
        };
      }
      if (data.ping) {
        pushIncomingPing(data.ping as RoomPingEvent);
      }
      return {
        ok: true,
        remaining: data.remaining as number | undefined,
      };
    } catch {
      return { ok: false, error: "Mất kết nối khi gửi Ping." };
    }
  };

  const sendLivePreview = (payload: {
    cartridgeId: string;
    actorSeatNo: number;
    preview: Record<string, unknown> | null;
  }) => {
    void fetch(`/api/rooms/${normalizedCode}/action`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "LIVE_PREVIEW",
        ...payload,
      }),
    }).catch(() => {
      // ignore transient ephemeral preview network errors
    });
  };

  const roomProps: GameRoomModuleProps = {
    snapshot,
    normalizedCode,
    isLobby,
    busy,
    soundEnabled,
    isExpanded,
    incomingPing,
    incomingPings,
    livePreview,
    sendRoomAction,
    sendRoomPing,
    sendLivePreview,
    setErrorMsg,
    onOpenDrawer: openDrawer,
  };

  const rulesMeta =
    RULES_MODAL_META[cartridgeId] ?? RULES_MODAL_META.werewolf;

  const isViewportLockedRoom =
    cartridgeId === "imploding-kittens" ||
    cartridgeId === "patchwork" ||
    cartridgeId === "ark-nova" ||
    cartridgeId === "jaipur" ||
    cartridgeId === "sea-salt-paper" ||
    cartridgeId === "uno" ||
    cartridgeId === "azul" ||
    cartridgeId === "ticket-to-ride" ||
    cartridgeId === "sushi-go" ||
    cartridgeId === "catan" ||
    cartridgeId === "king-of-tokyo-duel" ||
    cartridgeId === "zuc-zac" ||
    cartridgeId === "carcassonne-hg" ||
    cartridgeId === "sky-team" ||
    cartridgeId === "dead-mans-draw" ||
    cartridgeId === "friday" ||
    cartridgeId === "seven-wonders-duel" ||
    cartridgeId === "tsuro";

  return (
    <div
      className={
        isExpanded
          ? "fixed inset-0 h-[100dvh] w-full bg-slate-950 text-slate-100 flex flex-col overflow-hidden z-30 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
          : isViewportLockedRoom
            ? "h-[100dvh] w-full bg-slate-950 text-slate-100 flex flex-col overflow-hidden pb-[env(safe-area-inset-bottom)]"
            : "min-h-[100dvh] bg-slate-950 text-slate-100 flex flex-col overflow-x-hidden pb-[env(safe-area-inset-bottom)]"
      }
    >
      {/* Compact Floating Controls when Expanded / iPhone Zen Fullscreen is active */}
      {isExpanded && !expandedBarOpen && (
        <button
          type="button"
          onClick={() => setExpandedBarOpen(true)}
          className="fixed right-0 top-[max(0.375rem,env(safe-area-inset-top))] z-40 h-7 w-5 rounded-l-lg border-y-[2px] border-l-[2px] border-[#1d1a4a]/80 bg-white/75 hover:bg-white/95 backdrop-blur-sm shadow-[-2px_2px_0_rgba(29,26,74,0.65)] flex items-center justify-center text-[#1d1a4a] cursor-pointer transition"
          title="Hiện thanh điều khiển toàn màn hình"
          aria-label="Hiện thanh điều khiển toàn màn hình"
        >
          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m15 18-6-6 6-6" />
          </svg>
          {unreadChatCount > 0 && (
            <span className="absolute -top-1 left-0.5 h-2.5 w-2.5 rounded-full bg-[#ef4444] ring-1 ring-white" />
          )}
        </button>
      )}

      {isExpanded && expandedBarOpen && (
        <div className="fixed top-[max(0.375rem,env(safe-area-inset-top))] right-[max(0.375rem,env(safe-area-inset-right))] z-40 flex items-center gap-1.5 rounded-xl border-[2.4px] border-[#1d1a4a] bg-white/95 backdrop-blur-md p-1 shadow-[3px_3px_0_#1d1a4a]">
          <button
            type="button"
            onClick={() => {
              openDrawer();
              if (window.innerWidth < 640 || window.innerHeight <= 500) {
                setExpandedBarOpen(false);
              }
            }}
            className="relative h-7 rounded-lg border-[2px] border-[#1d1a4a] bg-[#ff5fa8] hover:bg-[#ff4799] px-2 text-[11px] font-black text-white shadow-[1.5px_1.5px_0_#1d1a4a] cursor-pointer inline-flex items-center justify-center"
            title={
              unreadChatCount > 0
                ? `Mở Kênh Chat (${unreadChatCount} tin nhắn mới)`
                : "Mở Kênh Chat"
            }
          >
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            {unreadChatCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#ef4444] text-white text-[10px] font-mono font-black leading-none inline-flex items-center justify-center shadow ring-2 ring-white">
                <span className="absolute inset-0 rounded-full bg-[#f87171] animate-ping opacity-60 pointer-events-none" />
                <span className="relative">
                  {unreadChatCount > 99 ? "99+" : unreadChatCount}
                </span>
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setRulesModalOpen(true);
              if (window.innerWidth < 640 || window.innerHeight <= 500) {
                setExpandedBarOpen(false);
              }
            }}
            className="w-7 h-7 rounded-lg border-[2px] border-[#1d1a4a] bg-[#e0f2fe] hover:bg-[#bae6fd] inline-flex items-center justify-center font-serif italic font-black text-xs text-[#1d1a4a] shadow-[1.5px_1.5px_0_#1d1a4a] cursor-pointer"
            title="Xem luật chơi"
          >
            i
          </button>
          <button
            type="button"
            onClick={() => void handleToggleExpand()}
            className="h-7 rounded-lg border-[2px] border-[#1d1a4a] bg-[#fee2e2] hover:bg-[#fecaca] px-2.5 text-[11px] font-black text-[#991b1b] shadow-[1.5px_1.5px_0_#1d1a4a] cursor-pointer"
            title="Thu nhỏ / Thoát toàn màn hình"
          >
            Thu nhỏ
          </button>
          <RoomVoiceExpandedButton voice={voice} />
          <button
            type="button"
            onClick={() => setExpandedBarOpen(false)}
            className="w-6 h-7 rounded-lg border-[2px] border-[#1d1a4a] bg-[#f4f1ff] hover:bg-[#e8e2ff] inline-flex items-center justify-center text-[#1d1a4a] shadow-[1.5px_1.5px_0_#1d1a4a] cursor-pointer"
            title="Ẩn thanh điều khiển"
            aria-label="Ẩn thanh điều khiển"
          >
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        </div>
      )}

      {/* One-tap iPhone PWA Fullscreen Tip (shown only when clicking Expand inside non-standalone iPhone browser) */}
      {iosPwaHintOpen && (
        <div className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] inset-x-3 z-50 flex justify-center pointer-events-none">
          <div className="pointer-events-auto max-w-md w-full rounded-2xl border border-amber-400/50 bg-slate-950/95 backdrop-blur-md px-3.5 py-2.5 shadow-2xl flex items-start justify-between gap-3 text-xs text-slate-200">
            <p className="leading-relaxed">
              <strong className="text-amber-300">Mẹo full 100% trên iPhone:</strong>{" "}
              Bấm nút <strong>Chia sẻ (Share)</strong> ở thanh Safari rồi chọn{" "}
              <strong>Thêm vào Màn hình chính</strong> và mở từ biểu tượng
              BoardGameDee để ẩn hoàn toàn thanh địa chỉ.
            </p>
            <button
              type="button"
              onClick={() => setIosPwaHintOpen(false)}
              className="shrink-0 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-2 py-1 text-[11px] font-bold text-slate-200 cursor-pointer"
            >
              Đóng
            </button>
          </div>
        </div>
      )}

      {/* Top Sakuga Ink-and-Paper Platform Header Bar (synced with Homepage, single-row slim on mobile) */}
      {!isExpanded && (
      <header className="shrink-0 border-b-[3px] border-[#1d1a4a] bg-white text-[#1d1a4a] pt-[max(0.375rem,env(safe-area-inset-top))] pb-1.5 [@media(max-height:500px)]:py-1 sm:pt-[max(0.5rem,env(safe-area-inset-top))] sm:pb-2 pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] sm:px-4 flex flex-nowrap items-center justify-between gap-1.5 sm:gap-2.5 z-30">
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
          <button
            type="button"
            onClick={async () => {
              leavingRef.current = true;
              void voice.leaveVoice();
              eventSourceRef.current?.close();
              eventSourceRef.current = null;
              setErrorMsg(null);
              await sendRoomAction({ type: "LEAVE" });
              window.location.href = "/";
            }}
            className="shrink-0 h-7 sm:h-8 [@media(max-height:500px)]:h-7 rounded-xl border-[2px] border-[#1d1a4a] bg-[#fbfaff] hover:bg-[#f1eeff] px-1.5 sm:px-2.5 text-xs font-black text-[#1d1a4a] shadow-[2px_2px_0_#1d1a4a] active:translate-y-[1px] transition cursor-pointer whitespace-nowrap inline-flex items-center gap-1"
            title="Rời Phòng"
          >
            <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M19 12H5" />
              <path d="m12 19-7-7 7-7" />
            </svg>
            <span className="hidden sm:inline [@media(max-height:500px)]:hidden">Rời Phòng</span>
          </button>

          <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
            <span className="hidden xl:inline text-[11px] font-extrabold uppercase tracking-wider text-[#5a4fd8]">
              Mã phòng:
            </span>
            <span className="shrink-0 h-7 sm:h-8 [@media(max-height:500px)]:h-7 inline-flex items-center rounded-xl bg-[#fef08a] border-[2px] border-[#1d1a4a] px-1.5 sm:px-2.5 font-mono text-[11px] sm:text-sm font-black tracking-wider text-[#1d1a4a] shadow-[2px_2px_0_#1d1a4a]">
              {normalizedCode}
            </span>
            <button
              type="button"
              onClick={handleCopyCode}
              className="shrink-0 h-7 sm:h-8 [@media(max-height:500px)]:h-7 rounded-xl bg-[#f4f1ff] hover:bg-[#e8e2ff] px-1.5 sm:px-2.5 text-xs font-extrabold text-[#1d1a4a] border-[2px] border-[#1d1a4a] shadow-[2px_2px_0_#1d1a4a] active:translate-y-[1px] transition cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
              title="Sao chép link mời"
            >
              {copied ? (
                <>
                  <svg className="h-3.5 w-3.5 text-[#15803d]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                  <span className="hidden sm:inline [@media(max-height:500px)]:hidden text-[#15803d]">Đã chép</span>
                </>
              ) : (
                <>
                  <svg className="h-3.5 w-3.5 text-[#5a4fd8]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                    <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                  </svg>
                  <span className="hidden sm:inline [@media(max-height:500px)]:hidden">Sao chép link</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-2 text-xs shrink-0">
          {/* Quick Button to Open Chat Drawer */}
          <button
            type="button"
            onClick={() => openDrawer()}
            className="relative h-7 sm:h-8 [@media(max-height:500px)]:h-7 rounded-xl border-[2px] border-[#1d1a4a] bg-[#ff5fa8] hover:bg-[#ff4799] px-1.5 sm:px-2.5 text-xs font-black text-white shadow-[2px_2px_0_#1d1a4a] active:translate-y-[1px] transition cursor-pointer inline-flex items-center gap-1.5"
            title={
              unreadChatCount > 0
                ? `Mở Kênh Chat (${unreadChatCount} tin nhắn mới)`
                : "Mở Kênh Chat"
            }
          >
            <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            <span className="hidden sm:inline">Chat</span>
            {unreadChatCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#1d1a4a] text-[#fde047] text-[10px] font-mono font-black leading-none inline-flex items-center justify-center shadow ring-2 ring-white">
                <span className="absolute inset-0 rounded-full bg-[#ff5fa8] animate-ping opacity-50 pointer-events-none" />
                <span className="relative">
                  {unreadChatCount > 99 ? "99+" : unreadChatCount}
                </span>
              </span>
            )}
          </button>

          {/* Info 'i' Button for Viewing Game Rules */}
          <button
            type="button"
            onClick={() => setRulesModalOpen(true)}
            className="w-7 h-7 sm:w-8 sm:h-8 [@media(max-height:500px)]:w-7 [@media(max-height:500px)]:h-7 rounded-xl border-[2px] border-[#1d1a4a] bg-[#e0f2fe] hover:bg-[#bae6fd] inline-flex items-center justify-center font-serif italic font-black text-sm text-[#1d1a4a] shadow-[2px_2px_0_#1d1a4a] active:translate-y-[1px] transition cursor-pointer"
            title="Xem luật chơi"
            aria-label="Xem luật chơi"
          >
            i
          </button>

          {/* Gear Icon Button for Configuration */}
          <button
            type="button"
            onClick={() => setConfigModalOpen(true)}
            className="w-7 h-7 sm:w-8 sm:h-8 [@media(max-height:500px)]:w-7 [@media(max-height:500px)]:h-7 rounded-xl border-[2px] border-[#1d1a4a] bg-[#fbfaff] hover:bg-[#f1eeff] inline-flex items-center justify-center text-[#1d1a4a] shadow-[2px_2px_0_#1d1a4a] active:translate-y-[1px] transition cursor-pointer"
            title="Cấu hình vai trò & thời gian"
            aria-label="Cấu hình vai trò & thời gian"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </button>

          {/* Voice Chat Mic & Control Panel */}
          <RoomVoiceHeaderControl voice={voice} myActorId={actor?.id ?? null} />

          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            className={`w-7 h-7 sm:w-8 sm:h-8 [@media(max-height:500px)]:w-7 [@media(max-height:500px)]:h-7 rounded-xl border-[2px] border-[#1d1a4a] inline-flex items-center justify-center shadow-[2px_2px_0_#1d1a4a] active:translate-y-[1px] transition cursor-pointer ${
              soundEnabled
                ? "bg-[#fbfaff] hover:bg-[#f1eeff] text-[#1d1a4a]"
                : "bg-[#fee2e2] hover:bg-[#fecaca] text-[#991b1b]"
            }`}
            title="Bật/Tắt hiệu ứng âm thanh game (SFX)"
            aria-label="Bật/Tắt hiệu ứng âm thanh game (SFX)"
          >
            {soundEnabled ? (
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </svg>
            ) : (
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <line x1="22" x2="16" y1="9" y2="15" />
                <line x1="16" x2="22" y1="9" y2="15" />
              </svg>
            )}
          </button>

          <button
            type="button"
            onClick={() => void handleToggleExpand()}
            className="inline-flex w-7 h-7 sm:w-8 sm:h-8 [@media(max-height:500px)]:w-7 [@media(max-height:500px)]:h-7 rounded-xl border-[2px] border-[#1d1a4a] bg-[#fbfaff] hover:bg-[#f1eeff] items-center justify-center text-[#1d1a4a] shadow-[2px_2px_0_#1d1a4a] active:translate-y-[1px] transition cursor-pointer"
            title="Phóng to toàn màn hình"
            aria-label="Phóng to toàn màn hình"
          >
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="15 3 21 3 21 9" />
              <polyline points="9 21 3 21 3 15" />
              <line x1="21" x2="14" y1="3" y2="10" />
              <line x1="3" x2="10" y1="21" y2="14" />
            </svg>
          </button>

          {actor && (
            <div
              className={`hidden sm:flex h-8 [@media(max-height:500px)]:h-7 items-center gap-1.5 rounded-xl border-[2px] border-[#1d1a4a] px-2.5 shadow-[2px_2px_0_#1d1a4a] ${
                !actor.isGuest ? "bg-[#dffbe9]" : "bg-[#fbfaff]"
              }`}
            >
              {actor.avatarUrl && !actor.isGuest && (
                <img
                  src={actor.avatarUrl}
                  alt={actor.displayName}
                  referrerPolicy="no-referrer"
                  className="h-5 w-5 rounded-full border border-[#1d1a4a] object-cover"
                />
              )}
              <span className="font-extrabold text-[#1d1a4a] max-w-28 truncate">
                {actor.displayName}
              </span>
              {actor.isGuest ? (
                <a
                  href={`/api/auth/google?returnTo=${encodeURIComponent(`/rooms/${normalizedCode}`)}`}
                  className="rounded-md bg-[#5a4fd8] hover:bg-[#4c42c4] border-[1.5px] border-[#1d1a4a] px-1.5 py-0.5 text-[10px] font-black text-white transition whitespace-nowrap"
                  title="Liên kết tài khoản Google mà không mất ghế trong phòng"
                >
                  Liên kết G
                </a>
              ) : (
                <span className="rounded-md bg-white border-[1.5px] border-[#1d1a4a] px-1.5 py-0.5 text-[10px] font-black text-[#15803d]">
                  Google
                </span>
              )}
            </div>
          )}
        </div>
      </header>
      )}

      {/* Error Toast */}
      {errorMsg && (
        <div className="shrink-0 mx-2 sm:mx-3 mt-1.5 rounded-xl border border-rose-500/40 bg-rose-950/70 px-3 py-1.5 text-xs font-medium text-rose-200 flex items-center justify-between">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-rose-300 hover:text-white font-bold ml-4 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Centered Asset Preloading Progress Overlay */}
      {!assetLoader.ready && <GameLoadingOverlay loader={assetLoader} />}

      {/* Active Game Room Module (mounts once all assets are preloaded) */}
      {!assetLoader.ready ? (
        <div
          className="flex-1 min-h-0"
          style={{
            backgroundColor: "#f7f5ff",
            backgroundImage:
              "radial-gradient(#d5cffc 1.25px, transparent 1.25px)",
            backgroundSize: "22px 22px",
          }}
        />
      ) : cartridgeId === "zuc-zac" ? (
        <ZucZacRoom {...roomProps} />
      ) : cartridgeId === "tsuro" ? (
        <TsuroRoom {...roomProps} />
      ) : cartridgeId === "catan" ? (
        <CatanRoom {...roomProps} />
      ) : cartridgeId === "citadels-duel" ? (
        <CitadelsDuelRoom {...roomProps} />
      ) : cartridgeId === "king-of-tokyo" ? (
        <KingOfTokyoRoom {...roomProps} />
      ) : cartridgeId === "sushi-go" ? (
        <SushiGoRoom {...roomProps} />
      ) : cartridgeId === "ticket-to-ride" ? (
        <TicketToRideRoom {...roomProps} />
      ) : cartridgeId === "azul" ? (
        <AzulRoom {...roomProps} />
      ) : cartridgeId === "uno" ? (
        <UnoRoom {...roomProps} />
      ) : cartridgeId === "jaipur" ? (
        <JaipurRoom {...roomProps} />
      ) : cartridgeId === "sea-salt-paper" ? (
        <SeaSaltPaperRoom {...roomProps} />
      ) : cartridgeId === "ark-nova" ? (
        <ArkNovaRoom {...roomProps} />
      ) : cartridgeId === "dixit" ? (
        <DixitRoom {...roomProps} />
      ) : cartridgeId === "seven-wonders-duel" ? (
        <SevenWondersDuelRoom {...roomProps} />
      ) : cartridgeId === "patchwork" ? (
        <PatchworkRoom {...roomProps} />
      ) : cartridgeId === "one-night-werewolf" ? (
        <OnuwRoom {...roomProps} />
      ) : cartridgeId === "carcassonne" ? (
        <CarcassonneRoom {...roomProps} />
      ) : cartridgeId === "carcassonne-hg" ? (
        <CarcassonneHgRoom {...roomProps} />
      ) : cartridgeId === "phuc-dung" ? (
        <PhucDungRoom {...roomProps} />
      ) : cartridgeId === "friday" ? (
        <FridayRoom {...roomProps} />
      ) : cartridgeId === "sky-team" ? (
        <SkyTeamRoom {...roomProps} />
      ) : cartridgeId === "imploding-kittens" ? (
        <ImplodingKittensRoom {...roomProps} />
      ) : cartridgeId === "heat" ? (
        <HeatRoom {...roomProps} />
      ) : cartridgeId === "king-of-tokyo-duel" ? (
        <KingOfTokyoDuelRoom {...roomProps} />
      ) : cartridgeId === "dead-mans-draw" ? (
        <DeadMansDrawRoom {...roomProps} />
      ) : cartridgeId === "splendor-duel" ? (
        <SplendorDuelRoom {...roomProps} />
      ) : cartridgeId === "splendor" ? (
        <SplendorRoom {...roomProps} />
      ) : cartridgeId === "coup" ? (
        <CoupRoom {...roomProps} />
      ) : (
        <WerewolfRoom {...roomProps} />
      )}

      {/* Slide-Over Right Drawer: Chat */}
      <RoomChatDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        snapshot={snapshot}
        isLobby={isLobby}
        busy={busy}
        sendRoomAction={sendRoomAction}
      />

      {/* Voice Chat Floating HUD (Speaking indicator & PTT touch button) */}
      <RoomVoiceFloatingHud voice={voice} myActorId={actor?.id ?? null} />

      {/* Gear Icon Configuration Modal (Sakuga Ink-and-Paper) */}
      {configModalOpen && (
        <div
          onClick={() => setConfigModalOpen(false)}
          className="fixed inset-0 z-50 bg-[#1d1a4a]/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90dvh] rounded-[20px] border-[3px] border-[#1d1a4a] bg-[#f7f5ff] text-[#1d1a4a] shadow-[8px_9px_0_#1d1a4a] flex flex-col overflow-hidden text-xs"
          >
            <div className="shrink-0 flex items-center justify-between gap-2 border-b-[3px] border-[#1d1a4a] bg-white px-4 py-3 [@media(max-height:500px)]:py-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-7 h-7 shrink-0 rounded-lg border-[2px] border-[#1d1a4a] bg-[#fef08a] shadow-[2px_2px_0_#1d1a4a] inline-flex items-center justify-center text-[#1d1a4a]">
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="3" />
                    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                  </svg>
                </span>
                <span className="font-black text-sm text-[#1d1a4a] truncate">
                  Cấu Hình Phòng ({snapshot?.seats.length ?? 0} người chơi)
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`rounded-lg border-[2px] border-[#1d1a4a] px-2 py-0.5 text-[10px] font-black shadow-[1.5px_1.5px_0_#1d1a4a] ${
                    snapshot?.configValidation.valid
                      ? "bg-[#dffbe9] text-[#15803d]"
                      : "bg-[#fee2e2] text-[#b91c1c]"
                  }`}
                >
                  {snapshot?.configValidation.valid ? "Hợp lệ" : "Chưa khớp"}
                </span>
                <button
                  type="button"
                  onClick={() => setConfigModalOpen(false)}
                  className="rounded-xl border-[2px] border-[#1d1a4a] bg-[#fbfaff] hover:bg-[#f1eeff] px-2.5 py-1 font-black text-[#1d1a4a] shadow-[2px_2px_0_#1d1a4a] active:translate-y-[1px] cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>

            <div
              className="flex-1 overflow-y-auto p-4 [@media(max-height:500px)]:p-3 space-y-3 sakuga-modal-body"
              style={{
                backgroundColor: "#f7f5ff",
                backgroundImage:
                  "radial-gradient(#d5cffc 1.15px, transparent 1.15px)",
                backgroundSize: "20px 20px",
              }}
            >
              {cartridgeId === "zuc-zac" ? (
                <ZucZacConfigContent
                  snapshot={snapshot}
                  isLobby={isLobby}
                  busy={busy}
                  sendRoomAction={sendRoomAction}
                />
              ) : cartridgeId === "tsuro" ? (
                <TsuroConfigContent
                  snapshot={snapshot}
                  isLobby={isLobby}
                  busy={busy}
                  sendRoomAction={sendRoomAction}
                />
              ) : cartridgeId === "catan" ? (
                <CatanConfigContent
                  snapshot={snapshot}
                  isLobby={isLobby}
                  busy={busy}
                  sendRoomAction={sendRoomAction}
                />
              ) : cartridgeId === "citadels-duel" ? (
                <CitadelsDuelConfigContent
                  snapshot={snapshot}
                  isLobby={isLobby}
                  busy={busy}
                  sendRoomAction={sendRoomAction}
                />
              ) : cartridgeId === "king-of-tokyo" ? (
                <KingOfTokyoConfigContent
                  snapshot={snapshot}
                  isLobby={isLobby}
                  busy={busy}
                  sendRoomAction={sendRoomAction}
                />
              ) : cartridgeId === "sushi-go" ? (
                <SushiGoConfigContent
                  snapshot={snapshot}
                  isLobby={isLobby}
                  busy={busy}
                  sendRoomAction={sendRoomAction}
                />
              ) : cartridgeId === "ticket-to-ride" ? (
                <TicketToRideConfigContent
                  snapshot={snapshot}
                  isLobby={isLobby}
                  busy={busy}
                  sendRoomAction={sendRoomAction}
                />
              ) : cartridgeId === "azul" ? (
                <AzulConfigContent
                  snapshot={snapshot}
                  isLobby={isLobby}
                  busy={busy}
                  sendRoomAction={sendRoomAction}
                />
              ) : cartridgeId === "uno" ? (
                <UnoConfigContent
                  snapshot={snapshot}
                  isLobby={isLobby}
                  busy={busy}
                  sendRoomAction={sendRoomAction}
                />
              ) : cartridgeId === "jaipur" ? (
                <JaipurConfigContent
                  snapshot={snapshot}
                  isLobby={isLobby}
                  busy={busy}
                  sendRoomAction={sendRoomAction}
                />
              ) : cartridgeId === "sea-salt-paper" ? (
                <SeaSaltPaperConfigContent
                  snapshot={snapshot}
                  isLobby={isLobby}
                  busy={busy}
                  sendRoomAction={sendRoomAction}
                />
              ) : cartridgeId === "ark-nova" ? (
                <ArkNovaConfigContent
                  snapshot={snapshot}
                  isLobby={isLobby}
                  busy={busy}
                  sendRoomAction={sendRoomAction}
                />
              ) : cartridgeId === "dixit" ? (
                <DixitConfigContent
                  snapshot={snapshot}
                  isLobby={isLobby}
                  busy={busy}
                  sendRoomAction={sendRoomAction}
                />
              ) : cartridgeId === "seven-wonders-duel" ? (
                <SevenWondersDuelConfigContent
                  snapshot={snapshot}
                  isLobby={isLobby}
                  busy={busy}
                  sendRoomAction={sendRoomAction}
                />
              ) : cartridgeId === "patchwork" ? (
                <PatchworkConfigContent
                  snapshot={snapshot}
                  isLobby={isLobby}
                  busy={busy}
                  sendRoomAction={sendRoomAction}
                />
              ) : cartridgeId === "one-night-werewolf" ? (
                <OnuwConfigContent
                  snapshot={snapshot}
                  isLobby={isLobby}
                  busy={busy}
                  sendRoomAction={sendRoomAction}
                />
              ) : cartridgeId === "carcassonne" ? (
                <CarcassonneConfigContent
                  snapshot={snapshot}
                  isLobby={isLobby}
                  busy={busy}
                  sendRoomAction={sendRoomAction}
                />
              ) : cartridgeId === "carcassonne-hg" ? (
                <CarcassonneHgConfigContent
                  snapshot={snapshot}
                  isLobby={isLobby}
                  busy={busy}
                  sendRoomAction={sendRoomAction}
                />
              ) : cartridgeId === "phuc-dung" ? (
                <PhucDungConfigContent
                  snapshot={snapshot}
                  isLobby={isLobby}
                  busy={busy}
                  sendRoomAction={sendRoomAction}
                />
              ) : cartridgeId === "friday" ? (
                <FridayConfigContent
                  snapshot={snapshot}
                  isLobby={isLobby}
                  busy={busy}
                  sendRoomAction={sendRoomAction}
                />
              ) : cartridgeId === "sky-team" ? (
                <SkyTeamConfigContent
                  snapshot={snapshot}
                  isLobby={isLobby}
                  busy={busy}
                  sendRoomAction={sendRoomAction}
                />
              ) : cartridgeId === "imploding-kittens" ? (
                <ImplodingKittensConfigContent
                  snapshot={snapshot}
                  isLobby={isLobby}
                  busy={busy}
                  sendRoomAction={sendRoomAction}
                />
              ) : cartridgeId === "heat" ? (
                <HeatConfigContent
                  snapshot={snapshot}
                  isLobby={isLobby}
                  busy={busy}
                  sendRoomAction={sendRoomAction}
                />
              ) : cartridgeId === "king-of-tokyo-duel" ? (
                <KingOfTokyoDuelConfigContent
                  snapshot={snapshot}
                  isLobby={isLobby}
                  busy={busy}
                  sendRoomAction={sendRoomAction}
                />
              ) : cartridgeId === "dead-mans-draw" ? (
                <DeadMansDrawConfigContent
                  snapshot={snapshot}
                  isLobby={isLobby}
                  busy={busy}
                  sendRoomAction={sendRoomAction}
                />
              ) : cartridgeId === "splendor-duel" ? (
                <SplendorDuelConfigContent />
              ) : cartridgeId === "splendor" ? (
                <SplendorConfigContent
                  snapshot={snapshot}
                  isLobby={isLobby}
                  busy={busy}
                  sendRoomAction={sendRoomAction}
                />
              ) : cartridgeId === "coup" ? (
                <CoupConfigContent />
              ) : (
                <WerewolfConfigContent
                  snapshot={snapshot}
                  isLobby={isLobby}
                  busy={busy}
                  sendRoomAction={sendRoomAction}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Info 'i' Game Rules Modal (Sakuga Ink-and-Paper) */}
      {rulesModalOpen && (
        <div
          onClick={() => setRulesModalOpen(false)}
          className="fixed inset-0 z-50 bg-[#1d1a4a]/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90dvh] rounded-[20px] border-[3px] border-[#1d1a4a] bg-[#f7f5ff] text-[#1d1a4a] shadow-[8px_9px_0_#1d1a4a] flex flex-col overflow-hidden text-xs"
          >
            <div className="shrink-0 flex items-center justify-between gap-2.5 border-b-[3px] border-[#1d1a4a] bg-white px-4 py-3 [@media(max-height:500px)]:py-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-7 h-7 shrink-0 rounded-lg border-[2px] border-[#1d1a4a] bg-[#e0f2fe] shadow-[2px_2px_0_#1d1a4a] flex items-center justify-center font-serif italic font-black text-sm text-[#1d1a4a]">
                  i
                </span>
                <div className="min-w-0">
                  <h2 className="font-black text-sm text-[#1d1a4a] truncate">
                    {rulesMeta.title}
                  </h2>
                  <p className="text-[11px] font-semibold text-[#5e588c] truncate">
                    {rulesMeta.subtitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRulesModalOpen(false)}
                className="shrink-0 rounded-xl border-[2px] border-[#1d1a4a] bg-[#fbfaff] hover:bg-[#f1eeff] px-2.5 py-1 font-black text-[#1d1a4a] shadow-[2px_2px_0_#1d1a4a] active:translate-y-[1px] cursor-pointer"
              >
                Đóng
              </button>
            </div>

            <div
              className="flex-1 overflow-y-auto p-4 [@media(max-height:500px)]:p-3 space-y-4 sakuga-modal-body"
              style={{
                backgroundColor: "#f7f5ff",
                backgroundImage:
                  "radial-gradient(#d5cffc 1.15px, transparent 1.15px)",
                backgroundSize: "20px 20px",
              }}
            >
              {cartridgeId === "zuc-zac" ? (
                <ZucZacRulesContent />
              ) : cartridgeId === "tsuro" ? (
                <TsuroRulesContent />
              ) : cartridgeId === "catan" ? (
                <CatanRulesContent />
              ) : cartridgeId === "citadels-duel" ? (
                <CitadelsDuelRulesContent />
              ) : cartridgeId === "king-of-tokyo" ? (
                <KingOfTokyoRulesContent />
              ) : cartridgeId === "sushi-go" ? (
                <SushiGoRulesContent />
              ) : cartridgeId === "ticket-to-ride" ? (
                <TicketToRideRulesContent />
              ) : cartridgeId === "azul" ? (
                <AzulRulesContent />
              ) : cartridgeId === "uno" ? (
                <UnoRulesContent />
              ) : cartridgeId === "jaipur" ? (
                <JaipurRulesContent />
              ) : cartridgeId === "sea-salt-paper" ? (
                <SeaSaltPaperRulesContent />
              ) : cartridgeId === "ark-nova" ? (
                <ArkNovaRulesContent />
              ) : cartridgeId === "dixit" ? (
                <DixitRulesContent />
              ) : cartridgeId === "seven-wonders-duel" ? (
                <SevenWondersDuelRulesContent />
              ) : cartridgeId === "patchwork" ? (
                <PatchworkRulesContent />
              ) : cartridgeId === "one-night-werewolf" ? (
                <OnuwRulesContent />
              ) : cartridgeId === "carcassonne" ? (
                <CarcassonneRulesContent />
              ) : cartridgeId === "carcassonne-hg" ? (
                <CarcassonneHgRulesContent />
              ) : cartridgeId === "phuc-dung" ? (
                <PhucDungRulesContent />
              ) : cartridgeId === "friday" ? (
                <FridayRulesContent />
              ) : cartridgeId === "sky-team" ? (
                <SkyTeamRulesContent />
              ) : cartridgeId === "imploding-kittens" ? (
                <ImplodingKittensRulesContent />
              ) : cartridgeId === "heat" ? (
                <HeatRulesContent />
              ) : cartridgeId === "king-of-tokyo-duel" ? (
                <KingOfTokyoDuelRulesContent />
              ) : cartridgeId === "dead-mans-draw" ? (
                <DeadMansDrawRulesContent />
              ) : cartridgeId === "splendor-duel" ? (
                <SplendorDuelRulesContent />
              ) : cartridgeId === "splendor" ? (
                <SplendorRulesContent />
              ) : cartridgeId === "coup" ? (
                <CoupRulesContent />
              ) : (
                <WerewolfRulesContent />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
