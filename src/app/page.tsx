"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  listCartridges,
  type CatalogCategory,
  type CatalogEntry,
} from "@/cartridges/registry";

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
  const [roomCode, setRoomCode] = useState("");
  const [selectedCartridgeId, setSelectedCartridgeId] = useState("werewolf");
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilterId>("all");
  const [playersFilter, setPlayersFilter] = useState<PlayersFilterId>("all");
  const [busy, setBusy] = useState(false);

  const filteredCartridges = useMemo(() => {
    return cartridges.filter((item) => {
      const catOk =
        categoryFilter === "all" || item.categories.includes(categoryFilter);
      const playersOk = matchesPlayersFilter(item, playersFilter);
      return catOk && playersOk;
    });
  }, [cartridges, categoryFilter, playersFilter]);

  const hasActiveFilter = categoryFilter !== "all" || playersFilter !== "all";
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Google account upgrade modal (used when local .env doesn't have Google OAuth credentials yet)
  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const [googleEmail, setGoogleEmail] = useState("");
  const [googleName, setGoogleName] = useState("");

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
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          cartridgeId,
          displayName: displayName.trim() || actor?.displayName || "Lữ Khách",
        }),
      });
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

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Actor Identity Navbar */}
      <header className="border-b border-slate-800/80 bg-slate-900/80 backdrop-blur sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl">🐺</span>
            <h1 className="text-base font-extrabold tracking-wide text-amber-400">
              BoardGameDee
            </h1>
          </div>

          {/* Unified Actor Bar: Guest Nickname + Google Upgrade */}
          <div className="flex flex-wrap items-center gap-2.5">
            <form
              onSubmit={handleSaveGuestName}
              className="flex items-center gap-1.5"
            >
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Tên hiển thị của bạn..."
                className="w-44 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-200 transition cursor-pointer"
              >
                Lưu tên
              </button>
            </form>

            {actor && !actor.isGuest ? (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                <span>✓ Google:</span>
                <span>{actor.email ?? actor.displayName}</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleGoogleSignInClick}
                className="rounded-xl border border-sky-500/40 bg-sky-500/15 hover:bg-sky-500/25 px-3.5 py-1.5 text-xs font-semibold text-sky-200 transition flex items-center gap-1.5 cursor-pointer"
              >
                <span>G</span>
                <span>
                  {actor
                    ? "Liên kết Google (Giữ nguyên phiên)"
                    : "Đăng nhập Google"}
                </span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8 space-y-8">
        {errorMsg && (
          <div className="rounded-2xl border border-rose-500/40 bg-rose-950/70 px-4 py-3 text-xs font-medium text-rose-200 flex items-center justify-between">
            <span>⚠️ {errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="text-rose-300 hover:text-white font-bold cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* Quick Join Room Bar */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 md:p-5 shadow-lg">
          <form
            onSubmit={handleJoinRoom}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div>
              <h2 className="text-sm font-bold text-white">
                Vào Phòng Bằng Mã Mời
              </h2>
              <p className="text-xs text-slate-400">
                Nhập mã phòng 6 ký tự từ bạn bè để ngồi vào bàn ngay lập tức
              </p>
            </div>

            <div className="flex items-center gap-2.5 sm:min-w-[340px]">
              <input
                type="text"
                maxLength={6}
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                placeholder="VD: WOLF88"
                className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-center font-mono text-base font-bold tracking-widest uppercase text-amber-300 placeholder:text-slate-600 focus:border-amber-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy}
                className="shrink-0 rounded-xl bg-sky-600 hover:bg-sky-500 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow transition cursor-pointer disabled:opacity-50"
              >
                Tham Gia →
              </button>
            </div>
          </form>
        </section>

        {/* Game Catalog */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <h3 className="text-lg font-extrabold text-white">
                Kho Trò Chơi
              </h3>
              <span className="rounded-full border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-xs font-mono font-bold text-amber-300">
                {hasActiveFilter
                  ? `${filteredCartridges.length}/${cartridges.length}`
                  : cartridges.length}
              </span>
            </div>

            {hasActiveFilter && (
              <button
                type="button"
                onClick={() => {
                  setCategoryFilter("all");
                  setPlayersFilter("all");
                }}
                className="rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-300 transition cursor-pointer"
              >
                Đặt lại bộ lọc
              </button>
            )}
          </div>

          {/* Filter Bar: Category + Player Count (no name search) */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-3 sm:p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1.5">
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
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setCategoryFilter(f.id)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer inline-flex items-center gap-1.5 ${
                      active
                        ? "border-amber-400 bg-amber-500/20 text-amber-200 shadow-sm"
                        : "border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-600 hover:text-white"
                    }`}
                  >
                    <span>{f.label}</span>
                    <span
                      className={`text-[10px] font-mono ${
                        active ? "text-amber-300" : "text-slate-500"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-800/80">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1.5">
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
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setPlayersFilter(f.id)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer inline-flex items-center gap-1.5 ${
                      active
                        ? "border-sky-400 bg-sky-500/20 text-sky-200 shadow-sm"
                        : "border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-600 hover:text-white"
                    }`}
                  >
                    <span>{f.label}</span>
                    <span
                      className={`text-[10px] font-mono ${
                        active ? "text-sky-300" : "text-slate-500"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {filteredCartridges.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-8 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-300">
                Không có trò chơi nào khớp với tổ hợp bộ lọc hiện tại.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCategoryFilter("all");
                  setPlayersFilter("all");
                }}
                className="rounded-xl bg-amber-500 hover:bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950 transition cursor-pointer"
              >
                Xem tất cả trò chơi
              </button>
            </div>
          ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-start">
            {filteredCartridges.map((item) => {
              const isSelected = selectedCartridgeId === item.cartridgeId;
              return (
                <div
                  key={item.cartridgeId}
                  onClick={() => {
                    if (!item.available || busy) return;
                    setSelectedCartridgeId(item.cartridgeId);
                    void handleCreateRoom(item.cartridgeId);
                  }}
                  className={`group rounded-2xl border overflow-hidden transition flex flex-col justify-between ${
                    item.coverImage ? "p-0" : "p-5 gap-3"
                  } ${
                    item.available
                      ? isSelected
                        ? "border-amber-500/70 bg-slate-900/95 shadow-lg shadow-amber-500/10 hover:border-amber-400 cursor-pointer"
                        : "border-slate-800 bg-slate-900/70 hover:border-amber-500/50 cursor-pointer"
                      : "border-slate-800/60 bg-slate-900/40 opacity-65"
                  }`}
                >
                  {item.coverImage && (
                    <div className="relative w-full aspect-[3/4] overflow-hidden bg-slate-950 border-b border-slate-800/80">
                      <img
                        src={item.coverImage}
                        alt={item.title}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        style={
                          item.coverImage.includes("-pixel.")
                            ? { imageRendering: "pixelated" }
                            : undefined
                        }
                      />
                    </div>
                  )}

                  <div
                    className={
                      item.coverImage
                        ? "p-4 flex flex-col justify-between gap-2.5"
                        : "contents"
                    }
                  >
                    <div className="space-y-1.5">
                      <h4 className="text-base font-extrabold text-white">
                        {item.title}
                      </h4>
                      <p className="text-xs font-medium text-amber-300/90">
                        {item.genreVi}
                      </p>
                    </div>

                    <div className="pt-2.5 border-t border-slate-800/80 text-xs text-slate-400 font-medium">
                      👥{" "}
                      {item.seatsLabelVi ??
                        (item.minSeats === item.maxSeats
                          ? `${item.minSeats} người chơi (1v1)`
                          : `${item.minSeats}–${item.maxSeats} người chơi`)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          )}
        </section>
      </main>

      {/* Google In-Place Account Upgrade Modal */}
      {showGoogleModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">
                Liên kết Tài khoản Google (`Unified Actor`)
              </h3>
              <button
                type="button"
                onClick={() => setShowGoogleModal(false)}
                className="text-slate-400 hover:text-white font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Tài khoản Guest hiện tại của bạn sẽ được nâng cấp trực tiếp lên
              tài khoản Google mà <strong>không làm mất mã định danh Actor</strong>{" "}
              hay ghế đang ngồi trong phòng chơi.
            </p>
            <form onSubmit={handleGoogleUpgradeSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Email Google
                </label>
                <input
                  type="email"
                  required
                  value={googleEmail}
                  onChange={(e) => setGoogleEmail(e.target.value)}
                  placeholder="ban@gmail.com"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Tên hiển thị
                </label>
                <input
                  type="text"
                  required
                  value={googleName}
                  onChange={(e) => setGoogleName(e.target.value)}
                  placeholder="Tên hiển thị trong bàn chơi"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowGoogleModal(false)}
                  className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-300 cursor-pointer"
                >
                  Huỷ
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-xl bg-sky-600 hover:bg-sky-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  Xác nhận Liên kết Google
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
