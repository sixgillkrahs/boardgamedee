"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { AdminLiveRoomSummary } from "@/app/api/admin/rooms/route";
import { SakugaButton } from "@/components/sakuga-vfx";

type FilterTab = "in_match" | "lobby" | "all";

interface AdminRoomsPayload {
  fetchedAt: number;
  counts: {
    total: number;
    inMatch: number;
    lobby: number;
    humanPlayers: number;
    botPlayers: number;
  };
  rooms: AdminLiveRoomSummary[];
}

function formatRelativeTimeVi(iso: string, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 1000));
  if (diffSec < 45) return "Vừa xong";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins} phút trước`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} giờ trước`;
  const days = Math.floor(hrs / 24);
  return `${days} ngày trước`;
}

export function AdminLiveRoomsPanel({ adminEmail }: { adminEmail?: string | null }) {
  const [data, setData] = useState<AdminRoomsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<FilterTab>("in_match");
  const [collapsed, setCollapsed] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const loadRooms = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const res = await fetch("/api/admin/rooms", { cache: "no-store" });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error ?? "Không thể tải danh sách bàn.");
      }
      const payload = (await res.json()) as AdminRoomsPayload;
      setData(payload);
      setError(null);
    } catch (err: any) {
      setError(err?.message ?? "Lỗi tải danh sách bàn đang chơi.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadRooms(false);
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadRooms(false);
      }
    }, 10000);
    return () => window.clearInterval(id);
  }, [loadRooms]);

  const visibleRooms = useMemo(() => {
    const list = data?.rooms ?? [];
    if (tab === "in_match") return list.filter((r) => r.status === "in_match");
    if (tab === "lobby") return list.filter((r) => r.status === "lobby");
    return list;
  }, [data, tab]);

  const handleCopyCode = async (code: string) => {
    try {
      const shareUrl = `${window.location.origin}/rooms/${code}`;
      await navigator.clipboard.writeText(shareUrl);
      setCopiedCode(code);
      window.setTimeout(() => {
        setCopiedCode((cur) => (cur === code ? null : cur));
      }, 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const nowMs = data?.fetchedAt ?? Date.now();
  const counts = data?.counts ?? {
    total: 0,
    inMatch: 0,
    lobby: 0,
    humanPlayers: 0,
    botPlayers: 0,
  };

  return (
    <section
      aria-label="Bảng theo dõi bàn đang chơi dành cho quản trị viên"
      className="rounded-[18px] border-[3px] border-[#1d1a4a] bg-[#fffdf4] p-4 sm:p-5 shadow-[6px_7px_0_#f59e0b] space-y-4"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md border-[2px] border-[#1d1a4a] bg-[#f59e0b] px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#1d1a4a]">
              👑 Quản Trị Viên
            </span>
            <h2 className="text-base sm:text-lg font-black text-[#1d1a4a]">
              Bàn Đang Hoạt Động Trực Tiếp
            </h2>
            {adminEmail && (
              <span className="hidden sm:inline-block rounded-md border border-[#1d1a4a]/25 bg-white px-2 py-0.5 text-[11px] font-bold text-[#5e588c]">
                {adminEmail}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
            <span className="inline-flex items-center gap-1.5 rounded-full border-[2px] border-[#1d1a4a] bg-[#dffbe9] px-2.5 py-0.5 text-[#14532d]">
              <span className="h-2 w-2 rounded-full bg-[#16a34a] animate-pulse" />
              Đang chơi: {counts.inMatch}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border-[2px] border-[#1d1a4a] bg-[#fef3c7] px-2.5 py-0.5 text-[#78350f]">
              Sảnh chờ: {counts.lobby}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border-[2px] border-[#1d1a4a] bg-[#ede9fe] px-2.5 py-0.5 text-[#3b0764]">
              👤 {counts.humanPlayers} người • 🤖 {counts.botPlayers} bot
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SakugaButton
            type="button"
            disabled={refreshing}
            onClick={() => void loadRooms(true)}
            preset="click"
            tone="paper"
            className="px-3 py-1.5 text-xs"
          >
            {refreshing ? "Đang tải…" : "🔄 Làm mới"}
          </SakugaButton>
          <SakugaButton
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            preset="quiet"
            tone="paper"
            className="px-3 py-1.5 text-xs"
          >
            {collapsed ? "Mở rộng ▼" : "Thu gọn ▲"}
          </SakugaButton>
        </div>
      </div>

      {!collapsed && (
        <>
          {/* Filter Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "in_match", label: `Đang chơi (${counts.inMatch})` },
                { id: "lobby", label: `Sảnh chờ (${counts.lobby})` },
                { id: "all", label: `Tất cả (${counts.total})` },
              ] as { id: FilterTab; label: string }[]
            ).map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`rounded-xl border-[2.4px] border-[#1d1a4a] px-3 py-1 text-xs font-black transition cursor-pointer ${
                    active
                      ? "bg-[#1d1a4a] text-white shadow-[2px_2px_0_#f59e0b]"
                      : "bg-white text-[#1d1a4a] hover:bg-[#fef3c7]"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <span className="ml-auto text-[11px] font-semibold text-[#5e588c]">
              Tự động cập nhật mỗi 10 giây
            </span>
          </div>

          {error && (
            <div className="rounded-xl border-[2px] border-[#1d1a4a] bg-[#ffe4ef] px-3 py-2 text-xs font-bold text-[#9f1239]">
              ⚠️ {error}
            </div>
          )}

          {loading ? (
            <div className="rounded-xl border-[2px] border-dashed border-[#1d1a4a]/35 bg-white/70 p-6 text-center text-xs font-bold text-[#5e588c]">
              Đang tải danh sách bàn đang hoạt động…
            </div>
          ) : visibleRooms.length === 0 ? (
            <div className="rounded-xl border-[2px] border-dashed border-[#1d1a4a]/35 bg-white/70 p-6 text-center text-xs font-bold text-[#5e588c]">
              {tab === "in_match"
                ? "Hiện chưa có bàn nào đang trong trận đấu."
                : tab === "lobby"
                  ? "Hiện chưa có bàn nào đang mở sảnh chờ."
                  : "Hiện chưa có bàn nào đang hoạt động."}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[420px] overflow-y-auto pr-1">
              {visibleRooms.map((room) => {
                const isPlaying = room.status === "in_match";
                return (
                  <div
                    key={room.id}
                    className="rounded-2xl border-[2.6px] border-[#1d1a4a] bg-white p-3.5 shadow-[4px_4px_0_#1d1a4a] flex flex-col justify-between gap-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md border-[2px] border-[#1d1a4a] px-2 py-0.5 text-[10px] font-black uppercase ${
                              isPlaying
                                ? "bg-[#bbf7d0] text-[#14532d]"
                                : "bg-[#fef3c7] text-[#78350f]"
                            }`}
                          >
                            {isPlaying ? "● Đang chơi" : "○ Sảnh chờ"}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleCopyCode(room.code)}
                            title="Sao chép link phòng"
                            className="rounded-md border-[2px] border-[#1d1a4a] bg-[#f4f2ff] hover:bg-[#e9e5ff] px-2 py-0.5 font-mono text-[11px] font-black text-[#1d1a4a] cursor-pointer"
                          >
                            {copiedCode === room.code ? "✓ Đã chép" : `#${room.code}`}
                          </button>
                        </div>
                        <h3 className="mt-1 text-sm font-black text-[#1d1a4a] truncate">
                          {room.gameTitle}
                        </h3>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-[11px] font-extrabold text-[#5a4fd8]">
                          {formatRelativeTimeVi(room.updatedAt, nowMs)}
                        </div>
                        {room.matchPhase && isPlaying && (
                          <div className="text-[10px] font-bold text-[#64748b] font-mono">
                            {room.matchPhase}
                            {room.matchVersion ? ` • v${room.matchVersion}` : ""}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Seated Players */}
                    <div className="flex flex-wrap gap-1.5">
                      {room.seats.length === 0 ? (
                        <span className="text-[11px] font-semibold text-slate-400">
                          Chưa có người ngồi
                        </span>
                      ) : (
                        room.seats.map((s) => (
                          <span
                            key={s.seatNo}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                              s.isBot
                                ? "border-slate-300 bg-slate-100 text-slate-700"
                                : s.connected
                                  ? "border-emerald-400 bg-emerald-50 text-emerald-950"
                                  : "border-amber-300 bg-amber-50 text-amber-900"
                            }`}
                          >
                            <span>
                              {s.isBot ? "🤖" : s.isHost ? "👑" : "👤"}
                            </span>
                            <span className="max-w-[110px] truncate">
                              {s.displayName}
                            </span>
                          </span>
                        ))
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200">
                      <span className="text-[11px] font-bold text-[#5e588c]">
                        {room.humanCount} người ({room.connectedHumans} online)
                        {room.botCount > 0 ? ` • ${room.botCount} bot` : ""}
                      </span>
                      <Link
                        href={`/rooms/${room.code}`}
                        className="rounded-xl border-[2.2px] border-[#1d1a4a] bg-[#5a4fd8] hover:bg-[#493ec2] px-3 py-1 text-xs font-black text-white shadow-[2px_2px_0_#1d1a4a] transition"
                      >
                        Vào xem bàn →
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
}
