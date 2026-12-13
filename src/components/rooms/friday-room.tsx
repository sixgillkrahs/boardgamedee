"use client";

import React, { useMemo, useState } from "react";
import { FridayCanvas } from "@/components/friday-canvas";
import { FRIDAY_PIRATE_ATLAS_CELL } from "@/canvas/friday-art";
import {
  FRIDAY_SAKUGA_PALETTE,
  SakugaButton,
  useSakugaTheme,
} from "@/components/sakuga-vfx";
import {
  FRIDAY_ABILITY_META,
  FRIDAY_AGING_META,
  FRIDAY_DIFFICULTY_META,
  FRIDAY_PHASE_META,
  type FridayCommand,
  type FridayDifficulty,
  type FridayFightingCard,
  type FridayPirateCard,
  type FridayPlayerView,
} from "@/cartridges/friday";
import type { GameConfigModalProps, GameRoomModuleProps } from "./types";

function HeartSvg({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
    </svg>
  );
}

function SkullSvg({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="9" cy="12" r="1" />
      <circle cx="15" cy="12" r="1" />
      <path d="M8 20v2h8v-2" />
      <path d="m12.5 17-.5-1-.5 1h1z" />
      <path d="M16 20a2 2 0 0 0 1.56-3.25 8 8 0 1 0-11.12 0A2 2 0 0 0 8 20" />
    </svg>
  );
}

function DeckSvg({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="4" y="4" width="12" height="16" rx="2" />
      <path d="M8 2h10a2 2 0 0 1 2 2v14" />
    </svg>
  );
}

function ShipSvg({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2 20c2 1 4 1 6 0 2 1 4 1 6 0 2 1 4 1 6 0" />
      <path d="M4 17l2 3h12l2-3H4z" />
      <path d="M12 3v11" />
      <path d="M12 4l6 4-6 3" />
    </svg>
  );
}

const PHASE_CARD_ORDER: Array<{
  phase: "green" | "yellow" | "red";
  shortLabel: string;
  descVi: string;
}> = [
  {
    phase: "green",
    shortLabel: "GĐ 1 • Xanh",
    descVi: "Vòng khởi đầu: giá trị hiểm họa màu Xanh (thấp nhất), dùng để rèn luyện bộ bài.",
  },
  {
    phase: "yellow",
    shortLabel: "GĐ 2 • Vàng",
    descVi: "Vòng trung cấp: hiểm họa tăng sang ô Vàng khi chồng Hiểm Họa quay vòng lần 2.",
  },
  {
    phase: "red",
    shortLabel: "GĐ 3 • Đỏ",
    descVi: "Vòng khốc liệt: áp dụng ô Đỏ mạnh nhất trước khi bước vào trận đánh 2 Hải Tặc.",
  },
];

function FridayPhaseCardThumb({
  phase,
  className = "",
}: {
  phase: "green" | "yellow" | "red";
  className?: string;
}) {
  const posY = phase === "green" ? "0%" : phase === "yellow" ? "50%" : "100%";
  return (
    <div
      aria-hidden="true"
      className={`aspect-[15/8] shrink-0 ${className}`}
      style={{
        backgroundImage: "url('/sprites/friday-phases.webp')",
        backgroundSize: "100% 300%",
        backgroundPosition: `0% ${posY}`,
        backgroundRepeat: "no-repeat",
      }}
    />
  );
}

function FridayPirateCardView({
  pirate,
  compactThumb = false,
  className = "",
}: {
  pirate: FridayPirateCard;
  compactThumb?: boolean;
  className?: string;
}) {
  const cell = FRIDAY_PIRATE_ATLAS_CELL[pirate.id] ?? [1, 0];
  const posX = `${cell[0] * 100}%`;
  const posY = `${cell[1] * 25}%`;
  const scrollLabel =
    pirate.special === "none" ? pirate.nameVi : pirate.specialDescVi;

  return (
    <div
      className={`aspect-[15/8] shrink-0 ${className}`}
      style={{
        position: "relative",
        overflow: "hidden",
        backgroundImage: "url('/sprites/friday-pirates.webp')",
        backgroundSize: "200% 500%",
        backgroundPosition: `${posX} ${posY}`,
        backgroundRepeat: "no-repeat",
      }}
    >
      {!compactThumb && (
        <div
          style={{
            position: "absolute",
            left: "9%",
            right: "9%",
            bottom: "4.5%",
            height: "16.5%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            pointerEvents: "none",
          }}
        >
          <span
            style={{
              color: "#26190c",
              lineHeight: 1.08,
              fontWeight: pirate.special === "none" ? 900 : 800,
              fontSize: pirate.special === "none" ? "11.5px" : "9.5px",
            }}
          >
            {scrollLabel}
          </span>
        </div>
      )}
    </div>
  );
}

export function FridayConfigContent({
  snapshot,
  isLobby,
  busy,
  sendRoomAction,
}: GameConfigModalProps) {
  const rawDiff = Number(
    (snapshot?.room.config as { difficulty?: number } | undefined)?.difficulty ?? 1
  );
  const currentDiff: FridayDifficulty = ([1, 2, 3, 4].includes(rawDiff)
    ? rawDiff
    : 1) as FridayDifficulty;
  const canEdit = Boolean(snapshot?.isHost && isLobby);

  return (
    <div className="space-y-3">
      <div className="rounded-xl border-[2px] border-[#1d1a4a] bg-white p-3 shadow-[3px_3px_0_#b8b3ff] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-black text-[#1d1a4a]">Độ Khó Đảo Hoang (Cấp 1–4)</span>
          <span className="rounded-md border border-[#1d1a4a] bg-[#dcfce7] px-2 py-0.5 text-[10px] font-black text-[#166534]">
            Solo 1 Người
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {([1, 2, 3, 4] as FridayDifficulty[]).map((lv) => {
            const meta = FRIDAY_DIFFICULTY_META[lv];
            const active = currentDiff === lv;
            return (
              <button
                key={lv}
                type="button"
                disabled={busy || !canEdit}
                onClick={() =>
                  void sendRoomAction({
                    type: "UPDATE_CONFIG",
                    config: { difficulty: lv },
                  })
                }
                className={`text-left rounded-xl border-[2px] p-2.5 transition cursor-pointer disabled:cursor-not-allowed ${
                  active
                    ? "border-[#1d1a4a] bg-[#fef08a] shadow-[3px_3px_0_#1d1a4a]"
                    : "border-[#cbd5e1] bg-[#f8fafc] hover:border-[#1d1a4a] opacity-90"
                }`}
              >
                <div className="font-black text-[#1d1a4a] text-xs">{meta.nameVi}</div>
                <div className="text-[11px] font-semibold text-[#475569] mt-0.5 leading-snug">
                  {meta.descVi}
                </div>
              </button>
            );
          })}
        </div>
        {!canEdit && (
          <p className="text-[11px] font-semibold text-[#64748b]">
            Chỉ có thể thay đổi độ khó khi đang ở sảnh chờ.
          </p>
        )}
      </div>
    </div>
  );
}

export function FridayRulesContent() {
  return (
    <div className="space-y-3 text-[#1d1a4a] leading-relaxed">
      <section className="rounded-xl border-[2px] border-[#1d1a4a] bg-white p-3 shadow-[3px_3px_0_#b8b3ff] space-y-1.5">
        <h3 className="font-black text-sm text-[#166534]">
          1. Mục tiêu & 3 Giai đoạn
        </h3>
        <p className="text-xs font-medium">
          Bạn đóng vai thổ dân <strong>Friday</strong> huấn luyện{" "}
          <strong>Robinson Crusoe</strong> từ một bộ bài yếu 18 lá để sống sót
          qua 3 vòng Hiểm Họa (<strong>Xanh → Vàng → Đỏ</strong>) và đánh bại{" "}
          <strong>2 Hải Tặc</strong> cuối trận.
        </p>
        <div className="grid grid-cols-3 gap-2 pt-1">
          {PHASE_CARD_ORDER.map((item) => (
            <div
              key={item.phase}
              className="rounded-lg border border-[#1a140d] bg-[#0b2419] p-1.5 text-center space-y-1"
            >
              <FridayPhaseCardThumb phase={item.phase} className="w-full" />
              <div className="text-[10px] font-black text-[#fef3c7]">
                {item.shortLabel}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border-[2px] border-[#1d1a4a] bg-white p-3 shadow-[3px_3px_0_#b8b3ff] space-y-1.5">
        <h3 className="font-black text-sm text-[#b45309]">
          2. Giao tranh & Thanh lọc bộ bài
        </h3>
        <ul className="list-disc pl-4 space-y-1 text-xs font-medium">
          <li>
            Mỗi lượt lật <strong>2 Hiểm Họa</strong>, chọn 1 để đối mặt và bỏ lá còn lại.
          </li>
          <li>
            Bạn được rút số lá <strong>miễn phí</strong> ghi ở góc trái Hiểm Họa.
            Muốn rút thêm sau đó phải trả <strong>1 Máu / lá</strong> (hoặc 2 Máu tùy Hải Tặc).
          </li>
          <li>
            <strong>Thắng</strong> (Tổng điểm &ge; Giá trị Hiểm Họa): lật lá Hiểm Họa thành{" "}
            <strong>Thẻ Kỹ Năng</strong> mạnh và cho vào chồng bỏ Robinson.
          </li>
          <li>
            <strong>Thua</strong> (Tổng điểm &lt; Giá trị Hiểm Họa): mất số Máu bằng độ chênh lệch. Đổi lại, mỗi 1 Máu mất giúp bạn{" "}
            <strong>tiêu hủy vĩnh viễn</strong> 1 lá bài yếu trên bàn (lá Lão Hóa tốn 2 điểm tiêu hủy).{" "}
            <strong>Lưu ý:</strong> ở mức <strong>0 Máu</strong> bạn vẫn còn sống; chỉ thua khi Máu xuống dưới 0.
          </li>
        </ul>
      </section>

      <section className="rounded-xl border-[2px] border-[#1d1a4a] bg-white p-3 shadow-[3px_3px_0_#b8b3ff] space-y-1.5">
        <h3 className="font-black text-sm text-[#991b1b]">
          3. Lão Hóa & Tính điểm
        </h3>
        <ul className="list-disc pl-4 space-y-1 text-xs font-medium">
          <li>
            Mỗi lần chồng rút Robinson cạn và phải xào lại, 1 lá{" "}
            <strong>Lão Hóa</strong> sẽ bị trộn vào bộ bài (gồm trừ điểm, Kiệt Sức dừng rút miễn phí, Hoảng Sợ triệt tiêu lá mạnh nhất, hoặc trừ Máu cuối trận).
          </li>
          <li>
            <strong>Cách tính điểm chuẩn:</strong> Tổng sức mạnh bài Robinson + Kỹ Năng, trừ <strong>5 điểm / lá Lão Hóa</strong> còn lại, cộng <strong>15 điểm / Hải Tặc</strong> hạ gục, cộng <strong>5 điểm / Máu còn lại</strong> (nếu thắng), trừ <strong>3 điểm / Hiểm Họa</strong> chưa vượt qua.
          </li>
        </ul>
      </section>
    </div>
  );
}

export function FridayRoom({
  snapshot,
  isLobby,
  busy,
  soundEnabled,
  sendRoomAction,
}: GameRoomModuleProps) {
  useSakugaTheme(FRIDAY_SAKUGA_PALETTE);

  const pv = (snapshot?.playerView ?? null) as FridayPlayerView | null;
  const [inspectDeckOpen, setInspectDeckOpen] = useState(false);
  const [inspectPhasesOpen, setInspectPhasesOpen] = useState(false);
  const [inspectPirate, setInspectPirate] = useState<FridayPirateCard | null>(null);
  const [sortOrderUids, setSortOrderUids] = useState<string[] | null>(null);

  const sendCmd = (command: FridayCommand) => {
    if (busy) return;
    void sendRoomAction({ type: "MATCH_COMMAND", command });
  };

  // Keep sort_3 local order synchronized whenever pendingAbility.sort_3 changes
  const sort3Key =
    pv?.pendingAbility?.kind === "sort_3"
      ? `${pv.pendingAbility.sourceUid}:${pv.pendingAbility.discardedUid ?? ""}:${pv.pendingAbility.cards.map((c) => c.uid).join(",")}`
      : "";

  const activeSortCards = useMemo(() => {
    if (!pv?.pendingAbility || pv.pendingAbility.kind !== "sort_3") return [];
    const discardedUid = pv.pendingAbility.discardedUid;
    const kept = pv.pendingAbility.cards.filter(
      (c) => c.uid !== discardedUid
    );
    if (!sortOrderUids || sortOrderUids.length !== kept.length) {
      return kept;
    }
    const map = new Map(kept.map((c) => [c.uid, c]));
    const ordered: FridayFightingCard[] = [];
    for (const uid of sortOrderUids) {
      const f = map.get(uid);
      if (f) {
        ordered.push(f);
        map.delete(uid);
      }
    }
    for (const rem of map.values()) ordered.push(rem);
    return ordered;
  }, [pv?.pendingAbility, sortOrderUids]);

  // Reset custom sortOrderUids when sort3Key changes
  React.useEffect(() => {
    setSortOrderUids(null);
  }, [sort3Key]);

  const moveSortCard = (idx: number, dir: -1 | 1) => {
    const base = activeSortCards.map((c) => c.uid);
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= base.length) return;
    const copy = [...base];
    [copy[idx], copy[targetIdx]] = [copy[targetIdx], copy[idx]];
    setSortOrderUids(copy);
  };

  const rawDiff = Number(
    (snapshot?.room.config as { difficulty?: number } | undefined)?.difficulty ?? 1
  );
  const lobbyDiff: FridayDifficulty = ([1, 2, 3, 4].includes(rawDiff)
    ? rawDiff
    : 1) as FridayDifficulty;

  if (isLobby || !pv) {
    return (
      <div className="relative flex-1 min-h-0 w-full overflow-hidden">
        <div className="absolute inset-0">
          <FridayCanvas
            mode="lobby"
            playerView={null}
            soundEnabled={soundEnabled}
            onDispatchCommand={sendCmd}
          />
        </div>

        <div className="relative z-10 h-full w-full flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="w-full max-w-xl max-h-full overflow-y-auto rounded-[20px] border-[3px] border-[#1a140d] bg-[#fff9e6]/95 text-[#1a140d] shadow-[8px_9px_0_#1a140d] p-4 sm:p-5 [@media(max-height:500px)]:p-3 space-y-3.5 [@media(max-height:500px)]:space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-block rounded-md border-[2px] border-[#1a140d] bg-[#22c55e] px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#052e16]">
                  Solo Deckbuilder • 1 Người Chơi
                </span>
                <h1 className="mt-1.5 text-lg sm:text-xl font-black text-[#1a140d]">
                  Friday: Đảo Hoang Robinson
                </h1>
                <p className="text-xs font-semibold text-[#4b3f2f] mt-0.5 leading-snug">
                  Huấn luyện Robinson vượt 3 giai đoạn Hiểm Họa và hạ 2 Hải Tặc cuối cùng.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 [@media(max-height:500px)]:gap-1.5">
              {PHASE_CARD_ORDER.map((item) => {
                const meta = FRIDAY_PHASE_META[item.phase];
                return (
                  <div
                    key={item.phase}
                    className="rounded-xl border-[2px] border-[#1a140d] bg-[#0b2419] p-1.5 [@media(max-height:500px)]:p-1 shadow-[2px_2px_0_#1a140d] flex flex-col items-center gap-1"
                  >
                    <FridayPhaseCardThumb
                      phase={item.phase}
                      className="w-full [@media(max-height:500px)]:max-w-[78px]"
                    />
                    <span
                      className="rounded-md border border-[#1a140d] px-1.5 py-0.5 text-[9.5px] sm:text-[10px] font-black leading-none"
                      style={{
                        backgroundColor: meta.badgeBg,
                        color: meta.badgeText,
                      }}
                    >
                      {item.shortLabel}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {([1, 2, 3, 4] as FridayDifficulty[]).map((lv) => {
                const meta = FRIDAY_DIFFICULTY_META[lv];
                const active = lobbyDiff === lv;
                return (
                  <button
                    key={lv}
                    type="button"
                    disabled={busy || !snapshot?.isHost}
                    onClick={() =>
                      void sendRoomAction({
                        type: "UPDATE_CONFIG",
                        config: { difficulty: lv },
                      })
                    }
                    className={`text-left rounded-xl border-[2px] p-2.5 [@media(max-height:500px)]:p-2 transition cursor-pointer disabled:cursor-not-allowed ${
                      active
                        ? "border-[#1a140d] bg-[#fde047] shadow-[3px_3px_0_#1a140d]"
                        : "border-[#cbd5e1] bg-white hover:border-[#1a140d]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-black text-xs text-[#1a140d]">
                        {meta.nameVi}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-black text-[#be123c]">
                        <HeartSvg className="w-3 h-3" />
                        {meta.startLife}/{meta.maxLife}
                      </span>
                    </div>
                    <p className="text-[11px] font-medium text-[#475569] mt-0.5 leading-snug">
                      {meta.descVi}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="text-xs font-bold text-[#4b3f2f]">
                Người chơi: <span className="text-[#1a140d]">{snapshot?.seats[0]?.displayName ?? "Robinson"}</span>
              </div>
              {snapshot?.isHost ? (
                <SakugaButton
                  type="button"
                  tone="friday-leaf"
                  preset="impact"
                  sfxWord="don"
                  disabled={busy || !snapshot?.configValidation.valid}
                  onClick={() => void sendRoomAction({ type: "START_MATCH" })}
                  className="min-h-[42px] px-5 py-2 rounded-xl border-[2.5px] font-black text-xs sm:text-sm uppercase tracking-wide"
                >
                  Bắt Đầu Sinh Tồn
                </SakugaButton>
              ) : snapshot?.viewerSeatNo === null ? (
                <SakugaButton
                  type="button"
                  tone="friday-sun"
                  preset="pop"
                  disabled={busy}
                  onClick={() => void sendRoomAction({ type: "JOIN" })}
                  className="min-h-[42px] px-4 py-2 rounded-xl border-[2.5px] font-black text-xs"
                >
                  Ngồi Vào Bàn
                </SakugaButton>
              ) : (
                <span className="text-xs font-bold text-[#64748b]">
                  Đang chờ chủ phòng bắt đầu…
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const phaseMeta = FRIDAY_PHASE_META[pv.phase];
  const summary = pv.fightSummary;
  const lifePct = Math.max(
    0,
    Math.min(100, Math.round((pv.life / pv.maxLife) * 100))
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col w-full bg-[#0b2419] text-slate-100 overflow-hidden select-none">
      {/* Top Status & Telemetry Strip */}
      <div className="shrink-0 z-20 border-b-[2px] border-[#1a140d] bg-[#14110c]/95 px-2.5 sm:px-3 py-1.5 [@media(max-height:500px)]:py-1 flex items-center justify-between gap-2 flex-wrap [@media(max-height:500px)]:flex-nowrap [@media(max-height:500px)]:overflow-x-auto">
        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap min-w-0 max-w-full [@media(max-height:500px)]:flex-nowrap [@media(max-height:500px)]:shrink-0">
          <button
            type="button"
            onClick={() => setInspectPhasesOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border-[2px] border-[#1a140d] px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-[11px] font-black shadow-[2px_2px_0_#1a140d] whitespace-nowrap cursor-pointer transition hover:brightness-105"
            style={{
              backgroundColor: phaseMeta.badgeBg,
              color: phaseMeta.badgeText,
            }}
            title="Xem 3 thẻ Giai đoạn (Xanh, Vàng, Đỏ)"
          >
            {pv.phase !== "pirates" && (
              <FridayPhaseCardThumb
                phase={
                  summary?.effectivePhase && summary.effectivePhase !== "pirates"
                    ? summary.effectivePhase
                    : pv.phase
                }
                className="w-8 [@media(max-height:500px)]:w-6 rounded-[3px]"
              />
            )}
            <span className="[@media(max-height:500px)]:hidden">{phaseMeta.nameVi}</span>
            <span className="hidden [@media(max-height:500px)]:inline">GĐ: {phaseMeta.shortVi}</span>
          </button>

          {/* Life Counter */}
          <div className="inline-flex items-center gap-1.5 rounded-lg border-[2px] border-[#1a140d] bg-[#261215] px-2 py-0.5 text-xs font-black text-[#fecdd3] shadow-[2px_2px_0_#1a140d]">
            <HeartSvg className="w-3.5 h-3.5 text-[#ff3b5c]" />
            <span>
              {pv.life}/{pv.maxLife}
            </span>
            <span className="hidden sm:inline-block w-12 h-2 rounded-full bg-[#450a0a] overflow-hidden border border-[#1a140d]">
              <span
                className="block h-full bg-[#ff3b5c] transition-all"
                style={{ width: `${lifePct}%` }}
              />
            </span>
          </div>

          {/* Clickable Deck & Discard Inspector Pill */}
          <button
            type="button"
            onClick={() => setInspectDeckOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border-[2px] border-[#1a140d] bg-[#1e293b] hover:bg-[#334155] px-2 py-0.5 text-[10px] sm:text-[11px] font-extrabold text-[#fef3c7] shadow-[2px_2px_0_#1a140d] cursor-pointer"
            title="Xem danh sách bài trong chồng rút và chồng bỏ"
          >
            <DeckSvg className="w-3.5 h-3.5 text-[#fde047]" />
            <span>Rút {pv.robinsonDeckCount}</span>
            <span className="text-slate-400">/</span>
            <span>Bỏ {pv.robinsonDiscardCount}</span>
            <span className="hidden md:inline text-slate-400">
              • Hiểm họa {pv.hazardDeckCount}
            </span>
          </button>

          {/* Aging Pile Counter */}
          <span
            className="inline-flex items-center gap-1 rounded-lg border-[2px] border-[#1a140d] bg-[#1f2937] px-2 py-0.5 text-[10px] sm:text-[11px] font-black text-[#fca5a5]"
            title="Số lá Lão Hóa còn trong chồng Lão Hóa"
          >
            <SkullSvg className="w-3 h-3" />
            <span>Lão hóa: {pv.agingDeckCount}</span>
          </span>
        </div>

        {/* 2 Pirate Boss Preview Pills */}
        <div className="flex items-center gap-1.5 shrink-0">
          {pv.pirates.map((pir, idx) => {
            const defeated = pv.defeatedPirateIds.includes(pir.id);
            const active = pv.activePirate?.id === pir.id;
            return (
              <button
                key={pir.id}
                type="button"
                onClick={() => setInspectPirate(pir)}
                className={`inline-flex items-center gap-1 rounded-lg border-[2px] px-1.5 sm:px-2 py-0.5 text-[10px] font-black cursor-pointer transition whitespace-nowrap ${
                  defeated
                    ? "border-[#166534] bg-[#dcfce7] text-[#166534] line-through opacity-75"
                    : active
                      ? "border-[#fde047] bg-[#991b1b] text-white"
                      : "border-[#f59e0b]/70 bg-[#1c1917] hover:bg-[#292524] text-[#fde68a]"
                }`}
                title={`${pir.nameVi}: ${pir.specialDescVi}`}
              >
                <FridayPirateCardView
                  pirate={pir}
                  compactThumb
                  className="hidden sm:block [@media(max-height:500px)]:hidden w-7 rounded-[2px]"
                />
                <ShipSvg className="w-3 h-3 shrink-0 sm:hidden [@media(max-height:500px)]:inline-block" />
                <span className="hidden sm:inline [@media(max-height:500px)]:hidden truncate max-w-[115px]">
                  {pir.nameVi}
                </span>
                <span className="sm:hidden [@media(max-height:500px)]:inline">HT{idx + 1}</span>
                <span>
                  ({pir.hazardValue === 0 ? "*" : pir.hazardValue})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Canvas Arena */}
      <div className="relative flex-1 min-h-0 w-full">
        <FridayCanvas
          mode="match"
          playerView={pv}
          soundEnabled={soundEnabled}
          onDispatchCommand={sendCmd}
          onInspectPhases={() => setInspectPhasesOpen(true)}
        />

        {/* Vision (sort_3) Floating Tray */}
        {pv.pendingAbility?.kind === "sort_3" && (
          <div className="absolute inset-0 z-30 bg-[#0b1912]/70 backdrop-blur-xs flex items-center justify-center p-3">
            <div className="w-full max-w-lg max-h-[86dvh] overflow-y-auto rounded-[18px] border-[3px] border-[#1a140d] bg-[#fff9e6] text-[#1a140d] shadow-[7px_8px_0_#1a140d] p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-black text-sm">
                  Tầm Nhìn: Soi {pv.pendingAbility.cards.length} lá đầu chồng rút
                </h3>
                <span className="rounded-md border border-[#1a140d] bg-[#fef08a] px-2 py-0.5 text-[10px] font-black">
                  Chọn bỏ 1 lá (tùy chọn) &amp; xếp lại
                </span>
              </div>

              <div className="space-y-2">
                {pv.pendingAbility.cards.map((card) => {
                  const isDisc =
                    pv.pendingAbility?.kind === "sort_3" &&
                    pv.pendingAbility.discardedUid === card.uid;
                  const keptIndex = activeSortCards.findIndex(
                    (c) => c.uid === card.uid
                  );
                  return (
                    <div
                      key={card.uid}
                      className={`flex items-center justify-between gap-2 rounded-xl border-[2px] p-2.5 ${
                        isDisc
                          ? "border-[#ff3b5c] bg-[#fee2e2] opacity-80"
                          : "border-[#1a140d] bg-white"
                      }`}
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <span className="w-8 h-8 shrink-0 rounded-full border-[2px] border-[#1a140d] bg-[#fde047] inline-flex items-center justify-center font-black text-xs">
                          {card.fightValue >= 0
                            ? `+${card.fightValue}`
                            : card.fightValue}
                        </span>
                        <div className="min-w-0">
                          <div className="font-black text-xs truncate">
                            {card.nameVi}
                            {keptIndex >= 0 && !isDisc && (
                              <span className="ml-1.5 text-[10px] text-[#166534]">
                                (#{keptIndex + 1} Rút kế)
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-semibold text-[#475569] truncate">
                            {card.kind === "aging"
                              ? FRIDAY_AGING_META[card.agingEffect].descVi
                              : FRIDAY_ABILITY_META[card.ability].descVi}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {!isDisc && keptIndex >= 0 && (
                          <>
                            <button
                              type="button"
                              disabled={keptIndex === 0}
                              onClick={() => moveSortCard(keptIndex, -1)}
                              className="w-8 h-8 rounded-lg border-[1.8px] border-[#1a140d] bg-[#f1f5f9] hover:bg-[#e2e8f0] font-black text-xs disabled:opacity-35 cursor-pointer"
                              title="Đưa lên rút trước"
                            >
                              ↑
                            </button>
                            <button
                              type="button"
                              disabled={keptIndex === activeSortCards.length - 1}
                              onClick={() => moveSortCard(keptIndex, 1)}
                              className="w-8 h-8 rounded-lg border-[1.8px] border-[#1a140d] bg-[#f1f5f9] hover:bg-[#e2e8f0] font-black text-xs disabled:opacity-35 cursor-pointer"
                              title="Đẩy xuống sau"
                            >
                              ↓
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            sendCmd({ type: "SORT_3_DISCARD", cardUid: card.uid })
                          }
                          className={`h-8 rounded-lg border-[1.8px] px-2.5 text-[11px] font-black cursor-pointer ${
                            isDisc
                              ? "border-[#1a140d] bg-[#ff3b5c] text-white"
                              : "border-[#1a140d] bg-[#fef3c7] hover:bg-[#fde68a]"
                          }`}
                        >
                          {isDisc ? "Hoàn tác" : "Bỏ lá"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-end pt-1">
                <SakugaButton
                  type="button"
                  tone="friday-leaf"
                  preset="pop"
                  disabled={busy}
                  onClick={() =>
                    sendCmd({
                      type: "SORT_3_CONFIRM",
                      orderedUids: activeSortCards.map((c) => c.uid),
                    })
                  }
                  className="min-h-[40px] px-4 py-1.5 rounded-xl border-[2.2px] font-black text-xs"
                >
                  Xác nhận thứ tự ({activeSortCards.length} lá)
                </SakugaButton>
              </div>
            </div>
          </div>
        )}

        {/* Match Over Victory / Defeat Scoreboard */}
        {pv.step === "MatchOver" && pv.scoreBreakdown && (
          <div className="absolute inset-0 z-30 bg-[#0b1912]/80 backdrop-blur-xs flex items-center justify-center p-3">
            <div className="w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-[20px] border-[3px] border-[#1a140d] bg-[#fff9e6] text-[#1a140d] shadow-[8px_9px_0_#1a140d] p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`rounded-lg border-[2px] border-[#1a140d] px-2.5 py-0.5 text-[11px] font-black uppercase ${
                    pv.outcome === "victory"
                      ? "bg-[#22c55e] text-[#052e16]"
                      : "bg-[#ff3b5c] text-white"
                  }`}
                >
                  {pv.outcome === "victory" ? "Chiến Thắng" : "Thất Bại"}
                </span>
                <span className="text-xs font-black text-[#475569]">
                  {FRIDAY_DIFFICULTY_META[pv.config.difficulty].nameVi}
                </span>
              </div>

              <h2 className="text-lg font-black">
                {pv.outcome === "victory"
                  ? "Robinson đã thoát khỏi đảo hoang!"
                  : "Chuyến sinh tồn đã dừng lại"}
              </h2>
              {pv.defeatReasonVi && (
                <p className="text-xs font-semibold text-[#991b1b]">
                  {pv.defeatReasonVi}
                </p>
              )}

              <div className="rounded-xl border-[2px] border-[#1a140d] bg-white p-3 space-y-1.5 text-xs font-bold">
                <div className="flex justify-between">
                  <span>Tổng sức mạnh bộ bài chiến đấu:</span>
                  <span className="text-[#166534]">
                    {pv.scoreBreakdown.fightingSum >= 0
                      ? `+${pv.scoreBreakdown.fightingSum}`
                      : pv.scoreBreakdown.fightingSum}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>
                    Bài Lão Hóa còn lại ({pv.scoreBreakdown.agingCount} lá &times; -5):
                  </span>
                  <span className="text-[#b91c1c]">
                    -{pv.scoreBreakdown.agingPenalty}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>
                    Hải Tặc đã hạ ({pv.scoreBreakdown.piratesDefeated} &times; +15):
                  </span>
                  <span className="text-[#166534]">
                    +{pv.scoreBreakdown.pirateBonus}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>
                    Máu còn lại ({pv.scoreBreakdown.remainingLife} &times; +5):
                  </span>
                  <span className="text-[#166534]">
                    +{pv.scoreBreakdown.lifeBonus}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>
                    Hiểm Họa chưa vượt ({pv.scoreBreakdown.unbeatenHazards} &times; -3):
                  </span>
                  <span className="text-[#b91c1c]">
                    -{pv.scoreBreakdown.hazardPenalty}
                  </span>
                </div>
                <div className="border-t-[2px] border-[#1a140d] pt-1.5 flex justify-between text-sm font-black">
                  <span>TỔNG ĐIỂM CHÍNH THỨC:</span>
                  <span className="text-[#1d1a4a]">{pv.scoreBreakdown.total}</span>
                </div>
              </div>

              {snapshot?.isHost && (
                <div className="flex justify-end pt-1">
                  <SakugaButton
                    type="button"
                    tone="friday-leaf"
                    preset="impact"
                    sfxWord="don"
                    disabled={busy}
                    onClick={() => void sendRoomAction({ type: "REMATCH" })}
                    className="min-h-[42px] px-5 py-2 rounded-xl border-[2.4px] font-black text-xs uppercase"
                  >
                    Chơi Ván Mới
                  </SakugaButton>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Sakuga Action Dock */}
      <div className="shrink-0 z-20 border-t-[2px] border-[#1a140d] bg-[#14110c]/95 px-2.5 sm:px-3 py-1.5 [@media(max-height:500px)]:py-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-3">
        <p className="text-[11px] font-bold text-[#fef3c7] truncate min-w-0">
          {pv.lastActionSummaryVi}
        </p>

        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap shrink-0">
          {pv.step === "ChooseHazardStep" && pv.hazardChoices.length === 1 && (
            <SakugaButton
              type="button"
              tone="friday-sun"
              preset="swish"
              disabled={busy}
              onClick={() => sendCmd({ type: "SKIP_LAST_HAZARD" })}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl border-[2.2px] font-black text-xs"
            >
              Bỏ Qua Sang Giai Đoạn Sau
            </SakugaButton>
          )}

          {pv.step === "FightStep" && pv.pendingAbility && (
            <>
              {pv.pendingAbility.kind === "exchange" &&
                pv.pendingAbility.remaining === 1 && (
                  <SakugaButton
                    type="button"
                    tone="friday-leaf"
                    preset="click"
                    disabled={busy}
                    onClick={() => sendCmd({ type: "FINISH_EXCHANGE" })}
                    className="min-h-[40px] px-3.5 py-1.5 rounded-xl border-[2.2px] font-black text-xs"
                  >
                    Xong Đổi Bài
                  </SakugaButton>
                )}
              {pv.pendingAbility.kind !== "sort_3" && (
                <SakugaButton
                  type="button"
                  tone="friday-ink"
                  preset="quiet"
                  disabled={busy}
                  onClick={() => sendCmd({ type: "CANCEL_ABILITY" })}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-xl border-[2.2px] font-black text-xs"
                >
                  Hủy Chọn Mục Tiêu
                </SakugaButton>
              )}
            </>
          )}

          {pv.step === "FightStep" && !pv.pendingAbility && summary && (
            <>
              {summary.freeSlotsRemaining > 0 && (
                <SakugaButton
                  type="button"
                  tone="friday-sun"
                  preset="swish"
                  sfxWord="shu"
                  disabled={
                    busy ||
                    pv.robinsonDeckCount +
                      pv.robinsonDiscardCount +
                      pv.agingDeckCount ===
                      0
                  }
                  onClick={() => sendCmd({ type: "DRAW_CARD" })}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border-[2.2px] font-black text-xs"
                >
                  Rút 1 Lá ({summary.freeSlotsRemaining} Free)
                </SakugaButton>
              )}

              {summary.freeSlotsRemaining > 1 && (
                <SakugaButton
                  type="button"
                  tone="friday-ink"
                  preset="swish"
                  sfxWord="shu"
                  disabled={busy}
                  onClick={() => sendCmd({ type: "DRAW_ALL_FREE" })}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border-[2.2px] font-black text-xs"
                >
                  Rút Hết Free
                </SakugaButton>
              )}

              {summary.freeSlotsRemaining === 0 && (
                <SakugaButton
                  type="button"
                  tone="friday-ember"
                  preset="pop"
                  disabled={
                    busy ||
                    pv.life - summary.extraCardLifeCost < 0 ||
                    pv.robinsonDeckCount +
                      pv.robinsonDiscardCount +
                      pv.agingDeckCount ===
                      0
                  }
                  onClick={() => sendCmd({ type: "DRAW_CARD" })}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border-[2.2px] font-black text-xs"
                >
                  Rút Thêm (-{summary.extraCardLifeCost} HP)
                </SakugaButton>
              )}

              {pv.activeHazard && (
                <SakugaButton
                  type="button"
                  tone={summary.isWinning ? "friday-leaf" : "friday-ink"}
                  preset={summary.isWinning ? "impact" : "click"}
                  sfxWord="don"
                  disabled={busy}
                  onClick={() => sendCmd({ type: "RESOLVE_FIGHT" })}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-xl border-[2.2px] font-black text-xs"
                >
                  {summary.isWinning
                    ? "Chiến Thắng Hiểm Họa"
                    : `Kết Thúc (-${summary.deficit + summary.endOfFightLifePenalty} HP, Được Xóa ${summary.deficit})`}
                </SakugaButton>
              )}

              {pv.activePirate && (
                <>
                  {summary.isWinning ? (
                    <SakugaButton
                      type="button"
                      tone="friday-leaf"
                      preset="impact"
                      sfxWord="don"
                      disabled={busy}
                      onClick={() => sendCmd({ type: "RESOLVE_FIGHT" })}
                      className="min-h-[40px] px-4 py-1.5 rounded-xl border-[2.2px] font-black text-xs"
                    >
                      Đánh Bại Hải Tặc!
                    </SakugaButton>
                  ) : (
                    <SakugaButton
                      type="button"
                      tone="friday-ember"
                      preset="click"
                      disabled={busy}
                      onClick={() => sendCmd({ type: "CONCEDE_FIGHT" })}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border-[2.2px] font-black text-xs"
                    >
                      Đầu Hàng Hải Tặc
                    </SakugaButton>
                  )}
                </>
              )}
            </>
          )}

          {pv.step === "DestroyCardsStep" && (
            <SakugaButton
              type="button"
              tone="friday-sun"
              preset="click"
              disabled={busy}
              onClick={() => sendCmd({ type: "FINISH_DESTROY" })}
              className="min-h-[40px] px-4 py-1.5 rounded-xl border-[2.2px] font-black text-xs"
            >
              Hoàn Tất Tiêu Hủy ({pv.destroyBudget}đ Còn Lại)
            </SakugaButton>
          )}
        </div>
      </div>

      {/* Deck & Discard Inspector Modal */}
      {inspectDeckOpen && (
        <div
          onClick={() => setInspectDeckOpen(false)}
          className="fixed inset-0 z-50 bg-[#0b1912]/70 backdrop-blur-xs flex items-center justify-center p-3"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90dvh] rounded-[20px] border-[3px] border-[#1a140d] bg-[#fff9e6] text-[#1a140d] shadow-[8px_9px_0_#1a140d] flex flex-col overflow-hidden text-xs"
          >
            <div className="shrink-0 flex items-center justify-between border-b-[2.5px] border-[#1a140d] bg-white px-4 py-2.5">
              <span className="font-black text-sm">
                Kiểm Tra Bộ Bài Robinson (Chồng Rút &amp; Chồng Bỏ)
              </span>
              <button
                type="button"
                onClick={() => setInspectDeckOpen(false)}
                className="rounded-lg border-[2px] border-[#1a140d] bg-[#fef3c7] px-2.5 py-1 font-black cursor-pointer"
              >
                Đóng
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
              <div>
                <h4 className="font-black text-xs text-[#166534] mb-1.5">
                  Còn Trong Chồng Rút ({pv.robinsonDeckCount} lá — đã ẩn thứ tự khi xem)
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {pv.robinsonDeckCards.length === 0 ? (
                    <span className="text-[#64748b] italic">Chồng rút trống.</span>
                  ) : (
                    [...pv.robinsonDeckCards]
                      .sort((a, b) => b.fightValue - a.fightValue)
                      .map((c) => (
                        <span
                          key={c.uid}
                          className={`rounded-md border border-[#1a140d] px-2 py-0.5 font-bold text-[11px] ${
                            c.kind === "aging"
                              ? "bg-[#fee2e2] text-[#991b1b]"
                              : c.kind === "knowledge"
                                ? "bg-[#dcfce7] text-[#166534]"
                                : "bg-[#fef3c7] text-[#1a140d]"
                          }`}
                        >
                          {c.nameVi} ({c.fightValue >= 0 ? `+${c.fightValue}` : c.fightValue})
                        </span>
                      ))
                  )}
                </div>
              </div>

              <div>
                <h4 className="font-black text-xs text-[#475569] mb-1.5">
                  Trong Chồng Bỏ ({pv.robinsonDiscardCount} lá)
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {pv.robinsonDiscardCards.length === 0 ? (
                    <span className="text-[#64748b] italic">Chồng bỏ trống.</span>
                  ) : (
                    pv.robinsonDiscardCards.map((c) => (
                      <span
                        key={c.uid}
                        className={`rounded-md border border-[#1a140d] px-2 py-0.5 font-bold text-[11px] ${
                          c.kind === "aging"
                            ? "bg-[#fee2e2] text-[#991b1b]"
                            : c.kind === "knowledge"
                              ? "bg-[#dcfce7] text-[#166534]"
                              : "bg-white text-[#1a140d]"
                        }`}
                      >
                        {c.nameVi} ({c.fightValue >= 0 ? `+${c.fightValue}` : c.fightValue})
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Pirate Detail Modal */}
      {inspectPirate && (
        <div
          onClick={() => setInspectPirate(null)}
          className="fixed inset-0 z-50 bg-[#0b1912]/70 backdrop-blur-xs flex items-center justify-center p-3"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-[18px] border-[3px] border-[#1a140d] bg-[#1c1917] text-[#fef3c7] shadow-[7px_8px_0_#1a140d] p-4 space-y-2.5 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-black text-sm text-[#fde047]">
                <ShipSvg className="w-4 h-4" />
                {inspectPirate.nameVi}
              </span>
              <button
                type="button"
                onClick={() => setInspectPirate(null)}
                className="rounded-lg border border-[#f59e0b] px-2 py-0.5 font-black cursor-pointer"
              >
                Đóng
              </button>
            </div>
            <div className="rounded-xl border border-[#f59e0b]/50 bg-[#0b2419] p-1.5">
              <FridayPirateCardView pirate={inspectPirate} className="w-full" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-lg bg-white text-[#1a140d] p-2 text-center border border-[#1a140d]">
                <div className="text-base font-black">
                  {inspectPirate.freeCards === 0 ? "*" : inspectPirate.freeCards}
                </div>
                <div className="text-[10px] font-bold">Lá miễn phí</div>
              </div>
              <div className="rounded-lg bg-[#ef4444] text-white p-2 text-center border border-[#1a140d]">
                <div className="text-base font-black">
                  {inspectPirate.hazardValue === 0 ? "*" : inspectPirate.hazardValue}
                </div>
                <div className="text-[10px] font-bold">Mục tiêu chiến đấu</div>
              </div>
            </div>
            <p className="text-xs font-semibold text-[#fde68a] leading-relaxed">
              {inspectPirate.specialDescVi}
            </p>
          </div>
        </div>
      )}

      {/* 3-Phase Reference Modal */}
      {inspectPhasesOpen && (
        <div
          onClick={() => setInspectPhasesOpen(false)}
          className="fixed inset-0 z-50 bg-[#0b1912]/70 backdrop-blur-xs flex items-center justify-center p-3"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-[20px] border-[3px] border-[#1a140d] bg-[#fff9e6] text-[#1a140d] shadow-[8px_9px_0_#1a140d] p-4 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-black text-sm">
                3 Thẻ Giai Đoạn Đảo Hoang
              </span>
              <button
                type="button"
                onClick={() => setInspectPhasesOpen(false)}
                className="rounded-lg border-[2px] border-[#1a140d] bg-[#fef3c7] px-2.5 py-1 font-black cursor-pointer"
              >
                Đóng
              </button>
            </div>

            {pv.phase === "pirates" && (
              <div className="rounded-xl border-[2px] border-[#1a140d] bg-[#fee2e2] px-3 py-2 font-bold text-[#991b1b]">
                Đã vượt qua cả 3 vòng Hiểm Họa — hiện đang ở trận quyết đấu Hải Tặc!
              </div>
            )}

            {summary?.effectivePhase &&
              pv.phase !== "pirates" &&
              summary.effectivePhase !== pv.phase && (
                <div className="rounded-xl border-[2px] border-[#1a140d] bg-[#fef08a] px-3 py-2 font-bold text-[#854d0e]">
                  Kỹ năng Hạ Bậc đang giảm cấp Hiểm Họa trận này xuống{" "}
                  {FRIDAY_PHASE_META[summary.effectivePhase].nameVi}.
                </div>
              )}

            <div className="space-y-2.5">
              {PHASE_CARD_ORDER.map((item) => {
                const meta = FRIDAY_PHASE_META[item.phase];
                const isBaseActive = pv.phase === item.phase;
                const isEffectiveActive = summary?.effectivePhase === item.phase;
                return (
                  <div
                    key={item.phase}
                    className={`rounded-xl border-[2px] p-2.5 flex items-center gap-3 ${
                      isEffectiveActive || isBaseActive
                        ? "border-[#1a140d] bg-[#fef9c3] shadow-[3px_3px_0_#1a140d]"
                        : "border-[#cbd5e1] bg-white opacity-90"
                    }`}
                  >
                    <div className="w-28 sm:w-32 shrink-0 rounded-lg bg-[#0b2419] p-1 border border-[#1a140d]">
                      <FridayPhaseCardThumb phase={item.phase} className="w-full" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className="rounded-md border border-[#1a140d] px-2 py-0.5 text-[10px] font-black"
                          style={{
                            backgroundColor: meta.badgeBg,
                            color: meta.badgeText,
                          }}
                        >
                          {meta.nameVi}
                        </span>
                        {isEffectiveActive && (
                          <span className="rounded-md border border-[#1a140d] bg-[#22c55e] px-1.5 py-0.5 text-[9.5px] font-black text-[#052e16]">
                            ĐANG ÁP DỤNG
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-semibold text-[#475569] leading-snug">
                        {item.descVi}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
