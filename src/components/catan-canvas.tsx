"use client";

import React, { useEffect, useRef } from "react";
import {
  CATAN_RESOURCE_LABELS_VI,
  CATAN_RESOURCES,
  type CatanPlayerView,
  type CatanResource,
  type CatanResourceBundle,
} from "@/cartridges/catan";
import {
  CATAN_ART_URLS,
  drawCatanBuilding,
  drawCatanDevBackIcon,
  drawCatanDie,
  drawCatanHarbor,
  drawCatanPieceIcon,
  drawCatanResourceToken,
  drawCatanRoad,
  drawCatanRobber,
  drawCatanRoundedRect,
  drawCatanSummaryCard,
  drawCatanTerrainHex,
  drawCatanTradeIcon,
  drawCatanWaterHex,
  getCatanImage,
  getOwnerColorHex,
  tracePointyHexPath,
} from "@/canvas/catan-art";

const OUTER_WATER_RING: Array<{ q: number; r: number }> = (() => {
  const ring: Array<{ q: number; r: number }> = [];
  for (let q = -3; q <= 3; q++) {
    for (let r = -3; r <= 3; r++) {
      const s = -q - r;
      if (Math.max(Math.abs(q), Math.abs(r), Math.abs(s)) === 3) {
        ring.push({ q, r });
      }
    }
  }
  return ring;
})();

export interface CatanTourRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CatanTourAnchors {
  players?: CatanTourRect;
  island?: CatanTourRect;
  resources?: CatanTourRect;
  trade?: CatanTourRect;
  actions?: CatanTourRect;
  diceBadge?: CatanTourRect;
}

interface BoardHitTarget {
  kind: "vertex" | "edge" | "hex";
  id: number;
  x: number;
  y: number;
  radius: number;
}

interface UiHitTarget {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  enabled: boolean;
  onClick: () => void;
}

interface FlyingResourceFx {
  hexId: number;
  resource: CatanResource;
  startMs: number;
  durMs: number;
  offsetIdx: number;
}

interface ResourceBounceFx {
  delta: number;
  startMs: number;
  durMs: number;
}

interface BuildPulseFx {
  nx: number;
  ny: number;
  color: string;
  startMs: number;
  durMs: number;
  maxScale?: number;
  pillar?: boolean;
}

interface SparkFx {
  nx: number;
  ny: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  startMs: number;
  durMs: number;
}

interface CalloutFx {
  nx: number;
  ny: number;
  text: string;
  bg: string;
  fg: string;
  border: string;
  startMs: number;
  durMs: number;
  large?: boolean;
}

interface BuildingDropFx {
  vertexId: number;
  startMs: number;
  durMs: number;
}

interface RoadSweepFx {
  edgeId: number;
  startMs: number;
  durMs: number;
}

interface RobberLeapFx {
  fromHexId: number;
  toHexId: number;
  startMs: number;
  durMs: number;
}

interface ConfettiFx {
  xFrac: number;
  yFrac: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  w: number;
  h: number;
  color: string;
}

function easeOutCubic(x: number): number {
  const c = Math.max(0, Math.min(1, x));
  return 1 - Math.pow(1 - c, 3);
}

function easeOutBack(x: number): number {
  const c = Math.max(0, Math.min(1, x));
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) {
    cut = cut.slice(0, -1);
  }
  return `${cut}…`;
}

export interface CatanCanvasHudProps {
  viewerSeatNo: number | null;
  buildMode: "road" | "settlement" | "city" | null;
  statusHeadline: string;
  remainingSec: number | null;
  busy: boolean;
  isHost: boolean;
  hasActiveTrade: boolean;
  canBuildRoad: boolean;
  canBuildSettlement: boolean;
  canBuildCity: boolean;
  canBuyDev: boolean;
  canPlayKnightNow: boolean;
  onInspectResource: (resource: CatanResource) => void;
  onInspectSummary: () => void;
  onToggleBuildMode: (mode: "road" | "settlement" | "city" | null) => void;
  onBuyDevCard: () => void;
  onOpenDevModal: () => void;
  onOpenTradeModal: () => void;
  onRollDice: () => void;
  onPlayKnight: () => void;
  onStealFrom: (targetSeatNo: number) => void;
  onSkipNeutral: () => void;
  onEndTurn: () => void;
  onRematch: () => void;
  onOpenTour: () => void;
}

export interface CatanCanvasProps {
  view: CatanPlayerView | null;
  highlightedVertexIds: number[];
  highlightedEdgeIds: number[];
  highlightedHexIds: number[];
  onClickVertex?: (vertexId: number) => void;
  onClickEdge?: (edgeId: number) => void;
  onClickHex?: (hexId: number) => void;
  tourAnchorsRef?: React.MutableRefObject<CatanTourAnchors>;
  hud?: CatanCanvasHudProps;
}

export function CatanCanvas({
  view,
  highlightedVertexIds,
  highlightedEdgeIds,
  highlightedHexIds,
  onClickVertex,
  onClickEdge,
  onClickHex,
  tourAnchorsRef,
  hud,
}: CatanCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const boardHitsRef = useRef<BoardHitTarget[]>([]);
  const uiHitsRef = useRef<UiHitTarget[]>([]);
  const hoveredBoardRef = useRef<{ kind: "vertex" | "edge" | "hex"; id: number } | null>(
    null
  );
  const hoveredUiIdRef = useRef<string | null>(null);
  const resourceSlotPosRef = useRef<Partial<Record<CatanResource, { x: number; y: number }>>>(
    {}
  );

  const lastSeqRef = useRef<number>(0);
  const prevRobberHexRef = useRef<number | null>(null);
  const prevLongestRoadRef = useRef<number | null>(null);
  const prevLargestArmyRef = useRef<number | null>(null);
  const prevMyResRef = useRef<CatanResourceBundle | null>(null);

  const rollAnimStartRef = useRef<number>(0);
  const shakeRef = useRef<{ startMs: number; durMs: number; mag: number } | null>(
    null
  );
  const producingHexesRef = useRef<Map<number, number>>(new Map());
  const flyingResRef = useRef<FlyingResourceFx[]>([]);
  const resBounceRef = useRef<Partial<Record<CatanResource, ResourceBounceFx>>>({});
  const pulsesRef = useRef<BuildPulseFx[]>([]);
  const sparksRef = useRef<SparkFx[]>([]);
  const calloutsRef = useRef<CalloutFx[]>([]);
  const buildingDropsRef = useRef<Map<number, BuildingDropFx>>(new Map());
  const roadSweepsRef = useRef<Map<number, RoadSweepFx>>(new Map());
  const robberLeapRef = useRef<RobberLeapFx | null>(null);
  const confettiRef = useRef<ConfettiFx[]>([]);
  const statusBannerRef = useRef<{
    text: string;
    shownAtMs: number;
    dismissed: boolean;
  }>({
    text: "",
    shownAtMs: 0,
    dismissed: false,
  });

  const propsRef = useRef({
    view,
    highlightedVertexIds,
    highlightedEdgeIds,
    highlightedHexIds,
    onClickVertex,
    onClickEdge,
    onClickHex,
    tourAnchorsRef,
    hud,
  });

  useEffect(() => {
    propsRef.current = {
      view,
      highlightedVertexIds,
      highlightedEdgeIds,
      highlightedHexIds,
      onClickVertex,
      onClickEdge,
      onClickHex,
      tourAnchorsRef,
      hud,
    };
  });

  useEffect(() => {
    if (!view) {
      prevRobberHexRef.current = null;
      prevLongestRoadRef.current = null;
      prevLargestArmyRef.current = null;
      prevMyResRef.current = null;
      confettiRef.current = [];
      return;
    }

    const now = performance.now();

    // Track viewer's resource changes -> bounce + delta badge directly on in-Canvas circular tokens!
    const viewerSeat = hud?.viewerSeatNo ?? view.viewerSeatNo;
    const me =
      viewerSeat !== null
        ? view.players.find((p) => p.seatNo === viewerSeat) ?? null
        : null;
    if (me?.myResources) {
      const prev = prevMyResRef.current;
      prevMyResRef.current = { ...me.myResources };
      if (prev) {
        for (const r of CATAN_RESOURCES) {
          const d = me.myResources[r] - prev[r];
          if (d !== 0) {
            resBounceRef.current[r] = {
              delta: d,
              startMs: now,
              durMs: 1100,
            };
          }
        }
      }
    }

    const spawnSparks = (
      nx: number,
      ny: number,
      count: number,
      colors: string[],
      speed = 1.65,
      durMs = 680
    ) => {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (i % 3) * 0.17;
        const spd = speed * (0.55 + ((i * 37) % 10) * 0.08);
        sparksRef.current.push({
          nx,
          ny,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 2.5 + (i % 3) * 1.1,
          color: colors[i % colors.length],
          startMs: now,
          durMs,
        });
      }
    };

    if (view.step === "MatchOver" && confettiRef.current.length === 0) {
      const palette = ["#facc15", "#ef4444", "#3b82f6", "#4ade80", "#f8fafc", "#a855f7"];
      confettiRef.current = Array.from({ length: 56 }, (_, i) => ({
        xFrac: (i * 0.173) % 1,
        yFrac: -0.05 - ((i * 0.09) % 0.65),
        vx: ((i % 7) - 3) * 0.016,
        vy: 0.16 + (i % 5) * 0.04,
        rot: i * 0.7,
        vrot: (i % 2 === 0 ? 1 : -1) * (2.5 + (i % 4)),
        w: 6.5,
        h: 3.8,
        color: palette[i % palette.length],
      }));
    } else if (view.step !== "MatchOver" && confettiRef.current.length > 0) {
      confettiRef.current = [];
    }

    // Detect Robber movement -> parabolic leap + crimson landing shockwave & shake
    if (
      prevRobberHexRef.current !== null &&
      prevRobberHexRef.current !== view.robberHexId
    ) {
      robberLeapRef.current = {
        fromHexId: prevRobberHexRef.current,
        toHexId: view.robberHexId,
        startMs: now,
        durMs: 520,
      };
      const destHex = view.hexes[view.robberHexId];
      if (destHex) {
        pulsesRef.current.push({
          nx: destHex.cx,
          ny: destHex.cy,
          color: "#f43f5e",
          startMs: now + 420,
          durMs: 650,
          maxScale: 1.25,
        });
        spawnSparks(
          destHex.cx,
          destHex.cy,
          14,
          ["#f43f5e", "#475569", "#fb7185"],
          1.7,
          620
        );
        shakeRef.current = { startMs: now + 420, durMs: 220, mag: 3.5 };
        calloutsRef.current.push({
          nx: destHex.cx,
          ny: destHex.cy - 0.55,
          text: "TÊN CƯỚP!",
          bg: "rgba(136, 19, 55, 0.92)",
          fg: "#ffe4e6",
          border: "#fb7185",
          startMs: now + 320,
          durMs: 1100,
        });
      }
    }
    prevRobberHexRef.current = view.robberHexId;

    // Detect Longest Road or Largest Army title changes -> golden fireworks banner!
    if (
      view.longestRoadSeatNo !== null &&
      view.longestRoadSeatNo !== prevLongestRoadRef.current
    ) {
      const winner = view.players.find((p) => p.seatNo === view.longestRoadSeatNo);
      pulsesRef.current.push({
        nx: 0,
        ny: 0,
        color: "#facc15",
        startMs: now,
        durMs: 850,
        maxScale: 2.3,
      });
      spawnSparks(0, 0, 22, ["#facc15", "#fef08a", "#fb923c", "#ffffff"], 2.8, 900);
      calloutsRef.current.push({
        nx: 0,
        ny: -1.1,
        text: `CON ĐƯỜNG DÀI NHẤT (+2 ĐCT) • ${winner?.displayName ?? ""}`,
        bg: "rgba(120, 53, 15, 0.94)",
        fg: "#fef08a",
        border: "#facc15",
        startMs: now,
        durMs: 1900,
        large: true,
      });
    }
    prevLongestRoadRef.current = view.longestRoadSeatNo;

    if (
      view.largestArmySeatNo !== null &&
      view.largestArmySeatNo !== prevLargestArmyRef.current
    ) {
      const winner = view.players.find((p) => p.seatNo === view.largestArmySeatNo);
      pulsesRef.current.push({
        nx: 0,
        ny: 0,
        color: "#c084fc",
        startMs: now,
        durMs: 850,
        maxScale: 2.3,
      });
      spawnSparks(0, 0, 22, ["#c084fc", "#facc15", "#e9d5ff", "#ffffff"], 2.8, 900);
      calloutsRef.current.push({
        nx: 0,
        ny: -0.4,
        text: `QUÂN ĐỘI LỚN NHẤT (+2 ĐCT) • ${winner?.displayName ?? ""}`,
        bg: "rgba(88, 28, 135, 0.94)",
        fg: "#f3e8ff",
        border: "#c084fc",
        startMs: now,
        durMs: 1900,
        large: true,
      });
    }
    prevLargestArmyRef.current = view.largestArmySeatNo;

    if (view.actionSeq !== lastSeqRef.current && view.lastAction) {
      lastSeqRef.current = view.actionSeq;
      const act = view.lastAction;
      const colorMap = new Map<number, string>();
      for (const p of view.players) colorMap.set(p.seatNo, p.colorHex);

      // 1. Dice roll VFX
      if (act.kind === "roll") {
        rollAnimStartRef.current = now;
        const sum = act.dice ? act.dice[0] + act.dice[1] : null;
        if (sum !== null) {
          const isSeven = sum === 7;
          if (isSeven) {
            shakeRef.current = { startMs: now + 180, durMs: 280, mag: 4.2 };
            const rHex = view.hexes[view.robberHexId];
            if (rHex) {
              pulsesRef.current.push({
                nx: rHex.cx,
                ny: rHex.cy,
                color: "#f43f5e",
                startMs: now + 180,
                durMs: 750,
                maxScale: 1.5,
              });
            }
          } else {
            // Highlight & pulse EVERY hex matching the rolled number (even if no building yet or blocked by Robber!)
            for (const h of view.hexes) {
              if (h.numberToken === sum) {
                const blocked = h.id === view.robberHexId;
                producingHexesRef.current.set(h.id, now + 140);
                pulsesRef.current.push({
                  nx: h.cx,
                  ny: h.cy,
                  color: blocked ? "#f43f5e" : "#fde047",
                  startMs: now + 160,
                  durMs: 820,
                  maxScale: 1.15,
                });
                spawnSparks(
                  h.cx,
                  h.cy,
                  blocked ? 10 : 12,
                  blocked ? ["#f43f5e", "#fb7185"] : ["#fde047", "#fef08a", "#ffffff"],
                  1.45,
                  660
                );
              }
            }
          }
          calloutsRef.current.push({
            nx: 0,
            ny: -0.2,
            text: isSeven ? "RA SỐ 7 • TÊN CƯỚP!" : `XÚC XẮC: ${sum}`,
            bg: isSeven ? "rgba(159, 18, 57, 0.94)" : "rgba(15, 23, 42, 0.9)",
            fg: isSeven ? "#ffe4e6" : "#fef08a",
            border: isSeven ? "#fb7185" : "#facc15",
            startMs: now + 260,
            durMs: 1250,
            large: true,
          });
        }
      }

      // 2. Settlement / City / Neutral Settlement build VFX
      if (
        (act.kind === "build_settlement" ||
          act.kind === "build_city" ||
          act.kind === "setup" ||
          act.kind === "neutral") &&
        act.vertexId !== undefined
      ) {
        const v = view.vertices[act.vertexId];
        if (v) {
          const owner = v.building?.owner ?? act.actorSeatNo ?? 1;
          const col = getOwnerColorHex(owner, colorMap);
          const isCity = act.kind === "build_city";
          buildingDropsRef.current.set(v.id, {
            vertexId: v.id,
            startMs: now,
            durMs: isCity ? 520 : 440,
          });
          pulsesRef.current.push({
            nx: v.x,
            ny: v.y,
            color: isCity ? "#facc15" : col,
            startMs: now,
            durMs: 720,
            maxScale: isCity ? 1.3 : 0.9,
            pillar: isCity,
          });
          pulsesRef.current.push({
            nx: v.x,
            ny: v.y,
            color: "#ffffff",
            startMs: now + 90,
            durMs: 560,
            maxScale: isCity ? 0.95 : 0.62,
          });
          spawnSparks(
            v.x,
            v.y,
            isCity ? 18 : 11,
            isCity ? ["#facc15", "#fef08a", "#ffffff", col] : [col, "#fef08a", "#ffffff"],
            isCity ? 1.85 : 1.35,
            isCity ? 760 : 580
          );
          if (isCity) {
            shakeRef.current = { startMs: now, durMs: 160, mag: 2.4 };
          }
          if (act.kind !== "neutral") {
            calloutsRef.current.push({
              nx: v.x,
              ny: v.y - 0.55,
              text: isCity ? "THÀNH PHỐ +1 ĐCT (×2)" : "+1 ĐCT",
              bg: isCity ? "rgba(146, 64, 14, 0.94)" : "rgba(15, 23, 42, 0.88)",
              fg: "#fef08a",
              border: isCity ? "#facc15" : col,
              startMs: now + 60,
              durMs: 1150,
            });
          }
        }
      }

      // 3. Road / Setup Road / Neutral Road build VFX
      if (
        (act.kind === "build_road" ||
          act.kind === "setup" ||
          act.kind === "neutral") &&
        act.edgeId !== undefined
      ) {
        const e = view.edges[act.edgeId];
        if (e) {
          const v1 = view.vertices[e.v1];
          const v2 = view.vertices[e.v2];
          if (v1 && v2) {
            const owner = e.roadOwner ?? act.actorSeatNo ?? 1;
            const col = getOwnerColorHex(owner, colorMap);
            const mx = (v1.x + v2.x) / 2;
            const my = (v1.y + v2.y) / 2;
            roadSweepsRef.current.set(e.id, {
              edgeId: e.id,
              startMs: now,
              durMs: 360,
            });
            pulsesRef.current.push({
              nx: mx,
              ny: my,
              color: col,
              startMs: now + 80,
              durMs: 600,
              maxScale: 0.72,
            });
            spawnSparks(mx, my, 8, [col, "#fde68a", "#ffffff"], 1.15, 520);
          }
        }
      }

      // 4. Steal / Trade / Dev Card VFX
      if (act.kind === "steal") {
        const rHex = view.hexes[view.robberHexId];
        const sx = rHex?.cx ?? 0;
        const sy = rHex?.cy ?? 0;
        spawnSparks(sx, sy, 12, ["#fb7185", "#facc15", "#ffffff"], 1.6, 620);
        calloutsRef.current.push({
          nx: sx,
          ny: sy - 0.65,
          text: "CƯỚP +1 TÀI NGUYÊN!",
          bg: "rgba(136, 19, 55, 0.92)",
          fg: "#ffe4e6",
          border: "#fb7185",
          startMs: now,
          durMs: 1200,
        });
      } else if (act.kind === "trade" && act.labelVi.includes("đổi")) {
        pulsesRef.current.push({
          nx: 0,
          ny: 0.5,
          color: "#38bdf8",
          startMs: now,
          durMs: 640,
          maxScale: 1.1,
        });
        spawnSparks(0, 0.5, 14, ["#38bdf8", "#facc15", "#4ade80"], 1.7, 650);
        calloutsRef.current.push({
          nx: 0,
          ny: 0.2,
          text: "GIAO THƯƠNG CẢNG / NGÂN HÀNG!",
          bg: "rgba(12, 74, 110, 0.92)",
          fg: "#bae6fd",
          border: "#38bdf8",
          startMs: now,
          durMs: 1150,
        });
      } else if (act.kind === "trade" && act.labelVi.includes("chốt")) {
        pulsesRef.current.push({
          nx: 0,
          ny: 0.5,
          color: "#4ade80",
          startMs: now,
          durMs: 700,
          maxScale: 1.4,
        });
        spawnSparks(0, 0.5, 18, ["#4ade80", "#facc15", "#ffffff"], 2.0, 740);
        calloutsRef.current.push({
          nx: 0,
          ny: 0.1,
          text: "CHỐT GIAO THƯƠNG THÀNH CÔNG!",
          bg: "rgba(6, 78, 59, 0.94)",
          fg: "#bbf7d0",
          border: "#4ade80",
          startMs: now,
          durMs: 1350,
          large: true,
        });
      } else if (act.kind === "buy_dev") {
        spawnSparks(0, 0.8, 12, ["#c084fc", "#facc15", "#ffffff"], 1.5, 620);
        calloutsRef.current.push({
          nx: 0,
          ny: 0.6,
          text: "+1 THẺ PHÁT TRIỂN",
          bg: "rgba(76, 29, 149, 0.92)",
          fg: "#ede9fe",
          border: "#a78bfa",
          startMs: now,
          durMs: 1100,
        });
      } else if (act.kind === "play_dev") {
        const isMono = act.labelVi.includes("Độc Quyền");
        if (isMono) {
          shakeRef.current = { startMs: now, durMs: 220, mag: 3.2 };
        }
        pulsesRef.current.push({
          nx: 0,
          ny: 0,
          color: "#a855f7",
          startMs: now,
          durMs: 760,
          maxScale: 1.8,
        });
        spawnSparks(0, 0, 18, ["#c084fc", "#facc15", "#38bdf8", "#ffffff"], 2.3, 780);
      }

      // 5. Producing Hex Glow & Flying Resource Tokens
      if (act.yields && act.yields.length > 0) {
        act.yields.forEach((y, idx) => {
          producingHexesRef.current.set(y.hexId, now);
          flyingResRef.current.push({
            hexId: y.hexId,
            resource: y.resource,
            startMs: now + 120 + idx * 70,
            durMs: 840,
            offsetIdx: idx,
          });
        });
      }
    }
  }, [view, hud?.viewerSeatNo]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let rafId = 0;
    let resizeRafId = 0;
    let width = 320;
    let height = 240;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const nextW = Math.max(240, Math.floor(rect.width));
      const nextH = Math.max(160, Math.floor(rect.height));
      if (nextW === width && nextH === height) return;
      width = nextW;
      height = nextH;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      const ctx = canvas.getContext("2d");
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(resizeRafId);
      resizeRafId = requestAnimationFrame(resize);
    });
    ro.observe(container);

    const render = (nowMs: number) => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const {
        view: curView,
        highlightedVertexIds: hlVerts,
        highlightedEdgeIds: hlEdges,
        highlightedHexIds: hlHexes,
        tourAnchorsRef: anchorsOut,
        hud: curHud,
      } = propsRef.current;

      const t = nowMs / 1000;
      const pulse = (Math.sin(t * 4.8) + 1) * 0.5;
      const boardHits: BoardHitTarget[] = [];
      const uiHits: UiHitTarget[] = [];
      const localAnchors: CatanTourAnchors = {};

      // Rich sunlit ocean backdrop
      const oceanGrad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        15,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.72
      );
      oceanGrad.addColorStop(0, "#0284c7");
      oceanGrad.addColorStop(0.55, "#0369a1");
      oceanGrad.addColorStop(1, "#0c4a6e");
      ctx.fillStyle = oceanGrad;
      ctx.fillRect(0, 0, width, height);

      // Gentle animated ocean wave rings around island
      ctx.save();
      const baseR = Math.min(width, height) * 0.44;
      for (let w = 0; w < 3; w++) {
        const waveR = baseR * (0.94 + w * 0.1 + Math.sin(t * 1.1 + w * 1.4) * 0.015);
        ctx.beginPath();
        ctx.arc(width * 0.5, height * 0.5, waveR, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(186, 230, 253, ${0.14 - w * 0.035})`;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();

      if (!curView) {
        // Full-bleed Catan sunset lobby background with aspect-preserving cover crop (desktop, portrait & landscape!)
        const bgImg = getCatanImage(CATAN_ART_URLS.lobbyBg);
        if (bgImg) {
          const imgRatio = bgImg.naturalWidth / bgImg.naturalHeight;
          const canvasRatio = width / height;
          let sx = 0;
          let sy = 0;
          let sw = bgImg.naturalWidth;
          let sh = bgImg.naturalHeight;
          if (canvasRatio > imgRatio) {
            sh = bgImg.naturalWidth / canvasRatio;
            sy = (bgImg.naturalHeight - sh) * 0.48;
          } else {
            sw = bgImg.naturalHeight * canvasRatio;
            sx = (bgImg.naturalWidth - sw) * 0.42;
          }
          ctx.drawImage(bgImg, sx, sy, sw, sh, 0, 0, width, height);
        }

        // Subtle warm sunset vignette top & bottom for crisp title and floating lobby bar readability
        const topShade = ctx.createLinearGradient(0, 0, 0, height * 0.34);
        topShade.addColorStop(0, "rgba(15, 10, 5, 0.58)");
        topShade.addColorStop(1, "rgba(15, 10, 5, 0)");
        ctx.fillStyle = topShade;
        ctx.fillRect(0, 0, width, height * 0.34);

        const botShade = ctx.createLinearGradient(0, height * 0.62, 0, height);
        botShade.addColorStop(0, "rgba(15, 10, 5, 0)");
        botShade.addColorStop(1, "rgba(15, 10, 5, 0.72)");
        ctx.fillStyle = botShade;
        ctx.fillRect(0, height * 0.62, width, height * 0.38);

        // Gentle floating golden sun-motes across the Catan sunset valley
        ctx.save();
        for (let i = 0; i < 22; i++) {
          const mx = ((i * 0.137 + t * (0.012 + (i % 4) * 0.004)) % 1.06 - 0.03) * width;
          const my =
            ((0.18 + ((i * 0.193) % 0.64) + Math.sin(t * 0.8 + i) * 0.025) % 1) * height;
          const mr = 1.6 + (i % 3) * 1.1;
          const alpha = 0.25 + ((Math.sin(t * 2.1 + i * 1.7) + 1) * 0.5) * 0.45;
          ctx.beginPath();
          ctx.arc(mx, my, mr, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(254, 240, 138, ${alpha})`;
          ctx.fill();
        }
        ctx.restore();

        // Crisp Catan Title Crest centered in upper sky (compact on short landscape viewports)
        const isShort = height <= 500;
        const titleSize = isShort
          ? Math.max(24, Math.min(34, width * 0.045))
          : Math.max(32, Math.min(54, width * 0.055));
        const titleY = isShort ? 30 : Math.max(46, height * 0.095);

        ctx.save();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.shadowColor = "rgba(69, 26, 3, 0.85)";
        ctx.shadowBlur = 14;
        ctx.shadowOffsetY = 3;
        ctx.font = `900 ${Math.round(titleSize)}px Georgia, 'Times New Roman', serif`;
        ctx.fillStyle = "#fef08a";
        ctx.strokeStyle = "#7c2d12";
        ctx.lineWidth = Math.max(3, titleSize * 0.085);
        ctx.strokeText("CATAN", width * 0.5, titleY);
        ctx.fillText("CATAN", width * 0.5, titleY);

        ctx.shadowBlur = 8;
        const subFontSize = isShort ? 10 : width < 460 ? 9.5 : 12.5;
        ctx.font = `800 ${subFontSize}px system-ui, sans-serif`;
        ctx.fillStyle = "#fde68a";
        ctx.fillText(
          "NHỮNG NGƯỜI KHAI HOANG • ĐẢO 19 Ô LỤC GIÁC • 9 CẢNG BIỂN",
          width * 0.5,
          titleY + titleSize * 0.62,
          width - 24
        );
        ctx.restore();

        boardHitsRef.current = [];
        uiHitsRef.current = [];
        rafId = requestAnimationFrame(render);
        return;
      }

      // Detect exact responsive mode per docs/agents/mobile-responsive.md
      const isLandscapeShort = width > height && height <= 500;
      const isPortrait = width < 720 && !isLandscapeShort;

      // Safe island viewport margins accounting for Left Vertical Resource Column + Bottom-Right Summary Card
      let boardLeft = 8;
      let boardRight = width - 8;
      let boardTop = curHud ? 62 : 10;
      let boardBottom = curHud ? height - 86 : height - 10;

      const summaryCardH = curHud
        ? isLandscapeShort
          ? Math.min(126, Math.max(76, Math.floor(height - 172)))
          : isPortrait
            ? 88
            : Math.min(214, Math.max(150, Math.floor(width * 0.14 * (573 / 450))))
        : 0;
      const summaryCardW = Math.round(summaryCardH * (450 / 573));

      if (curHud) {
        if (isLandscapeShort) {
          boardLeft = 64;
          boardRight = width - 124;
          boardTop = 34;
          boardBottom = height - 26;
        } else if (isPortrait) {
          boardLeft = 56;
          boardRight = width - 6;
          boardTop = 64;
          boardBottom = height - summaryCardH - 12;
        } else {
          boardLeft = 84;
          boardRight = width - Math.max(96, summaryCardW + 18);
          boardTop = 66;
          boardBottom = height - 88;
        }
      }

      // Compute micro-shake offset for impactful events
      let shakeX = 0;
      let shakeY = 0;
      const sk = shakeRef.current;
      if (sk) {
        if (nowMs >= sk.startMs && nowMs < sk.startMs + sk.durMs) {
          const decay = 1 - (nowMs - sk.startMs) / sk.durMs;
          shakeX = Math.sin(nowMs * 0.085) * sk.mag * decay;
          shakeY = Math.cos(nowMs * 0.11) * sk.mag * 0.7 * decay;
        } else if (nowMs >= sk.startMs + sk.durMs) {
          shakeRef.current = null;
        }
      }

      const availW = Math.max(120, boardRight - boardLeft);
      const availH = Math.max(120, boardBottom - boardTop);
      const scale = Math.min(availW / 11.4, availH / 11.0);
      const centerX = (boardLeft + boardRight) * 0.5;
      const centerY = (boardTop + boardBottom) * 0.5;
      const originX = centerX + shakeX;
      const originY = centerY + shakeY;

      const toPx = (x: number, y: number) => ({
        x: originX + x * scale,
        y: originY + y * scale,
      });

      const islandR = scale * 4.9;
      localAnchors.island = {
        x: Math.max(4, centerX - islandR),
        y: Math.max(4, centerY - islandR * 0.94),
        w: Math.min(width - 8, islandR * 2),
        h: Math.min(height - 8, islandR * 1.88),
      };

      const playerColors = new Map<number, string>();
      for (const p of curView.players) {
        playerColors.set(p.seatNo, p.colorHex);
      }

      // 0. Draw 18 Official Ocean Water Hexes framing the island coastline
      for (const wHex of OUTER_WATER_RING) {
        const wx = Math.sqrt(3) * (wHex.q + wHex.r / 2);
        const wy = 1.5 * wHex.r;
        const wp = toPx(wx, wy);
        drawCatanWaterHex(ctx, wp.x, wp.y, scale);
      }

      // 1. Draw 9 Official Harbor Ships & Piers
      for (const h of curView.harbors) {
        const hp = toPx(h.x, h.y);
        const v1p = toPx(curView.vertices[h.v1].x, curView.vertices[h.v1].y);
        const v2p = toPx(curView.vertices[h.v2].x, curView.vertices[h.v2].y);
        drawCatanHarbor(ctx, hp.x, hp.y, v1p.x, v1p.y, v2p.x, v2p.y, h.kind, scale);
      }

      // 2. Draw 19 Official Terrain Hexes (highlighting all hexes matching the rolled dice number!)
      const hlHexSet = new Set(hlHexes);
      const activeRollSum =
        curView.lastRoll &&
        curView.step !== "RollPhase" &&
        curView.step !== "SetupSettlement" &&
        curView.step !== "SetupRoad"
          ? curView.lastRoll[0] + curView.lastRoll[1]
          : null;
      const rolledHexIds: number[] = [];

      for (const hex of curView.hexes) {
        const hp = toPx(hex.cx, hex.cy);
        const prodStart = producingHexesRef.current.get(hex.id);
        let prodGlow = 0;
        if (prodStart !== undefined) {
          const age = nowMs - prodStart;
          if (age >= 0 && age < 1300) {
            prodGlow = Math.sin((age / 1300) * Math.PI);
          } else if (age >= 1300) {
            producingHexesRef.current.delete(hex.id);
          }
        }
        const isHl = hlHexSet.has(hex.id);
        const isHov =
          hoveredUiIdRef.current === null &&
          hoveredBoardRef.current?.kind === "hex" &&
          hoveredBoardRef.current.id === hex.id;
        const isRolled =
          activeRollSum !== null &&
          activeRollSum !== 7 &&
          hex.numberToken === activeRollSum;
        if (isRolled && !isHl) rolledHexIds.push(hex.id);

        drawCatanTerrainHex(ctx, hp.x, hp.y, scale, hex.terrain, hex.numberToken, {
          variant: hex.id,
          hasRobber: hex.id === curView.robberHexId,
          highlighted: isHl,
          hovered: isHov,
          producingGlow: prodGlow,
          rolledActive: isRolled,
          rolledPulse: pulse,
        });

        if (isHl) {
          boardHits.push({
            kind: "hex",
            id: hex.id,
            x: hp.x,
            y: hp.y,
            radius: scale * 0.72,
          });
        }
      }

      // 2b. Glowing border pass on rolled hexes so adjacent hex edges never cover the highlight!
      for (const hid of rolledHexIds) {
        const hex = curView.hexes[hid];
        if (!hex) continue;
        const hp = toPx(hex.cx, hex.cy);
        const blocked = hex.id === curView.robberHexId;
        ctx.save();
        tracePointyHexPath(ctx, hp.x, hp.y, scale - 1.2);
        ctx.lineWidth = 3.2 + pulse * 1.1;
        ctx.strokeStyle = blocked ? "#fb7185" : "#fde047";
        ctx.shadowColor = blocked
          ? "rgba(244, 63, 94, 0.9)"
          : "rgba(250, 204, 21, 0.95)";
        ctx.shadowBlur = 10 + pulse * 6;
        ctx.stroke();
        ctx.restore();
      }

      // 3. Draw Roads (with draw-in sweep animation)
      const hlEdgeSet = new Set(hlEdges);
      const roadThick = Math.max(4.5, scale * 0.145);
      for (const e of curView.edges) {
        const p1 = toPx(curView.vertices[e.v1].x, curView.vertices[e.v1].y);
        const p2 = toPx(curView.vertices[e.v2].x, curView.vertices[e.v2].y);
        if (e.roadOwner !== null) {
          const sweep = roadSweepsRef.current.get(e.id);
          let sweepProg = 1;
          let sweepTip = false;
          if (sweep) {
            const sp = (nowMs - sweep.startMs) / sweep.durMs;
            if (sp >= 1) {
              roadSweepsRef.current.delete(e.id);
            } else {
              sweepProg = easeOutCubic(sp);
              sweepTip = true;
            }
          }
          drawCatanRoad(
            ctx,
            p1.x,
            p1.y,
            p2.x,
            p2.y,
            getOwnerColorHex(e.roadOwner, playerColors),
            roadThick,
            e.roadOwner,
            sweepProg
          );
          if (sweepTip) {
            const tx = p1.x + (p2.x - p1.x) * sweepProg;
            const ty = p1.y + (p2.y - p1.y) * sweepProg;
            ctx.save();
            ctx.beginPath();
            ctx.arc(tx, ty, roadThick * 0.9, 0, Math.PI * 2);
            ctx.fillStyle = "rgba(254, 240, 138, 0.85)";
            ctx.fill();
            ctx.restore();
          }
        } else if (hlEdgeSet.has(e.id)) {
          const isHov =
            hoveredUiIdRef.current === null &&
            hoveredBoardRef.current?.kind === "edge" &&
            hoveredBoardRef.current.id === e.id;
          ctx.save();
          ctx.strokeStyle = isHov
            ? "#fef08a"
            : `rgba(250, 204, 21, ${0.55 + pulse * 0.4})`;
          ctx.lineWidth = isHov ? roadThick + 3 : roadThick + 1;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
          ctx.restore();

          boardHits.push({
            kind: "edge",
            id: e.id,
            x: (p1.x + p2.x) / 2,
            y: (p1.y + p2.y) / 2,
            radius: Math.max(14, scale * 0.3),
          });
        }
      }

      // 4. Draw Buildings (with spring drop-in)
      const hlVertSet = new Set(hlVerts);
      const bldSize = Math.max(13, scale * 0.36);
      for (const v of curView.vertices) {
        const vp = toPx(v.x, v.y);
        const isHl = hlVertSet.has(v.id);
        const isHov =
          hoveredUiIdRef.current === null &&
          hoveredBoardRef.current?.kind === "vertex" &&
          hoveredBoardRef.current.id === v.id;

        if (v.building) {
          const drop = buildingDropsRef.current.get(v.id);
          let yOff = 0;
          let scaleMult = 1;
          if (drop) {
            const dp = (nowMs - drop.startMs) / drop.durMs;
            if (dp >= 1) {
              buildingDropsRef.current.delete(v.id);
            } else {
              const ep = easeOutBack(dp);
              yOff = (1 - Math.min(1, dp * 1.45)) * -24;
              scaleMult = 0.55 + ep * 0.45;
            }
          }
          drawCatanBuilding(
            ctx,
            vp.x,
            vp.y + yOff,
            v.building.kind,
            getOwnerColorHex(v.building.owner, playerColors),
            bldSize * scaleMult,
            typeof v.building.owner !== "number",
            v.building.owner
          );
        }

        if (isHl) {
          const ringR = Math.max(9, scale * 0.24) + (isHov ? 2.5 : pulse * 2.2);
          ctx.save();
          ctx.beginPath();
          ctx.arc(vp.x, vp.y, ringR, 0, Math.PI * 2);
          ctx.fillStyle = isHov
            ? "rgba(74, 222, 128, 0.58)"
            : "rgba(52, 211, 153, 0.3)";
          ctx.fill();
          ctx.lineWidth = isHov ? 3 : 2.2;
          ctx.strokeStyle = isHov ? "#fef08a" : "#4ade80";
          ctx.stroke();
          ctx.restore();

          boardHits.push({
            kind: "vertex",
            id: v.id,
            x: vp.x,
            y: vp.y,
            radius: Math.max(16, scale * 0.34),
          });
        }
      }

      // 5. Shockwaves & City Golden Pillar Beams
      pulsesRef.current = pulsesRef.current.filter(
        (p) => nowMs < p.startMs + p.durMs
      );
      for (const pFx of pulsesRef.current) {
        if (nowMs < pFx.startMs) continue;
        const pt = Math.max(0, Math.min(1, (nowMs - pFx.startMs) / pFx.durMs));
        const pos = toPx(pFx.nx, pFx.ny);
        const maxR = scale * (pFx.maxScale ?? 0.8);
        const rad = scale * 0.16 + easeOutCubic(pt) * maxR;

        ctx.save();
        if (pFx.pillar) {
          const pillarAlpha = Math.sin(pt * Math.PI) * 0.65;
          const beamW = scale * (0.48 - pt * 0.22);
          const grad = ctx.createLinearGradient(pos.x, pos.y, pos.x, pos.y - scale * 2.3);
          grad.addColorStop(0, `rgba(254, 240, 138, ${pillarAlpha})`);
          grad.addColorStop(1, "rgba(254, 240, 138, 0)");
          ctx.fillStyle = grad;
          ctx.fillRect(pos.x - beamW / 2, pos.y - scale * 2.3, beamW, scale * 2.3);
        }
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, rad, 0, Math.PI * 2);
        ctx.strokeStyle = pFx.color;
        ctx.globalAlpha = 1 - pt;
        ctx.lineWidth = 3.5 * (1 - pt * 0.55);
        ctx.stroke();
        ctx.restore();
      }

      // 6. Sparkle & Dust Burst Particles
      sparksRef.current = sparksRef.current.filter(
        (s) => nowMs < s.startMs + s.durMs
      );
      for (const sp of sparksRef.current) {
        if (nowMs < sp.startMs) continue;
        const p = (nowMs - sp.startMs) / sp.durMs;
        const ep = easeOutCubic(p);
        const pos = toPx(sp.nx + sp.vx * ep * 0.6, sp.ny + sp.vy * ep * 0.6);
        ctx.save();
        ctx.globalAlpha = 1 - p;
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, sp.size * (1 - p * 0.5), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 7. Robber Pawn (parabolic leap + shadow)
      const robberSize = Math.max(22, scale * 0.56);
      const leap = robberLeapRef.current;
      if (leap) {
        const p = Math.max(0, Math.min(1, (nowMs - leap.startMs) / leap.durMs));
        const ep = easeOutCubic(p);
        const fromHex = curView.hexes[leap.fromHexId];
        const toHex = curView.hexes[leap.toHexId];
        if (fromHex && toHex) {
          const p0 = toPx(fromHex.cx, fromHex.cy);
          const p1 = toPx(toHex.cx, toHex.cy);
          const gx = p0.x + (p1.x - p0.x) * ep + scale * 0.28;
          const gy = p0.y + (p1.y - p0.y) * ep;
          const arc = Math.sin(p * Math.PI) * Math.max(38, scale * 0.9);
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(
            gx,
            gy + robberSize * 0.25,
            robberSize * 0.34 * (1 - Math.sin(p * Math.PI) * 0.4),
            robberSize * 0.14 * (1 - Math.sin(p * Math.PI) * 0.4),
            0,
            0,
            Math.PI * 2
          );
          ctx.fillStyle = "rgba(15, 23, 42, 0.45)";
          ctx.fill();
          ctx.restore();
          drawCatanRobber(
            ctx,
            gx,
            gy - arc,
            robberSize * (1 + Math.sin(p * Math.PI) * 0.28)
          );
        }
        if (p >= 1) robberLeapRef.current = null;
      } else {
        const rHex = curView.hexes[curView.robberHexId];
        if (rHex) {
          const rp = toPx(rHex.cx, rHex.cy);
          drawCatanRobber(
            ctx,
            rp.x + scale * 0.3,
            rp.y - scale * 0.04 + Math.sin(t * 2.5) * 1.4,
            robberSize
          );
        }
      }

      // =========================================================================
      // 8. FULL IN-CANVAS HUD (PLAYERS, 5 CIRCULAR RESOURCE TOKENS, ACTIONS, DICE)
      // =========================================================================
      if (curHud) {
        const viewerSeat = curHud.viewerSeatNo ?? curView.viewerSeatNo;
        const me =
          viewerSeat !== null
            ? curView.players.find((p) => p.seatNo === viewerSeat) ?? null
            : null;
        const isMyTurn = Boolean(me && curView.activeSeatNo === me.seatNo);
        const myRes = me?.myResources ?? {
          wood: 0,
          brick: 0,
          sheep: 0,
          wheat: 0,
          ore: 0,
        };
        const myRatios = me?.myTradeRatios ?? {
          wood: 4,
          brick: 4,
          sheep: 4,
          wheat: 4,
          ore: 4,
        };
        const myColor = me?.colorHex ?? "#ef4444";

        const drawUiBtn = (opts: {
          id: string;
          x: number;
          y: number;
          w: number;
          h: number;
          bg: string;
          border: string;
          enabled: boolean;
          active?: boolean;
          glow?: boolean;
          onClick: () => void;
          drawContent: (cx: number, cy: number) => void;
        }) => {
          const isHov = opts.enabled && hoveredUiIdRef.current === opts.id;
          ctx.save();
          if (!opts.enabled) ctx.globalAlpha = 0.42;
          if (opts.glow && opts.enabled) {
            ctx.shadowColor = "rgba(250, 204, 21, 0.72)";
            ctx.shadowBlur = 8 + pulse * 8;
          } else if (opts.active) {
            ctx.shadowColor = opts.border;
            ctx.shadowBlur = 10;
          } else {
            ctx.shadowColor = "rgba(0, 0, 0, 0.4)";
            ctx.shadowBlur = 4;
            ctx.shadowOffsetY = 2;
          }

          drawCatanRoundedRect(ctx, opts.x, opts.y, opts.w, opts.h, 11);
          ctx.fillStyle = isHov ? "rgba(30, 41, 59, 0.96)" : opts.bg;
          ctx.fill();
          ctx.shadowColor = "transparent";
          ctx.lineWidth = opts.active || isHov ? 2.2 : 1.4;
          ctx.strokeStyle = isHov ? "#fef08a" : opts.border;
          ctx.stroke();

          opts.drawContent(opts.x + opts.w / 2, opts.y + opts.h / 2);
          ctx.restore();

          uiHits.push({
            id: opts.id,
            x: opts.x,
            y: opts.y,
            w: opts.w,
            h: opts.h,
            enabled: opts.enabled,
            onClick: opts.onClick,
          });
        };

        // --- A. TOP PLAYER ROSTER BAR + TURN / TOUR PILLS ---
        const topBarY = 6;
        const topPillH = isLandscapeShort ? 24 : 30;
        const tourW = isLandscapeShort ? 58 : isPortrait ? 58 : 74;
        const turnW = isLandscapeShort ? 48 : isPortrait ? 44 : 62;
        const timerW = curHud.remainingSec !== null ? 36 : 0;
        const rightMetaW = tourW + turnW + timerW + (timerW ? 12 : 8);

        // Tour button (top-right)
        drawUiBtn({
          id: "btn-tour",
          x: width - tourW - 8,
          y: topBarY,
          w: tourW,
          h: topPillH,
          bg: "rgba(120, 53, 15, 0.65)",
          border: "#f59e0b",
          enabled: true,
          onClick: curHud.onOpenTour,
          drawContent: (cx, cy) => {
            ctx.fillStyle = "#fde68a";
            ctx.font = `900 ${isLandscapeShort ? 9.5 : 10.5}px system-ui, sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("Hướng dẫn", cx, cy + 0.5);
          },
        });

        // Turn pill
        const turnX = width - tourW - turnW - 13;
        ctx.save();
        drawCatanRoundedRect(ctx, turnX, topBarY, turnW, topPillH, 9);
        ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
        ctx.fill();
        ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = "#fde68a";
        ctx.font = `800 ${isLandscapeShort ? 9.5 : 10.5}px ui-monospace, monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`Lượt ${curView.turnNumber}`, turnX + turnW / 2, topBarY + topPillH / 2 + 0.5);
        ctx.restore();

        if (curHud.remainingSec !== null) {
          const tx = turnX - timerW - 5;
          ctx.save();
          drawCatanRoundedRect(ctx, tx, topBarY, timerW, topPillH, 9);
          ctx.fillStyle = "rgba(136, 19, 55, 0.85)";
          ctx.fill();
          ctx.strokeStyle = "#fb7185";
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.fillStyle = "#ffe4e6";
          ctx.font = "900 10px ui-monospace, monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(`${curHud.remainingSec}s`, tx + timerW / 2, topBarY + topPillH / 2 + 0.5);
          ctx.restore();
        }

        // Player Roster Pills (left side of top bar)
        const rosterAvailW = Math.max(120, width - rightMetaW - 18);
        const pCount = curView.players.length;
        const pGap = 5;
        const maxPillW = isPortrait ? Math.floor((rosterAvailW - pGap * (pCount - 1)) / pCount) : Math.min(185, Math.floor((rosterAvailW - pGap * (pCount - 1)) / pCount));
        let pxCursor = 8;
        for (const p of curView.players) {
          const isAct = p.seatNo === curView.activeSeatNo && curView.step !== "MatchOver";
          const isMe = p.seatNo === viewerSeat;
          const vpVal = isMe && p.myTotalVp !== undefined ? p.myTotalVp : p.publicVp;

          ctx.save();
          drawCatanRoundedRect(ctx, pxCursor, topBarY, maxPillW, topPillH, 10);
          ctx.fillStyle = isAct
            ? "rgba(120, 53, 15, 0.82)"
            : "rgba(15, 23, 42, 0.82)";
          ctx.fill();
          ctx.strokeStyle = isAct
            ? "#facc15"
            : isMe
              ? "#38bdf8"
              : "rgba(100, 116, 139, 0.55)";
          ctx.lineWidth = isAct ? 2 : 1.2;
          ctx.stroke();

          // Color dot
          ctx.beginPath();
          ctx.arc(pxCursor + 10, topBarY + topPillH / 2, 5, 0, Math.PI * 2);
          ctx.fillStyle = p.colorHex;
          ctx.fill();
          ctx.strokeStyle = "#0f172a";
          ctx.lineWidth = 1.2;
          ctx.stroke();

          // Score on right
          const scoreStr =
            maxPillW < 88 ? `${vpVal}đ` : `${vpVal}/${curView.config.targetVp}đ`;
          ctx.font = `900 ${isLandscapeShort || isPortrait ? 9.5 : 10.5}px ui-monospace, monospace`;
          const scoreW = ctx.measureText(scoreStr).width;
          ctx.fillStyle = "#fde047";
          ctx.textAlign = "right";
          ctx.textBaseline = "middle";
          ctx.fillText(scoreStr, pxCursor + maxPillW - 5, topBarY + topPillH / 2 + 0.5);

          // Card count / Award dots if space permits
          let metaOffset = scoreW + 10;
          if (maxPillW >= 125) {
            const extra = `${p.resourceCount}lá${p.hasLongestRoad ? " •Đ+" : ""}${p.hasLargestArmy ? " •Q+" : ""}`;
            ctx.font = "700 9px ui-monospace, monospace";
            ctx.fillStyle = "#cbd5e1";
            ctx.fillText(extra, pxCursor + maxPillW - 6 - scoreW - 5, topBarY + topPillH / 2 + 0.5);
            metaOffset += ctx.measureText(extra).width + 6;
          }

          // Player name
          const nameMaxW = Math.max(18, maxPillW - metaOffset - 21);
          ctx.font = `800 ${isLandscapeShort || isPortrait ? 9.5 : 10.5}px system-ui, sans-serif`;
          ctx.fillStyle = "#ffffff";
          ctx.textAlign = "left";
          const dispName = isMe && maxPillW >= 110 ? `${p.displayName} (Bạn)` : p.displayName;
          ctx.fillText(
            truncateText(ctx, dispName, nameMaxW),
            pxCursor + 18,
            topBarY + topPillH / 2 + 0.5
          );
          ctx.restore();

          pxCursor += maxPillW + pGap;
        }
        localAnchors.players = { x: 8, y: topBarY, w: rosterAvailW, h: topPillH };

        // --- B. STATUS HEADLINE PILL (AUTO-HIDES AFTER 15s + MANUAL 'x' CLOSE BUTTON) ---
        if (curHud.statusHeadline) {
          if (statusBannerRef.current.text !== curHud.statusHeadline) {
            statusBannerRef.current = {
              text: curHud.statusHeadline,
              shownAtMs: nowMs,
              dismissed: false,
            };
          }
          const statusAge = nowMs - statusBannerRef.current.shownAtMs;
          const STATUS_TTL_MS = 15000;
          const keepVisible = Boolean(curHud.buildMode);
          const statusAlpha = keepVisible
            ? 1
            : statusBannerRef.current.dismissed || statusAge >= STATUS_TTL_MS
              ? 0
              : statusAge > STATUS_TTL_MS - 800
                ? (STATUS_TTL_MS - statusAge) / 800
                : 1;

          if (statusAlpha > 0.01) {
            const statusY = isLandscapeShort ? height - 23 : topBarY + topPillH + 5;
            const statusH = isLandscapeShort ? 19 : 22;
            ctx.save();
            ctx.globalAlpha = statusAlpha;
            ctx.font = `800 ${isLandscapeShort ? 9.5 : 10.5}px system-ui, sans-serif`;
            const rightActionExtra = curHud.buildMode ? 48 : 24;
            const maxTxtW = isLandscapeShort
              ? Math.max(110, boardRight - boardLeft - 24 - rightActionExtra)
              : Math.min(width - 28 - rightActionExtra, 520);
            const clipped = truncateText(ctx, curHud.statusHeadline, maxTxtW);
            const pillW = Math.min(
              isLandscapeShort ? boardRight - boardLeft - 6 : width - 16,
              ctx.measureText(clipped).width + 22 + rightActionExtra
            );
            const pillX = isLandscapeShort
              ? (boardLeft + boardRight - pillW) / 2
              : (width - pillW) / 2;

            drawCatanRoundedRect(ctx, pillX, statusY, pillW, statusH, 10);
            ctx.fillStyle = curHud.buildMode
              ? "rgba(120, 53, 15, 0.92)"
              : "rgba(15, 23, 42, 0.82)";
            ctx.fill();
            ctx.strokeStyle = curHud.buildMode
              ? "#facc15"
              : "rgba(148, 163, 184, 0.35)";
            ctx.lineWidth = 1.2;
            ctx.stroke();

            ctx.fillStyle = "#fef08a";
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            ctx.fillText(clipped, pillX + 11, statusY + statusH / 2 + 0.5);
            ctx.restore();

            if (curHud.buildMode) {
              drawUiBtn({
                id: "btn-cancel-build",
                x: pillX + pillW - 42,
                y: statusY + 2,
                w: 38,
                h: statusH - 4,
                bg: "rgba(30, 41, 59, 0.95)",
                border: "#94a3b8",
                enabled: true,
                onClick: () => curHud.onToggleBuildMode(null),
                drawContent: (cx, cy) => {
                  ctx.fillStyle = "#f8fafc";
                  ctx.font = "900 9px system-ui, sans-serif";
                  ctx.textAlign = "center";
                  ctx.textBaseline = "middle";
                  ctx.fillText("Hủy", cx, cy + 0.5);
                },
              });
            } else {
              const closeSize = statusH - 4;
              drawUiBtn({
                id: "btn-dismiss-status",
                x: pillX + pillW - closeSize - 3,
                y: statusY + 2,
                w: closeSize,
                h: closeSize,
                bg: "rgba(30, 41, 59, 0.9)",
                border: "rgba(148, 163, 184, 0.55)",
                enabled: true,
                onClick: () => {
                  statusBannerRef.current.dismissed = true;
                },
                drawContent: (cx, cy) => {
                  ctx.fillStyle = "#e2e8f0";
                  ctx.font = "900 10.5px system-ui, sans-serif";
                  ctx.textAlign = "center";
                  ctx.textBaseline = "middle";
                  ctx.fillText("×", cx, cy + 0.5);
                },
              });
            }
          }
        }

        // --- C. 5 OFFICIAL CIRCULAR RESOURCE TOKENS (DRAWN DIRECTLY ON CANVAS!) ---
        const drawResourceTokenSlot = (r: CatanResource, cx: number, cy: number, tokR: number) => {
          resourceSlotPosRef.current[r] = { x: cx, y: cy };
          const qty = myRes[r];
          const ratio = myRatios[r];
          const isHov = hoveredUiIdRef.current === `res-${r}`;
          const bounceFx = resBounceRef.current[r];

          let scaleAnim = 1;
          let glowAlpha = 0;
          let deltaText = "";
          let deltaYOff = 0;
          let deltaAlpha = 0;
          let deltaPositive = true;

          if (bounceFx) {
            const p = (nowMs - bounceFx.startMs) / bounceFx.durMs;
            if (p >= 1) {
              delete resBounceRef.current[r];
            } else {
              if (p < 0.45) {
                scaleAnim = 1 + Math.sin((p / 0.45) * Math.PI) * 0.24;
                glowAlpha = Math.sin((p / 0.45) * Math.PI) * 0.85;
              }
              deltaPositive = bounceFx.delta > 0;
              deltaText = deltaPositive ? `+${bounceFx.delta}` : `${bounceFx.delta}`;
              deltaYOff = -tokR - 6 - easeOutCubic(p) * 18;
              deltaAlpha = p > 0.72 ? (1 - p) / 0.28 : 1;
            }
          }

          ctx.save();
          if (qty === 0 && !bounceFx) ctx.globalAlpha = 0.52;

          // Golden ring glow on hover or gain
          if (glowAlpha > 0 || isHov) {
            ctx.beginPath();
            ctx.arc(cx, cy, tokR * scaleAnim + 3.5, 0, Math.PI * 2);
            ctx.strokeStyle =
              glowAlpha > 0
                ? `rgba(250, 204, 21, ${glowAlpha})`
                : "rgba(254, 240, 138, 0.85)";
            ctx.lineWidth = 3;
            ctx.stroke();
          }

          drawCatanResourceToken(
            ctx,
            cx,
            cy,
            tokR * scaleAnim * (isHov ? 1.07 : 1),
            r
          );

          // Crisp numeric quantity badge (bottom-right of token)
          ctx.globalAlpha = 1;
          const badgeR = Math.max(9, tokR * 0.42);
          const bx = cx + tokR * 0.68;
          const by = cy + tokR * 0.64;
          ctx.beginPath();
          ctx.arc(bx, by, badgeR, 0, Math.PI * 2);
          ctx.fillStyle = qty > 0 ? "#0f172a" : "#1e293b";
          ctx.fill();
          ctx.strokeStyle = qty > 0 ? "#facc15" : "#64748b";
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.fillStyle = qty > 0 ? "#fef08a" : "#94a3b8";
          ctx.font = `900 ${Math.max(9.5, Math.round(badgeR * 1.15))}px ui-monospace, monospace`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(String(qty), bx, by + 0.5);

          // Harbor trade ratio micro-tag (top-left of token, only if 2:1 or 3:1 or desktop)
          if (ratio < 4 || !isLandscapeShort) {
            const tw = 22;
            const th = 12;
            drawCatanRoundedRect(ctx, cx - tokR - 2, cy - tokR - 2, tw, th, 5);
            ctx.fillStyle = ratio < 4 ? "rgba(14, 116, 144, 0.94)" : "rgba(15, 23, 42, 0.84)";
            ctx.fill();
            ctx.strokeStyle = ratio < 4 ? "#38bdf8" : "rgba(148, 163, 184, 0.5)";
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.fillStyle = ratio < 4 ? "#e0f2fe" : "#cbd5e1";
            ctx.font = "800 8px ui-monospace, monospace";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(`${ratio}:1`, cx - tokR - 2 + tw / 2, cy - tokR - 2 + th / 2 + 0.4);
          }

          // Floating +N / -N gain delta badge directly above the circular token!
          if (deltaText && deltaAlpha > 0) {
            ctx.save();
            ctx.globalAlpha = deltaAlpha;
            drawCatanRoundedRect(ctx, cx - 15, cy + deltaYOff - 8, 30, 16, 8);
            ctx.fillStyle = deltaPositive ? "#4ade80" : "#f43f5e";
            ctx.fill();
            ctx.fillStyle = deltaPositive ? "#052e16" : "#ffffff";
            ctx.font = "900 10px ui-monospace, monospace";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(deltaText, cx, cy + deltaYOff + 0.5);
            ctx.restore();
          }

          ctx.restore();

          uiHits.push({
            id: `res-${r}`,
            x: cx - tokR - 2,
            y: cy - tokR - 2,
            w: (tokR + 2) * 2,
            h: (tokR + 2) * 2,
            enabled: true,
            onClick: () => curHud.onInspectResource(r),
          });
        };

        // Helper for Primary Turn CTA label & callback
        const primaryActions: Array<{
          id: string;
          label: string;
          bg: string;
          border: string;
          fg: string;
          glow?: boolean;
          onClick: () => void;
        }> = [];

        if (isMyTurn && curView.step === "RollPhase") {
          if (curHud.canPlayKnightNow) {
            primaryActions.push({
              id: "cta-knight",
              label: "Hiệp Sĩ",
              bg: "rgba(109, 40, 217, 0.92)",
              border: "#c4b5fd",
              fg: "#f5f3ff",
              onClick: curHud.onPlayKnight,
            });
          }
          primaryActions.push({
            id: "cta-roll",
            label: isLandscapeShort ? "Tung 2d6" : "Tung 2 Xúc Xắc",
            bg: "#facc15",
            border: "#fef08a",
            fg: "#0f172a",
            glow: true,
            onClick: curHud.onRollDice,
          });
        } else if (isMyTurn && curView.step === "RobberStealPhase") {
          for (const sNo of curView.robberStealCandidates) {
            const target = curView.players.find((p) => p.seatNo === sNo);
            primaryActions.push({
              id: `cta-steal-${sNo}`,
              label: `Cướp ${target?.displayName ?? `#${sNo}`}`,
              bg: "#e11d48",
              border: "#fda4af",
              fg: "#ffffff",
              glow: true,
              onClick: () => curHud.onStealFrom(sNo),
            });
          }
        } else if (isMyTurn && curView.step === "NeutralBuildStep") {
          primaryActions.push({
            id: "cta-skip-neutral",
            label: "Bỏ qua Trung lập",
            bg: "rgba(30, 41, 59, 0.92)",
            border: "#94a3b8",
            fg: "#f1f5f9",
            onClick: curHud.onSkipNeutral,
          });
        } else if (isMyTurn && curView.step === "MainPhase") {
          primaryActions.push({
            id: "cta-end-turn",
            label: isLandscapeShort ? "Xong lượt" : "Kết thúc lượt",
            bg: "#34d399",
            border: "#a7f3d0",
            fg: "#022c22",
            onClick: curHud.onEndTurn,
          });
        } else if (curView.step === "MatchOver" && curHud.isHost) {
          primaryActions.push({
            id: "cta-rematch",
            label: "Về Phòng Chờ",
            bg: "#facc15",
            border: "#fef08a",
            fg: "#0f172a",
            glow: true,
            onClick: curHud.onRematch,
          });
        }

        const devPlayable = Boolean(
          me?.myDevCards?.some(
            (c) =>
              c.kind !== "vp" &&
              c.boughtTurn < curView.turnNumber &&
              !curView.playedDevThisTurn &&
              isMyTurn
          )
        );
        const myDevCount = me?.myDevCards?.length ?? 0;

        // --- D. LEFT VERTICAL 5 CIRCULAR RESOURCE TOKENS + BOTTOM-RIGHT BUILDING COSTS CARD ---
        const drawLeftVerticalResources = (
          colX: number,
          colW: number,
          colTop: number,
          colH: number,
          maxR: number
        ) => {
          ctx.save();
          drawCatanRoundedRect(ctx, colX, colTop, colW, colH, 16);
          ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
          ctx.fill();
          ctx.strokeStyle = "rgba(56, 189, 248, 0.38)";
          ctx.lineWidth = 1.3;
          ctx.stroke();
          ctx.restore();

          const tokR = Math.min(maxR, Math.max(13, (colH - 18) / 11.4));
          const stepY = (colH - 14) / 5;
          CATAN_RESOURCES.forEach((r, idx) => {
            drawResourceTokenSlot(
              r,
              colX + colW / 2,
              colTop + 7 + stepY * (idx + 0.5),
              tokR
            );
          });
          localAnchors.resources = { x: colX, y: colTop, w: colW, h: colH };
        };

        const drawSummaryGuideAt = (sx: number, sy: number, sw: number, sh: number) => {
          const isHov = hoveredUiIdRef.current === "btn-summary-guide";
          drawCatanSummaryCard(ctx, sx, sy, sw, sh, isHov);
          uiHits.push({
            id: "btn-summary-guide",
            x: sx,
            y: sy,
            w: sw,
            h: sh,
            enabled: true,
            onClick: curHud.onInspectSummary,
          });
        };

        if (isLandscapeShort) {
          // 1) Left vertical column: 5 Official Circular Resource Tokens (fits all 5 tokens with zero clipping!)
          drawLeftVerticalResources(6, 50, 36, height - 42, 17);

          // 2) Right vertical action deck (Build 2x2 + Dev/Trade + Primary CTA) cleanly below top-right pills & above Summary Card
          const deckW = 114;
          const deckX = width - deckW - 6;
          const deckTop = 37;
          const btnW = 55;
          const btnH = 29;
          const gap = 3;

          const buildItems = [
            {
              id: "btn-road",
              label: `Đường (${me?.roadsRemaining ?? 0})`,
              kind: "road" as const,
              enabled: !curHud.busy && curHud.canBuildRoad,
              active: curHud.buildMode === "road",
              border: "#f59e0b",
              onClick: () =>
                curHud.onToggleBuildMode(curHud.buildMode === "road" ? null : "road"),
            },
            {
              id: "btn-sett",
              label: `Làng (${me?.settlementsRemaining ?? 0})`,
              kind: "settlement" as const,
              enabled: !curHud.busy && curHud.canBuildSettlement,
              active: curHud.buildMode === "settlement",
              border: "#10b981",
              onClick: () =>
                curHud.onToggleBuildMode(
                  curHud.buildMode === "settlement" ? null : "settlement"
                ),
            },
            {
              id: "btn-city",
              label: `T.Phố (${me?.citiesRemaining ?? 0})`,
              kind: "city" as const,
              enabled: !curHud.busy && curHud.canBuildCity,
              active: curHud.buildMode === "city",
              border: "#38bdf8",
              onClick: () =>
                curHud.onToggleBuildMode(curHud.buildMode === "city" ? null : "city"),
            },
            {
              id: "btn-buy-dev",
              label: `Mua (${curView.devDeckCount})`,
              kind: "dev" as const,
              enabled: !curHud.busy && curHud.canBuyDev,
              active: false,
              border: "#a855f7",
              onClick: curHud.onBuyDevCard,
            },
          ];

          buildItems.forEach((b, i) => {
            const bx = deckX + (i % 2) * (btnW + gap);
            const by = deckTop + Math.floor(i / 2) * (btnH + gap);
            drawUiBtn({
              id: b.id,
              x: bx,
              y: by,
              w: btnW,
              h: btnH,
              bg: b.active ? "rgba(120, 53, 15, 0.85)" : "rgba(15, 23, 42, 0.85)",
              border: b.border,
              enabled: b.enabled,
              active: b.active,
              onClick: b.onClick,
              drawContent: (cx, cy) => {
                if (b.kind === "dev") {
                  drawCatanDevBackIcon(ctx, cx, cy - 5, 11, 16);
                } else {
                  drawCatanPieceIcon(ctx, cx, cy - 5, 18, myColor, b.kind);
                }
                ctx.fillStyle = "#f8fafc";
                ctx.font = "800 8px system-ui, sans-serif";
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText(b.label, cx, cy + 11);
              },
            });
          });

          const row3Y = deckTop + (btnH + gap) * 2;
          drawUiBtn({
            id: "btn-dev-modal",
            x: deckX,
            y: row3Y,
            w: btnW,
            h: 27,
            bg: myDevCount > 0 ? "rgba(88, 28, 135, 0.82)" : "rgba(15, 23, 42, 0.85)",
            border: devPlayable ? "#facc15" : "#a855f7",
            enabled: true,
            glow: devPlayable,
            onClick: curHud.onOpenDevModal,
            drawContent: (cx, cy) => {
              ctx.fillStyle = "#f3e8ff";
              ctx.font = "900 9px system-ui, sans-serif";
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillText(`Thẻ (${myDevCount})`, cx, cy + 0.5);
            },
          });
          const tradeBtnX = deckX + btnW + gap;
          drawUiBtn({
            id: "btn-trade-modal",
            x: tradeBtnX,
            y: row3Y,
            w: btnW,
            h: 27,
            bg: curHud.hasActiveTrade
              ? "rgba(180, 83, 9, 0.9)"
              : "rgba(12, 74, 110, 0.86)",
            border: curHud.hasActiveTrade ? "#facc15" : "#38bdf8",
            enabled: true,
            glow: curHud.hasActiveTrade,
            onClick: curHud.onOpenTradeModal,
            drawContent: (cx, cy) => {
              ctx.fillStyle = "#e0f2fe";
              ctx.font = "900 9px system-ui, sans-serif";
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillText("Giao dịch", cx, cy + 0.5);
            },
          });
          localAnchors.trade = { x: tradeBtnX, y: row3Y, w: btnW, h: 27 };

          // Primary CTA right below Dev/Trade
          let ctaY = row3Y + 30;
          for (const act of primaryActions) {
            drawUiBtn({
              id: act.id,
              x: deckX,
              y: ctaY,
              w: deckW,
              h: 27,
              bg: act.bg,
              border: act.border,
              enabled: !curHud.busy,
              glow: act.glow,
              onClick: act.onClick,
              drawContent: (cx, cy) => {
                ctx.fillStyle = act.fg;
                ctx.font = "900 9.5px system-ui, sans-serif";
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText(truncateText(ctx, act.label, deckW - 10), cx, cy + 0.5);
              },
            });
            ctaY += 30;
          }
          localAnchors.actions = { x: deckX, y: row3Y + 30, w: deckW, h: 28 };

          // 3) Bottom-right corner: Official Building Costs Card (centered neatly inside right deck width!)
          const sx = width - summaryCardW - 6;
          const sy = height - summaryCardH - 5;
          drawSummaryGuideAt(sx, sy, summaryCardW, summaryCardH);
        } else if (isPortrait) {
          // 1) Left vertical column: 5 Official Circular Resource Tokens
          const leftColH = Math.min(300, Math.max(200, height - 178));
          const leftColTop = Math.max(66, Math.round((height - 96 - 66 - leftColH) / 2 + 66));
          drawLeftVerticalResources(6, 46, leftColTop, leftColH, 17);

          // 2) Bottom-right corner: Official Building Costs Card
          const sx = width - summaryCardW - 6;
          const sy = height - summaryCardH - 6;
          drawSummaryGuideAt(sx, sy, summaryCardW, summaryCardH);

          // 3) Bottom action dock (left of Building Costs card): 2 compact rows
          const dockH = summaryCardH;
          const dockY = sy;
          const dockW = sx - 12;
          ctx.save();
          drawCatanRoundedRect(ctx, 6, dockY, dockW, dockH, 14);
          ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
          ctx.fill();
          ctx.strokeStyle = "rgba(56, 189, 248, 0.35)";
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.restore();

          // Row 1: 6 compact action buttons
          const row1Y = dockY + 6;
          const gap = 3;
          const btnW = Math.floor((dockW - 12 - gap * 5) / 6);
          const btnH = 38;
          const bx0 = 12;
          const pBtns = [
            {
              id: "btn-road",
              label: "Đường",
              kind: "road" as const,
              enabled: !curHud.busy && curHud.canBuildRoad,
              active: curHud.buildMode === "road",
              border: "#f59e0b",
              onClick: () =>
                curHud.onToggleBuildMode(curHud.buildMode === "road" ? null : "road"),
            },
            {
              id: "btn-sett",
              label: "Làng",
              kind: "settlement" as const,
              enabled: !curHud.busy && curHud.canBuildSettlement,
              active: curHud.buildMode === "settlement",
              border: "#10b981",
              onClick: () =>
                curHud.onToggleBuildMode(
                  curHud.buildMode === "settlement" ? null : "settlement"
                ),
            },
            {
              id: "btn-city",
              label: "T.Phố",
              kind: "city" as const,
              enabled: !curHud.busy && curHud.canBuildCity,
              active: curHud.buildMode === "city",
              border: "#38bdf8",
              onClick: () =>
                curHud.onToggleBuildMode(curHud.buildMode === "city" ? null : "city"),
            },
            {
              id: "btn-buy-dev",
              label: "Mua",
              kind: "dev" as const,
              enabled: !curHud.busy && curHud.canBuyDev,
              active: false,
              border: "#a855f7",
              onClick: curHud.onBuyDevCard,
            },
            {
              id: "btn-dev-modal",
              label: `Thẻ(${myDevCount})`,
              kind: "dev-bag" as const,
              enabled: true,
              active: devPlayable,
              border: devPlayable ? "#facc15" : "#a855f7",
              onClick: curHud.onOpenDevModal,
            },
            {
              id: "btn-trade-modal",
              label: "Đổi",
              kind: "trade" as const,
              enabled: true,
              active: curHud.hasActiveTrade,
              border: curHud.hasActiveTrade ? "#facc15" : "#38bdf8",
              onClick: curHud.onOpenTradeModal,
            },
          ];

          pBtns.forEach((b, i) => {
            const x = bx0 + i * (btnW + gap);
            if (b.id === "btn-trade-modal") {
              localAnchors.trade = { x, y: row1Y, w: btnW, h: btnH };
            }
            drawUiBtn({
              id: b.id,
              x,
              y: row1Y,
              w: btnW,
              h: btnH,
              bg: b.active ? "rgba(120, 53, 15, 0.85)" : "rgba(15, 23, 42, 0.92)",
              border: b.border,
              enabled: b.enabled,
              active: b.active,
              onClick: b.onClick,
              drawContent: (cx, cy) => {
                if (b.kind === "dev" || b.kind === "dev-bag") {
                  drawCatanDevBackIcon(ctx, cx, cy - 6, 11, 17);
                } else if (b.kind === "trade") {
                  drawCatanTradeIcon(ctx, cx, cy - 6, 15);
                } else {
                  drawCatanPieceIcon(ctx, cx, cy - 6, 18, myColor, b.kind);
                }
                ctx.fillStyle = "#f8fafc";
                ctx.font = "800 8px system-ui, sans-serif";
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText(b.label, cx, cy + 12);
              },
            });
          });

          // Row 2: Primary CTA bar
          const row2Y = dockY + 48;
          const row2H = 33;
          if (primaryActions.length > 0) {
            const ctaW = Math.floor(
              (dockW - 12 - (primaryActions.length - 1) * 5) / primaryActions.length
            );
            primaryActions.forEach((act, i) => {
              drawUiBtn({
                id: act.id,
                x: 12 + i * (ctaW + 5),
                y: row2Y,
                w: ctaW,
                h: row2H,
                bg: act.bg,
                border: act.border,
                enabled: !curHud.busy,
                glow: act.glow,
                onClick: act.onClick,
                drawContent: (cx, cy) => {
                  ctx.fillStyle = act.fg;
                  ctx.font = "900 10.5px system-ui, sans-serif";
                  ctx.textAlign = "center";
                  ctx.textBaseline = "middle";
                  ctx.fillText(truncateText(ctx, act.label, ctaW - 8), cx, cy + 0.5);
                },
              });
            });
          } else {
            ctx.save();
            ctx.fillStyle = "#94a3b8";
            ctx.font = "700 9.5px system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(
              truncateText(ctx, curView.lastAction?.labelVi ?? "Đang chờ lượt...", dockW - 16),
              6 + dockW / 2,
              row2Y + row2H / 2
            );
            ctx.restore();
          }
          localAnchors.actions = { x: 12, y: row2Y, w: dockW - 12, h: row2H };
        } else {
          // DESKTOP:
          // 1) Left vertical glass column: 5 Official Circular Resource Tokens
          const colW = 66;
          const colH = Math.min(360, Math.max(260, height - 160));
          const colTop = Math.max(68, Math.round((height - colH) / 2));
          drawLeftVerticalResources(10, colW, colTop, colH, 23);

          // 2) Bottom-right corner: Official Vietnamese Building Costs Guide Card (tap to zoom!)
          const sx = width - summaryCardW - 10;
          const sy = height - summaryCardH - 10;
          drawSummaryGuideAt(sx, sy, summaryCardW, summaryCardH);

          // 3) Bottom-center glass action bar cleanly between Left Column and Bottom-Right Summary Card
          const dockH = 68;
          const dockY = height - dockH - 10;
          const dockMinX = 10 + colW + 14;
          const dockMaxX = sx - 14;
          const dockMaxW = Math.max(360, dockMaxX - dockMinX);
          const dockW = Math.min(dockMaxW, 740);
          const dockX = dockMinX + Math.max(0, (dockMaxW - dockW) / 2);

          ctx.save();
          drawCatanRoundedRect(ctx, dockX, dockY, dockW, dockH, 16);
          ctx.fillStyle = "rgba(15, 23, 42, 0.84)";
          ctx.fill();
          ctx.strokeStyle = "rgba(56, 189, 248, 0.38)";
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.restore();

          // Right side of bottom bar: Primary Turn CTA buttons
          let rightEdge = dockX + dockW - 10;
          const ctaH = 46;
          const ctaY = dockY + (dockH - ctaH) / 2;
          for (let i = primaryActions.length - 1; i >= 0; i--) {
            const act = primaryActions[i];
            ctx.font = "900 12px system-ui, sans-serif";
            const w = Math.max(96, Math.min(156, ctx.measureText(act.label).width + 28));
            rightEdge -= w;
            drawUiBtn({
              id: act.id,
              x: rightEdge,
              y: ctaY,
              w,
              h: ctaH,
              bg: act.bg,
              border: act.border,
              enabled: !curHud.busy,
              glow: act.glow,
              onClick: act.onClick,
              drawContent: (cx, cy) => {
                ctx.fillStyle = act.fg;
                ctx.font = "900 12px system-ui, sans-serif";
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText(act.label, cx, cy + 0.5);
              },
            });
            rightEdge -= 8;
          }
          localAnchors.actions = {
            x: Math.max(dockX + 10, rightEdge),
            y: ctaY,
            w: dockX + dockW - 10 - Math.max(dockX + 10, rightEdge),
            h: ctaH,
          };

          // Left/Center of bottom bar: 6 Tabletop Action Buttons
          const midLeft = dockX + 10;
          const midAvail = Math.max(240, rightEdge - midLeft);
          const btnGap = 6;
          const btnW = Math.min(82, Math.floor((midAvail - btnGap * 5) / 6));
          const btnH = 52;
          const totalBtnW = btnW * 6 + btnGap * 5;
          const btnStartX = midLeft + Math.max(0, (midAvail - totalBtnW) / 2);
          const btnY = dockY + (dockH - btnH) / 2;

          const deskBtns = [
            {
              id: "btn-road",
              label: `Đường (${me?.roadsRemaining ?? 0})`,
              kind: "road" as const,
              enabled: !curHud.busy && curHud.canBuildRoad,
              active: curHud.buildMode === "road",
              border: "#f59e0b",
              onClick: () =>
                curHud.onToggleBuildMode(curHud.buildMode === "road" ? null : "road"),
            },
            {
              id: "btn-sett",
              label: `Làng (${me?.settlementsRemaining ?? 0})`,
              kind: "settlement" as const,
              enabled: !curHud.busy && curHud.canBuildSettlement,
              active: curHud.buildMode === "settlement",
              border: "#10b981",
              onClick: () =>
                curHud.onToggleBuildMode(
                  curHud.buildMode === "settlement" ? null : "settlement"
                ),
            },
            {
              id: "btn-city",
              label: `T.Phố (${me?.citiesRemaining ?? 0})`,
              kind: "city" as const,
              enabled: !curHud.busy && curHud.canBuildCity,
              active: curHud.buildMode === "city",
              border: "#38bdf8",
              onClick: () =>
                curHud.onToggleBuildMode(curHud.buildMode === "city" ? null : "city"),
            },
            {
              id: "btn-buy-dev",
              label: `Mua (${curView.devDeckCount})`,
              kind: "dev" as const,
              enabled: !curHud.busy && curHud.canBuyDev,
              active: false,
              border: "#a855f7",
              onClick: curHud.onBuyDevCard,
            },
            {
              id: "btn-dev-modal",
              label: `Thẻ (${myDevCount})`,
              kind: "dev-bag" as const,
              enabled: true,
              active: devPlayable,
              border: devPlayable ? "#facc15" : "#a855f7",
              onClick: curHud.onOpenDevModal,
            },
            {
              id: "btn-trade-modal",
              label: "Giao dịch",
              kind: "trade" as const,
              enabled: true,
              active: curHud.hasActiveTrade,
              border: curHud.hasActiveTrade ? "#facc15" : "#38bdf8",
              onClick: curHud.onOpenTradeModal,
            },
          ];

          deskBtns.forEach((b, i) => {
            const x = btnStartX + i * (btnW + btnGap);
            if (b.id === "btn-trade-modal") {
              localAnchors.trade = { x, y: btnY, w: btnW, h: btnH };
            }
            drawUiBtn({
              id: b.id,
              x,
              y: btnY,
              w: btnW,
              h: btnH,
              bg: b.active ? "rgba(120, 53, 15, 0.85)" : "rgba(15, 23, 42, 0.92)",
              border: b.border,
              enabled: b.enabled,
              active: b.active,
              glow:
                (b.id === "btn-dev-modal" && devPlayable) ||
                (b.id === "btn-trade-modal" && curHud.hasActiveTrade),
              onClick: b.onClick,
              drawContent: (cx, cy) => {
                if (b.kind === "dev" || b.kind === "dev-bag") {
                  drawCatanDevBackIcon(ctx, cx, cy - 8, 15, 23);
                } else if (b.kind === "trade") {
                  drawCatanTradeIcon(ctx, cx, cy - 8, 22);
                } else {
                  drawCatanPieceIcon(ctx, cx, cy - 8, 26, myColor, b.kind);
                }
                ctx.fillStyle = "#f8fafc";
                ctx.font = "800 9.5px system-ui, sans-serif";
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText(truncateText(ctx, b.label, btnW - 6), cx, cy + 16);
              },
            });
          });
        }
      }

      // 9. Flying Official Resource Tokens (arcing directly into the matching circular token on Canvas!)
      flyingResRef.current = flyingResRef.current.filter(
        (f) => nowMs < f.startMs + f.durMs
      );
      for (const f of flyingResRef.current) {
        if (nowMs < f.startMs) continue;
        const hex = curView.hexes[f.hexId];
        if (!hex) continue;
        const p = Math.max(0, Math.min(1, (nowMs - f.startMs) / f.durMs));
        const ep = easeOutCubic(p);
        const start = toPx(hex.cx, hex.cy);
        const slot = resourceSlotPosRef.current[f.resource];
        const end = slot ?? {
          x: width * 0.5 + ((f.offsetIdx % 5) - 2) * 38,
          y: height - 34,
        };
        const cx = start.x + (end.x - start.x) * ep;
        const cy =
          start.y + (end.y - start.y) * ep - Math.sin(p * Math.PI) * 52;

        ctx.save();
        ctx.globalAlpha = p > 0.85 ? (1 - p) / 0.15 : 1;
        ctx.beginPath();
        ctx.arc(cx, cy, 20, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(254, 240, 138, 0.36)";
        ctx.fill();
        drawCatanResourceToken(ctx, cx, cy, 16, f.resource);
        ctx.fillStyle = "#fef08a";
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 3;
        ctx.font = "900 10.5px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.strokeText(`+1 ${CATAN_RESOURCE_LABELS_VI[f.resource]}`, cx, cy + 22);
        ctx.fillText(`+1 ${CATAN_RESOURCE_LABELS_VI[f.resource]}`, cx, cy + 22);
        ctx.restore();
      }

      // 10. Floating In-World Callout Banners
      calloutsRef.current = calloutsRef.current.filter(
        (c) => nowMs < c.startMs + c.durMs
      );
      for (const c of calloutsRef.current) {
        if (nowMs < c.startMs) continue;
        const p = Math.max(0, Math.min(1, (nowMs - c.startMs) / c.durMs));
        const pos = toPx(c.nx, c.ny);
        const floatY = pos.y - easeOutCubic(p) * (c.large ? 22 : 28);
        const alpha = p < 0.14 ? p / 0.14 : p > 0.78 ? (1 - p) / 0.22 : 1;
        const popScale = p < 0.18 ? easeOutBack(p / 0.18) : 1;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(
          Math.max(96, Math.min(width - 96, pos.x)),
          Math.max(48, Math.min(height - 96, floatY))
        );
        ctx.scale(popScale, popScale);
        const fontSize = c.large ? 13 : 10.5;
        ctx.font = `900 ${fontSize}px system-ui, sans-serif`;
        const textW = ctx.measureText(c.text).width;
        const padX = c.large ? 14 : 9;
        const boxH = c.large ? 28 : 21;
        drawCatanRoundedRect(ctx, -textW / 2 - padX, -boxH / 2, textW + padX * 2, boxH, boxH / 2);
        ctx.fillStyle = c.bg;
        ctx.fill();
        ctx.strokeStyle = c.border;
        ctx.lineWidth = c.large ? 2 : 1.5;
        ctx.stroke();
        ctx.fillStyle = c.fg;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(c.text, 0, 0.5);
        ctx.restore();
      }

      // 11. Tumbling & Bouncing 2d6 Dice Widget (cleanly positioned above the bottom-right Summary Card!)
      if (curView.lastRoll) {
        const dieSize = isLandscapeShort
          ? 24
          : Math.min(34, Math.max(24, height * 0.065));
        const boxW = dieSize * 2 + 22;
        const boxH = dieSize + 12;
        const bx = isLandscapeShort
          ? 68
          : width - boxW - 10;
        const by = curHud
          ? isLandscapeShort
            ? height - boxH - 8
            : height - summaryCardH - boxH - 18
          : height - boxH - 10;
        localAnchors.diceBadge = { x: bx, y: by, w: boxW, h: boxH };

        const rollAge = nowMs - rollAnimStartRef.current;
        const rolling = rollAge >= 0 && rollAge < 480;
        const bounce = rolling
          ? Math.abs(Math.sin((rollAge / 480) * Math.PI * 2.5)) * 12
          : 0;
        const rot1 = rolling ? Math.sin(rollAge * 0.04) * 0.35 : 0;
        const rot2 = rolling ? Math.cos(rollAge * 0.045) * 0.35 : 0;
        const [d1, d2] = curView.lastRoll;
        const shown1 = rolling ? 1 + (Math.floor(rollAge / 55) % 6) : d1;
        const shown2 = rolling ? 1 + (Math.floor(rollAge / 45 + 2) % 6) : d2;

        ctx.save();
        if (rolling) {
          const ringP = rollAge / 480;
          ctx.beginPath();
          ctx.arc(bx + boxW / 2, by + boxH / 2, boxW * (0.45 + ringP * 0.45), 0, Math.PI * 2);
          ctx.strokeStyle = d1 + d2 === 7 ? "#fb7185" : "#fde047";
          ctx.globalAlpha = 1 - ringP;
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        drawCatanRoundedRect(ctx, bx, by, boxW, boxH, 11);
        ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
        ctx.fill();
        ctx.strokeStyle = d1 + d2 === 7 ? "#f43f5e" : "#facc15";
        ctx.lineWidth = 1.8;
        ctx.stroke();

        ctx.save();
        ctx.translate(bx + 7 + dieSize / 2, by + 6 - bounce + dieSize / 2);
        ctx.rotate(rot1);
        drawCatanDie(ctx, -dieSize / 2, -dieSize / 2, dieSize, shown1, false);
        ctx.restore();

        ctx.save();
        ctx.translate(bx + dieSize + 15 + dieSize / 2, by + 6 - bounce * 0.78 + dieSize / 2);
        ctx.rotate(rot2);
        drawCatanDie(ctx, -dieSize / 2, -dieSize / 2, dieSize, shown2, true);
        ctx.restore();
        ctx.restore();
      }

      // 12. Victory Confetti
      if (confettiRef.current.length > 0) {
        for (const cf of confettiRef.current) {
          cf.xFrac = (cf.xFrac + cf.vx * 0.016 + 1) % 1;
          cf.yFrac += cf.vy * 0.016;
          if (cf.yFrac > 1.06) cf.yFrac = -0.06;
          cf.rot += cf.vrot * 0.016;
          ctx.save();
          ctx.translate(cf.xFrac * width, cf.yFrac * height);
          ctx.rotate(cf.rot);
          ctx.fillStyle = cf.color;
          ctx.fillRect(-cf.w / 2, -cf.h / 2, cf.w, cf.h);
          ctx.restore();
        }
      }

      boardHitsRef.current = boardHits;
      uiHitsRef.current = uiHits;
      if (anchorsOut) anchorsOut.current = localAnchors;

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    const getPoint = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    // UI hitboxes always take priority over underlying board spots!
    const findUiHit = (x: number, y: number): UiHitTarget | null => {
      for (let i = uiHitsRef.current.length - 1; i >= 0; i--) {
        const h = uiHitsRef.current[i];
        if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
          return h;
        }
      }
      return null;
    };

    const findBoardHit = (x: number, y: number): BoardHitTarget | null => {
      let best: BoardHitTarget | null = null;
      let bestDist = Infinity;
      const priority = { vertex: 0, edge: 1, hex: 2 };
      for (const h of boardHitsRef.current) {
        const d = Math.hypot(x - h.x, y - h.y);
        if (d <= h.radius) {
          if (
            !best ||
            priority[h.kind] < priority[best.kind] ||
            (priority[h.kind] === priority[best.kind] && d < bestDist)
          ) {
            best = h;
            bestDist = d;
          }
        }
      }
      return best;
    };

    const handleMove = (e: MouseEvent) => {
      const pt = getPoint(e);
      const uiHit = findUiHit(pt.x, pt.y);
      if (uiHit) {
        hoveredUiIdRef.current = uiHit.enabled ? uiHit.id : null;
        hoveredBoardRef.current = null;
        canvas.style.cursor = uiHit.enabled ? "pointer" : "default";
        return;
      }
      hoveredUiIdRef.current = null;
      const hit = findBoardHit(pt.x, pt.y);
      hoveredBoardRef.current = hit ? { kind: hit.kind, id: hit.id } : null;
      canvas.style.cursor = hit ? "pointer" : "default";
    };

    const handleLeave = () => {
      hoveredUiIdRef.current = null;
      hoveredBoardRef.current = null;
      canvas.style.cursor = "default";
    };

    const handleClick = (e: MouseEvent) => {
      const pt = getPoint(e);
      const uiHit = findUiHit(pt.x, pt.y);
      if (uiHit) {
        if (uiHit.enabled) uiHit.onClick();
        return;
      }
      const hit = findBoardHit(pt.x, pt.y);
      if (!hit) return;
      if (hit.kind === "vertex") propsRef.current.onClickVertex?.(hit.id);
      else if (hit.kind === "edge") propsRef.current.onClickEdge?.(hit.id);
      else if (hit.kind === "hex") propsRef.current.onClickHex?.(hit.id);
    };

    canvas.addEventListener("mousemove", handleMove);
    canvas.addEventListener("mouseleave", handleLeave);
    canvas.addEventListener("click", handleClick);

    return () => {
      cancelAnimationFrame(rafId);
      cancelAnimationFrame(resizeRafId);
      ro.disconnect();
      canvas.removeEventListener("mousemove", handleMove);
      canvas.removeEventListener("mouseleave", handleLeave);
      canvas.removeEventListener("click", handleClick);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative flex-1 w-full h-full min-h-0 rounded-2xl overflow-hidden border border-sky-500/35 bg-sky-950 shadow-2xl select-none"
    >
      <canvas ref={canvasRef} className="absolute inset-0 block w-full h-full" />
    </div>
  );
}
