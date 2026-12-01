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

type CategoryFilterId = "all" | CatalogCategory;
type PlayersFilterId = "all" | "2_only" | "2" | "3_4" | "5_plus";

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
  { id: "2_only", label: "Chuyên 2 người" },
  { id: "2", label: "Chơi được 2 người" },
  { id: "3_4", label: "3–4 người" },
  { id: "5_plus", label: "5+ người" },
];

function matchesPlayersFilter(
  entry: CatalogEntry,
  filter: PlayersFilterId
): boolean {
  if (filter === "all") return true;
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
}

export default function HomePage() {
  const router = useRouter();
  const cartridges: CatalogEntry[] = listCartridges();

  const [actor, setActor] = useState<ActorInfo | null>(null);
  const [googleOAuthConfigured, setGoogleOAuthConfigured] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [savedNotice, setSavedNotice] = useState(false);
  const [roomCode, setRoomCode] = useState("");
  const [selectedCartridgeId, setSelectedCartridgeId] = useState("jaipur");
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilterId>("all");
  const [playersFilter, setPlayersFilter] = useState<PlayersFilterId>("all");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const codeInputRef = useRef<HTMLInputElement | null>(null);

  // Google account upgrade modal (used when local .env doesn't have Google OAuth credentials yet)
  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const [googleEmail, setGoogleEmail] = useState("");
  const [googleName, setGoogleName] = useState("");

  const filteredCartridges = useMemo(() => {
    return cartridges.filter((item) => {
      const catOk =
        categoryFilter === "all" || item.categories.includes(categoryFilter);
      const playersOk = matchesPlayersFilter(item, playersFilter);
      return catOk && playersOk;
    });
  }, [cartridges, categoryFilter, playersFilter]);

  const hasActiveFilter = categoryFilter !== "all" || playersFilter !== "all";

  useEffect(() => {
    fetch("/api/actor")
      .then((res) => res.json())
      .then((data) => {
        if (data.actor) {
          setActor(data.actor);
          setDisplayName(data.actor.displayName);
          setGoogleName(data.actor.displayName);
        }
        setGoogleOAuthConfigured(Boolean(data.googleOAuthConfigured));
      })
      .catch(() => {});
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
    if (googleOAuthConfigured) {
      window.location.href = "/api/auth/google?returnTo=/";
    } else {
      setGoogleName(displayName || actor?.displayName || "");
      setShowGoogleModal(true);
    }
  };

  const handleGoogleUpgradeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!googleEmail.trim()) {
      setErrorMsg("Vui lòng nhập email Google để liên kết.");
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/actor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "google",
          email: googleEmail.trim(),
          displayName: googleName.trim() || displayName.trim() || "Người Chơi",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setActor(data.actor);
      setDisplayName(data.actor.displayName);
      setShowGoogleModal(false);
    } catch (err: any) {
      setErrorMsg(err?.message ?? "Không thể liên kết tài khoản Google.");
    } finally {
      setBusy(false);
    }
  };

  const handleCreateRoom = async (cartridgeId = selectedCartridgeId) => {
    setBusy(true);
    setErrorMsg(null);
    const beatMs =
      typeof window !== "undefined" && window.SakugaFX && !window.SakugaFX.calm
        ? 240
        : 0;
    try {
      const [res] = await Promise.all([
        fetch("/api/rooms", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "create",
            cartridgeId,
            displayName: displayName.trim() || actor?.displayName || "Lữ Khách",
          }),
        }),
        beatMs > 0
          ? new Promise<void>((resolve) => window.setTimeout(resolve, beatMs))
          : Promise.resolve(),
      ]);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      router.push(`/rooms/${data.code}`);
    } catch (err: any) {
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
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "join",
          code: roomCode.trim().toUpperCase(),
          displayName: displayName.trim() || actor?.displayName || "Lữ Khách",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      router.push(`/rooms/${data.code}`);
    } catch (err: any) {
      setErrorMsg(err?.message ?? "Không thể tham gia phòng chơi.");
      setBusy(false);
    }
  };

  const handleRoomCodeChange = (nextRaw: string) => {
    const next = nextRaw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    if (next.length === 6 && roomCode.length < 6) {
      fireSakugaCodeReady(codeInputRef.current);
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
      <header className="sticky top-0 z-20 border-b-[3px] border-[#1d1a4a] bg-white">
        <div className="max-w-6xl mx-auto px-3 sm:px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border-[2.6px] border-[#1d1a4a] bg-[#ff5fa8] text-lg shadow-[3px_3px_0_#1d1a4a]">
              🎲
            </span>
            <div>
              <h1 className="text-base sm:text-lg font-black tracking-wide text-[#1d1a4a] leading-none">
                BoardGameDee
              </h1>
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#5a4fd8]">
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
                className="w-36 sm:w-44 rounded-xl border-[2.4px] border-[#1d1a4a] bg-[#fbfaff] px-3 py-1.5 text-xs font-bold text-[#1d1a4a] placeholder:text-[#8580b0] focus:border-[#ff5fa8] focus:outline-none"
              />
              <SakugaButton
                type="submit"
                disabled={busy}
                preset="click"
                tone="primary"
                className="px-3 py-1.5 text-xs"
              >
                {savedNotice ? "✓ Đã lưu" : "Lưu tên"}
              </SakugaButton>
            </form>

            {actor && !actor.isGuest ? (
              <div className="rounded-xl border-[2.4px] border-[#1d1a4a] bg-[#dffbe9] px-3 py-1.5 text-xs font-extrabold text-[#1d1a4a] shadow-[3px_3px_0_#1d1a4a] flex items-center gap-1.5">
                <span className="text-[#15803d]">✓</span>
                <span className="max-w-[150px] truncate">
                  {actor.email ?? actor.displayName}
                </span>
              </div>
            ) : (
              <SakugaButton
                type="button"
                onClick={handleGoogleSignInClick}
                preset="pop"
                tone="paper"
                className="px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
              >
                <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#1d1a4a] text-[10px] font-black text-white">
                  G
                </span>
                <span>{actor ? "Liên kết Google" : "Đăng nhập Google"}</span>
              </SakugaButton>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-3 sm:px-4 py-6 sm:py-8 space-y-6 sm:space-y-8">
        {/* Quick Join Room Panel */}
        <section className="rounded-[18px] border-[3px] border-[#1d1a4a] bg-white p-4 sm:p-5 shadow-[6px_7px_0_#b8b3ff]">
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
                ref={codeInputRef}
                type="text"
                maxLength={6}
                value={roomCode}
                onChange={(e) => handleRoomCodeChange(e.target.value)}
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

        {errorMsg && (
          <div className="rounded-2xl border-[3px] border-[#1d1a4a] bg-[#ffe4ef] px-4 py-3 text-xs font-extrabold text-[#1d1a4a] shadow-[5px_5px_0_#ff5fa8] flex items-center justify-between gap-3">
            <span>⚠️ {errorMsg}</span>
            <SakugaButton
              type="button"
              preset="quiet"
              tone="paper"
              onClick={() => setErrorMsg(null)}
              className="px-2 py-0.5 text-xs"
              aria-label="Đóng thông báo lỗi"
            >
              ✕
            </SakugaButton>
          </div>
        )}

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
            </div>

            {hasActiveFilter && (
              <SakugaButton
                type="button"
                preset="quiet"
                tone="paper"
                onClick={() => {
                  setCategoryFilter("all");
                  setPlayersFilter("all");
                }}
                className="px-3 py-1.5 text-xs"
              >
                Đặt lại bộ lọc
              </SakugaButton>
            )}
          </div>

          {/* Filter Bar: Category + Player Count */}
          <div className="rounded-[18px] border-[3px] border-[#1d1a4a] bg-white p-3.5 sm:p-4 shadow-[6px_7px_0_#b8b3ff] space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-[#5a4fd8] mr-1">
                Thể loại:
              </span>
              {CATEGORY_FILTERS.map((f) => {
                const active = categoryFilter === f.id;
                const count =
                  f.id === "all"
                    ? cartridges.filter((c) =>
                        matchesPlayersFilter(c, playersFilter)
                      ).length
                    : cartridges.filter(
                        (c) =>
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
                  const catOk =
                    categoryFilter === "all" ||
                    c.categories.includes(categoryFilter);
                  return catOk && matchesPlayersFilter(c, f.id);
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
                Không có trò chơi nào khớp với tổ hợp bộ lọc hiện tại.
              </p>
              <SakugaButton
                type="button"
                preset="pop"
                tone="accent"
                onClick={() => {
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

      {/* Google In-Place Account Upgrade Modal */}
      {showGoogleModal && (
        <div className="fixed inset-0 z-50 bg-[#1d1a4a]/65 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-[18px] border-[3px] border-[#1d1a4a] bg-white p-5 sm:p-6 shadow-[8px_9px_0_#ff5fa8] space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-black text-[#1d1a4a]">
                Liên kết Tài khoản Google
              </h3>
              <SakugaButton
                type="button"
                preset="quiet"
                tone="paper"
                onClick={() => setShowGoogleModal(false)}
                className="px-2.5 py-1 text-xs"
                aria-label="Đóng hộp thoại"
              >
                ✕
              </SakugaButton>
            </div>
            <p className="text-xs font-semibold text-[#4b467a] leading-relaxed">
              Tài khoản Guest hiện tại của bạn sẽ được nâng cấp trực tiếp lên
              tài khoản Google mà{" "}
              <strong className="text-[#1d1a4a]">
                không làm mất mã định danh Actor
              </strong>{" "}
              hay ghế đang ngồi trong phòng chơi.
            </p>
            <form onSubmit={handleGoogleUpgradeSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-extrabold text-[#1d1a4a] mb-1">
                  Email Google
                </label>
                <input
                  type="email"
                  required
                  value={googleEmail}
                  onChange={(e) => setGoogleEmail(e.target.value)}
                  placeholder="ban@gmail.com"
                  className="w-full rounded-xl border-[2.4px] border-[#1d1a4a] bg-[#fbfaff] px-3 py-2 text-xs font-bold text-[#1d1a4a] focus:border-[#ff5fa8] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold text-[#1d1a4a] mb-1">
                  Tên hiển thị
                </label>
                <input
                  type="text"
                  required
                  value={googleName}
                  onChange={(e) => setGoogleName(e.target.value)}
                  placeholder="Tên hiển thị trong bàn chơi"
                  className="w-full rounded-xl border-[2.4px] border-[#1d1a4a] bg-[#fbfaff] px-3 py-2 text-xs font-bold text-[#1d1a4a] focus:border-[#ff5fa8] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <SakugaButton
                  type="button"
                  preset="quiet"
                  tone="paper"
                  onClick={() => setShowGoogleModal(false)}
                  className="px-4 py-2 text-xs"
                >
                  Huỷ
                </SakugaButton>
                <SakugaButton
                  type="submit"
                  disabled={busy}
                  preset="pop"
                  tone="accent"
                  className="px-4 py-2 text-xs"
                >
                  Xác nhận Liên kết
                </SakugaButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
