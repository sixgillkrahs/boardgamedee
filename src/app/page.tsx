"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  listCartridges,
  type CatalogCategory,
  type CatalogEntry,
} from "@/cartridges/registry";
import {
  fireSakugaCodeReady,
  SakugaButton,
  SakugaFilterPill,
  SakugaGameCard,
} from "@/components/sakuga-vfx";
import { AdminLiveRoomsPanel } from "@/components/admin-live-rooms-panel";

type CategoryFilterId = "all" | CatalogCategory;
type PlayersFilterId = "all" | "solo" | "2_only" | "2" | "3_4" | "5_plus";

const CATEGORY_FILTERS: { id: CategoryFilterId; label: string }[] = [
  { id: "all", label: "Tất cả" },
  { id: "duel", label: "Đối kháng 1v1" },
  { id: "strategy", label: "Chiến thuật" },
  { id: "party", label: "Suy luận & Nhóm" },
  { id: "card", label: "Bài & May rủi" },
  { id: "coop", label: "Hợp tác (Co-op)" },
];

const PLAYER_FILTERS: { id: PlayersFilterId; label: string }[] = [
  { id: "all", label: "Mọi số người" },
  { id: "solo", label: "1 người (Solo)" },
  { id: "2_only", label: "Chuyên 2 người" },
  { id: "2", label: "Chơi được 2 người" },
  { id: "3_4", label: "3–4 người" },
  { id: "5_plus", label: "5+ người" },
];

function normalizeSearchText(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .trim();
}

function matchesSearchQuery(entry: CatalogEntry, normalizedQuery: string): boolean {
  if (!normalizedQuery) return true;
  const haystack = normalizeSearchText(
    `${entry.title} ${entry.cartridgeId} ${entry.genreVi} ${entry.subtitle}`
  );
  return haystack.includes(normalizedQuery);
}

function matchesPlayersFilter(
  entry: CatalogEntry,
  filter: PlayersFilterId
): boolean {
  if (filter === "all") return true;
  if (filter === "solo") return entry.minSeats === 1;
  if (filter === "2_only") return entry.minSeats === 2 && entry.maxSeats === 2;
  if (filter === "2") return entry.minSeats <= 2 && entry.maxSeats >= 2;
  if (filter === "3_4") return entry.minSeats <= 4 && entry.maxSeats >= 3;
  if (filter === "5_plus") return entry.maxSeats >= 5;
  return true;
}

interface ActorInfo {
  id: string;
  displayName: string;
  isGuest: boolean;
  email?: string | null;
  googleSub?: string | null;
  avatarUrl?: string | null;
}

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  google_not_configured:
    "Máy chủ chưa cấu hình GOOGLE_CLIENT_ID và GOOGLE_CLIENT_SECRET trong tệp .env.",
  cancelled: "Bạn đã hủy quá trình đăng nhập bằng Google.",
  invalid_state:
    "Phiên xác thực Google đã hết hạn hoặc không hợp lệ. Vui lòng thử lại.",
  google_oauth_failed: "Google từ chối yêu cầu xác thực. Vui lòng thử lại.",
  google_exchange_failed:
    "Không thể kết nối với Google để xác minh tài khoản. Hãy kiểm tra Client Secret và Redirect URI.",
};

const AUTH_SUCCESS_MESSAGES: Record<string, string> = {
  google_linked:
    "Đã liên kết tài khoản Google thành công! Giữ nguyên toàn bộ hồ sơ và phòng chơi của bạn.",
  google_signed_in: "Đã đăng nhập bằng tài khoản Google thành công!",
};

function GoogleLogoSvg({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.64v3.02h3.88c2.27-2.09 3.54-5.17 3.54-8.9z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.88-3.02c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.96H1.27v3.11A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.26A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.26V6.63H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.37l4.01-3.11z"
      />
      <path
        fill="#EA4335"
        d="M12 4.78c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.63l4.01 3.11C6.23 6.89 8.88 4.78 12 4.78z"
      />
    </svg>
  );
}

async function fetchJsonWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 12_000
): Promise<{ res: Response; data: any }> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    const data = await res.json();
    return { res, data };
  } catch (err: any) {
    if (err?.name === "AbortError") {
      throw new Error("Kết nối tới máy chủ quá lâu. Vui lòng thử lại.");
    }
    throw err;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export default function HomePage() {
  const router = useRouter();
  const cartridges: CatalogEntry[] = useMemo(
    () =>
      [...listCartridges()].sort((a, b) =>
        a.title.localeCompare(b.title, "vi", {
          sensitivity: "base",
          numeric: true,
        })
      ),
    []
  );

  const [actor, setActor] = useState<ActorInfo | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [googleOAuthConfigured, setGoogleOAuthConfigured] = useState(false);
  const [googleRedirectUri, setGoogleRedirectUri] = useState("");
  const [copiedRedirectUri, setCopiedRedirectUri] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [savedNotice, setSavedNotice] = useState(false);
  const [roomCode, setRoomCode] = useState("");
  const [selectedCartridgeId, setSelectedCartridgeId] = useState("jaipur");
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilterId>("all");
  const [playersFilter, setPlayersFilter] = useState<PlayersFilterId>("all");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showFloatingJoin, setShowFloatingJoin] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(68);

  const headerRef = useRef<HTMLElement | null>(null);
  const joinPanelRef = useRef<HTMLElement | null>(null);
  const navResetTimerRef = useRef<number | null>(null);

  // Google OAuth setup guide modal (shown only when .env doesn't have GOOGLE_CLIENT_ID/SECRET yet)
  const [showGoogleSetupModal, setShowGoogleSetupModal] = useState(false);

  const normalizedSearch = useMemo(
    () => normalizeSearchText(searchQuery),
    [searchQuery]
  );

  const filteredCartridges = useMemo(() => {
    return cartridges.filter((item) => {
      const searchOk = matchesSearchQuery(item, normalizedSearch);
      const catOk =
        categoryFilter === "all" || item.categories.includes(categoryFilter);
      const playersOk = matchesPlayersFilter(item, playersFilter);
      return searchOk && catOk && playersOk;
    });
  }, [cartridges, normalizedSearch, categoryFilter, playersFilter]);

  const hasActiveFilter =
    normalizedSearch.length > 0 ||
    categoryFilter !== "all" ||
    playersFilter !== "all";

  useEffect(() => {
    fetch("/api/actor")
      .then((res) => res.json())
      .then((data) => {
        if (data.actor) {
          setActor(data.actor);
          setDisplayName(data.actor.displayName);
        }
        setIsAdmin(Boolean(data.isAdmin));
        setGoogleOAuthConfigured(Boolean(data.googleOAuthConfigured));
        if (typeof data.googleRedirectUri === "string") {
          setGoogleRedirectUri(data.googleRedirectUri);
        }
      })
      .catch(() => {});

    // Read Google OAuth callback result params and clean URL cleanly
    const params = new URLSearchParams(window.location.search);
    const authError = params.get("authError");
    const authSuccess = params.get("authSuccess");
    if (authError) {
      setErrorMsg(
        AUTH_ERROR_MESSAGES[authError] ??
          "Đăng nhập Google không thành công. Vui lòng thử lại."
      );
      if (authError === "google_not_configured") {
        setShowGoogleSetupModal(true);
      }
    } else if (authSuccess) {
      setSuccessMsg(
        AUTH_SUCCESS_MESSAGES[authSuccess] ??
          "Đã liên kết tài khoản Google thành công!"
      );
    }
    if (authError || authSuccess) {
      params.delete("authError");
      params.delete("authSuccess");
      const nextSearch = params.toString();
      window.history.replaceState(
        {},
        "",
        nextSearch ? `${window.location.pathname}?${nextSearch}` : window.location.pathname
      );
    }
  }, []);

  useEffect(() => {
    let rafId = 0;

    const updateFloatingState = () => {
      rafId = 0;
      const headerEl = headerRef.current;
      const panelEl = joinPanelRef.current;
      const measuredHeader = headerEl
        ? Math.ceil(headerEl.getBoundingClientRect().height)
        : 68;
      setHeaderHeight((prev) =>
        prev === measuredHeader ? prev : measuredHeader
      );

      if (!panelEl) {
        setShowFloatingJoin(false);
        return;
      }
      const panelRect = panelEl.getBoundingClientRect();
      const scrolledPast = panelRect.bottom <= measuredHeader + 4;
      setShowFloatingJoin((prev) =>
        prev === scrolledPast ? prev : scrolledPast
      );
    };

    const scheduleUpdate = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(updateFloatingState);
    };

    updateFloatingState();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, []);

  useEffect(() => {
    // Reset busy whenever HomePage mounts or re-activates from Next.js <Activity> / bfcache
    setBusy(false);
    const clearNavReset = () => {
      if (navResetTimerRef.current !== null) {
        window.clearTimeout(navResetTimerRef.current);
        navResetTimerRef.current = null;
      }
    };
    const onPageShow = () => {
      clearNavReset();
      setBusy(false);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.removeEventListener("pageshow", onPageShow);
      clearNavReset();
      setBusy(false);
    };
  }, []);

  const handleSaveGuestName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) {
      setErrorMsg("Vui lòng nhập tên hiển thị của bạn.");
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/actor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setActor(data.actor);
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 1800);
    } catch (err: any) {
      setErrorMsg(err?.message ?? "Không thể lưu tên hiển thị.");
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignInClick = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    if (googleOAuthConfigured) {
      window.location.href = "/api/auth/google?returnTo=/";
    } else {
      setShowGoogleSetupModal(true);
    }
  };

  const handleLogout = async () => {
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/auth/logout", { method: "POST" });
      if (!res.ok) throw new Error("Không thể đăng xuất.");
      setActor(null);
      setIsAdmin(false);
      setDisplayName("");
      setSuccessMsg("Đã đăng xuất khỏi tài khoản Google.");
    } catch (err: any) {
      setErrorMsg(err?.message ?? "Không thể đăng xuất.");
    } finally {
      setBusy(false);
    }
  };

  const handleCopyRedirectUri = async () => {
    const uri =
      googleRedirectUri || `${window.location.origin}/api/auth/google/callback`;
    try {
      await navigator.clipboard.writeText(uri);
      setCopiedRedirectUri(true);
      window.setTimeout(() => setCopiedRedirectUri(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const scheduleNavBusyFallback = () => {
    if (navResetTimerRef.current !== null) {
      window.clearTimeout(navResetTimerRef.current);
    }
    navResetTimerRef.current = window.setTimeout(() => {
      navResetTimerRef.current = null;
      setBusy(false);
    }, 4000);
  };

  const handleCreateRoom = async (cartridgeId = selectedCartridgeId) => {
    setBusy(true);
    setErrorMsg(null);
    const beatMs =
      typeof window !== "undefined" && window.SakugaFX && !window.SakugaFX.calm
        ? 240
        : 0;
    try {
      const [{ res, data }] = await Promise.all([
        fetchJsonWithTimeout("/api/rooms", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "create",
            cartridgeId,
            displayName: displayName.trim() || actor?.displayName || "",
          }),
        }),
        beatMs > 0
          ? new Promise<void>((resolve) => window.setTimeout(resolve, beatMs))
          : Promise.resolve(),
      ]);
      if (!res.ok) throw new Error(data.error);
      scheduleNavBusyFallback();
      router.push(`/rooms/${data.code}`);
    } catch (err: any) {
      if (navResetTimerRef.current !== null) {
        window.clearTimeout(navResetTimerRef.current);
        navResetTimerRef.current = null;
      }
      setErrorMsg(err?.message ?? "Không thể tạo phòng chơi.");
      setBusy(false);
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomCode.trim()) {
      setErrorMsg("Vui lòng nhập mã phòng 6 ký tự.");
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const { res, data } = await fetchJsonWithTimeout("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "join",
          code: roomCode.trim().toUpperCase(),
          displayName: displayName.trim() || actor?.displayName || "",
        }),
      });
      if (!res.ok) throw new Error(data.error);
      scheduleNavBusyFallback();
      router.push(`/rooms/${data.code}`);
    } catch (err: any) {
      if (navResetTimerRef.current !== null) {
        window.clearTimeout(navResetTimerRef.current);
        navResetTimerRef.current = null;
      }
      setErrorMsg(err?.message ?? "Không thể tham gia phòng chơi.");
      setBusy(false);
    }
  };

  const handleRoomCodeChange = (
    nextRaw: string,
    inputEl: HTMLInputElement | null
  ) => {
    const next = nextRaw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    if (next.length === 6 && roomCode.length < 6) {
      fireSakugaCodeReady(inputEl);
    }
    setRoomCode(next);
  };

  return (
    <div
      className="min-h-screen w-full overflow-x-clip text-[#1d1a4a]"
      style={{
        backgroundColor: "#f7f5ff",
        backgroundImage:
          "radial-gradient(#d5cffc 1.25px, transparent 1.25px)",
        backgroundSize: "22px 22px",
      }}
    >
      {/* Top Sakuga Ink-and-Paper Navbar */}
      <header
        ref={headerRef}
        className="sticky top-0 z-30 border-b-[3px] border-[#1d1a4a] bg-white"
      >
        <div className="max-w-6xl mx-auto px-3 sm:px-4 py-2.5 sm:py-3 [@media(max-height:500px)]:py-1.5 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 sm:h-10 sm:w-10 [@media(max-height:500px)]:h-8 [@media(max-height:500px)]:w-8 items-center justify-center overflow-hidden rounded-xl border-[2.6px] border-[#1d1a4a] bg-[#1e1854] shadow-[3px_3px_0_#1d1a4a] shrink-0">
              <img
                src="/icons/icon-192.png?v=2"
                alt="BoardGameDee"
                className="h-full w-full object-cover"
              />
            </span>
            <div>
              <h1 className="text-base sm:text-lg [@media(max-height:500px)]:text-sm font-black tracking-wide text-[#1d1a4a] leading-none">
                BoardGameDee
              </h1>
              <span className="block [@media(max-height:500px)]:hidden text-[10px] font-extrabold uppercase tracking-widest text-[#5a4fd8] mt-0.5">
                Tabletop Arcade • {cartridges.length} Games
              </span>
            </div>
          </div>

          {/* Unified Actor Bar: Guest Nickname + Google Upgrade */}
          <div className="flex flex-wrap items-center gap-2">
            <form
              onSubmit={handleSaveGuestName}
              className="flex items-center gap-1.5"
            >
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Tên hiển thị của bạn..."
                aria-label="Tên hiển thị của bạn"
                className="w-36 sm:w-44 [@media(max-height:500px)]:w-32 rounded-xl border-[2.4px] border-[#1d1a4a] bg-[#fbfaff] px-3 py-1.5 [@media(max-height:500px)]:py-1 text-xs font-bold text-[#1d1a4a] placeholder:text-[#8580b0] focus:border-[#ff5fa8] focus:outline-none"
              />
              <SakugaButton
                type="submit"
                disabled={busy}
                preset="click"
                tone="primary"
                className="px-3 py-1.5 [@media(max-height:500px)]:py-1 text-xs"
              >
                {savedNotice ? "✓ Đã lưu" : "Lưu tên"}
              </SakugaButton>
            </form>

            {actor && !actor.isGuest ? (
              <div className="flex items-center gap-1.5">
                <div className="rounded-xl border-[2.4px] border-[#1d1a4a] bg-[#dffbe9] px-2.5 py-1 text-xs font-extrabold text-[#1d1a4a] shadow-[3px_3px_0_#1d1a4a] flex items-center gap-1.5">
                  {actor.avatarUrl ? (
                    <img
                      src={actor.avatarUrl}
                      alt={actor.displayName}
                      referrerPolicy="no-referrer"
                      className="h-5 w-5 rounded-full border border-[#1d1a4a] object-cover"
                    />
                  ) : (
                    <GoogleLogoSvg className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span className="max-w-[140px] truncate">
                    {actor.email ?? actor.displayName}
                  </span>
                </div>
                <SakugaButton
                  type="button"
                  disabled={busy}
                  onClick={handleLogout}
                  preset="quiet"
                  tone="paper"
                  className="px-2.5 py-1.5 [@media(max-height:500px)]:py-1 text-xs"
                  title="Đăng xuất khỏi tài khoản Google"
                >
                  Đăng xuất
                </SakugaButton>
              </div>
            ) : (
              <SakugaButton
                type="button"
                onClick={handleGoogleSignInClick}
                preset="pop"
                tone="paper"
                className="px-3 py-1.5 [@media(max-height:500px)]:py-1 text-xs inline-flex items-center gap-1.5"
              >
                <GoogleLogoSvg className="h-4 w-4 shrink-0" />
                <span>{actor ? "Liên kết Google" : "Đăng nhập Google"}</span>
              </SakugaButton>
            )}
          </div>
        </div>
      </header>

      {/* Floating Feedback Toasts (always visible even when scrolled deep in the catalog) */}
      {(successMsg || errorMsg) && (
        <div
          className={`fixed left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-xl space-y-2 pointer-events-none ${
            showFloatingJoin ? "sm:mt-[60px] [@media(max-height:500px)]:mt-0" : ""
          }`}
          style={{ top: headerHeight + 10 }}
        >
          {successMsg && (
            <div className="pointer-events-auto rounded-2xl border-[3px] border-[#1d1a4a] bg-[#dffbe9] px-4 py-2.5 text-xs font-extrabold text-[#1d1a4a] shadow-[5px_5px_0_#22c55e] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-[2px] border-[#1d1a4a] bg-[#22c55e] text-[10px] font-black text-white">
                  OK
                </span>
                <span className="break-words">{successMsg}</span>
              </div>
              <SakugaButton
                type="button"
                preset="quiet"
                tone="paper"
                onClick={() => setSuccessMsg(null)}
                className="shrink-0 px-2 py-0.5 text-xs"
                aria-label="Đóng thông báo thành công"
              >
                ✕
              </SakugaButton>
            </div>
          )}

          {errorMsg && (
            <div className="pointer-events-auto rounded-2xl border-[3px] border-[#1d1a4a] bg-[#ffe4ef] px-4 py-2.5 text-xs font-extrabold text-[#1d1a4a] shadow-[5px_5px_0_#ff5fa8] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-[2px] border-[#1d1a4a] bg-[#ff5fa8] text-[11px] font-black text-white">
                  !
                </span>
                <span className="break-words">{errorMsg}</span>
              </div>
              <SakugaButton
                type="button"
                preset="quiet"
                tone="paper"
                onClick={() => setErrorMsg(null)}
                className="shrink-0 px-2 py-0.5 text-xs"
                aria-label="Đóng thông báo lỗi"
              >
                ✕
              </SakugaButton>
            </div>
          )}
        </div>
      )}

      {/* Fixed Join Room Bar — appears smoothly once the original Quick Join section scrolls out of view */}
      {showFloatingJoin && (
        <>
          {/* Desktop & Tablet (>= 640px and height > 500px): compact fixed pill right below header */}
          <div
            className="hidden sm:block [@media(max-height:500px)]:hidden fixed left-1/2 -translate-x-1/2 z-30 w-[calc(100%-2rem)] max-w-md"
            style={{ top: headerHeight + 8 }}
          >
            <form
              onSubmit={handleJoinRoom}
              className="flex items-center gap-2 rounded-2xl border-[3px] border-[#1d1a4a] bg-white/95 backdrop-blur-sm px-3 py-2 shadow-[5px_6px_0_#b8b3ff]"
            >
              <span className="shrink-0 rounded-md border-[2px] border-[#1d1a4a] bg-[#ff5fa8] px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">
                Vào Phòng
              </span>
              <input
                type="text"
                maxLength={6}
                value={roomCode}
                onChange={(e) =>
                  handleRoomCodeChange(e.target.value, e.currentTarget)
                }
                placeholder="VD: WOLF88"
                aria-label="Mã phòng 6 ký tự (thanh cố định)"
                className="flex-1 min-w-0 rounded-xl border-[2.4px] border-[#1d1a4a] bg-[#fbfaff] px-3 py-1.5 text-center font-mono text-sm font-black tracking-widest uppercase text-[#1d1a4a] placeholder:text-[#9c96c7] shadow-[2px_3px_0_#d7d3ff] focus:border-[#ff5fa8] focus:outline-none"
              />
              <SakugaButton
                type="submit"
                disabled={busy}
                preset="swish"
                tone="accent"
                sfxWord="shu"
                className="shrink-0 px-4 py-1.5 text-xs uppercase tracking-wider"
              >
                Tham Gia →
              </SakugaButton>
            </form>
          </div>

          {/* Mobile Portrait (< 640px) & Mobile Landscape (h <= 500px): compact bottom fixed dock */}
          <div className="sm:hidden [@media(max-height:500px)]:block fixed bottom-0 inset-x-0 [@media(max-height:500px)]:bottom-2 [@media(max-height:500px)]:left-1/2 [@media(max-height:500px)]:right-auto [@media(max-height:500px)]:-translate-x-1/2 [@media(max-height:500px)]:w-[calc(100%-1.5rem)] [@media(max-height:500px)]:max-w-md z-30 border-t-[3px] [@media(max-height:500px)]:border-[3px] [@media(max-height:500px)]:rounded-2xl border-[#1d1a4a] bg-white/95 backdrop-blur-sm px-3 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] [@media(max-height:500px)]:py-1.5 shadow-[0_-4px_0_rgba(29,26,74,0.12)] [@media(max-height:500px)]:shadow-[4px_5px_0_#b8b3ff]">
            <form
              onSubmit={handleJoinRoom}
              className="flex items-center gap-2 max-w-lg mx-auto"
            >
              <span className="shrink-0 rounded-md border-[2px] border-[#1d1a4a] bg-[#ff5fa8] px-2 py-1 text-[10px] font-black uppercase tracking-wider text-white">
                Mã Phòng
              </span>
              <input
                type="text"
                maxLength={6}
                value={roomCode}
                onChange={(e) =>
                  handleRoomCodeChange(e.target.value, e.currentTarget)
                }
                placeholder="VD: WOLF88"
                aria-label="Mã phòng 6 ký tự (thanh cố định)"
                className="flex-1 min-w-0 h-10 [@media(max-height:500px)]:h-8 rounded-xl border-[2.4px] border-[#1d1a4a] bg-[#fbfaff] px-2.5 text-center font-mono text-sm font-black tracking-widest uppercase text-[#1d1a4a] placeholder:text-[#9c96c7] placeholder:tracking-normal shadow-[2px_3px_0_#d7d3ff] focus:border-[#ff5fa8] focus:outline-none"
              />
              <SakugaButton
                type="submit"
                disabled={busy}
                preset="swish"
                tone="accent"
                sfxWord="shu"
                className="shrink-0 h-10 [@media(max-height:500px)]:h-8 px-3.5 text-xs uppercase tracking-wider"
              >
                Vào →
              </SakugaButton>
            </form>
          </div>
        </>
      )}

      <main className="max-w-6xl mx-auto px-3 sm:px-4 pt-6 sm:pt-8 [@media(max-height:500px)]:pt-4 pb-24 sm:pb-8 [@media(max-height:500px)]:pb-20 space-y-6 sm:space-y-8">
        {/* Quick Join Room Panel (original top position) */}
        <section
          ref={joinPanelRef}
          className="rounded-[18px] border-[3px] border-[#1d1a4a] bg-white p-4 sm:p-5 shadow-[6px_7px_0_#b8b3ff]"
        >
          <form
            onSubmit={handleJoinRoom}
            className="flex flex-col md:flex-row md:items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2">
                <span className="rounded-md border-[2px] border-[#1d1a4a] bg-[#ff5fa8] px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">
                  Vào Bàn Nhanh
                </span>
                <h2 className="text-base sm:text-lg font-black text-[#1d1a4a]">
                  Vào Phòng Bằng Mã Mời
                </h2>
              </div>
              <p className="text-xs font-semibold text-[#5e588c]">
                Nhập mã phòng 6 ký tự từ bạn bè để ngồi vào bàn ngay lập tức — hoặc
                chọn một trò chơi bên dưới để mở phòng mới.
              </p>
            </div>

            <div className="flex items-center gap-2.5 w-full md:w-auto md:min-w-[350px]">
              <input
                type="text"
                maxLength={6}
                value={roomCode}
                onChange={(e) =>
                  handleRoomCodeChange(e.target.value, e.currentTarget)
                }
                placeholder="VD: WOLF88"
                aria-label="Mã phòng 6 ký tự"
                className="flex-1 min-w-0 rounded-[13px] border-[2.6px] border-[#1d1a4a] bg-[#fbfaff] px-3.5 py-2.5 text-center font-mono text-base font-black tracking-widest uppercase text-[#1d1a4a] placeholder:text-[#a29cc8] shadow-[3px_4px_0_#d7d3ff] focus:border-[#ff5fa8] focus:outline-none"
              />
              <SakugaButton
                type="submit"
                disabled={busy}
                preset="swish"
                tone="accent"
                sfxWord="shu"
                className="shrink-0 px-4 sm:px-5 py-2.5 text-xs uppercase tracking-wider"
              >
                Tham Gia →
              </SakugaButton>
            </div>
          </form>
        </section>

        {/* Admin Live Tables Monitor (visible strictly for verified Google admin dvq2804@gmail.com) */}
        {isAdmin && <AdminLiveRoomsPanel adminEmail={actor?.email} />}

        {/* Game Catalog */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <h3 className="text-xl font-black text-[#1d1a4a] tracking-tight">
                Kho Trò Chơi
              </h3>
              <span className="rounded-xl border-[2.4px] border-[#1d1a4a] bg-[#8f8df7] px-2.5 py-0.5 text-xs font-mono font-black text-[#1d1a4a] shadow-[2px_3px_0_#1d1a4a]">
                {hasActiveFilter
                  ? `${filteredCartridges.length}/${cartridges.length}`
                  : cartridges.length}
              </span>
              <span className="rounded-lg border-[2px] border-[#1d1a4a] bg-[#fbfaff] px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#5a4fd8]">
                A–Z
              </span>
            </div>

            {hasActiveFilter && (
              <SakugaButton
                type="button"
                preset="quiet"
                tone="paper"
                onClick={() => {
                  setSearchQuery("");
                  setCategoryFilter("all");
                  setPlayersFilter("all");
                }}
                className="px-3 py-1.5 text-xs"
              >
                Đặt lại bộ lọc
              </SakugaButton>
            )}
          </div>

          {/* Filter Bar: Name Search + Category + Player Count */}
          <div className="rounded-[18px] border-[3px] border-[#1d1a4a] bg-white p-3.5 sm:p-4 shadow-[6px_7px_0_#b8b3ff] space-y-3">
            <div className="relative">
              <svg
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#5a4fd8]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2.6}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm trò chơi theo tên (VD: Azul, Jaipur, Sky Team, UNO...)"
                aria-label="Tìm trò chơi theo tên"
                className="w-full rounded-[13px] border-[2.4px] border-[#1d1a4a] bg-[#fbfaff] pl-10 pr-9 py-2 text-xs sm:text-sm font-bold text-[#1d1a4a] placeholder:text-[#8580b0] shadow-[3px_3px_0_#e4e1ff] focus:border-[#ff5fa8] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Xóa từ khóa tìm kiếm"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg border-[1.8px] border-[#1d1a4a] bg-white hover:bg-[#ffe4ef] px-1.5 py-0.5 text-[11px] font-black text-[#1d1a4a] cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t-[2px] border-[#eceaff]">
              <span className="text-[11px] font-black uppercase tracking-wider text-[#5a4fd8] mr-1">
                Thể loại:
              </span>
              {CATEGORY_FILTERS.map((f) => {
                const active = categoryFilter === f.id;
                const count =
                  f.id === "all"
                    ? cartridges.filter(
                        (c) =>
                          matchesSearchQuery(c, normalizedSearch) &&
                          matchesPlayersFilter(c, playersFilter)
                      ).length
                    : cartridges.filter(
                        (c) =>
                          matchesSearchQuery(c, normalizedSearch) &&
                          c.categories.includes(f.id as CatalogCategory) &&
                          matchesPlayersFilter(c, playersFilter)
                      ).length;
                return (
                  <SakugaFilterPill
                    key={f.id}
                    active={active}
                    label={f.label}
                    count={count}
                    variant="category"
                    isReset={f.id === "all"}
                    onClick={() => setCategoryFilter(f.id)}
                  />
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t-[2px] border-[#eceaff]">
              <span className="text-[11px] font-black uppercase tracking-wider text-[#5a4fd8] mr-1">
                Số người:
              </span>
              {PLAYER_FILTERS.map((f) => {
                const active = playersFilter === f.id;
                const count = cartridges.filter((c) => {
                  const searchOk = matchesSearchQuery(c, normalizedSearch);
                  const catOk =
                    categoryFilter === "all" ||
                    c.categories.includes(categoryFilter);
                  return searchOk && catOk && matchesPlayersFilter(c, f.id);
                }).length;
                return (
                  <SakugaFilterPill
                    key={f.id}
                    active={active}
                    label={f.label}
                    count={count}
                    variant="players"
                    isReset={f.id === "all"}
                    onClick={() => setPlayersFilter(f.id)}
                  />
                );
              })}
            </div>
          </div>

          {filteredCartridges.length === 0 ? (
            <div className="rounded-[18px] border-[3px] border-dashed border-[#1d1a4a] bg-white p-8 text-center space-y-3 shadow-[5px_6px_0_#d7d3ff]">
              <p className="text-sm font-extrabold text-[#1d1a4a]">
                Không có trò chơi nào khớp với từ khóa hoặc bộ lọc hiện tại.
              </p>
              <SakugaButton
                type="button"
                preset="pop"
                tone="accent"
                onClick={() => {
                  setSearchQuery("");
                  setCategoryFilter("all");
                  setPlayersFilter("all");
                }}
                className="px-4 py-2 text-xs"
              >
                Xem tất cả trò chơi
              </SakugaButton>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 items-start">
              {filteredCartridges.map((item) => {
                const isSelected = selectedCartridgeId === item.cartridgeId;
                const seatsLabel =
                  item.minSeats === item.maxSeats
                    ? `${item.minSeats} người chơi`
                    : `${item.minSeats}–${item.maxSeats} người chơi`;

                return (
                  <SakugaGameCard
                    key={item.cartridgeId}
                    title={item.title}
                    genreVi={item.genreVi}
                    seatsLabel={seatsLabel}
                    badgeVi={item.badgeVi}
                    coverImage={item.coverImage}
                    available={item.available}
                    selected={isSelected}
                    disabled={busy}
                    onSelect={() => {
                      setSelectedCartridgeId(item.cartridgeId);
                      void handleCreateRoom(item.cartridgeId);
                    }}
                  />
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Google OAuth 2.0 Setup Guide Modal (only shown when .env credentials aren't configured yet) */}
      {showGoogleSetupModal && (
        <div
          onClick={() => setShowGoogleSetupModal(false)}
          className="fixed inset-0 z-50 bg-[#1d1a4a]/65 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-[18px] border-[3px] border-[#1d1a4a] bg-white p-5 sm:p-6 shadow-[8px_9px_0_#5a4fd8] space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GoogleLogoSvg className="h-5 w-5" />
                <h3 className="text-base font-black text-[#1d1a4a]">
                  Kích hoạt Google Auth (OAuth 2.0)
                </h3>
              </div>
              <SakugaButton
                type="button"
                preset="quiet"
                tone="paper"
                onClick={() => setShowGoogleSetupModal(false)}
                className="px-2.5 py-1 text-xs"
                aria-label="Đóng hộp thoại"
              >
                ✕
              </SakugaButton>
            </div>

            <p className="text-xs font-semibold text-[#4b467a] leading-relaxed">
              Hệ thống đã sẵn sàng xác thực chuẩn{" "}
              <strong className="text-[#1d1a4a]">
                Google OAuth 2.0 + PKCE (S256)
              </strong>{" "}
              (tự động liên kết tài khoản Guest mà không mất ghế đang ngồi). Bạn
              chỉ cần điền khóa OAuth vào tệp <code className="px-1 py-0.5 rounded bg-[#f1efff] text-[#1d1a4a]">.env</code>:
            </p>

            <div className="space-y-2.5 text-xs">
              <div className="rounded-xl border-[2px] border-[#1d1a4a] bg-[#fbfaff] p-3 space-y-1.5">
                <div className="font-extrabold text-[#1d1a4a]">
                  1. Authorized redirect URI (dán vào Google Cloud Console):
                </div>
                <div className="flex items-center gap-2">
                  <code className="flex-1 truncate rounded-lg border border-[#d5cffc] bg-white px-2.5 py-1.5 font-mono text-[11px] font-bold text-[#312e81]">
                    {googleRedirectUri ||
                      (typeof window !== "undefined"
                        ? `${window.location.origin}/api/auth/google/callback`
                        : "http://localhost:3000/api/auth/google/callback")}
                  </code>
                  <SakugaButton
                    type="button"
                    preset="click"
                    tone="primary"
                    onClick={handleCopyRedirectUri}
                    className="shrink-0 px-2.5 py-1.5 text-[11px]"
                  >
                    {copiedRedirectUri ? "✓ Đã chép" : "Sao chép"}
                  </SakugaButton>
                </div>
              </div>

              <div className="rounded-xl border-[2px] border-[#1d1a4a] bg-[#fbfaff] p-3 space-y-1">
                <div className="font-extrabold text-[#1d1a4a]">
                  2. Thêm 2 biến vào <code className="font-mono">.env</code> rồi khởi động lại server:
                </div>
                <pre className="rounded-lg border border-[#d5cffc] bg-[#1d1a4a] p-2.5 font-mono text-[11px] text-[#e0e7ff] overflow-x-auto">
{`GOOGLE_CLIENT_ID="your-id.apps.googleusercontent.com"
GOOGLE_CLIENT_SECRET="GOCSPX-your-secret"`}
                </pre>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <a
                href="https://console.cloud.google.com/apis/credentials"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-extrabold text-[#5a4fd8] underline hover:text-[#ff5fa8]"
              >
                Mở Google Cloud Console ↗
              </a>
              <SakugaButton
                type="button"
                preset="pop"
                tone="accent"
                onClick={() => setShowGoogleSetupModal(false)}
                className="px-4 py-2 text-xs"
              >
                Đã hiểu
              </SakugaButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
