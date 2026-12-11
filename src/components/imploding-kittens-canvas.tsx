"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  drawRoundedRect,
  findHitRegionAtPoint,
  getCanvasFontFamilies,
  lerp,
  type HitRegion,
} from "@/canvas/engine";
import {
  drawIkBackground2D,
  drawIkCard2D,
  drawIkCatPlayer2D,
  drawIkLobbyBackground2D,
  getIkCardSpriteBgStyle,
} from "@/canvas/imploding-kittens-art";
import {
  computeIkTableSeatLayout,
  computeIkTurnOrder,
  getIkViewportMode,
} from "@/canvas/imploding-kittens-layout";
import {
  ImplodingKittensFxEngine,
  type IkTableAnchors,
} from "@/canvas/imploding-kittens-fx";
import {
  IK_CARD_META,
  IK_EXPANSION_META,
  type IkCard,
  type IkCardCategory,
  type IkCardType,
  type IkCommand,
  type IkPlayerView,
} from "@/cartridges/imploding-kittens";
import type { LobbySeatItem } from "@/components/werewolf-canvas";

const HOLD_INSPECT_DURATION_MS = 1000;
const DRAG_ACTIVATION_PX = 10;

const CATEGORY_SORT_RANK: Record<IkCardCategory, number> = {
  defense: 0,
  passive: 1,
  bomb: 2,
  action: 3,
  wildcard_cat: 4,
  cat: 5,
};

const PRIORITY_TYPE_RANK: Partial<Record<IkCardType, number>> = {
  godcat: 0,
  defuse: 1,
  zombie_kitten: 2,
  super_nope: 3,
  nope: 4,
  streaking_kitten: 5,
  exploding_kitten: 6,
  purrfect_boost: 10,
  last_resort: 11,
  targeted_attack: 12,
  attack: 13,
  attack_of_the_dead: 14,
  super_skip: 15,
  skip: 16,
  reverse: 17,
};

interface ActiveDragState {
  pointerId: number;
  cardId: string;
  startX: number;
  startY: number;
  currX: number;
  currY: number;
  prevX: number;
  grabOffsetX: number;
  grabOffsetY: number;
  dragging: boolean;
  lastSwapMs: number;
}

interface HandSlotMetric {
  cardId: string;
  cx: number;
  cy: number;
  row: number;
}

const CATEGORY_LABEL_VI: Record<IkCardCategory, string> = {
  bomb: "Bom Nguy Hiểm",
  defense: "Phòng Thủ / Phản Đòn",
  action: "Lá Hành Động",
  cat: "Lá Mèo (Ghép Combo)",
  wildcard_cat: "Lá Mèo Wildcard",
  passive: "Nội Tại (Giữ Trên Tay)",
};

interface ActiveHoldState {
  pointerId: number;
  card: IkCard | null;
  hitData: Record<string, any>;
  startX: number;
  startY: number;
  startMs: number;
  triggered: boolean;
  timerId: number | null;
}

interface HandCardSpring {
  x: number;
  y: number;
  scale: number;
  rot: number;
}

function playIkBombSfx(
  kind: "explode" | "defuse" | "implode" | "black_hole"
) {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    if (kind === "explode") {
      // Deep sub-bass detonation + filtered noise crackle
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(28, now + 0.55);
      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.68);

      const bufSize = Math.floor(ctx.sampleRate * 0.6);
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufSize, 1.4);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(950, now);
      filter.frequency.exponentialRampToValueAtTime(140, now + 0.55);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.35, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(now);
    } else if (kind === "defuse") {
      // Brief bomb alarm chirp -> triumphant Defuse relief triad
      const warn = ctx.createOscillator();
      const wGain = ctx.createGain();
      warn.type = "triangle";
      warn.frequency.setValueAtTime(420, now);
      warn.frequency.linearRampToValueAtTime(640, now + 0.16);
      wGain.gain.setValueAtTime(0.16, now);
      wGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      warn.connect(wGain);
      wGain.connect(ctx.destination);
      warn.start(now);
      warn.stop(now + 0.24);

      const notes = [523.25, 659.25, 783.99];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        const t = now + 0.34 + idx * 0.085;
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.16, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.34);
      });
    } else {
      // Cosmic gravity vortex drop for Imploding Kitten / Black Hole
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(kind === "implode" ? 360 : 280, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.72);
      g.gain.setValueAtTime(0.26, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.76);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.78);
    }

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 1200);
  } catch {
    // Ignore autoplay restrictions
  }
}

export interface IkTourRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface IkTourAnchors {
  width: number;
  height: number;
  opponents: IkTourRect;
  drawPile: IkTourRect;
  discardPile: IkTourRect;
  handDock: IkTourRect;
  actionBarZone: IkTourRect;
}

export interface ImplodingKittensCanvasProps {
  mode: "lobby" | "match";
  lobbySeats: LobbySeatItem[];
  viewerSeatNo: number | null;
  playerView: IkPlayerView | null;
  selectedCardIds: string[];
  selectedTargetSeatNo: number | null;
  soundEnabled?: boolean;
  tourAnchorsRef?: React.MutableRefObject<IkTourAnchors | null>;
  onToggleCard: (cardId: string) => void;
  onSelectTargetSeat: (seatNo: number) => void;
  onDispatchCommand: (cmd: IkCommand) => void;
}

export function ImplodingKittensCanvas({
  mode,
  lobbySeats,
  viewerSeatNo,
  playerView,
  selectedCardIds,
  selectedTargetSeatNo,
  soundEnabled = true,
  tourAnchorsRef,
  onToggleCard,
  onSelectTargetSeat,
  onDispatchCommand,
}: ImplodingKittensCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitRegionsRef = useRef<HitRegion[]>([]);
  const hoveredIdRef = useRef<string | null>(null);
  const fxRef = useRef<ImplodingKittensFxEngine>(
    new ImplodingKittensFxEngine()
  );
  const handSpringsRef = useRef<Map<string, HandCardSpring>>(new Map());
  const handOrderRef = useRef<string[]>([]);
  const handSlotsRef = useRef<HandSlotMetric[]>([]);
  const dragStateRef = useRef<ActiveDragState | null>(null);
  const anchorsRef = useRef<IkTableAnchors | null>(null);
  const lastCssLayoutRef = useRef<{ dockH: number; oppBottom: number }>({
    dockH: -1,
    oppBottom: -1,
  });
  const lastAnimIdRef = useRef<number>(0);
  const lastConfettiMsRef = useRef<number>(0);
  const holdStateRef = useRef<ActiveHoldState | null>(null);
  const [inspectedCard, setInspectedCard] = useState<IkCard | null>(null);
  const [stealNotice, setStealNotice] = useState<{
    id: number;
    role: "victim" | "thief";
    fromTower: boolean;
    otherName: string;
    card: IkCard | null;
  } | null>(null);
  const [comboNotice, setComboNotice] = useState<{
    id: number;
    comboKind: "COMBO_2" | "COMBO_3" | "COMBO_5" | "BOOST";
    actorName: string;
    targetName: string | null;
    wantedCardType?: IkCardType;
    cards: IkCard[];
  } | null>(null);
  const [bombNotice, setBombNotice] = useState<{
    id: number;
    kind: "EXPLODE" | "DEFUSE" | "IMPLODE_DEATH" | "IMPLODING_FACEUP" | "BLACK_HOLE";
    actorName: string;
    isSelf?: boolean;
    primaryCard: IkCard;
    secondaryCard?: IkCard;
    detailVi: string;
  } | null>(null);

  const clearHoldTimer = () => {
    const h = holdStateRef.current;
    if (h?.timerId !== null && h?.timerId !== undefined) {
      window.clearTimeout(h.timerId);
    }
    holdStateRef.current = null;
  };

  const syncHandOrder = (rawHand: IkCard[], isBlind: boolean): IkCard[] => {
    if (isBlind || rawHand.length <= 1) {
      handOrderRef.current = rawHand.map((c) => c.id);
      return rawHand;
    }
    const byId = new Map(rawHand.map((c) => [c.id, c]));
    const nextOrder = handOrderRef.current.filter((id) => byId.has(id));
    const seen = new Set(nextOrder);
    for (const c of rawHand) {
      if (!seen.has(c.id)) {
        nextOrder.push(c.id);
        seen.add(c.id);
      }
    }
    handOrderRef.current = nextOrder;
    return nextOrder.map((id) => byId.get(id)!);
  };

  const sortHandByType = () => {
    const pv = stateRef.current.playerView;
    if (!pv || pv.myIsBlind || pv.myHand.length <= 1) return;
    const sorted = [...pv.myHand].sort((a, b) => {
      const ma = IK_CARD_META[a.type];
      const mb = IK_CARD_META[b.type];
      const catDiff =
        CATEGORY_SORT_RANK[ma.category] - CATEGORY_SORT_RANK[mb.category];
      if (catDiff !== 0) return catDiff;
      const pa = PRIORITY_TYPE_RANK[a.type] ?? 50;
      const pb = PRIORITY_TYPE_RANK[b.type] ?? 50;
      if (pa !== pb) return pa - pb;
      if (a.type !== b.type) return a.type.localeCompare(b.type);
      return a.id.localeCompare(b.id);
    });
    handOrderRef.current = sorted.map((c) => c.id);
  };

  useEffect(() => {
    return () => {
      clearHoldTimer();
    };
  }, []);

  useEffect(() => {
    if (!stealNotice) return;
    const tid = window.setTimeout(() => {
      setStealNotice((cur) => (cur?.id === stealNotice.id ? null : cur));
    }, 4800);
    return () => window.clearTimeout(tid);
  }, [stealNotice]);

  useEffect(() => {
    if (!comboNotice) return;
    const tid = window.setTimeout(() => {
      setComboNotice((cur) => (cur?.id === comboNotice.id ? null : cur));
    }, 3800);
    return () => window.clearTimeout(tid);
  }, [comboNotice]);

  useEffect(() => {
    if (!bombNotice) return;
    const isLethal =
      bombNotice.kind === "EXPLODE" || bombNotice.kind === "IMPLODE_DEATH";
    const tid = window.setTimeout(
      () => {
        setBombNotice((cur) => (cur?.id === bombNotice.id ? null : cur));
      },
      isLethal ? 4600 : 4200
    );
    return () => window.clearTimeout(tid);
  }, [bombNotice]);

  useEffect(() => {
    if (!inspectedCard) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setInspectedCard(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [inspectedCard]);

  const stateRef = useRef({
    mode,
    lobbySeats,
    viewerSeatNo,
    playerView,
    selectedCardIds,
    selectedTargetSeatNo,
    onToggleCard,
    onSelectTargetSeat,
    onDispatchCommand,
  });

  useEffect(() => {
    stateRef.current = {
      mode,
      lobbySeats,
      viewerSeatNo,
      playerView,
      selectedCardIds,
      selectedTargetSeatNo,
      onToggleCard,
      onSelectTargetSeat,
      onDispatchCommand,
    };

    const anim = playerView?.lastAnim;
    if (
      mode === "match" &&
      anim &&
      anim.id !== lastAnimIdRef.current &&
      playerView
    ) {
      lastAnimIdRef.current = anim.id;
      const now = performance.now();
      const anchors = anchorsRef.current ?? {
        width: 900,
        height: 600,
        drawPile: { x: 250, y: 190, w: 100, h: 144 },
        discardPile: { x: 550, y: 190, w: 100, h: 144 },
        center: { x: 450, y: 260 },
        seatPositions: new Map<number, { x: number; y: number }>(),
      };
      fxRef.current.triggerFromGameEvent(
        anim,
        anchors,
        now,
        playerView.direction,
        viewerSeatNo
      );

      const actorNameForAnim =
        playerView.seats.find((s) => s.seatNo === anim.actorSeatNo)
          ?.displayName ?? "Người chơi";

      if (anim.kind === "EXPLODE_DEATH") {
        if (soundEnabled) playIkBombSfx("explode");
        if (anim.card) {
          setBombNotice({
            id: anim.id,
            kind: "EXPLODE",
            actorName: actorNameForAnim,
            isSelf: anim.actorSeatNo === viewerSeatNo,
            primaryCard: anim.card,
            detailVi:
              anim.messageVi ??
              `${actorNameForAnim} bốc phải Mèo Nổ và không còn Tháo Ngòi!`,
          });
        }
      } else if (anim.kind === "IMPLODE_DEATH") {
        if (soundEnabled) playIkBombSfx("implode");
        if (anim.card) {
          setBombNotice({
            id: anim.id,
            kind: "IMPLODE_DEATH",
            actorName: actorNameForAnim,
            isSelf: anim.actorSeatNo === viewerSeatNo,
            primaryCard: anim.card,
            detailVi:
              anim.messageVi ??
              `${actorNameForAnim} bốc phải Mèo Hố Đen Lật Ngửa và bị loại ngay lập tức!`,
          });
        }
      } else if (anim.kind === "BLACK_HOLE") {
        if (soundEnabled) playIkBombSfx("black_hole");
        if (anim.card) {
          setBombNotice({
            id: anim.id,
            kind: "BLACK_HOLE",
            actorName: actorNameForAnim,
            primaryCard: anim.card,
            detailVi:
              anim.messageVi ??
              `${actorNameForAnim} bốc phải Black Hole Lật Ngửa — toàn bộ bài trên tay bị hút vào Bộ bài!`,
          });
        }
      } else if (anim.kind === "IMPLODING_FACEUP") {
        if (soundEnabled) playIkBombSfx("black_hole");
        if (anim.card) {
          setBombNotice({
            id: anim.id,
            kind: "IMPLODING_FACEUP",
            actorName: actorNameForAnim,
            primaryCard: anim.card,
            detailVi:
              anim.messageVi ??
              `${actorNameForAnim} bốc phải ${IK_CARD_META[anim.card.type].shortVi} lần đầu — đang cài lại ở trạng thái Lật Ngửa!`,
          });
        }
      } else if (anim.kind === "DEFUSE" && anim.bombCard) {
        if (soundEnabled) playIkBombSfx("defuse");
        setBombNotice({
          id: anim.id,
          kind: "DEFUSE",
          actorName: actorNameForAnim,
          primaryCard: anim.bombCard,
          secondaryCard: anim.card,
          detailVi:
            anim.messageVi ??
            `${actorNameForAnim} bốc phải Mèo Nổ nhưng kịp thời Tháo Ngòi!`,
        });
      }

      if (
        anim.kind === "PLAY_CARD" &&
        anim.comboKind &&
        anim.cards &&
        anim.cards.length >= 2
      ) {
        const actorName =
          playerView.seats.find((s) => s.seatNo === anim.actorSeatNo)
            ?.displayName ?? "Người chơi";
        const targetName =
          anim.targetSeatNo !== undefined
            ? playerView.seats.find((s) => s.seatNo === anim.targetSeatNo)
                ?.displayName ?? null
            : null;
        setComboNotice({
          id: anim.id,
          comboKind: anim.comboKind,
          actorName,
          targetName,
          wantedCardType: anim.wantedCardType,
          cards: anim.cards,
        });
      }

      if (anim.kind === "COMBO_STEAL" && viewerSeatNo !== null) {
        if (anim.targetSeatNo === viewerSeatNo) {
          const thiefName =
            playerView.seats.find((s) => s.seatNo === anim.actorSeatNo)
              ?.displayName ?? "Đối thủ";
          setStealNotice({
            id: anim.id,
            role: "victim",
            fromTower: Boolean(anim.fromTower),
            otherName: thiefName,
            card: anim.card ?? null,
          });
        } else if (anim.actorSeatNo === viewerSeatNo && anim.card) {
          const victimName =
            playerView.seats.find((s) => s.seatNo === anim.targetSeatNo)
              ?.displayName ?? "Đối thủ";
          setStealNotice({
            id: anim.id,
            role: "thief",
            fromTower: Boolean(anim.fromTower),
            otherName: victimName,
            card: anim.card,
          });
        }
      }
    }
  }, [
    mode,
    lobbySeats,
    viewerSeatNo,
    playerView,
    selectedCardIds,
    selectedTargetSeatNo,
    onToggleCard,
    onSelectTargetSeat,
    onDispatchCommand,
  ]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextW = Math.max(320, Math.floor(rect.width * dpr));
      const nextH = Math.max(240, Math.floor(rect.height * dpr));
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
    };

    resize();
    const observer = new ResizeObserver(resize);
    if (canvas.parentElement) observer.observe(canvas.parentElement);
    window.addEventListener("resize", resize);
    window.addEventListener("orientationchange", resize);
    window.visualViewport?.addEventListener("resize", resize);
    document.addEventListener("fullscreenchange", resize);
    document.addEventListener("webkitfullscreenchange", resize);

    const renderFrame = (now: number) => {
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      // Luôn tự đồng bộ kích thước Canvas theo khung cha mỗi frame (tránh lệch kích thước khi bật/tắt Fullscreen)
      resize();

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = canvas.width / dpr;
      const height = canvas.height / dpr;
      const fonts = getCanvasFontFamilies();
      const fx = fxRef.current;

      const {
        mode: curMode,
        lobbySeats: curLobbySeats,
        viewerSeatNo: curViewer,
        playerView: pv,
        selectedCardIds: curSelectedCards,
        selectedTargetSeatNo: curTargetSeatNo,
      } = stateRef.current;

      ctx.save();
      ctx.scale(dpr, dpr);

      const shakeOff = fx.getShakeOffset(now);
      if (shakeOff.dx !== 0 || shakeOff.dy !== 0) {
        ctx.translate(shakeOff.dx, shakeOff.dy);
      }

      const newHitRegions: HitRegion[] = [];
      const viewportMode = getIkViewportMode(width, height);
      const isShort = viewportMode === "landscape" || height <= 500;
      const isPortrait = viewportMode === "portrait";
      const isCompactW = width < 640;

      const syncCssLayoutVars = (dockFromBottomPx: number, oppBottomPx: number) => {
        const roundedDock = Math.round(dockFromBottomPx);
        const roundedOpp = Math.round(oppBottomPx);
        if (
          lastCssLayoutRef.current.dockH === roundedDock &&
          lastCssLayoutRef.current.oppBottom === roundedOpp
        ) {
          return;
        }
        lastCssLayoutRef.current = {
          dockH: roundedDock,
          oppBottom: roundedOpp,
        };
        const roomWrap = canvas.parentElement?.parentElement;
        if (roomWrap) {
          roomWrap.style.setProperty("--ik-dock-h", `${roundedDock}px`);
          roomWrap.style.setProperty("--ik-opp-bottom", `${roundedOpp}px`);
        }
      };

      if (curMode === "lobby" || !pv) {
        fx.activeFavorPaw = null;
        drawIkLobbyBackground2D(ctx, width, height, now);

        // Bold 2D comic header title floating cleanly above the screaming black cat artwork
        ctx.save();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const titleSize = isShort
          ? Math.min(20, Math.round(height * 0.062))
          : isPortrait
            ? Math.min(28, Math.max(19, Math.round(width * 0.068)))
            : Math.min(34, Math.max(22, Math.round(width * 0.036)));
        const titleY = isShort
          ? Math.max(16, height * 0.065)
          : Math.min(44, Math.max(24, height * 0.065));
        ctx.font = `900 ${titleSize}px ${fonts.sans}`;
        ctx.lineJoin = "round";
        ctx.lineWidth = Math.max(4, titleSize * 0.2);
        ctx.strokeStyle = "rgba(15, 5, 10, 0.92)";
        ctx.strokeText("IMPLODING KITTENS", width * 0.5, titleY, width - 24);
        ctx.fillStyle = "#fde047";
        ctx.fillText("IMPLODING KITTENS", width * 0.5, titleY, width - 24);

        if (!isShort) {
          const subY = titleY + titleSize * 0.85;
          ctx.font = `700 ${isPortrait ? 10.5 : 12}px ${fonts.sans}`;
          ctx.lineWidth = 3.2;
          ctx.strokeStyle = "rgba(15, 5, 10, 0.88)";
          const subText = isPortrait
            ? "Mèo Nổ • 6 Bản Mở Rộng Tùy Chọn"
            : "Mèo Nổ • Trọn Bộ 6 Bản Mở Rộng (Imploding • Streaking • Barking • Zombie • Good vs. Evil • Pokepri)";
          ctx.strokeText(subText, width * 0.5, subY, width - 24);
          ctx.fillStyle = "#f8fafc";
          ctx.fillText(subText, width * 0.5, subY, width - 24);
        }
        ctx.restore();
      } else {
        // Compute exact arena vertical center from cached layout so the playmat stadium & compass align with the piles!
        const estOppBottom =
          lastCssLayoutRef.current.oppBottom > 0
            ? lastCssLayoutRef.current.oppBottom
            : isShort
              ? 56
              : isPortrait
                ? 76
                : 124;
        const estDockH =
          lastCssLayoutRef.current.dockH > 0
            ? lastCssLayoutRef.current.dockH
            : isShort
              ? 112
              : 196;
        const estArenaCy = (estOppBottom + (height - estDockH)) * 0.5;
        drawIkBackground2D(
          ctx,
          width,
          height,
          now,
          pv?.direction ?? 1,
          Boolean(pv?.faceUpImplodingInDeck),
          estArenaCy
        );
        // --- ACTIVE MATCH TABLETOP ---
        const turnOrder = computeIkTurnOrder(
          pv.seats,
          pv.activeSeatNo,
          pv.direction,
          curViewer ?? pv.seats[0].seatNo
        );
        const mySeat = turnOrder.viewerSeat;
        const opponentsClockwise = turnOrder.opponentsClockwise;
        const nextAliveSeatNo = turnOrder.nextAliveSeatNo;
        const turnRankBySeatNo = turnOrder.turnRankBySeatNo;
        const nextAliveSeat =
          nextAliveSeatNo !== null
            ? pv.seats.find((s) => s.seatNo === nextAliveSeatNo) ?? null
            : null;
        const isMyTurn =
          pv.activeSeatNo === curViewer && pv.step === "TurnPlayStep";
        const isNextMe = nextAliveSeatNo === mySeat.seatNo && mySeat.alive;

        // 1. COMPUTE BOTTOM HAND DOCK FIRST SO TOP & SIDE FLANKS FIT PERFECTLY
        const handCards = syncHandOrder(pv.myHand, pv.myIsBlind);
        const useTwoHandRows = isPortrait && handCards.length >= 7;
        const dockMarginBottom = isShort ? 4 : 6;
        const dockH = isShort
          ? Math.max(96, Math.min(130, Math.round(height * 0.34)))
          : isPortrait
            ? useTwoHandRows
              ? Math.max(182, Math.min(248, Math.round(height * 0.33)))
              : Math.max(138, Math.min(182, Math.round(height * 0.24)))
            : Math.max(176, Math.min(220, Math.round(height * 0.28)));
        const dockY = height - dockH - dockMarginBottom;

        // 2. CLOCKWISE TURN-ORDER SEAT LAYOUT & PERIMETER TURN ARROWS
        const tableLayout = computeIkTableSeatLayout(
          opponentsClockwise,
          width,
          height,
          dockY,
          dockH,
          viewportMode
        );
        const oppBottom = tableLayout.topOppBottom;
        syncCssLayoutVars(height - dockY, oppBottom);

        const seatPositions = new Map<number, { x: number; y: number }>();
        const slotBySeatNo = new Map(
          tableLayout.slots.map((slot) => [slot.seatNo, slot])
        );
        for (const slot of tableLayout.slots) {
          seatPositions.set(slot.seatNo, { x: slot.anchorX, y: slot.anchorY });
        }
        seatPositions.set(mySeat.seatNo, {
          x: width * 0.5,
          y: dockY + dockH * 0.48,
        });

        const actionBarReserve = isMyTurn ? (isShort ? 40 : 48) : isShort ? 12 : 16;
        const arenaTop = oppBottom;
        const arenaBottom = Math.max(arenaTop + 84, dockY - actionBarReserve);
        const arenaAvailH = arenaBottom - arenaTop;
        const arenaAvailW = Math.max(
          220,
          tableLayout.arenaRight - tableLayout.arenaLeft
        );
        const arenaCenterX =
          (tableLayout.arenaLeft + tableLayout.arenaRight) * 0.5;

        // 3. RENDER EACH OPPONENT SEAT AS A SITTING CAT PLAYING CARDS IN TURN ORDER
        opponentsClockwise.forEach((opp) => {
          const slot = slotBySeatNo.get(opp.seatNo);
          if (!slot) return;

          const ox = slot.x;
          const oyBase = slot.y;
          const oppW = slot.w;
          const oppH = slot.h;
          const isTarget = curTargetSeatNo === opp.seatNo;
          const isActing = pv.activeSeatNo === opp.seatNo;
          const isNext = nextAliveSeatNo === opp.seatNo && opp.alive;
          const turnRank = turnRankBySeatNo.get(opp.seatNo);
          const regId = `opp-seat-${opp.seatNo}`;
          const isHovered = hoveredIdRef.current === regId;
          const hoverOffset = opp.alive && isHovered ? -2 : 0;
          const oy = oyBase + hoverOffset;

          if (opp.alive) {
            newHitRegions.push({
              id: regId,
              shape: "rect",
              x: ox,
              y: oyBase,
              width: oppW,
              height: oppH,
              cursor: "pointer",
              data: { type: "select_target", seatNo: opp.seatNo },
            });
          }

          const cardRadius = oppH < 64 ? 10 : 12;

          // Animated breathing spotlight halo on targeted, active, or NEXT opponent
          if (opp.alive && (isTarget || isActing || isNext)) {
            const pulse = 0.5 + 0.5 * Math.sin(now / (isNext ? 320 : 250));
            ctx.save();
            ctx.shadowColor = isTarget
              ? "#f43f5e"
              : isActing
                ? "#facc15"
                : "#38bdf8";
            ctx.shadowBlur = (isNext ? 7 : 9) + pulse * (isNext ? 9 : 12);
            drawRoundedRect(ctx, ox, oy, oppW, oppH, cardRadius);
            ctx.strokeStyle = isTarget
              ? "rgba(244, 63, 94, 0.9)"
              : isActing
                ? "rgba(250, 204, 21, 0.9)"
                : `rgba(56, 189, 248, ${0.55 + pulse * 0.35})`;
            ctx.lineWidth = isNext && !isTarget ? 2.1 : 2.5;
            ctx.stroke();
            ctx.restore();
          }

          drawRoundedRect(ctx, ox, oy, oppW, oppH, cardRadius);
          ctx.fillStyle = !opp.alive
            ? "rgba(15, 23, 42, 0.56)"
            : isActing
              ? "rgba(69, 26, 3, 0.9)"
              : isNext
                ? "rgba(8, 47, 73, 0.88)"
                : "rgba(15, 23, 42, 0.88)";
          ctx.fill();
          ctx.strokeStyle = isTarget
            ? "#f43f5e"
            : isActing
              ? "#facc15"
              : isNext
                ? "#38bdf8"
                : isHovered && opp.alive
                  ? "rgba(226, 232, 240, 0.65)"
                  : "rgba(148, 163, 184, 0.34)";
          ctx.lineWidth = isTarget || isActing || isNext ? 2.2 : 1.2;
          ctx.stroke();

          const compactOpp = slot.compact;
          const padIn = compactOpp ? 5 : 7;
          const topBarY = oy + (compactOpp ? 10 : 12);

          // Top-left Turn-Order Rank Badge (#1 = Acting, #2 = Next, #3+...)
          const rankW = compactOpp ? 19 : 22;
          const rankH = compactOpp ? 13 : 15;
          drawRoundedRect(
            ctx,
            ox + padIn,
            topBarY - rankH * 0.5,
            rankW,
            rankH,
            5
          );
          ctx.fillStyle = !opp.alive
            ? "rgba(51, 65, 85, 0.75)"
            : isActing
              ? "#facc15"
              : isNext
                ? "#38bdf8"
                : "rgba(30, 41, 59, 0.95)";
          ctx.fill();
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle =
            opp.alive && (isActing || isNext) ? "#090d16" : "#cbd5e1";
          ctx.font = `900 ${compactOpp ? 8.5 : 9.5}px ${fonts.mono}`;
          ctx.fillText(
            opp.alive && turnRank !== undefined ? `#${turnRank}` : "✕",
            ox + padIn + rankW * 0.5,
            topBarY + 0.5
          );

          // Top-right Status Pill (ĐANG ĐI / KẾ TIẾP / N LÁ / ĐÃ NỔ)
          const statusLabel = !opp.alive
            ? opp.eliminatedBy === "imploding"
              ? "SẬP HỐ"
              : opp.eliminatedBy === "devilcat"
                ? "MÈO QUỶ"
                : "ĐÃ NỔ"
            : isActing
              ? compactOpp
                ? `ĐI (${pv.turnsRemaining})`
                : `ĐANG ĐI • ${pv.turnsRemaining}`
              : isNext
                ? "KẾ TIẾP"
                : `${opp.handCount} LÁ`;

          const statusRightMaxW = Math.max(28, oppW - padIn * 2 - rankW - 4);
          ctx.textAlign = "right";
          ctx.textBaseline = "middle";
          ctx.fillStyle = !opp.alive
            ? "#f87171"
            : isActing
              ? "#fde047"
              : isNext
                ? "#7dd3fc"
                : "#93c5fd";
          ctx.font = `900 ${compactOpp ? 8.5 : 9.5}px ${fonts.mono}`;
          ctx.fillText(
            statusLabel,
            ox + oppW - padIn,
            topBarY + 0.5,
            statusRightMaxW
          );

          // Center Sitting Cat Playing Cards Illustration
          const footerH = compactOpp ? 15 : 19;
          const catTop = oy + (compactOpp ? 18 : 22);
          const catBot = oy + oppH - footerH - 1;
          const catAvailH = Math.max(18, catBot - catTop);
          const catCenterX = ox + oppW * 0.5;
          const catCenterY = catTop + catAvailH * 0.52;
          const catScale = Math.max(
            0.52,
            Math.min(1.28, catAvailH / 38, (oppW - 10) / 44)
          );

          drawIkCatPlayer2D(ctx, catCenterX, catCenterY, catScale, {
            seatNo: opp.seatNo,
            avatarSeed: opp.avatarSeed,
            handCount: opp.handCount,
            markedColors: opp.markedCards.map(
              (mc) => IK_CARD_META[mc.type].colorHex
            ),
            alive: opp.alive,
            eliminatedBy: opp.eliminatedBy,
            isActing,
            isNext,
            isTarget,
            isBlind: opp.isBlind,
            hasGodcat: opp.hasGodcat,
            hasTower:
              pv.towerHolderSeatNo === opp.seatNo && pv.towerStashCount > 0,
            barkingFaceUp: opp.barkingPlayedFaceUp,
            now,
          });

          // Subtle status flags chip if blind/godcat/tower/illTakeThat/marked
          const badges: string[] = [];
          if (opp.hasGodcat) badges.push("Thần");
          if (pv.towerHolderSeatNo === opp.seatNo && pv.towerStashCount > 0) {
            badges.push(`Tháp(${pv.towerStashCount})`);
          }
          if (opp.isBlind) badges.push("Mù");
          if (opp.barkingPlayedFaceUp) badges.push("Sủa");
          if (opp.illTakeThatFromSeatNo !== null) badges.push("Cướp");
          if (badges.length > 0 && oppH >= 64) {
            const badgeText = badges.join("•");
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            ctx.fillStyle = "#fda4af";
            ctx.font = `800 8px ${fonts.sans}`;
            ctx.fillText(
              badgeText,
              ox + padIn,
              oy + (compactOpp ? 22 : 25),
              oppW - padIn * 2
            );
          }

          // Bottom Nameplate Footer Strip inside seat
          const footerY = oy + oppH - footerH;
          drawRoundedRect(
            ctx,
            ox + 1.5,
            footerY,
            oppW - 3,
            footerH - 1.5,
            Math.max(4, cardRadius - 2)
          );
          ctx.fillStyle = isTarget
            ? "rgba(136, 19, 55, 0.85)"
            : isNext
              ? "rgba(12, 74, 110, 0.85)"
              : "rgba(9, 13, 22, 0.84)";
          ctx.fill();

          const showRightHandInFooter =
            opp.alive && (isActing || isNext) && oppW >= 82;
          const footerRightW = showRightHandInFooter
            ? compactOpp
              ? 28
              : 34
            : 0;
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillStyle = opp.alive ? "#f8fafc" : "#64748b";
          ctx.font = `800 ${compactOpp ? 9.5 : 11}px ${fonts.sans}`;
          ctx.fillText(
            `${isTarget ? "▸ " : ""}${opp.displayName}`,
            ox + padIn,
            footerY + footerH * 0.48,
            Math.max(24, oppW - padIn * 2 - footerRightW)
          );

          if (showRightHandInFooter) {
            ctx.textAlign = "right";
            ctx.fillStyle = "#cbd5e1";
            ctx.font = `800 ${compactOpp ? 8.5 : 9.5}px ${fonts.mono}`;
            ctx.fillText(
              `${opp.handCount} lá`,
              ox + oppW - padIn,
              footerY + footerH * 0.48,
              footerRightW
            );
          }
        });

        // 4. CENTER ARENA — Separate clean layout for Portrait/Narrow vs Landscape/Desktop!

        let pileW = 92;
        let pileH = 132;
        let drawX = 0;
        let drawY = 0;
        let discardX = 0;
        let discardY = 0;
        let arenaCenterY = arenaTop + arenaAvailH * 0.5;
        let orbitRadius = 56;

        const actSeat = pv.seats.find((s) => s.seatNo === pv.activeSeatNo);
        const hasSecondaryStatus =
          Boolean(pv.faceUpImplodingInDeck) ||
          Boolean(pv.config.expansions.good_vs_evil);

        const nextTurnText = nextAliveSeat
          ? isNextMe
            ? "⚡ Kế tiếp: BẠN!"
            : `Kế tiếp: ${nextAliveSeat.displayName}`
          : null;

        if (isCompactW) {
          // PORTRAIT / NARROW LAYOUT: Status Pill on top, Draw & Discard Piles cleanly side-by-side below!
          const statusRows = 1 + (nextTurnText ? 1 : 0) + (hasSecondaryStatus ? 1 : 0);
          const statusBoxH = statusRows === 3 ? 52 : statusRows === 2 ? 38 : 26;
          const statusY = arenaTop + statusBoxH * 0.5 + 2;
          const pilesTop = arenaTop + statusBoxH + 8;
          const pilesAvailH = Math.max(72, arenaBottom - pilesTop - 22);
          const pairGap = Math.max(16, Math.min(34, Math.round(arenaAvailW * 0.065)));
          const maxPileWByW = Math.floor((arenaAvailW - 18 - pairGap) * 0.5);
          const maxPileHByH = Math.max(70, Math.min(164, pilesAvailH));
          pileH = Math.round(Math.min(maxPileHByH, maxPileWByW * 1.44));
          pileW = Math.round(pileH / 1.44);

          arenaCenterY = pilesTop + pilesAvailH * 0.5;
          drawX = Math.round(arenaCenterX - pileW - pairGap * 0.5);
          discardX = Math.round(arenaCenterX + pairGap * 0.5);
          drawY = Math.round(arenaCenterY - pileH * 0.5);
          discardY = drawY;
          orbitRadius = Math.max(26, Math.min(44, pileW * 0.42));

          // Centered Status Pill above the 2 piles (Zero collision with cards!)
          const pillW = Math.min(arenaAvailW - 12, 380);
          drawRoundedRect(
            ctx,
            arenaCenterX - pillW * 0.5,
            statusY - statusBoxH * 0.5,
            pillW,
            statusBoxH,
            10
          );
          ctx.fillStyle = "rgba(9, 13, 22, 0.82)";
          ctx.fill();
          ctx.strokeStyle = pv.faceUpImplodingInDeck
            ? "rgba(216, 180, 254, 0.65)"
            : isNextMe
              ? "rgba(56, 189, 248, 0.65)"
              : "rgba(250, 204, 21, 0.35)";
          ctx.lineWidth = 1.2;
          ctx.stroke();

          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#fde047";
          ctx.font = `800 10.5px ${fonts.sans}`;
          const dirSymbol = pv.direction === 1 ? "↻" : "↺";
          const line1Y =
            statusRows === 3
              ? statusY - 15
              : statusRows === 2
                ? statusY - 8
                : statusY;
          ctx.fillText(
            `${dirSymbol} Lượt: ${actSeat?.displayName ?? "..."} (${pv.turnsRemaining} lượt)`,
            arenaCenterX,
            line1Y,
            pillW - 14
          );

          if (nextTurnText) {
            ctx.fillStyle = isNextMe ? "#67e8f9" : "#7dd3fc";
            ctx.font = `800 9.5px ${fonts.sans}`;
            ctx.fillText(
              nextTurnText,
              arenaCenterX,
              statusRows === 3 ? statusY : statusY + 9,
              pillW - 14
            );
          }

          if (pv.faceUpImplodingInDeck) {
            ctx.fillStyle = "#e879f9";
            ctx.font = `800 9px ${fonts.sans}`;
            ctx.fillText(
              "Cảnh báo: Có Mèo Hố Đen LẬT NGỬA!",
              arenaCenterX,
              statusRows === 3 ? statusY + 15 : statusY + 9,
              pillW - 14
            );
          } else if (pv.config.expansions.good_vs_evil) {
            const godcatHolder = pv.seats.find((s) => s.hasGodcat);
            ctx.fillStyle = pv.godcatOnPlaymat ? "#fde047" : "#fb923c";
            ctx.font = `700 9px ${fonts.sans}`;
            ctx.fillText(
              pv.godcatOnPlaymat
                ? "Thảm: Mèo Thần + Mèo Quỷ (Sẵn sàng)"
                : `Mèo Thần: ${godcatHolder?.displayName ?? "..."}`,
              arenaCenterX,
              statusRows === 3 ? statusY + 15 : statusY + 9,
              pillW - 14
            );
          }
        } else {
          // LANDSCAPE / TABLET / DESKTOP 3-COLUMN ARENA: Draw Pile | Center Status | Discard Pile
          const labelReserve = isShort ? 18 : 30;
          const maxPileHBySpace = Math.max(
            58,
            Math.min(168, arenaAvailH - labelReserve)
          );
          const maxCenterHalfGap = Math.max(
            62,
            Math.min(114, Math.round(arenaAvailW * 0.16))
          );
          const maxPileWByArena = Math.max(
            42,
            Math.floor((arenaAvailW - maxCenterHalfGap * 2 - 24) * 0.5)
          );
          pileH = isShort
            ? Math.round(Math.min(maxPileHBySpace, maxPileWByArena * 1.44))
            : Math.round(
                Math.min(
                  maxPileHBySpace,
                  maxPileWByArena * 1.44,
                  Math.min(116, Math.max(86, width * 0.1)) * 1.44
                )
              );
          pileW = Math.round(pileH / 1.44);
          const centerHalfGap = Math.min(
            maxCenterHalfGap,
            Math.max(
              isShort ? 62 : 78,
              Math.round((arenaAvailW - pileW * 2) * 0.42)
            )
          );

          arenaCenterY = arenaTop + (arenaAvailH - labelReserve * 0.45) * 0.5;
          drawX = Math.round(arenaCenterX - pileW - centerHalfGap);
          discardX = Math.round(arenaCenterX + centerHalfGap);
          drawY = Math.round(arenaCenterY - pileH * 0.5);
          discardY = drawY;
          orbitRadius = Math.max(
            28,
            Math.min(58, centerHalfGap * 0.56, arenaAvailH * 0.36)
          );

          // Animated rotating orbital direction ring in center arena
          ctx.save();
          ctx.translate(arenaCenterX, arenaCenterY);
          const orbitAngle = (now / 2600) * pv.direction;
          ctx.rotate(orbitAngle);
          ctx.strokeStyle = pv.faceUpImplodingInDeck
            ? "rgba(216, 180, 254, 0.34)"
            : "rgba(250, 204, 21, 0.22)";
          ctx.lineWidth = 2;
          ctx.setLineDash([10, 8]);
          ctx.beginPath();
          ctx.arc(0, 0, orbitRadius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          for (let k = 0; k < 2; k++) {
            const a = k * Math.PI;
            const ax = Math.cos(a) * orbitRadius;
            const ay = Math.sin(a) * orbitRadius;
            ctx.save();
            ctx.translate(ax, ay);
            ctx.rotate(
              a + (pv.direction === 1 ? Math.PI * 0.5 : -Math.PI * 0.5)
            );
            ctx.fillStyle = pv.faceUpImplodingInDeck ? "#e879f9" : "#facc15";
            ctx.beginPath();
            ctx.moveTo(6, 0);
            ctx.lineTo(-4, -4);
            ctx.lineTo(-4, 4);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
          ctx.restore();

          // Center Cone of Shame Direction & Active/Next Turn Indicator (clamped cleanly between piles!)
          const centerMaxTextW = Math.max(92, centerHalfGap * 1.86);
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#f8fafc";
          ctx.font = `900 ${isShort ? 10.5 : 12.5}px ${fonts.sans}`;
          ctx.fillText(
            pv.direction === 1 ? "↻ Thuận Kim Đồng Hồ" : "↺ Ngược Kim Đồng Hồ",
            arenaCenterX,
            arenaCenterY - (isShort ? 20 : 24),
            centerMaxTextW
          );
          ctx.fillStyle = "#fde047";
          ctx.font = `800 ${isShort ? 10 : 11.5}px ${fonts.sans}`;
          ctx.fillText(
            `Đang đi: ${actSeat?.displayName ?? "..."} (${pv.turnsRemaining})`,
            arenaCenterX,
            arenaCenterY - (isShort ? 5 : 6),
            centerMaxTextW
          );
          if (nextTurnText) {
            ctx.fillStyle = isNextMe ? "#67e8f9" : "#38bdf8";
            ctx.font = `800 ${isShort ? 9.5 : 10.5}px ${fonts.sans}`;
            ctx.fillText(
              nextTurnText,
              arenaCenterX,
              arenaCenterY + (isShort ? 10 : 12),
              centerMaxTextW
            );
          }
          const extraStatusY =
            arenaCenterY + (nextTurnText ? (isShort ? 23 : 29) : isShort ? 14 : 18);
          if (pv.faceUpImplodingInDeck) {
            ctx.fillStyle = "#e879f9";
            ctx.font = `800 ${isShort ? 8 : 9.5}px ${fonts.sans}`;
            ctx.fillText(
              "Có Mèo Hố Đen LẬT NGỬA!",
              arenaCenterX,
              extraStatusY,
              centerMaxTextW
            );
          } else if (pv.config.expansions.good_vs_evil) {
            const godcatHolder = pv.seats.find((s) => s.hasGodcat);
            ctx.fillStyle = pv.godcatOnPlaymat ? "#fde047" : "#fb923c";
            ctx.font = `800 ${isShort ? 8 : 9}px ${fonts.sans}`;
            ctx.fillText(
              pv.godcatOnPlaymat
                ? "Thảm: Mèo Thần + Mèo Quỷ"
                : `Mèo Thần: ${godcatHolder?.displayName ?? "..."}`,
              arenaCenterX,
              extraStatusY,
              centerMaxTextW
            );
          }
        }

        // Update live anchors for FX engine (including exact dockTopY & oppBottomY!)
        anchorsRef.current = {
          width,
          height,
          drawPile: { x: drawX, y: drawY, w: pileW, h: pileH },
          discardPile: { x: discardX, y: discardY, w: pileW, h: pileH },
          center: { x: arenaCenterX, y: arenaCenterY },
          seatPositions,
          dockTopY: dockY,
          oppBottomY: oppBottom,
        };
        if (tourAnchorsRef) {
          const actionH = Math.max(40, Math.min(54, Math.round(height * 0.08)));
          const actionW = Math.min(width - 20, Math.max(260, Math.round(width * 0.56)));
          tourAnchorsRef.current = {
            width,
            height,
            opponents: {
              x: 10,
              y: 6,
              w: Math.max(120, width - 20),
              h: Math.max(54, oppBottom - 2),
            },
            drawPile: {
              x: Math.max(4, drawX - 10),
              y: Math.max(4, drawY - 12),
              w: pileW + 20,
              h: pileH + 34,
            },
            discardPile: {
              x: Math.max(4, discardX - 10),
              y: Math.max(4, discardY - 12),
              w: pileW + 20,
              h: pileH + 34,
            },
            handDock: {
              x: 8,
              y: Math.max(0, dockY - 4),
              w: Math.max(120, width - 16),
              h: Math.max(80, height - dockY),
            },
            actionBarZone: {
              x: Math.round((width - actionW) / 2),
              y: Math.max(oppBottom + 6, dockY - actionH - 10),
              w: actionW,
              h: actionH,
            },
          };
        }

        // Keep the Favor begging cat paw visible throughout NopeWindow(favor) & FavorGiveStep!
        const activeFavorActorSeatNo =
          pv.step === "FavorGiveStep" && pv.pendingFavor
            ? pv.pendingFavor.toSeatNo
            : pv.step === "NopeWindowStep" &&
                pv.pendingAction?.effectiveType === "favor" &&
                !pv.pendingAction.isCanceledByNope
              ? pv.pendingAction.actorSeatNo
              : null;
        fx.syncActiveFavorPaw(
          activeFavorActorSeatNo,
          anchorsRef.current,
          curViewer,
          now
        );

        // Reverse spin vortex overlay if active
        fx.drawReverseSwirl(ctx, arenaCenterX, arenaCenterY, now);

        // Draw Pile (Clickable when isMyTurn to end 1 turn by drawing; hold 1s on face-up Imploding Kitten to inspect)
        if (isMyTurn && pv.drawPileCount > 0) {
          newHitRegions.push({
            id: "ik-draw-pile",
            shape: "rect",
            x: drawX - 6,
            y: drawY - 6,
            width: pileW + 12,
            height: pileH + 12,
            cursor: "pointer",
            data: { type: "draw_card", card: pv.topDrawCardFaceUp },
          });
        } else if (pv.topDrawCardFaceUp) {
          newHitRegions.push({
            id: "ik-draw-pile-inspect",
            shape: "rect",
            x: drawX,
            y: drawY,
            width: pileW,
            height: pileH,
            cursor: "help",
            data: { type: "inspect_card", card: pv.topDrawCardFaceUp },
          });
        }

        // Golden beckoning aura around Draw Pile when it's your turn!
        if (isMyTurn && pv.drawPileCount > 0) {
          const pulse = 0.5 + 0.5 * Math.sin(now / 260);
          ctx.save();
          ctx.shadowColor = pv.topDrawCardFaceUp ? "#e879f9" : "#4ade80";
          ctx.shadowBlur = 12 + pulse * 16;
          drawRoundedRect(
            ctx,
            drawX - 4,
            drawY - 4,
            pileW + 8,
            pileH + 8,
            12
          );
          ctx.strokeStyle = pv.topDrawCardFaceUp
            ? "rgba(232, 121, 249, 0.9)"
            : `rgba(74, 222, 128, ${0.5 + pulse * 0.45})`;
          ctx.lineWidth = 2.6;
          ctx.stroke();
          ctx.restore();
        }

        // If top card is a FACE-UP Imploding Kitten, pulse warning rings!
        if (pv.topDrawCardFaceUp) {
          const pulseR = 12 + ((now / 18) % 28);
          ctx.save();
          ctx.strokeStyle = "rgba(216, 180, 254, 0.75)";
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(
            drawX + pileW * 0.5,
            drawY + pileH * 0.5,
            pileW * 0.5 + pulseR,
            0,
            Math.PI * 2
          );
          ctx.stroke();
          ctx.restore();
        }

        // Check if Shuffle Riffle animation is actively fanning the Draw Pile
        const isShuffling = fx.drawShuffleRiffleOverlay(
          ctx,
          { x: drawX, y: drawY, w: pileW, h: pileH },
          now
        );

        if (!isShuffling) {
          const drawHovered = hoveredIdRef.current === "ik-draw-pile";
          const topLift = drawHovered && isMyTurn ? -6 : 0;
          for (let s = Math.min(4, pv.drawPileCount - 1); s >= 1; s--) {
            drawIkCard2D(ctx, drawX - s * 2, drawY + s * 2, pileW, pileH, null, {
              now,
            });
          }
          drawIkCard2D(
            ctx,
            drawX,
            drawY + topLift,
            pileW,
            pileH,
            pv.topDrawCardFaceUp,
            {
              hovered: drawHovered,
              now,
            }
          );
        }

        const pileLabelMaxW = Math.max(pileW + 34, isCompactW ? width * 0.44 : 180);
        const pileLabelY = drawY + pileH + (isShort ? 12 : 15);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = pv.topDrawCardFaceUp ? "#f0abfc" : "#fde047";
        ctx.font = `900 ${isShort || isCompactW ? 10 : 11}px ${fonts.sans}`;
        ctx.fillText(
          pv.topDrawCardFaceUp
            ? `HỐ ĐEN NGỬA! (${pv.drawPileCount})`
            : `BỘ BÀI RÚT (${pv.drawPileCount})`,
          drawX + pileW * 0.5,
          pileLabelY,
          pileLabelMaxW
        );
        if (isMyTurn && !isShort) {
          const arrowBob = Math.sin(now / 220) * 2.5;
          ctx.fillStyle = "#4ade80";
          ctx.font = `800 ${isCompactW ? 9 : 10}px ${fonts.sans}`;
          ctx.fillText(
            "Chạm rút bài",
            drawX + pileW * 0.5,
            pileLabelY + 14 + arrowBob,
            pileLabelMaxW
          );
        }

        // Discard Pile (Right-Center) with impact scale-bounce on landing!
        drawRoundedRect(ctx, discardX, discardY, pileW, pileH, 10);
        ctx.strokeStyle = "rgba(148, 163, 184, 0.3)";
        ctx.lineWidth = 1.4;
        ctx.stroke();

        if (pv.discardTopCard) {
          newHitRegions.push({
            id: "ik-discard-pile",
            shape: "rect",
            x: discardX,
            y: discardY,
            width: pileW,
            height: pileH,
            cursor: "help",
            data: { type: "inspect_card", card: pv.discardTopCard },
          });
          const popScale = fx.getDiscardPopScale(now);
          ctx.save();
          ctx.translate(discardX + pileW * 0.5, discardY + pileH * 0.5);
          ctx.scale(popScale, popScale);
          drawIkCard2D(
            ctx,
            -pileW * 0.5,
            -pileH * 0.5,
            pileW,
            pileH,
            pv.discardTopCard,
            { now }
          );
          ctx.restore();
        } else {
          ctx.fillStyle = "#64748b";
          ctx.font = `700 ${isShort || isCompactW ? 9.5 : 11}px ${fonts.sans}`;
          ctx.fillText(
            "MỘ TRỐNG",
            discardX + pileW * 0.5,
            discardY + pileH * 0.5,
            pileW - 8
          );
        }
        ctx.fillStyle = "#cbd5e1";
        ctx.font = `800 ${isShort || isCompactW ? 10 : 11}px ${fonts.sans}`;
        ctx.fillText(
          `CHỒNG BỎ (${pv.discardPileCount})`,
          discardX + pileW * 0.5,
          pileLabelY,
          pileLabelMaxW
        );

        // 4. BOTTOM PLAYER HAND DOCK WITH SMOOTH SPRING PHYSICS (1-row OR 2-row on Portrait!)
        const dockSidePad = isPortrait || isShort ? 6 : 10;
        drawRoundedRect(ctx, dockSidePad, dockY, width - dockSidePad * 2, dockH, isShort ? 12 : 16);
        ctx.fillStyle = "rgba(9, 13, 22, 0.94)";
        ctx.fill();
        ctx.strokeStyle = isMyTurn
          ? "rgba(250, 204, 21, 0.72)"
          : isNextMe
            ? `rgba(56, 189, 248, ${0.48 + 0.35 * (0.5 + 0.5 * Math.sin(now / 280))})`
            : "rgba(148, 163, 184, 0.28)";
        ctx.lineWidth = isMyTurn || isNextMe ? 2.2 : 1.2;
        ctx.stroke();

        const dockHeaderY = dockY + (isShort ? 13 : 16);
        const canSortHand = !pv.myIsBlind && handCards.length >= 2;
        const sortBtnW = isShort ? 56 : 64;
        const sortBtnH = isShort ? 16 : 18;
        const sortBtnX = width - dockSidePad - 10 - sortBtnW;
        const sortBtnY = dockHeaderY - sortBtnH * 0.5;
        const showRightHint = width >= 620;

        // Compact sitting cat avatar for viewer on left edge of dock header
        const myCatScale = isShort ? 0.48 : 0.58;
        const myCatX = dockSidePad + (isShort ? 17 : 20);
        drawIkCatPlayer2D(ctx, myCatX, dockHeaderY + 1, myCatScale, {
          seatNo: mySeat.seatNo,
          avatarSeed: mySeat.avatarSeed,
          handCount: pv.myHand.length,
          alive: mySeat.alive,
          eliminatedBy: mySeat.eliminatedBy,
          isActing: isMyTurn,
          isNext: isNextMe,
          isTarget: false,
          isBlind: pv.myIsBlind,
          hasGodcat: mySeat.hasGodcat,
          hasTower:
            pv.towerHolderSeatNo === mySeat.seatNo && pv.towerStashCount > 0,
          now,
        });

        const myTurnRank = turnRankBySeatNo.get(mySeat.seatNo);
        const myBadgeText = !mySeat.alive
          ? "ĐÃ LOẠI"
          : isMyTurn
            ? "ĐANG ĐI"
            : isNextMe
              ? "⚡ KẾ TIẾP: BẠN"
              : myTurnRank !== undefined
                ? `#${myTurnRank}`
                : null;
        const myBadgeW = myBadgeText
          ? isNextMe
            ? isShort
              ? 88
              : 102
            : isMyTurn
              ? 56
              : 26
          : 0;

        const nameStartX = dockSidePad + (isShort ? 31 : 36);
        const leftHeaderMaxW = showRightHint
          ? width - 305 - myBadgeW
          : canSortHand
            ? width - dockSidePad * 2 - sortBtnW - 44 - myBadgeW
            : width - dockSidePad * 2 - 36 - myBadgeW;

        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillStyle = isMyTurn ? "#fde047" : isNextMe ? "#7dd3fc" : "#f8fafc";
        ctx.font = `800 ${isShort || isPortrait ? 10.5 : 11.5}px ${fonts.sans}`;
        const viewerHeaderText = `${mySeat.displayName} (${pv.myHand.length} lá)${mySeat.hasGodcat ? " • MÈO THẦN" : ""}${pv.towerHolderSeatNo === mySeat.seatNo && pv.towerStashCount > 0 ? ` • THÁP (${pv.towerStashCount})` : ""}${pv.myIsBlind ? " • MÙ BÀI!" : ""}`;
        ctx.fillText(
          viewerHeaderText,
          nameStartX,
          dockHeaderY,
          Math.max(60, leftHeaderMaxW)
        );

        if (myBadgeText) {
          const measuredNameW = Math.min(
            Math.max(60, leftHeaderMaxW),
            ctx.measureText(viewerHeaderText).width
          );
          const badgeX = nameStartX + measuredNameW + 7;
          const badgeH = isShort ? 14 : 16;
          drawRoundedRect(
            ctx,
            badgeX,
            dockHeaderY - badgeH * 0.5,
            myBadgeW,
            badgeH,
            5
          );
          ctx.fillStyle = !mySeat.alive
            ? "rgba(239, 68, 68, 0.28)"
            : isMyTurn
              ? "#facc15"
              : isNextMe
                ? "#38bdf8"
                : "rgba(30, 41, 59, 0.95)";
          ctx.fill();
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle =
            mySeat.alive && (isMyTurn || isNextMe) ? "#090d16" : "#e2e8f0";
          ctx.font = `900 ${isShort ? 8 : 9}px ${fonts.mono}`;
          ctx.fillText(myBadgeText, badgeX + myBadgeW * 0.5, dockHeaderY + 0.5);
        }
        if (canSortHand) {
          const sortHovered = hoveredIdRef.current === "sort-hand-btn";
          drawRoundedRect(ctx, sortBtnX, sortBtnY, sortBtnW, sortBtnH, 6);
          ctx.fillStyle = sortHovered
            ? "rgba(56, 189, 248, 0.28)"
            : "rgba(30, 41, 59, 0.9)";
          ctx.fill();
          ctx.strokeStyle = sortHovered
            ? "rgba(56, 189, 248, 0.9)"
            : "rgba(148, 163, 184, 0.45)";
          ctx.lineWidth = 1;
          ctx.stroke();

          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = sortHovered ? "#bae6fd" : "#e2e8f0";
          ctx.font = `800 ${isShort ? 9 : 9.5}px ${fonts.sans}`;
          ctx.fillText(
            "Xếp Bài",
            sortBtnX + sortBtnW * 0.5,
            dockHeaderY + 0.5
          );

          newHitRegions.push({
            id: "sort-hand-btn",
            shape: "rect",
            x: sortBtnX - 2,
            y: sortBtnY - 2,
            width: sortBtnW + 4,
            height: sortBtnH + 4,
            cursor: "pointer",
            data: { type: "sort_hand" },
          });
        }
        if (showRightHint) {
          ctx.textAlign = "right";
          ctx.fillStyle = "rgba(148, 163, 184, 0.85)";
          ctx.font = `600 10px ${fonts.sans}`;
          ctx.fillText(
            "Kéo lá để xếp • Giữ 1s xem luật",
            canSortHand ? sortBtnX - 10 : width - dockSidePad - 12,
            dockHeaderY
          );
        }

        // Prune removed cards from spring map
        const activeIds = new Set(handCards.map((c) => c.id));
        for (const k of handSpringsRef.current.keys()) {
          if (!activeIds.has(k)) handSpringsRef.current.delete(k);
        }

        const activeDrag = dragStateRef.current;
        const isActivelyDragging = Boolean(activeDrag?.dragging);
        const nextHandSlots: HandSlotMetric[] = [];
        const smoothFactor = 1 - Math.exp(-15 * dt);
        const renderQueue: {
          card: (typeof handCards)[number];
          idx: number;
          spring: HandCardSpring;
          cardW: number;
          cardH: number;
          isSelected: boolean;
          hovered: boolean;
          isDragged: boolean;
          row: number;
        }[] = [];

        if (useTwoHandRows) {
          // 2-ROW PORTRAIT HAND LAYOUT: Keeps cards big & comfortably tappable when holding 7+ cards!
          const topCount = Math.ceil(handCards.length / 2);
          const availDockH = dockH - 28;
          const rowOverlap = 18;
          const cardH = Math.max(
            74,
            Math.min(116, Math.floor((availDockH + rowOverlap) * 0.5))
          );
          const cardW = Math.round(cardH * 0.69);
          const availHandW = width - dockSidePad * 2 - 20;

          handCards.forEach((card, idx) => {
            const row = idx < topCount ? 0 : 1;
            const col = row === 0 ? idx : idx - topCount;
            const rowCount = row === 0 ? topCount : handCards.length - topCount;
            const stepX =
              rowCount > 1
                ? Math.min(
                    cardW + 6,
                    Math.max(22, Math.floor((availHandW - cardW) / (rowCount - 1)))
                  )
                : cardW;
            const totalRowW = cardW + Math.max(0, rowCount - 1) * stepX;
            const startX = Math.round((width - totalRowW) * 0.5);

            const isDragged =
              isActivelyDragging && activeDrag?.cardId === card.id;
            const isSelected = curSelectedCards.includes(card.id);
            const regId = `my-card-${card.id}`;
            const hovered = !isActivelyDragging && hoveredIdRef.current === regId;
            const liftY = isSelected ? -14 : hovered ? -8 : 0;
            const targetX = startX + col * stepX;
            const rowBaseY =
              dockY + 24 + row * Math.max(cardH - rowOverlap, Math.floor(availDockH * 0.48));
            const targetY = Math.min(dockY + dockH - cardH - 4, rowBaseY) + liftY;
            const targetScale = isDragged
              ? 1.12
              : isSelected
                ? 1.08
                : hovered
                  ? 1.06
                  : 1.0;
            const centerNorm = rowCount > 1 ? (col / (rowCount - 1)) * 2 - 1 : 0;
            const targetRot = isSelected || hovered ? 0 : centerNorm * 0.025;

            nextHandSlots.push({
              cardId: card.id,
              cx: targetX + cardW * 0.5,
              cy: Math.min(dockY + dockH - cardH - 4, rowBaseY) + cardH * 0.5,
              row,
            });

            if (isDragged) {
              // Subtle glowing placeholder at the card's target slot
              ctx.save();
              ctx.setLineDash([5, 4]);
              drawRoundedRect(ctx, targetX, Math.min(dockY + dockH - cardH - 4, rowBaseY), cardW, cardH, 8);
              ctx.fillStyle = "rgba(56, 189, 248, 0.10)";
              ctx.fill();
              ctx.strokeStyle = "rgba(56, 189, 248, 0.65)";
              ctx.lineWidth = 1.6;
              ctx.stroke();
              ctx.restore();
            }

            let sp = handSpringsRef.current.get(card.id);
            if (!sp) {
              sp = { x: drawX, y: drawY, scale: 0.72, rot: -0.15 };
              handSpringsRef.current.set(card.id, sp);
            } else if (isDragged && activeDrag) {
              const dragX = activeDrag.currX - activeDrag.grabOffsetX;
              const dragY = activeDrag.currY - activeDrag.grabOffsetY;
              const velTilt = Math.max(
                -0.18,
                Math.min(0.18, (activeDrag.currX - activeDrag.prevX) * 0.015)
              );
              sp.x = lerp(sp.x, dragX, 0.55);
              sp.y = lerp(sp.y, dragY, 0.55);
              sp.scale = lerp(sp.scale, 1.12, smoothFactor);
              sp.rot = lerp(sp.rot, velTilt, 0.35);
            } else {
              sp.x = lerp(sp.x, targetX, smoothFactor);
              sp.y = lerp(sp.y, targetY, smoothFactor);
              sp.scale = lerp(sp.scale, targetScale, smoothFactor);
              sp.rot = lerp(sp.rot, targetRot, smoothFactor);
            }

            if (mySeat.alive) {
              newHitRegions.push({
                id: regId,
                shape: "rect",
                x: targetX,
                y: targetY,
                width: cardW,
                height: cardH,
                cursor: isActivelyDragging ? "grabbing" : "grab",
                data: {
                  type: "toggle_hand_card",
                  cardId: card.id,
                  card: pv.myIsBlind ? null : card,
                },
              });
            } else if (!pv.myIsBlind) {
              newHitRegions.push({
                id: regId,
                shape: "rect",
                x: targetX,
                y: targetY,
                width: cardW,
                height: cardH,
                cursor: "help",
                data: { type: "inspect_card", card },
              });
            }

            renderQueue.push({
              card,
              idx,
              spring: sp,
              cardW,
              cardH,
              isSelected,
              hovered,
              isDragged,
              row,
            });
          });
        } else {
          // SINGLE-ROW HAND FAN (Desktop, Tablet, Phone Landscape, or Portrait with <= 6 cards)
          const cCount = Math.max(1, handCards.length);
          const cardH = isShort
            ? Math.max(66, Math.min(dockH - 22, 108))
            : isPortrait
              ? Math.max(88, Math.min(dockH - 30, 140))
              : Math.min(dockH - 36, 156);
          const cardW = Math.round(cardH * 0.69);
          const availHandW = width - (isShort || isPortrait ? 28 : 56);
          const stepX =
            cCount > 1
              ? Math.min(
                  cardW + (isShort || isPortrait ? 6 : 10),
                  Math.max(18, Math.floor((availHandW - cardW) / (cCount - 1)))
                )
              : cardW;
          const totalRowW = cardW + (cCount - 1) * stepX;
          const startCardX = Math.round((width - totalRowW) * 0.5);

          handCards.forEach((card, idx) => {
            const isDragged =
              isActivelyDragging && activeDrag?.cardId === card.id;
            const isSelected = curSelectedCards.includes(card.id);
            const regId = `my-card-${card.id}`;
            const hovered = !isActivelyDragging && hoveredIdRef.current === regId;
            const liftY = isSelected
              ? isShort
                ? -11
                : -18
              : hovered
                ? isShort
                  ? -7
                  : -14
                : 0;
            const targetX = startCardX + idx * stepX;
            const baseSlotY = dockY + (isShort ? 21 : 28);
            const targetY = baseSlotY + liftY;
            const targetScale = isDragged
              ? 1.12
              : isSelected
                ? 1.07
                : hovered
                  ? 1.08
                  : 1.0;
            const centerNorm = cCount > 1 ? (idx / (cCount - 1)) * 2 - 1 : 0;
            const targetRot = isSelected || hovered ? 0 : centerNorm * 0.032;

            nextHandSlots.push({
              cardId: card.id,
              cx: targetX + cardW * 0.5,
              cy: baseSlotY + cardH * 0.5,
              row: 0,
            });

            if (isDragged) {
              ctx.save();
              ctx.setLineDash([5, 4]);
              drawRoundedRect(ctx, targetX, baseSlotY, cardW, cardH, 9);
              ctx.fillStyle = "rgba(56, 189, 248, 0.10)";
              ctx.fill();
              ctx.strokeStyle = "rgba(56, 189, 248, 0.65)";
              ctx.lineWidth = 1.6;
              ctx.stroke();
              ctx.restore();
            }

            let sp = handSpringsRef.current.get(card.id);
            if (!sp) {
              sp = { x: drawX, y: drawY, scale: 0.72, rot: -0.15 };
              handSpringsRef.current.set(card.id, sp);
            } else if (isDragged && activeDrag) {
              const dragX = activeDrag.currX - activeDrag.grabOffsetX;
              const dragY = activeDrag.currY - activeDrag.grabOffsetY;
              const velTilt = Math.max(
                -0.18,
                Math.min(0.18, (activeDrag.currX - activeDrag.prevX) * 0.015)
              );
              sp.x = lerp(sp.x, dragX, 0.55);
              sp.y = lerp(sp.y, dragY, 0.55);
              sp.scale = lerp(sp.scale, 1.12, smoothFactor);
              sp.rot = lerp(sp.rot, velTilt, 0.35);
            } else {
              sp.x = lerp(sp.x, targetX, smoothFactor);
              sp.y = lerp(sp.y, targetY, smoothFactor);
              sp.scale = lerp(sp.scale, targetScale, smoothFactor);
              sp.rot = lerp(sp.rot, targetRot, smoothFactor);
            }

            if (mySeat.alive) {
              newHitRegions.push({
                id: regId,
                shape: "rect",
                x: targetX,
                y: targetY,
                width: cardW,
                height: cardH,
                cursor: isActivelyDragging ? "grabbing" : "grab",
                data: {
                  type: "toggle_hand_card",
                  cardId: card.id,
                  card: pv.myIsBlind ? null : card,
                },
              });
            } else if (!pv.myIsBlind) {
              newHitRegions.push({
                id: regId,
                shape: "rect",
                x: targetX,
                y: targetY,
                width: cardW,
                height: cardH,
                cursor: "help",
                data: { type: "inspect_card", card },
              });
            }

            renderQueue.push({
              card,
              idx,
              spring: sp,
              cardW,
              cardH,
              isSelected,
              hovered,
              isDragged,
              row: 0,
            });
          });
        }

        handSlotsRef.current = nextHandSlots;

        // Draw non-hovered/non-selected cards first, then selected/hovered, then the dragged card on top!
        const orderedQueue = [
          ...renderQueue.filter(
            (item) => !item.isDragged && !item.hovered && !item.isSelected
          ),
          ...renderQueue.filter(
            (item) => !item.isDragged && item.isSelected && !item.hovered
          ),
          ...renderQueue.filter((item) => !item.isDragged && item.hovered),
          ...renderQueue.filter((item) => item.isDragged),
        ];

        for (const item of orderedQueue) {
          const { card, idx, spring, cardW, cardH, isSelected, hovered, isDragged } =
            item;
          ctx.save();
          ctx.translate(spring.x + cardW * 0.5, spring.y + cardH * 0.5);
          ctx.rotate(spring.rot);
          ctx.scale(spring.scale, spring.scale);
          if (isDragged) {
            ctx.shadowColor = "#38bdf8";
            ctx.shadowBlur = 24;
          } else if (isSelected || hovered) {
            ctx.shadowColor = isSelected ? "#fde047" : "#38bdf8";
            ctx.shadowBlur = isSelected ? 18 : 14;
          }
          drawIkCard2D(ctx, -cardW * 0.5, -cardH * 0.5, cardW, cardH, card, {
            selected: isSelected,
            hovered: hovered || isDragged,
            blinded: pv.myIsBlind,
            blindIndex: idx,
            now,
          });
          ctx.restore();
        }

        // Continuous Victory Confetti celebration when match is finished!
        if (pv.step === "Finished" && now - lastConfettiMsRef.current > 420) {
          lastConfettiMsRef.current = now;
          fx.spawnVictoryConfetti(width, height, 10);
        }
      }

      // Update & draw full 2D FX layer (flying cards, beams, shockwaves, particles, flashes, stamps!)
      fx.update(dt);
      fx.drawAllOverlays(ctx, width, height, now);

      // Draw circular 1s press-and-hold charge ring when holding on an inspectable card
      const activeHold = holdStateRef.current;
      if (activeHold && activeHold.card && !activeHold.triggered) {
        const elapsed = performance.now() - activeHold.startMs;
        if (elapsed > 140) {
          const prog = Math.min(1, elapsed / HOLD_INSPECT_DURATION_MS);
          const hx = activeHold.startX;
          const hy = Math.max(46, activeHold.startY - 26);
          const ringR = 20;

          ctx.save();
          ctx.fillStyle = "rgba(9, 13, 22, 0.86)";
          ctx.beginPath();
          ctx.arc(hx, hy, ringR + 4, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(hx, hy, ringR, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = "#fde047";
          ctx.shadowColor = "#f59e0b";
          ctx.shadowBlur = 10;
          ctx.lineWidth = 4;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.arc(
            hx,
            hy,
            ringR,
            -Math.PI * 0.5,
            -Math.PI * 0.5 + prog * Math.PI * 2
          );
          ctx.stroke();

          ctx.shadowBlur = 0;
          ctx.fillStyle = "#fef08a";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.font = `800 10px ${fonts.sans}`;
          ctx.fillText("?", hx, hy + 0.5);
          ctx.restore();
        }
      }

      hitRegionsRef.current = newHitRegions;
      ctx.restore();

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("orientationchange", resize);
      window.visualViewport?.removeEventListener("resize", resize);
      document.removeEventListener("fullscreenchange", resize);
      document.removeEventListener("webkitfullscreenchange", resize);
    };
  }, []);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const executeTapAction = (d: Record<string, any>) => {
    const s = stateRef.current;
    if (d.type === "toggle_hand_card") {
      s.onToggleCard(d.cardId);
    } else if (d.type === "sort_hand") {
      sortHandByType();
    } else if (d.type === "select_target") {
      s.onSelectTargetSeat(d.seatNo);
    } else if (d.type === "draw_card") {
      s.onDispatchCommand({ type: "DRAW_CARD" });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);
    if (!pt) return;

    const activeDrag = dragStateRef.current;
    if (activeDrag && activeDrag.pointerId === e.pointerId) {
      activeDrag.prevX = activeDrag.currX;
      activeDrag.currX = pt.x;
      activeDrag.currY = pt.y;

      const dist = Math.hypot(
        pt.x - activeDrag.startX,
        pt.y - activeDrag.startY
      );
      if (!activeDrag.dragging && dist >= DRAG_ACTIVATION_PX) {
        activeDrag.dragging = true;
        clearHoldTimer();
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore if capture unsupported
        }
      }

      if (activeDrag.dragging) {
        if (canvasRef.current) {
          canvasRef.current.style.cursor = "grabbing";
        }
        const now = performance.now();
        const slots = handSlotsRef.current;
        if (slots.length >= 2 && now - activeDrag.lastSwapMs >= 55) {
          let bestIdx = -1;
          let bestDist = Infinity;
          for (let i = 0; i < slots.length; i++) {
            const s = slots[i];
            const d = Math.hypot(pt.x - s.cx, (pt.y - s.cy) * 1.45);
            if (d < bestDist) {
              bestDist = d;
              bestIdx = i;
            }
          }
          if (bestIdx !== -1) {
            const order = handOrderRef.current;
            const curIdx = order.indexOf(activeDrag.cardId);
            if (curIdx !== -1 && curIdx !== bestIdx) {
              const nextOrder = [...order];
              const [moved] = nextOrder.splice(curIdx, 1);
              nextOrder.splice(bestIdx, 0, moved);
              handOrderRef.current = nextOrder;
              activeDrag.lastSwapMs = now;
            }
          }
        }
        return;
      }
    }

    const hit = findHitRegionAtPoint(hitRegionsRef.current, pt.x, pt.y);
    hoveredIdRef.current = hit ? hit.id : null;
    if (canvasRef.current) {
      canvasRef.current.style.cursor = hit?.cursor ?? "default";
    }

    const activeHold = holdStateRef.current;
    if (
      activeHold &&
      activeHold.pointerId === e.pointerId &&
      !activeHold.triggered
    ) {
      const dist = Math.hypot(
        pt.x - activeHold.startX,
        pt.y - activeHold.startY
      );
      if (dist > 16) {
        clearHoldTimer();
      }
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const pt = getCanvasPoint(e);
    if (!pt) return;
    const hit = findHitRegionAtPoint(hitRegionsRef.current, pt.x, pt.y);
    if (!hit || !hit.data) return;

    const d = hit.data;
    const pv = stateRef.current.playerView;
    const inspectableCard = (d.card as IkCard | null | undefined) ?? null;

    // Enable smooth drag-to-reorder on player's own non-blind hand cards (2+ cards)
    if (
      d.type === "toggle_hand_card" &&
      pv &&
      !pv.myIsBlind &&
      pv.myHand.length >= 2
    ) {
      const sp = handSpringsRef.current.get(d.cardId);
      dragStateRef.current = {
        pointerId: e.pointerId,
        cardId: d.cardId,
        startX: pt.x,
        startY: pt.y,
        currX: pt.x,
        currY: pt.y,
        prevX: pt.x,
        grabOffsetX: sp ? pt.x - sp.x : 40,
        grabOffsetY: sp ? pt.y - sp.y : 60,
        dragging: false,
        lastSwapMs: 0,
      };
    } else {
      dragStateRef.current = null;
    }

    if (inspectableCard) {
      clearHoldTimer();
      const holdObj: ActiveHoldState = {
        pointerId: e.pointerId,
        card: inspectableCard,
        hitData: d,
        startX: pt.x,
        startY: pt.y,
        startMs: performance.now(),
        triggered: false,
        timerId: null,
      };
      holdObj.timerId = window.setTimeout(() => {
        if (holdStateRef.current === holdObj && !dragStateRef.current?.dragging) {
          holdObj.triggered = true;
          holdObj.timerId = null;
          dragStateRef.current = null;
          setInspectedCard(inspectableCard);
        }
      }, HOLD_INSPECT_DURATION_MS);
      holdStateRef.current = holdObj;
      return;
    }

    executeTapAction(d);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const activeDrag = dragStateRef.current;
    if (activeDrag && activeDrag.pointerId === e.pointerId) {
      const wasDragging = activeDrag.dragging;
      dragStateRef.current = null;
      if (wasDragging) {
        clearHoldTimer();
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          // ignore if not captured
        }
        if (canvasRef.current) {
          canvasRef.current.style.cursor = "grab";
        }
        return;
      }
    }

    const activeHold = holdStateRef.current;
    if (!activeHold || activeHold.pointerId !== e.pointerId) return;
    const wasTriggered = activeHold.triggered;
    const hitData = activeHold.hitData;
    clearHoldTimer();
    if (!wasTriggered) {
      executeTapAction(hitData);
    }
  };

  const handlePointerCancel = () => {
    clearHoldTimer();
    dragStateRef.current = null;
  };

  const handlePointerLeave = () => {
    clearHoldTimer();
    if (!dragStateRef.current?.dragging) {
      dragStateRef.current = null;
    }
  };

  const inspectedMeta = inspectedCard ? IK_CARD_META[inspectedCard.type] : null;
  const inspectedSpriteStyle = inspectedCard
    ? getIkCardSpriteBgStyle(inspectedCard.type, inspectedCard.id)
    : null;
  const inspectedPackLabel =
    inspectedMeta && inspectedMeta.pack !== "core"
      ? IK_EXPANSION_META[inspectedMeta.pack].nameVi
      : "Bộ Cơ Bản (Core)";

  return (
    <div className="relative w-full h-full rounded-xl sm:rounded-2xl overflow-hidden border border-slate-800 bg-slate-950 shadow-2xl">
      <canvas
        ref={canvasRef}
        onPointerMove={handlePointerMove}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onPointerLeave={handlePointerLeave}
        onContextMenu={(e) => e.preventDefault()}
        className="w-full h-full block touch-none select-none"
      />

      {/* Dramatic Surprise Left-to-Right Rocket-Cat Explosion Notification */}
      {bombNotice &&
        (bombNotice.kind === "EXPLODE" ||
          bombNotice.kind === "IMPLODE_DEATH") && (
          <div
            key={bombNotice.id}
            className="absolute left-0 sm:left-3 top-12 sm:top-16 z-40 w-[min(95vw,490px)] pointer-events-none animate-ik-explode-rocket-in"
          >
            <div
              className={`relative pointer-events-auto rounded-r-2xl sm:rounded-2xl border-2 border-l-0 sm:border-l-2 backdrop-blur-md flex items-center gap-2.5 sm:gap-3 pl-3.5 sm:pl-4 pr-2 sm:pr-3 py-2.5 sm:py-3 overflow-visible ${
                bombNotice.kind === "EXPLODE"
                  ? "border-amber-400/90 bg-gradient-to-r from-[#1c0204]/98 via-[#4c0a0d]/96 to-[#210306]/96 text-red-50 shadow-[0_14px_42px_rgba(239,68,68,0.55),0_0_24px_rgba(251,146,60,0.45)]"
                  : "border-fuchsia-400/90 bg-gradient-to-r from-[#1a0320]/98 via-[#4b0c54]/96 to-[#1d0424]/96 text-fuchsia-50 shadow-[0_14px_42px_rgba(217,70,239,0.55),0_0_24px_rgba(192,132,252,0.4)]"
              }`}
            >
              {/* Clipped background speed-lines, impact flash streak & burning fuse bar */}
              <div className="absolute inset-0 overflow-hidden rounded-r-2xl sm:rounded-2xl pointer-events-none">
                <div
                  className="absolute inset-0 opacity-25"
                  style={{
                    backgroundImage:
                      "repeating-linear-gradient(-16deg, transparent 0px, transparent 10px, rgba(251,191,36,0.24) 10px, rgba(251,191,36,0.24) 13px)",
                  }}
                />
                <div className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-amber-200/45 to-transparent animate-ik-explode-shine" />
                <div
                  className={`absolute bottom-0 left-0 right-0 h-1 animate-ik-explode-fuse ${
                    bombNotice.kind === "EXPLODE"
                      ? "bg-gradient-to-r from-yellow-300 via-orange-500 to-red-600"
                      : "bg-gradient-to-r from-fuchsia-300 via-purple-500 to-indigo-600"
                  }`}
                />
              </div>

              {/* Mini exploding card preview on sm+ */}
              <div className="relative z-10 hidden sm:block shrink-0 w-12 aspect-[5/7] rounded-lg overflow-hidden border border-amber-300/60 bg-slate-950 shadow-lg -rotate-3">
                <div
                  role="img"
                  aria-label={IK_CARD_META[bombNotice.primaryCard.type].nameVi}
                  className="w-full h-full"
                  style={getIkCardSpriteBgStyle(
                    bombNotice.primaryCard.type,
                    bombNotice.primaryCard.id
                  )}
                />
              </div>

              {/* High-impact surprise headline & details */}
              <div className="relative z-10 flex-1 min-w-0 text-left space-y-0.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span
                    className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wider shadow ${
                      bombNotice.kind === "EXPLODE"
                        ? "bg-gradient-to-r from-red-600 to-amber-500 text-white"
                        : "bg-gradient-to-r from-fuchsia-600 to-purple-500 text-white"
                    }`}
                  >
                    {bombNotice.kind === "EXPLODE"
                      ? bombNotice.isSelf
                        ? "BÙM! BẠN NỔ TUNG!"
                        : "BÙM! NỔ TUNG!"
                      : "BÙM! SẬP HỐ ĐEN!"}
                  </span>
                </div>
                <p className="text-sm sm:text-base font-black leading-tight text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] truncate">
                  {bombNotice.isSelf
                    ? "Bạn đã bị thổi bay khỏi bàn!"
                    : `${bombNotice.actorName} đã bị loại!`}
                </p>
                <p className="text-[11px] sm:text-xs font-bold leading-snug text-amber-100/95 line-clamp-2">
                  {bombNotice.detailVi}
                </p>
              </div>

              {/* Blazing Rocket Cat bursting out on the right nose */}
              <div className="relative z-10 shrink-0 w-28 sm:w-32 -my-5 sm:-my-6 -mr-1.5 sm:-mr-2 pointer-events-none select-none">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/sprites/ik-explode-rocket-cat.webp"
                  alt="Mèo Nổ lao ra"
                  draggable={false}
                  className="w-full h-auto object-contain animate-ik-explode-cat-vibe drop-shadow-[0_0_14px_rgba(251,146,60,0.88)]"
                />
              </div>

              <button
                type="button"
                onClick={() => setBombNotice(null)}
                className="absolute top-1.5 right-1.5 z-20 h-5 w-5 flex items-center justify-center rounded-full border border-white/25 bg-black/60 hover:bg-black/85 text-[10px] font-bold text-slate-200 cursor-pointer"
                aria-label="Đóng thông báo nổ"
              >
                ✕
              </button>
            </div>
          </div>
        )}

      {/* Non-lethal Bomb Draw / Defuse / Black Hole Alert Banner (Left Slide-In) */}
      {bombNotice &&
        bombNotice.kind !== "EXPLODE" &&
        bombNotice.kind !== "IMPLODE_DEATH" && (
          <div
            key={bombNotice.id}
            className="absolute top-3 left-2 sm:left-4 z-30 w-[min(94vw,440px)] pointer-events-none animate-ik-alert-slide-in-left"
          >
            <div
              className={`pointer-events-auto rounded-2xl border-2 backdrop-blur-md p-2.5 sm:p-3 shadow-2xl flex items-center gap-3 ${
                bombNotice.kind === "DEFUSE"
                  ? "border-emerald-400/90 bg-emerald-950/94 text-emerald-50"
                  : bombNotice.kind === "BLACK_HOLE"
                    ? "border-indigo-400/90 bg-indigo-950/94 text-indigo-50"
                    : "border-fuchsia-400/90 bg-purple-950/94 text-purple-50"
              }`}
            >
              <div className="shrink-0 flex items-center gap-1">
                <div className="w-12 sm:w-14 aspect-[5/7] rounded-lg overflow-hidden border border-white/30 bg-slate-950 shadow-lg">
                  <div
                    role="img"
                    aria-label={IK_CARD_META[bombNotice.primaryCard.type].nameVi}
                    className="w-full h-full"
                    style={getIkCardSpriteBgStyle(
                      bombNotice.primaryCard.type,
                      bombNotice.primaryCard.id
                    )}
                  />
                </div>
                {bombNotice.secondaryCard && (
                  <div className="w-12 sm:w-14 aspect-[5/7] rounded-lg overflow-hidden border border-emerald-300/70 bg-slate-950 shadow-lg -ml-3 rotate-6">
                    <div
                      role="img"
                      aria-label={
                        IK_CARD_META[bombNotice.secondaryCard.type].nameVi
                      }
                      className="w-full h-full"
                      style={getIkCardSpriteBgStyle(
                        bombNotice.secondaryCard.type,
                        bombNotice.secondaryCard.id
                      )}
                    />
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0 text-left space-y-0.5">
                <p
                  className={`text-[10.5px] font-black uppercase tracking-wider ${
                    bombNotice.kind === "DEFUSE"
                      ? "text-emerald-300"
                      : bombNotice.kind === "BLACK_HOLE"
                        ? "text-indigo-300"
                        : "text-fuchsia-300"
                  }`}
                >
                  {bombNotice.kind === "DEFUSE"
                    ? "HÚ HỒN! BỐC MÈO NỔ — GỠ BOM THÀNH CÔNG"
                    : bombNotice.kind === "BLACK_HOLE"
                      ? "HỐ ĐEN VŨ TRỤ! HÚT SẠCH BÀI"
                      : "CẢNH BÁO! LÁ NGUY HIỂM ĐÃ LẬT NGỬA"}
                </p>
                <p className="text-xs font-extrabold leading-snug text-white">
                  {bombNotice.detailVi}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setBombNotice(null)}
                className="shrink-0 self-start rounded-lg border border-white/15 bg-black/30 hover:bg-black/50 px-2 py-0.5 text-[11px] font-bold text-slate-200 cursor-pointer"
                aria-label="Đóng cảnh báo bom"
              >
                ✕
              </button>
            </div>
          </div>
        )}

      {/* Multi-Card Combo / Purrfect Boost Showcase Banner (shows ALL played cards to everyone) */}
      {comboNotice && !stealNotice && !bombNotice && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 w-[min(94vw,460px)] pointer-events-none">
          <div
            className={`pointer-events-auto rounded-2xl border backdrop-blur-md p-2.5 sm:p-3 shadow-2xl space-y-2 ${
              comboNotice.comboKind === "COMBO_5"
                ? "border-emerald-400/85 bg-emerald-950/92 text-emerald-50"
                : comboNotice.comboKind === "COMBO_3"
                  ? "border-purple-400/85 bg-purple-950/92 text-purple-50"
                  : comboNotice.comboKind === "BOOST"
                    ? "border-amber-400/85 bg-amber-950/92 text-amber-50"
                    : "border-sky-400/85 bg-slate-900/94 text-sky-50"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 text-left">
                <p
                  className={`text-[10.5px] font-black uppercase tracking-wider ${
                    comboNotice.comboKind === "COMBO_5"
                      ? "text-emerald-300"
                      : comboNotice.comboKind === "COMBO_3"
                        ? "text-purple-300"
                        : comboNotice.comboKind === "BOOST"
                          ? "text-amber-300"
                          : "text-sky-300"
                  }`}
                >
                  {comboNotice.comboKind === "COMBO_5"
                    ? "COMBO 5 LÁ KHÁC NHAU (TRỤC VỚT TỪ MỘ)"
                    : comboNotice.comboKind === "COMBO_3"
                      ? `COMBO 3 LÁ${
                          comboNotice.wantedCardType
                            ? ` — ĐÒI [${IK_CARD_META[comboNotice.wantedCardType].shortVi.toUpperCase()}]`
                            : ""
                        }`
                      : comboNotice.comboKind === "BOOST"
                        ? "PURRFECT BOOST (+1 HIỆU ỨNG)"
                        : "COMBO 2 LÁ (CƯỚP 1 LÁ NGẪU NHIÊN)"}
                </p>
                <p className="text-xs font-extrabold text-white leading-snug">
                  <span className="text-amber-300">
                    {comboNotice.actorName}
                  </span>{" "}
                  vừa đánh {comboNotice.cards.length} lá
                  {comboNotice.targetName ? (
                    <>
                      {" "}
                      nhắm vào{" "}
                      <span className="text-rose-300">
                        {comboNotice.targetName}
                      </span>
                    </>
                  ) : null}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setComboNotice(null)}
                className="shrink-0 rounded-lg border border-white/15 bg-black/30 hover:bg-black/50 px-2 py-0.5 text-[11px] font-bold text-slate-200 cursor-pointer"
                aria-label="Đóng thông báo Combo"
              >
                ✕
              </button>
            </div>

            <div className="flex items-start justify-center gap-1.5 sm:gap-2 overflow-x-auto pb-0.5">
              {comboNotice.cards.map((c, idx) => {
                const cMeta = IK_CARD_META[c.type];
                const mid = (comboNotice.cards.length - 1) / 2;
                const tiltDeg = (idx - mid) * 3;
                return (
                  <div
                    key={`${c.id}-${idx}`}
                    className="shrink-0 w-14 sm:w-16 flex flex-col items-center gap-1"
                    style={{ transform: `rotate(${tiltDeg}deg)` }}
                  >
                    <div className="w-full aspect-[5/7] rounded-lg overflow-hidden border border-white/30 bg-slate-950 shadow-lg">
                      <div
                        role="img"
                        aria-label={cMeta.nameVi}
                        className="w-full h-full"
                        style={getIkCardSpriteBgStyle(c.type, c.id)}
                      />
                    </div>
                    <span className="w-full text-center text-[9.5px] font-bold text-slate-100 leading-tight truncate">
                      {cMeta.shortVi}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Stolen Card Alert Toast (shows exact card stolen from you or taken by you) */}
      {stealNotice && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 w-[min(92vw,380px)] pointer-events-auto">
          <div
            className={`rounded-2xl border backdrop-blur-md p-2.5 sm:p-3 shadow-2xl flex items-center gap-3 ${
              stealNotice.role === "victim"
                ? stealNotice.fromTower
                  ? "border-amber-400/80 bg-amber-950/92 text-amber-50"
                  : "border-rose-500/85 bg-rose-950/92 text-rose-50"
                : "border-sky-400/80 bg-slate-900/94 text-slate-50"
            }`}
          >
            {stealNotice.card ? (
              <div className="shrink-0 w-12 sm:w-14 aspect-[5/7] rounded-lg overflow-hidden border border-white/25 bg-slate-950 shadow-lg">
                <div
                  role="img"
                  aria-label={IK_CARD_META[stealNotice.card.type].nameVi}
                  className="w-full h-full"
                  style={getIkCardSpriteBgStyle(
                    stealNotice.card.type,
                    stealNotice.card.id
                  )}
                />
              </div>
            ) : (
              <div className="shrink-0 w-12 sm:w-14 aspect-[5/7] rounded-lg overflow-hidden border border-amber-400/50 bg-slate-950 shadow-lg">
                <div
                  role="img"
                  aria-label="Lá trong Tháp Quyền Lực"
                  className="w-full h-full"
                  style={getIkCardSpriteBgStyle("back")}
                />
              </div>
            )}

            <div className="flex-1 min-w-0 text-left space-y-0.5">
              <p
                className={`text-[10.5px] font-black uppercase tracking-wider ${
                  stealNotice.role === "victim"
                    ? stealNotice.fromTower
                      ? "text-amber-300"
                      : "text-rose-300"
                    : "text-sky-300"
                }`}
              >
                {stealNotice.role === "victim"
                  ? stealNotice.fromTower
                    ? "Tháp Quyền Lực Đã Chắn Đòn"
                    : "Bạn Vừa Bị Cướp Bài"
                  : "Cướp Bài Thành Công"}
              </p>
              <p className="text-xs font-extrabold leading-snug text-white">
                {stealNotice.role === "victim" ? (
                  stealNotice.fromTower ? (
                    <>
                      <span className="text-amber-300">
                        {stealNotice.otherName}
                      </span>{" "}
                      phải rút mù 1 lá từ đỉnh Tháp thay vì lấy bài trên tay
                      bạn.
                    </>
                  ) : (
                    <>
                      <span className="text-amber-300">
                        {stealNotice.otherName}
                      </span>{" "}
                      đã lấy lá{" "}
                      <span className="text-rose-200 underline decoration-rose-400/70">
                        {stealNotice.card
                          ? IK_CARD_META[stealNotice.card.type].nameVi
                          : "1 lá bài"}
                      </span>{" "}
                      từ tay bạn!
                    </>
                  )
                ) : (
                  <>
                    Bạn vừa lấy lá{" "}
                    <span className="text-amber-300">
                      {stealNotice.card
                        ? IK_CARD_META[stealNotice.card.type].nameVi
                        : "1 lá bài"}
                    </span>{" "}
                    từ {stealNotice.otherName}!
                  </>
                )}
              </p>
              {stealNotice.card && (
                <p className="text-[10.5px] text-slate-300/90 truncate">
                  {IK_CARD_META[stealNotice.card.type].subtitleVi}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => setStealNotice(null)}
              className="shrink-0 self-start rounded-lg border border-white/15 bg-black/30 hover:bg-black/50 px-2 py-0.5 text-[11px] font-bold text-slate-200 cursor-pointer"
              aria-label="Đóng thông báo"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* 1s Hold Vietnamese Card Info Overlay */}
      {inspectedCard && inspectedMeta && (
        <div
          onClick={() => setInspectedCard(null)}
          className="absolute inset-0 z-40 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border border-amber-400/50 bg-slate-900/95 p-3 sm:p-5 shadow-2xl flex flex-col [@media(min-width:440px)]:flex-row items-center [@media(min-width:440px)]:items-start gap-3 sm:gap-4"
          >
            {/* Enlarged Card Preview */}
            <div className="shrink-0 w-28 [@media(max-height:460px)]:w-24 sm:w-40 aspect-[5/7] rounded-xl overflow-hidden border-2 border-slate-700 bg-slate-950 shadow-xl flex items-center justify-center">
              {inspectedSpriteStyle ? (
                <div
                  role="img"
                  aria-label={inspectedMeta.nameVi}
                  className="w-full h-full"
                  style={inspectedSpriteStyle}
                />
              ) : (
                <div
                  className="w-full h-full flex flex-col items-center justify-center p-3 text-center gap-2"
                  style={{
                    background: `linear-gradient(155deg, ${inspectedMeta.colorHex}, ${inspectedMeta.secondaryHex})`,
                  }}
                >
                  <span className="text-4xl">{inspectedMeta.emoji}</span>
                  <span className="text-xs font-extrabold uppercase tracking-wide text-white">
                    {inspectedMeta.shortVi}
                  </span>
                </div>
              )}
            </div>

            {/* Vietnamese Rule Dossier */}
            <div className="flex-1 min-w-0 space-y-2.5 text-left">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-extrabold text-amber-300 leading-snug">
                    {inspectedMeta.nameVi}
                  </h3>
                  <p className="text-xs font-semibold text-slate-300 mt-0.5">
                    {inspectedMeta.subtitleVi}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedCard(null)}
                  className="shrink-0 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-xs font-bold text-slate-200 cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className="rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold text-white"
                  style={{ backgroundColor: inspectedMeta.colorHex }}
                >
                  {CATEGORY_LABEL_VI[inspectedMeta.category]}
                </span>
                <span className="rounded-full border border-slate-700 bg-slate-800/90 px-2.5 py-0.5 text-[10.5px] font-bold text-slate-300">
                  {inspectedPackLabel}
                </span>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/85 p-3 space-y-1.5">
                <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-sky-400">
                  Chức Năng Lá Bài
                </p>
                <p className="text-xs sm:text-[13px] text-slate-100 leading-relaxed">
                  {inspectedMeta.ruleVi}
                </p>
              </div>

              {inspectedMeta.needsTargetSeat && (
                <p className="text-[11px] font-semibold text-amber-300/90">
                  Lưu ý: Bấm chọn 1 đối thủ ở hàng trên cùng làm mục tiêu trước
                  khi đánh lá này.
                </p>
              )}
              {inspectedCard.type === "imploding_kitten" &&
                inspectedCard.faceUp && (
                  <p className="text-[11px] font-extrabold text-fuchsia-300">
                    Cảnh báo: Mèo Hố Đen đang ở trạng thái LẬT NGỬA — rút phải
                    sẽ nổ ngay lập tức, không thể Tháo Ngòi!
                  </p>
                )}

              <p className="text-[10.5px] text-slate-500 pt-0.5">
                Bấm ra ngoài hoặc nhấn ESC để đóng.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
