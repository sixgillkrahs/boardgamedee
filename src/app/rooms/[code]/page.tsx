"use client";

import React, { Suspense, use, useEffect, useRef, useState } from "react";
import type { RoomSnapshotForActor } from "@/platform/coordinator";
import type { RoomPingEvent, RoomPingKind } from "@/platform/event-bus";
import { RoomChatDrawer } from "@/components/rooms/room-chat-drawer";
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
import type { GameRoomModuleProps } from "@/components/rooms/types";

const RULES_MODAL_META: Record<string, { title: string; subtitle: string }> = {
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
        <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center text-sm">
          Đang tải bàn chơi...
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

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const seenMessageIdsRef = useRef<Set<string>>(new Set());
  const hasInitializedChatRef = useRef(false);
  const [configModalOpen, setConfigModalOpen] = useState(false);
  const [rulesModalOpen, setRulesModalOpen] = useState(false);
  const [incomingPing, setIncomingPing] = useState<RoomPingEvent | null>(null);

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

    es.onopen = () => {
      setConnected(true);
    };

    es.onmessage = (event) => {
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
          setIncomingPing(data.ping as RoomPingEvent);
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
      if (data.snapshot) setSnapshot(data.snapshot);
      if (data.actor) setActor(data.actor);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Có lỗi xảy ra");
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

  // Sync native fullscreen exits (e.g. pressing ESC on desktop/Android)
  useEffect(() => {
    const onFsChange = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element };
      if (!document.fullscreenElement && !doc.webkitFullscreenElement) {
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
      setIsExpanded(false);
      return;
    }

    if (isExpanded) {
      setIsExpanded(false);
      setIosPwaHintOpen(false);
      return;
    }

    // Try native Fullscreen API first (Desktop Chrome/Safari/Firefox, Android Chrome, iPadOS)
    const canNativeFs = Boolean(
      document.fullscreenEnabled || doc.webkitFullscreenEnabled
    );
    if (canNativeFs) {
      try {
        if (docEl.requestFullscreen) {
          await docEl.requestFullscreen();
          setIsExpanded(true);
          return;
        }
        if (docEl.webkitRequestFullscreen) {
          await docEl.webkitRequestFullscreen();
          setIsExpanded(true);
          return;
        }
      } catch {
        // Fall through to iPhone/iOS Zen Fullscreen mode
      }
    }

    // iPhone Safari/Chrome fallback: collapse header bar & maximize game viewport to 100dvh
    setIsExpanded(true);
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
      return {
        ok: true,
        remaining: data.remaining as number | undefined,
      };
    } catch {
      return { ok: false, error: "Mất kết nối khi gửi Ping." };
    }
  };

  const roomProps: GameRoomModuleProps = {
    snapshot,
    normalizedCode,
    isLobby,
    busy,
    soundEnabled,
    isExpanded,
    incomingPing,
    sendRoomAction,
    sendRoomPing,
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
    cartridgeId === "uno" ||
    cartridgeId === "azul" ||
    cartridgeId === "ticket-to-ride" ||
    cartridgeId === "sushi-go" ||
    cartridgeId === "catan" ||
    cartridgeId === "king-of-tokyo-duel";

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
      {isExpanded && (
        <div className="fixed top-[max(0.375rem,env(safe-area-inset-top))] right-[max(0.375rem,env(safe-area-inset-right))] z-40 flex items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-900/85 backdrop-blur-md p-1 shadow-xl">
          <button
            type="button"
            onClick={() => openDrawer()}
            className="relative h-7 rounded-lg border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 px-2 text-[11px] font-bold text-amber-300 cursor-pointer inline-flex items-center justify-center"
            title={
              unreadChatCount > 0
                ? `Mở Kênh Chat (${unreadChatCount} tin nhắn mới)`
                : "Mở Kênh Chat"
            }
          >
            <span>💬</span>
            {unreadChatCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-mono font-black leading-none inline-flex items-center justify-center shadow-lg ring-2 ring-slate-900">
                <span className="absolute inset-0 rounded-full bg-rose-400 animate-ping opacity-60 pointer-events-none" />
                <span className="relative">
                  {unreadChatCount > 99 ? "99+" : unreadChatCount}
                </span>
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setRulesModalOpen(true)}
            className="w-7 h-7 rounded-lg border border-sky-500/40 bg-sky-500/15 hover:bg-sky-500/25 inline-flex items-center justify-center font-serif italic font-extrabold text-xs text-sky-300 cursor-pointer"
            title="Xem luật chơi"
          >
            i
          </button>
          <button
            type="button"
            onClick={() => void handleToggleExpand()}
            className="h-7 rounded-lg border border-rose-500/50 bg-rose-500/20 hover:bg-rose-500/35 px-2.5 text-[11px] font-extrabold text-rose-200 cursor-pointer"
            title="Thu nhỏ / Thoát toàn màn hình"
          >
            ✕ Thu nhỏ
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

      {/* Top Platform Header Bar (hidden in Expanded/iPhone Zen Fullscreen mode, single-row slim on mobile) */}
      {!isExpanded && (
      <header className="shrink-0 border-b border-slate-800/80 bg-slate-900/85 backdrop-blur pt-[max(0.375rem,env(safe-area-inset-top))] pb-1.5 [@media(max-height:500px)]:pb-1 sm:pt-[max(0.625rem,env(safe-area-inset-top))] sm:pb-2.5 pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] sm:px-4 flex flex-nowrap items-center justify-between gap-1.5 sm:gap-2 z-30">
        <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={async () => {
              await sendRoomAction({ type: "LEAVE" });
              window.location.href = "/";
            }}
            className="shrink-0 rounded-lg border border-slate-700 bg-slate-800/80 px-2 sm:px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition cursor-pointer whitespace-nowrap"
            title="Rời Phòng"
          >
            ← <span className="hidden sm:inline">Rời Phòng</span>
          </button>
          <div className="flex items-center gap-1 sm:gap-2 min-w-0">
            <span className="hidden md:inline text-xs uppercase tracking-wider text-slate-400">
              Mã phòng:
            </span>
            <span className="shrink-0 rounded-lg bg-amber-500/15 border border-amber-500/40 px-1.5 sm:px-2 py-1 font-mono text-xs sm:text-sm font-bold text-amber-300">
              {normalizedCode}
            </span>
            <button
              type="button"
              onClick={handleCopyCode}
              className="shrink-0 rounded-lg bg-slate-800 hover:bg-slate-700 px-2 sm:px-2.5 py-1 text-xs font-medium text-slate-200 border border-slate-700 transition cursor-pointer whitespace-nowrap"
              title="Sao chép link mời"
            >
              {copied ? (
                <>
                  ✓ <span className="hidden sm:inline">Đã chép</span>
                </>
              ) : (
                <>
                  <span className="sm:hidden">📋</span>
                  <span className="hidden sm:inline">Sao chép link</span>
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
            className="relative h-8 rounded-lg border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 px-2 sm:px-2.5 text-xs font-bold text-amber-300 transition cursor-pointer inline-flex items-center gap-1.5"
            title={
              unreadChatCount > 0
                ? `Mở Kênh Chat (${unreadChatCount} tin nhắn mới)`
                : "Mở Kênh Chat"
            }
          >
            <span>💬</span>
            <span className="hidden sm:inline">Chat</span>
            {unreadChatCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-mono font-black leading-none inline-flex items-center justify-center shadow-lg ring-2 ring-slate-900">
                <span className="absolute inset-0 rounded-full bg-rose-400 animate-ping opacity-60 pointer-events-none" />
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
            className="w-8 h-8 rounded-lg border border-sky-500/40 bg-sky-500/15 hover:bg-sky-500/25 inline-flex items-center justify-center font-serif italic font-extrabold text-sm text-sky-300 transition cursor-pointer"
            title="Xem luật chơi"
            aria-label="Xem luật chơi"
          >
            i
          </button>

          {/* Gear Icon Button for Configuration */}
          <button
            type="button"
            onClick={() => setConfigModalOpen(true)}
            className="w-8 h-8 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 inline-flex items-center justify-center text-xs text-slate-200 transition cursor-pointer"
            title="Cấu hình vai trò & thời gian"
            aria-label="Cấu hình vai trò & thời gian"
          >
            ⚙️
          </button>

          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            className="w-8 h-8 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 inline-flex items-center justify-center text-xs text-slate-200 transition cursor-pointer"
            title="Bật/Tắt âm thanh"
            aria-label="Bật/Tắt âm thanh"
          >
            {soundEnabled ? "🔊" : "🔇"}
          </button>

          <button
            type="button"
            onClick={() => void handleToggleExpand()}
            className="inline-flex w-8 h-8 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 items-center justify-center text-xs text-slate-200 transition cursor-pointer"
            title="Phóng to toàn màn hình"
            aria-label="Phóng to toàn màn hình"
          >
            ⛶
          </button>

          {actor && (
            <div className="hidden sm:flex h-8 items-center gap-2 rounded-lg bg-slate-800/90 border border-slate-700 px-2.5">
              {actor.avatarUrl && !actor.isGuest && (
                <img
                  src={actor.avatarUrl}
                  alt={actor.displayName}
                  referrerPolicy="no-referrer"
                  className="h-5 w-5 rounded-full border border-sky-400/50 object-cover"
                />
              )}
              <span className="font-semibold text-sky-300 max-w-28 truncate">
                {actor.displayName}
              </span>
              {actor.isGuest ? (
                <a
                  href={`/api/auth/google?returnTo=${encodeURIComponent(`/rooms/${normalizedCode}`)}`}
                  className="rounded bg-sky-500/20 border border-sky-400/40 hover:bg-sky-500/35 px-1.5 py-0.5 text-[10px] font-bold text-sky-200 transition whitespace-nowrap"
                  title="Liên kết tài khoản Google mà không mất ghế trong phòng"
                >
                  Liên kết G
                </a>
              ) : (
                <span className="rounded bg-emerald-500/20 border border-emerald-400/40 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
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
          <span>⚠️ {errorMsg}</span>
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
        <div className="flex-1 min-h-0 bg-slate-950" />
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

      {/* Gear Icon Configuration Modal */}
      {configModalOpen && (
        <div
          onClick={() => setConfigModalOpen(false)}
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[85vh] rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl flex flex-col overflow-hidden text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/70 px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="text-base">⚙️</span>
                <span className="font-bold text-sm text-white">
                  Cấu Hình Vai Trò & Thời Gian ({snapshot?.seats.length ?? 0}{" "}
                  người chơi)
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                    snapshot?.configValidation.valid
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-rose-500/20 text-rose-300"
                  }`}
                >
                  {snapshot?.configValidation.valid ? "Hợp lệ" : "Chưa khớp"}
                </span>
                <button
                  type="button"
                  onClick={() => setConfigModalOpen(false)}
                  className="rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-2.5 py-1 font-bold text-slate-300 cursor-pointer"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {cartridgeId === "catan" ? (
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

      {/* Info 'i' Game Rules Modal */}
      {rulesModalOpen && (
        <div
          onClick={() => setRulesModalOpen(false)}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[88vh] rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl flex flex-col overflow-hidden text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/75 px-4 py-3">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-lg border border-sky-500/40 bg-sky-500/15 flex items-center justify-center font-serif italic font-extrabold text-sm text-sky-300">
                  i
                </span>
                <div>
                  <h2 className="font-bold text-sm text-white">
                    {rulesMeta.title}
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    {rulesMeta.subtitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRulesModalOpen(false)}
                className="rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-2.5 py-1 font-bold text-slate-300 cursor-pointer"
              >
                Đóng ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {cartridgeId === "catan" ? (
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
