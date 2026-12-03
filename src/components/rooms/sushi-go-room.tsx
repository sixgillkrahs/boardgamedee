"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  SUSHI_CARD_META,
  type SushiConfig,
  type SushiPlayerView,
  type SushiRoundSummary,
} from "@/cartridges/sushi-go";
import {
  SushiGoCanvas,
  type SushiTourAnchors,
  type SushiTourRect,
} from "@/components/sushi-go-canvas";
import type { GameConfigModalProps, GameRoomModuleProps } from "@/components/rooms/types";

interface TourStepDef {
  id: string;
  title: string;
  body: string;
  tip?: string;
  anchorKey?: keyof SushiTourAnchors;
  domSelector?: string;
}

const LOBBY_TOUR_STEPS: TourStepDef[] = [
  {
    id: "lobby-seats",
    title: "🍣 Bàn Băng Chuyền 2–5 Người",
    body: "Mỗi bàn chơi được từ 2 đến 5 thực khách. Bạn có thể mời bạn bè qua mã phòng hoặc bấm '+ Thêm Bot AI' để luyện tập ngay lập tức!",
    tip: "2 người chia 10 lá/ván • 3 người 9 lá • 4 người 8 lá • 5 người 7 lá.",
    domSelector: '[data-tour="sg-lobby-seats"]',
  },
  {
    id: "lobby-timer",
    title: "⏱️ Đồng Hồ Chọn Món Đồng Thời",
    body: "Trong Sushi Go!, mọi người chọn bài CÙNG MỘT LÚC nên không bao giờ phải ngồi chờ lượt ai quá lâu. Bạn có thể chỉnh thời gian mỗi lượt ngay tại đây.",
    domSelector: '[data-tour="sg-lobby-config"]',
  },
  {
    id: "lobby-start",
    title: "🚀 Bắt Đầu Đại Tiệc 3 Ván",
    body: "Bấm nút này để khởi động băng chuyền! Trận đấu gồm 3 ván liên tiếp. Đừng quên giữ lại Bánh Pudding vì chúng được cộng/trừ điểm vào cuối Ván 3!",
    domSelector: '[data-tour="sg-lobby-start"]',
  },
];

const MATCH_TOUR_STEPS: TourStepDef[] = [
  {
    id: "match-opponents",
    title: "👀 Bàn Ăn Đối Thủ",
    body: "Quan sát đối thủ đang gom bộ gì! Nếu họ đã có 2 lá Sashimi hoặc nhiều cuộn Maki 🍙, bạn có thể 'cắt cơm' bằng cách lấy chặn món họ cần.",
    tip: "Biểu tượng 🍮 là số Bánh Pudding họ tích lũy qua cả 3 ván.",
    anchorKey: "opponents",
  },
  {
    id: "match-conveyor",
    title: "🔄 Băng Chuyền Xoay Đồng Thời",
    body: "Sau khi cả bàn chọn xong, tất cả cùng lật món đã chọn lên bàn ăn rồi CHUYỀN toàn bộ bài còn lại trên tay theo chiều kim đồng hồ cho người kế bên!",
    anchorKey: "conveyor",
  },
  {
    id: "match-mymat",
    title: "🍱 Bàn Ăn Của Bạn & Combo ×3",
    body: "Tất cả món bạn đã chọn trong ván hiện tại nằm ở đây. Nếu bạn có Sốt Wasabi, lá Nigiri kế tiếp đặt xuống sẽ tự động nhân ×3 điểm (tối đa 9đ với Mực!).",
    tip: "Tempura ×2 = 5đ • Sashimi ×3 = 10đ • Há Cảo 1/3/6/10/15đ • Maki nhất +6đ / nhì +3đ.",
    anchorKey: "myMat",
  },
  {
    id: "match-hand",
    title: "🃏 Khay Bài Trên Tay",
    body: "Chạm hoặc bấm vào 1 lá bài Sushi bạn muốn ăn trong lượt này. Thanh gợi ý phía trên khay bài luôn giải thích rõ cách tính điểm của món bạn đang chạm!",
    anchorKey: "handDock",
  },
  {
    id: "match-confirm",
    title: "🥢 Xác Nhận & Đũa Thần",
    body: "Bấm 'Xác nhận chọn món' để khóa lựa chọn. Khi đã đặt lá Đũa Thần (Chopsticks) trên bàn, nút 'Dùng Đũa Thần' sẽ sáng lên cho phép bạn chọn liền 2 LÁ trong cùng 1 lượt!",
    tip: "Mẹo pro: Dùng Đũa chọn cùng lúc Wasabi + Nigiri Mực để ăn ngay 9 điểm!",
    domSelector: '[data-tour="sg-action-bar"]',
  },
];

function SushiGoSpotlightTour({
  open,
  steps,
  anchorsRef,
  onClose,
}: {
  open: boolean;
  steps: TourStepDef[];
  anchorsRef: React.MutableRefObject<SushiTourAnchors>;
  onClose: () => void;
}) {
  const [stepIdx, setStepIdx] = useState(0);
  const [targetRect, setTargetRect] = useState<SushiTourRect | null>(null);
  const [vp, setVp] = useState({ w: 1280, h: 800 });

  const safeIdx = Math.min(stepIdx, Math.max(0, steps.length - 1));
  const step = steps[safeIdx];

  useEffect(() => {
    if (!open) return;
    const measure = () => {
      setVp({ w: window.innerWidth, h: window.innerHeight });
      if (!step) {
        setTargetRect(null);
        return;
      }
      if (step.domSelector) {
        const el = document.querySelector(step.domSelector);
        if (el) {
          const r = el.getBoundingClientRect();
          if (r.width > 4 && r.height > 4) {
            setTargetRect({ x: r.left, y: r.top, w: r.width, h: r.height });
            return;
          }
        }
      }
      if (step.anchorKey) {
        const a = anchorsRef.current[step.anchorKey];
        if (a && a.w > 4 && a.h > 4) {
          setTargetRect(a);
          return;
        }
      }
      setTargetRect(null);
    };

    measure();
    const timer = window.setInterval(measure, 250);
    window.addEventListener("resize", measure);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("resize", measure);
    };
  }, [open, step, anchorsRef]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight" || e.key === "Enter") {
        if (safeIdx < steps.length - 1) setStepIdx(safeIdx + 1);
        else onClose();
      } else if (e.key === "ArrowLeft" && safeIdx > 0) {
        setStepIdx(safeIdx - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, safeIdx, steps.length, onClose]);

  if (!open || !step) return null;

  const pad = 8;
  const rx = targetRect ? Math.max(4, targetRect.x - pad) : 0;
  const ry = targetRect ? Math.max(4, targetRect.y - pad) : 0;
  const rw = targetRect ? Math.min(vp.w - rx - 4, targetRect.w + pad * 2) : 0;
  const rh = targetRect ? Math.min(vp.h - ry - 4, targetRect.h + pad * 2) : 0;

  // Smart card placement so it never overlaps spotlight or clips off mobile viewport
  const cardW = Math.min(360, vp.w - 24);
  const estCardH = 210;
  let cardTop = Math.round((vp.h - estCardH) / 2);
  let cardLeft = Math.round((vp.w - cardW) / 2);

  if (targetRect) {
    const spaceBelow = vp.h - (ry + rh);
    const spaceAbove = ry;
    if (spaceBelow >= estCardH + 16) {
      cardTop = Math.min(vp.h - estCardH - 12, ry + rh + 12);
    } else if (spaceAbove >= estCardH + 16) {
      cardTop = Math.max(12, ry - estCardH - 12);
    } else {
      cardTop = Math.max(12, Math.min(vp.h - estCardH - 12, vp.h - estCardH - 18));
    }
    cardLeft = Math.max(
      12,
      Math.min(vp.w - cardW - 12, Math.round(rx + rw / 2 - cardW / 2))
    );
  }

  return (
    <div className="fixed inset-0 z-50 pointer-events-auto">
      <svg
        width={vp.w}
        height={vp.h}
        className="fixed inset-0 w-full h-full pointer-events-auto"
        onClick={onClose}
      >
        <defs>
          <mask id="sg-tour-mask">
            <rect width={vp.w} height={vp.h} fill="white" />
            {targetRect && (
              <rect
                x={rx}
                y={ry}
                width={rw}
                height={rh}
                rx={14}
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          width={vp.w}
          height={vp.h}
          fill="rgba(10, 5, 2, 0.78)"
          mask="url(#sg-tour-mask)"
        />
        {targetRect && (
          <rect
            x={rx}
            y={ry}
            width={rw}
            height={rh}
            rx={14}
            fill="none"
            stroke="#fbbf24"
            strokeWidth={3}
          />
        )}
      </svg>

      <div
        style={{ top: cardTop, left: cardLeft, width: cardW }}
        onClick={(e) => e.stopPropagation()}
        className="fixed z-50 rounded-2xl border-2 border-amber-400/80 bg-slate-950/95 p-4 shadow-2xl text-slate-100 space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full bg-amber-500/20 border border-amber-400/40 px-2.5 py-0.5 text-[11px] font-black text-amber-300">
            Bước {safeIdx + 1} / {steps.length}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-2 py-0.5 text-xs font-bold text-slate-300 cursor-pointer"
          >
            ✕ Đóng
          </button>
        </div>

        <h3 className="text-sm sm:text-base font-black text-amber-200">
          {step.title}
        </h3>
        <p className="text-xs leading-relaxed text-slate-200">{step.body}</p>
        {step.tip && (
          <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/50 px-2.5 py-1.5 text-[11px] text-emerald-200">
            💡 {step.tip}
          </div>
        )}

        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            disabled={safeIdx === 0}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            className="rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 px-3 py-1.5 text-xs font-bold text-slate-200 cursor-pointer"
          >
            ← Trước
          </button>
          <button
            type="button"
            onClick={() => {
              if (safeIdx < steps.length - 1) setStepIdx(safeIdx + 1);
              else onClose();
            }}
            className="rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 px-4 py-1.5 text-xs font-black text-slate-950 shadow-lg cursor-pointer"
          >
            {safeIdx < steps.length - 1 ? "Tiếp theo →" : "Hiểu rồi! Chơi ngay 🍣"}
          </button>
        </div>
      </div>
    </div>
  );
}

function ScoreBreakdownTable({
  summary,
  winnerSeatNos,
}: {
  summary: SushiRoundSummary;
  winnerSeatNos?: number[];
}) {
  const sortedRows = useMemo(
    () =>
      summary.rows
        .slice()
        .sort((a, b) =>
          summary.isFinal
            ? b.cumulativeTotal - a.cumulativeTotal || b.puddingCount - a.puddingCount
            : b.roundTotal - a.roundTotal
        ),
    [summary]
  );

  return (
    <div className="overflow-x-auto rounded-xl border border-amber-500/30 bg-slate-950/75">
      <table className="w-full text-left text-[11px] sm:text-xs">
        <thead className="bg-amber-950/70 text-amber-200 border-b border-amber-500/25">
          <tr>
            <th className="px-2.5 py-2 font-black">Thực khách</th>
            <th className="px-1.5 py-2 text-center" title="Maki">🍙</th>
            <th className="px-1.5 py-2 text-center" title="Tempura">🍤</th>
            <th className="px-1.5 py-2 text-center" title="Sashimi">🐟</th>
            <th className="px-1.5 py-2 text-center" title="Há Cảo">🥟</th>
            <th className="px-1.5 py-2 text-center" title="Nigiri + Wasabi">🍣</th>
            <th className="px-2 py-2 text-center font-black text-amber-300">Ván {summary.roundNo}</th>
            {summary.isFinal && (
              <th className="px-2 py-2 text-center font-black text-pink-300">🍮</th>
            )}
            <th className="px-2.5 py-2 text-right font-black text-emerald-300">Tổng</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800/80">
          {sortedRows.map((row) => {
            const isWin = winnerSeatNos?.includes(row.seatNo);
            return (
              <tr
                key={row.seatNo}
                className={isWin ? "bg-amber-500/15" : "hover:bg-slate-900/50"}
              >
                <td className="px-2.5 py-2 font-bold text-slate-100 whitespace-nowrap">
                  {isWin ? "👑 " : ""}
                  {row.displayName}
                  {!summary.isFinal && (
                    <span className="ml-1.5 text-[10px] text-pink-300 font-semibold">
                      (🍮{row.puddingCount})
                    </span>
                  )}
                </td>
                <td className="px-1.5 py-2 text-center font-mono text-slate-300">
                  +{row.makiPts}
                </td>
                <td className="px-1.5 py-2 text-center font-mono text-slate-300">
                  +{row.tempuraPts}
                </td>
                <td className="px-1.5 py-2 text-center font-mono text-slate-300">
                  +{row.sashimiPts}
                </td>
                <td className="px-1.5 py-2 text-center font-mono text-slate-300">
                  +{row.dumplingPts}
                </td>
                <td className="px-1.5 py-2 text-center font-mono text-slate-300">
                  +{row.nigiriPts}
                </td>
                <td className="px-2 py-2 text-center font-mono font-black text-amber-300">
                  +{row.roundTotal}
                </td>
                {summary.isFinal && (
                  <td
                    className={`px-2 py-2 text-center font-mono font-black ${
                      row.puddingDelta > 0
                        ? "text-emerald-300"
                        : row.puddingDelta < 0
                          ? "text-rose-400"
                          : "text-slate-400"
                    }`}
                  >
                    {row.puddingDelta > 0
                      ? `+${row.puddingDelta}`
                      : row.puddingDelta}
                    <span className="block text-[9px] font-normal text-pink-300/80">
                      ({row.puddingCount}🍮)
                    </span>
                  </td>
                )}
                <td className="px-2.5 py-2 text-right font-mono font-black text-emerald-300 text-sm">
                  {row.cumulativeTotal}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function SushiGoRoom({
  snapshot,
  normalizedCode,
  isLobby,
  busy,
  soundEnabled,
  sendRoomAction,
}: GameRoomModuleProps) {
  const view = (snapshot?.playerView as SushiPlayerView | null) ?? null;
  const cfg = (snapshot?.room.config as SushiConfig | undefined) ?? {
    pickSeconds: 30,
    summarySeconds: 20,
  };

  const [selectedCardIds, setSelectedCardIds] = useState<string[]>([]);
  const [chopsticksMode, setChopsticksMode] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const tourAnchorsRef = useRef<SushiTourAnchors>({
    opponents: null,
    conveyor: null,
    myMat: null,
    handDock: null,
  });

  // Reset local selection cleanly whenever turn, round, or hand changes
  const handSignature = view
    ? `${view.roundNo}:${view.turnNo}:${view.myHand.map((c) => c.id).join(",")}`
    : "";

  useEffect(() => {
    if (!view || view.phase !== "picking") {
      setSelectedCardIds([]);
      setChopsticksMode(false);
      return;
    }
    // Convenience: if only 1 card remains in hand, pre-select it for 1-click confirm!
    if (view.myHand.length === 1 && !view.myPendingPick) {
      setSelectedCardIds([view.myHand[0].id]);
      setChopsticksMode(false);
    } else {
      setSelectedCardIds([]);
      setChopsticksMode(false);
    }
  }, [handSignature, view?.phase, view?.myPendingPick]);

  const handleToggleCard = useCallback(
    (cardId: string) => {
      if (!view || view.phase !== "picking" || view.myPendingPick) return;
      setSelectedCardIds((prev) => {
        if (prev.includes(cardId)) {
          return prev.filter((id) => id !== cardId);
        }
        if (chopsticksMode && view.myCanUseChopsticks) {
          if (prev.length >= 2) {
            return [prev[1], cardId];
          }
          return [...prev, cardId];
        }
        return [cardId];
      });
    },
    [view, chopsticksMode]
  );

  const handleConfirmPick = async () => {
    if (!view || busy) return;
    const needed = chopsticksMode && view.myCanUseChopsticks ? 2 : 1;
    if (selectedCardIds.length !== needed) return;
    await sendRoomAction({
      type: "MATCH_COMMAND",
      command: {
        type: "PICK_CARDS",
        cardIds: selectedCardIds,
        useChopsticks: chopsticksMode && view.myCanUseChopsticks,
      },
    });
  };

  // ==================== LOBBY VIEW ====================
  if (isLobby || !view) {
    const seats = snapshot?.seats ?? [];
    const viewerSeat =
      snapshot?.viewerSeatNo !== null && snapshot?.viewerSeatNo !== undefined
        ? seats.find((s) => s.seatNo === snapshot.viewerSeatNo) ?? null
        : null;
    const isHost = Boolean(snapshot?.isHost);
    const hostActorId = snapshot?.room.hostActorId;
    const canStart = seats.length >= 2 && seats.length <= 5;
    const handPreview =
      seats.length <= 2 ? 10 : seats.length === 3 ? 9 : seats.length === 4 ? 8 : 7;

    return (
      <main className="relative flex-1 min-h-0 overflow-y-auto bg-gradient-to-b from-[#3c1a0d] via-[#261108] to-[#140804] p-3 sm:p-5">
        <div className="mx-auto max-w-4xl space-y-4">
          {/* Hero Header */}
          <div className="relative overflow-hidden rounded-3xl border border-amber-500/35 bg-gradient-to-r from-[#522211]/95 via-[#3d190c]/95 to-[#2b1007]/95 p-4 sm:p-6 shadow-2xl">
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <img
                src="/covers/sushi-go-cover.webp"
                alt="Sushi Go!"
                className="w-24 sm:w-28 aspect-[3/4] rounded-2xl object-cover border-2 border-amber-400/60 shadow-xl shrink-0"
              />
              <div className="flex-1 text-center sm:text-left space-y-1.5">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-0.5 text-[11px] font-black text-amber-300">
                  🍣 GAMEWRIGHT CHÍNH THỨC • 108 LÁ • PHÒNG {normalizedCode}
                </div>
                <h1 className="text-xl sm:text-2xl font-black text-amber-100">
                  Sushi Go! — Băng Chuyền Sushi
                </h1>
                <p className="text-xs text-amber-100/80 leading-relaxed">
                  Chọn bài &amp; chuyền bài đồng thời không phải chờ lượt! Gom{" "}
                  <strong>Tempura, Sashimi, Há Cảo, Maki, Wasabi ×3 Nigiri</strong>,
                  dùng <strong>Đũa Thần chọn liền 2 lá</strong> và tranh{" "}
                  <strong>Bánh Pudding</strong> cuối ván 3!
                </p>
                <div className="pt-1 flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <button
                    type="button"
                    onClick={() => setTourOpen(true)}
                    className="rounded-xl border border-sky-400/50 bg-sky-500/20 hover:bg-sky-500/30 px-3 py-1.5 text-xs font-black text-sky-200 transition cursor-pointer"
                  >
                    🎓 Hướng dẫn tương tác
                  </button>
                  <span className="rounded-xl border border-amber-500/30 bg-black/30 px-2.5 py-1 text-[11px] font-bold text-amber-200">
                    3 Ván • {handPreview} lá/ván ({seats.length} người)
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            {/* Seats Card */}
            <section
              data-tour="sg-lobby-seats"
              className="md:col-span-7 rounded-2xl border border-amber-500/30 bg-slate-950/70 p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-black text-amber-200">
                  🪑 Thực Khách Tại Bàn ({seats.length}/5)
                </h2>
                <div className="flex items-center gap-1.5">
                  {!viewerSeat && seats.length < 5 && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void sendRoomAction({ type: "JOIN" })}
                      className="rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 px-3 py-1.5 text-xs font-black text-slate-950 cursor-pointer"
                    >
                      + Ngồi vào bàn
                    </button>
                  )}
                  {isHost && seats.length < 5 && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void sendRoomAction({ type: "ADD_BOT" })}
                      className="rounded-xl border border-amber-400/50 bg-amber-500/20 hover:bg-amber-500/30 disabled:opacity-50 px-3 py-1.5 text-xs font-black text-amber-200 cursor-pointer"
                    >
                      + Thêm Bot AI
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                {seats.map((seat) => (
                  <div
                    key={seat.seatNo}
                    className="flex items-center justify-between rounded-xl border border-amber-500/20 bg-amber-950/35 px-3 py-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-500/25 border border-amber-400/40 text-xs font-black text-amber-200 shrink-0">
                        {seat.isBot ? "🤖" : seat.seatNo}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-100 truncate">
                          {seat.displayName}
                          {seat.actorId === hostActorId && (
                            <span className="ml-1.5 rounded bg-amber-500/25 px-1.5 py-0.5 text-[10px] font-black text-amber-300">
                              Chủ bàn
                            </span>
                          )}
                          {seat.seatNo === snapshot?.viewerSeatNo && (
                            <span className="ml-1.5 rounded bg-sky-500/25 px-1.5 py-0.5 text-[10px] font-black text-sky-300">
                              Bạn
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {isHost && seat.actorId !== hostActorId && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void sendRoomAction({
                              type: "REMOVE_SEAT",
                              targetSeatNo: seat.seatNo,
                            })
                          }
                          className="rounded-lg border border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/30 px-2 py-1 text-[11px] font-bold text-rose-300 cursor-pointer"
                        >
                          ✕
                        </button>
                      )}
                      {seat.seatNo === snapshot?.viewerSeatNo && seat.actorId !== hostActorId && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void sendRoomAction({ type: "LEAVE" })}
                          className="rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-2 py-1 text-[11px] font-bold text-slate-300 cursor-pointer"
                        >
                          Rời ghế
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Quick Config + Start */}
            <section className="md:col-span-5 space-y-3">
              <div
                data-tour="sg-lobby-config"
                className="rounded-2xl border border-amber-500/30 bg-slate-950/70 p-4 space-y-3"
              >
                <h2 className="text-sm font-black text-amber-200">
                  ⚙️ Thiết Lập Băng Chuyền
                </h2>
                <div className="space-y-2 text-xs">
                  <label className="flex items-center justify-between gap-2 text-slate-200">
                    <span>Thời gian chọn món</span>
                    <select
                      disabled={!isHost || busy}
                      value={cfg.pickSeconds}
                      onChange={(e) =>
                        void sendRoomAction({
                          type: "UPDATE_CONFIG",
                          config: {
                            ...cfg,
                            pickSeconds: Number(e.target.value),
                          },
                        })
                      }
                      className="rounded-lg border border-amber-500/40 bg-slate-900 px-2.5 py-1 font-bold text-amber-200"
                    >
                      <option value={15}>15 giây (Siêu nhanh)</option>
                      <option value={25}>25 giây (Nhanh)</option>
                      <option value={30}>30 giây (Chuẩn)</option>
                      <option value={45}>45 giây (Thoải mái)</option>
                      <option value={60}>60 giây (Thư giãn)</option>
                    </select>
                  </label>

                  <div className="rounded-xl border border-amber-500/20 bg-amber-950/30 p-2.5 text-[11px] text-amber-100/80 space-y-1">
                    <div>• <strong>108 lá chính thức</strong>: Tempura (14), Sashimi (14), Há Cảo (14), Maki (26), Nigiri (20), Pudding (10), Wasabi (6), Đũa (4).</div>
                    <div>• <strong>Luật 2 người</strong>: Không bị trừ -6đ Pudding ít nhất.</div>
                  </div>
                </div>
              </div>

              <div data-tour="sg-lobby-start">
                <button
                  type="button"
                  disabled={!isHost || !canStart || busy}
                  onClick={() => void sendRoomAction({ type: "START_MATCH" })}
                  className="w-full rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 disabled:opacity-45 px-5 py-3.5 text-sm font-black text-white shadow-xl shadow-orange-950/60 transition cursor-pointer"
                >
                  {!isHost
                    ? "Đang chờ Chủ bàn bắt đầu…"
                    : seats.length < 2
                      ? "Thêm ít nhất 1 người/Bot để bắt đầu"
                      : "🍣 BẮT ĐẦU BĂNG CHUYỀN"}
                </button>
              </div>
            </section>
          </div>
        </div>

        <SushiGoSpotlightTour
          open={tourOpen}
          steps={LOBBY_TOUR_STEPS}
          anchorsRef={tourAnchorsRef}
          onClose={() => setTourOpen(false)}
        />
      </main>
    );
  }

  // ==================== IN-MATCH VIEW ====================
  const neededCount = chopsticksMode && view.myCanUseChopsticks ? 2 : 1;
  const selectedNames = selectedCardIds
    .map((id) => view.myHand.find((c) => c.id === id))
    .filter(Boolean)
    .map((c) => SUSHI_CARD_META[c!.type].shortVi);

  const latestSummary =
    view.roundSummaries.length > 0
      ? view.roundSummaries[view.roundSummaries.length - 1]
      : null;

  const isHost = Boolean(snapshot?.isHost);

  return (
    <main className="relative flex-1 min-h-0 w-full overflow-hidden bg-[#180b06]">
      {/* Full Interactive 2D Kawaii Canvas */}
      <SushiGoCanvas
        view={view}
        selectedCardIds={selectedCardIds}
        chopsticksMode={chopsticksMode && view.myCanUseChopsticks}
        soundEnabled={soundEnabled}
        onToggleCard={handleToggleCard}
        tourAnchorsRef={tourAnchorsRef}
      />

      {/* Floating Pick Confirmation, Chopsticks & Guided Tour Action Bar */}
      {view.phase === "picking" && view.viewerSeatNo !== null && (
        <div
          data-tour="sg-action-bar"
          className="pointer-events-none absolute inset-x-2 bottom-[calc(32%+6px)] sm:bottom-[calc(30%+8px)] z-20 flex justify-center"
        >
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 rounded-2xl border border-amber-400/45 bg-slate-950/90 backdrop-blur-md px-2.5 py-1.5 shadow-2xl">
            <button
              type="button"
              onClick={() => setTourOpen(true)}
              className="rounded-xl border border-sky-400/45 bg-sky-500/15 hover:bg-sky-500/30 px-2.5 py-1.5 text-[11px] font-black text-sky-200 transition cursor-pointer"
              title="Mở hướng dẫn tương tác"
            >
              🎓 Hướng dẫn
            </button>
            {view.myPendingPick ? (
              <>
                <span className="text-[11px] sm:text-xs font-bold text-emerald-300 px-1">
                  🔒 Đã chọn xong! Đang chờ người chơi khác…
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void sendRoomAction({
                      type: "MATCH_COMMAND",
                      command: { type: "CANCEL_PICK" },
                    })
                  }
                  className="rounded-xl border border-slate-600 bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-[11px] font-bold text-slate-200 cursor-pointer"
                >
                  Đổi món
                </button>
              </>
            ) : (
              <>
                {view.myCanUseChopsticks && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setChopsticksMode((prev) => {
                        const nextMode = !prev;
                        if (!nextMode && selectedCardIds.length > 1) {
                          setSelectedCardIds([selectedCardIds[0]]);
                        }
                        return nextMode;
                      });
                    }}
                    className={`rounded-xl border px-2.5 py-1.5 text-[11px] sm:text-xs font-black transition cursor-pointer ${
                      chopsticksMode
                        ? "border-sky-300 bg-sky-500 text-slate-950 shadow-[0_0_14px_rgba(56,189,248,0.65)]"
                        : "border-sky-400/60 bg-sky-500/20 hover:bg-sky-500/35 text-sky-200"
                    }`}
                  >
                    🥢 {chopsticksMode ? "Đang dùng Đũa (2 lá)" : "Dùng Đũa Thần (×2)"}
                  </button>
                )}

                <button
                  type="button"
                  disabled={busy || selectedCardIds.length !== neededCount}
                  onClick={() => void handleConfirmPick()}
                  className="rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 disabled:opacity-40 disabled:cursor-not-allowed px-3.5 py-1.5 text-[11px] sm:text-xs font-black text-white shadow-lg transition cursor-pointer"
                >
                  {selectedCardIds.length === neededCount
                    ? chopsticksMode && view.myCanUseChopsticks
                      ? `🥢 SUSHI GO! (${selectedNames.join(" + ")})`
                      : `✓ Chọn món: ${selectedNames[0]}`
                    : chopsticksMode && view.myCanUseChopsticks
                      ? `Chọn thêm ${2 - selectedCardIds.length} lá nữa…`
                      : "Chạm 1 lá bài bên dưới để chọn"}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Round Summary Modal (Between Rounds 1->2 and 2->3) */}
      {!tourOpen && view.phase === "round_summary" && latestSummary && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3">
          <div className="w-full max-w-2xl rounded-3xl border-2 border-amber-400/60 bg-gradient-to-b from-[#3b190c] to-slate-950 p-4 sm:p-5 shadow-2xl space-y-4">
            <div className="text-center space-y-1">
              <div className="inline-flex rounded-full bg-amber-500/20 border border-amber-400/40 px-3 py-0.5 text-[11px] font-black text-amber-300">
                🍱 BẢNG ĐIỂM VÁN {latestSummary.roundNo} / 3
              </div>
              <h2 className="text-lg sm:text-xl font-black text-amber-100">
                {view.lastBannerVi}
              </h2>
              <p className="text-xs text-amber-200/75">
                Mọi lá Sushi (trừ Bánh Pudding 🍮) được dọn đi để chuẩn bị băng chuyền ván mới!
              </p>
            </div>

            <ScoreBreakdownTable summary={latestSummary} />

            <div className="flex justify-center">
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void sendRoomAction({
                    type: "MATCH_COMMAND",
                    command: { type: "START_NEXT_ROUND" },
                  })
                }
                className="rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 disabled:opacity-50 px-6 py-2.5 text-sm font-black text-white shadow-xl cursor-pointer"
              >
                🍣 Sang Ván {latestSummary.roundNo + 1}/3 Ngay!
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Match Over Modal (After Round 3 + Pudding Scoring) */}
      {!tourOpen && view.phase === "match_over" && latestSummary && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-3">
          <div className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-3xl border-2 border-amber-400/75 bg-gradient-to-b from-[#451a0c] to-slate-950 p-4 sm:p-6 shadow-2xl space-y-4">
            <div className="text-center space-y-1">
              <div className="text-3xl">🏆🍣🍮</div>
              <h2 className="text-xl sm:text-2xl font-black text-amber-200">
                {view.lastBannerVi}
              </h2>
              <p className="text-xs text-amber-100/80">
                Đã cộng điểm Bánh Pudding cuối trận ({view.seats.length === 2 ? "2 người: +6đ nhiều nhất, không trừ ít nhất" : "+6đ nhiều nhất • -6đ ít nhất"}).
              </p>
            </div>

            <ScoreBreakdownTable
              summary={latestSummary}
              winnerSeatNos={view.winnerSeatNos}
            />

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              {isHost && (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void sendRoomAction({ type: "REMATCH" })}
                    className="rounded-xl border border-amber-400/50 bg-slate-900 hover:bg-slate-800 px-4 py-2 text-xs font-black text-amber-200 cursor-pointer"
                  >
                    Về Sảnh Chờ
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void sendRoomAction({ type: "START_MATCH" })}
                    className="rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 px-5 py-2 text-xs font-black text-white shadow-lg cursor-pointer"
                  >
                    🍣 Chơi Đại Tiệc Mới
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Interactive Spotlight Guided Tour */}
      <SushiGoSpotlightTour
        open={tourOpen}
        steps={MATCH_TOUR_STEPS}
        anchorsRef={tourAnchorsRef}
        onClose={() => setTourOpen(false)}
      />
    </main>
  );
}

export function SushiGoConfigContent({
  snapshot,
  isLobby,
  busy,
  sendRoomAction,
}: GameConfigModalProps) {
  const cfg = (snapshot?.room.config as SushiConfig | undefined) ?? {
    pickSeconds: 30,
    summarySeconds: 20,
  };
  const isHost = Boolean(snapshot?.isHost);

  return (
    <div className="space-y-3 text-slate-200">
      <div className="rounded-xl border border-amber-500/30 bg-amber-950/25 p-3 space-y-2">
        <div className="font-bold text-amber-300">
          ⏱️ Thời gian chọn món mỗi lượt
        </div>
        <select
          disabled={!isHost || !isLobby || busy}
          value={cfg.pickSeconds}
          onChange={(e) =>
            void sendRoomAction({
              type: "UPDATE_CONFIG",
              config: { ...cfg, pickSeconds: Number(e.target.value) },
            })
          }
          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-white"
        >
          <option value={15}>15 giây</option>
          <option value={25}>25 giây</option>
          <option value={30}>30 giây (Chuẩn)</option>
          <option value={45}>45 giây</option>
          <option value={60}>60 giây</option>
        </select>
      </div>

      <div className="rounded-xl border border-slate-700/80 bg-slate-900/70 p-3 text-[11px] text-slate-300 space-y-1">
        <div className="font-bold text-slate-100">Bộ bài chính thức 108 lá</div>
        <div>• 2 người: 10 lá/ván • 3 người: 9 lá/ván • 4 người: 8 lá/ván • 5 người: 7 lá/ván.</div>
        <div>• Thi đấu 3 ván liên tiếp; Bánh Pudding giữ qua cả 3 ván và tính điểm cuối ván 3.</div>
      </div>
    </div>
  );
}

export function SushiGoRulesContent() {
  return (
    <div className="space-y-3 text-xs text-slate-200 leading-relaxed">
      <div className="rounded-xl border border-amber-500/30 bg-amber-950/25 p-3 space-y-1.5">
        <div className="font-black text-amber-300 text-sm">
          🍣 Cách Chơi Chọn &amp; Chuyền Đồng Thời (3 Ván)
        </div>
        <p>
          Mỗi ván, mọi người được chia cùng số lá bài (10/9/8/7 lá tùy 2–5 người).
          Tất cả <strong>chọn bí mật 1 lá bài cùng lúc</strong>, lật ngửa đặt lên bàn
          ăn của mình, rồi <strong>chuyền toàn bộ bài còn lại theo chiều kim đồng hồ</strong>{" "}
          cho người kế bên. Lặp lại cho đến khi hết bài trên tay để tính điểm ván!
        </p>
      </div>

      <div className="rounded-xl border border-slate-700/80 bg-slate-900/80 p-3 space-y-1.5">
        <div className="font-black text-sky-300 text-sm">📊 Bảng Tính Điểm Chính Thức</div>
        <ul className="space-y-1 list-disc pl-4">
          <li><strong>🍤 Tôm Tempura (14 lá):</strong> Cặp 2 lá = <strong>5 điểm</strong> (1 lá lẻ = 0đ).</li>
          <li><strong>🐟 Sashimi (14 lá):</strong> Bộ 3 lá = <strong>10 điểm</strong> (dưới 3 lá = 0đ).</li>
          <li><strong>🥟 Há Cảo Gyoza (14 lá):</strong> 1 / 2 / 3 / 4 / 5+ lá = <strong>1 / 3 / 6 / 10 / 15 điểm</strong>.</li>
          <li><strong>🍙 Cuộn Maki (26 lá — ×1/×2/×3):</strong> Nhiều cuộn nhất <strong>+6đ</strong>, nhì <strong>+3đ</strong>. Nếu hòa đồng hạng nhất: chia đều 6đ (làm tròn xuống) và <em>không</em> tính hạng nhì!</li>
          <li><strong>🍣 Nigiri (20 lá):</strong> Trứng = <strong>1đ</strong> • Cá Hồi = <strong>2đ</strong> • Mực = <strong>3đ</strong>.</li>
          <li><strong>🟢 Sốt Wasabi (6 lá):</strong> Nhân <strong>×3 điểm</strong> cho lá Nigiri kế tiếp của bạn (Trứng 3đ, Cá Hồi 6đ, Mực 9đ).</li>
          <li><strong>🥢 Đũa Thần (4 lá):</strong> Đặt trước trên bàn; ở lượt sau có thể bấm <em>Dùng Đũa Thần</em> để chọn liền <strong>2 lá</strong> (kể cả combo Wasabi + Nigiri!), rồi trả Đũa vào tay bài chuyền đi.</li>
          <li><strong>🍮 Bánh Pudding (10 lá):</strong> Không bỏ đi sau ván 1 &amp; 2! Cuối ván 3: nhiều nhất <strong>+6đ</strong>, ít nhất <strong>-6đ</strong> (riêng bàn 2 người không bị trừ -6đ). Nếu hòa tổng điểm cuối trận, ai nhiều Pudding hơn sẽ thắng!</li>
        </ul>
      </div>
    </div>
  );
}
