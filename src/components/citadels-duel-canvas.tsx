"use client";

import React, { useEffect, useRef } from "react";
import {
  CD_CHARACTER_BY_RANK,
  CD_COLOR_HEX,
  getCdDistrict,
  isDistrictLocked,
  type CdCharacterRank,
  type CdCoord,
  type CdFaction,
  type CdPlayerView,
} from "@/cartridges/citadels-duel";
import {
  CD_COUNCIL_SEAT_COORDS,
  CD_SPRITES,
  drawCdCouncilToken,
  drawCdDistrictTile,
  drawCdGoldBadge,
  drawCdKingsGuard,
  drawCdOctagonPath,
  drawCdRoundedRect,
  getCdImage,
} from "@/canvas/citadels-duel-art";

export interface CdTourRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CdTourAnchors {
  councilBoard?: CdTourRect;
  cityGrid?: CdTourRect;
}

interface CellHitBox {
  row: number;
  col: number;
  x: number;
  y: number;
  size: number;
}

interface PulseFx {
  row: number;
  col: number;
  color: string;
  startMs: number;
  durMs: number;
}

interface TileSpawnFx {
  row: number;
  col: number;
  startMs: number;
  durMs: number;
}

interface TileFlipFx {
  row: number;
  col: number;
  fromOwner: CdFaction;
  toOwner: CdFaction;
  startMs: number;
  durMs: number;
}

interface CouncilFlipFx {
  seatIdx: number;
  fromOwner: CdFaction | null;
  toOwner: CdFaction | null;
  startMs: number;
  durMs: number;
}

interface GuardLeapFx {
  fromPos: CdCoord | null;
  toPos: CdCoord;
  startMs: number;
  durMs: number;
  crossWaveFired: boolean;
}

interface CoinFlightFx {
  /** null = bank supply (top center), otherwise city cell */
  fromCell: CdCoord | null;
  toCell: CdCoord | null;
  startMs: number;
  durMs: number;
  arcSign: number;
}

interface ParticleFx {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  startMs: number;
  durMs: number;
  gravity: number;
}

interface FloatingTextFx {
  row: number;
  col: number;
  text: string;
  color: string;
  startMs: number;
  durMs: number;
}

interface BannerFx {
  title: string;
  subtitle?: string;
  accent: string;
  rank?: CdCharacterRank;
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

export interface CitadelsDuelCanvasProps {
  view: CdPlayerView | null;
  /** Valid target cells that should glow and respond to click/tap */
  highlightedCoords: CdCoord[];
  /** Highlight accent color (emerald for build, amber for guard, rose for takeover/steal) */
  highlightColor?: string;
  /** Currently selected grid coordinate (e.g. inspection) */
  selectedCoord?: CdCoord | null;
  onClickCell?: (row: number, col: number) => void;
  tourAnchorsRef?: React.MutableRefObject<CdTourAnchors>;
}

export function CitadelsDuelCanvas({
  view,
  highlightedCoords,
  highlightColor = "#34d399",
  selectedCoord = null,
  onClickCell,
  tourAnchorsRef,
}: CitadelsDuelCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitsRef = useRef<CellHitBox[]>([]);
  const hoveredRef = useRef<CdCoord | null>(null);

  // Previous state snapshot for diff-driven animations
  const prevViewRef = useRef<CdPlayerView | null>(null);
  const lastSeqRef = useRef<number>(0);

  // Active animation queues
  const pulsesRef = useRef<PulseFx[]>([]);
  const tileSpawnsRef = useRef<TileSpawnFx[]>([]);
  const tileFlipsRef = useRef<TileFlipFx[]>([]);
  const councilFlipsRef = useRef<CouncilFlipFx[]>([]);
  const guardLeapRef = useRef<GuardLeapFx | null>(null);
  const coinFlightsRef = useRef<CoinFlightFx[]>([]);
  const particlesRef = useRef<ParticleFx[]>([]);
  const floatsRef = useRef<FloatingTextFx[]>([]);
  const bannerRef = useRef<BannerFx | null>(null);
  const shakeStartRef = useRef<number>(0);
  const confettiRef = useRef<ConfettiFx[]>([]);
  const pendingParticleBurstsRef = useRef<
    Array<{ row: number; col: number; color: string; count: number }>
  >([]);

  const propsRef = useRef({
    view,
    highlightedCoords,
    highlightColor,
    selectedCoord,
    onClickCell,
    tourAnchorsRef,
  });

  useEffect(() => {
    propsRef.current = {
      view,
      highlightedCoords,
      highlightColor,
      selectedCoord,
      onClickCell,
      tourAnchorsRef,
    };
  });

  // Diff previous view vs current view to trigger rich physical tabletop animations
  useEffect(() => {
    if (!view) {
      prevViewRef.current = null;
      confettiRef.current = [];
      return;
    }

    const prev = prevViewRef.current;
    prevViewRef.current = view;

    const now = performance.now();

    // Confetti celebration on MatchOver
    if (view.step === "MatchOver" && confettiRef.current.length === 0) {
      const palette = ["#facc15", "#f8fafc", "#a855f7", "#38bdf8", "#fb7185", "#4ade80"];
      confettiRef.current = Array.from({ length: 48 }, (_, i) => ({
        xFrac: (i * 0.173) % 1,
        yFrac: -0.05 - ((i * 0.09) % 0.7),
        vx: ((i % 7) - 3) * 0.015,
        vy: 0.16 + (i % 5) * 0.045,
        rot: i * 0.6,
        vrot: ((i % 2 === 0 ? 1 : -1) * (2.5 + (i % 4))),
        w: 5 + (i % 4) * 2,
        h: 3 + (i % 3) * 1.5,
        color: palette[i % palette.length],
      }));
    } else if (view.step !== "MatchOver" && confettiRef.current.length > 0) {
      confettiRef.current = [];
    }

    if (!prev) {
      lastSeqRef.current = view.actionSeq;
      return;
    }

    // 1. Diff 4x4 city grid: spawns, ownership flips, gold additions/thefts
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const oldCell = prev.grid[r][c];
        const newCell = view.grid[r][c];

        if (!oldCell && newCell) {
          // New district built!
          tileSpawnsRef.current.push({
            row: r,
            col: c,
            startMs: now,
            durMs: 520,
          });
          const def = getCdDistrict(newCell.districtId);
          const colorHex = def ? CD_COLOR_HEX[def.color] : "#34d399";
          pulsesRef.current.push({
            row: r,
            col: c,
            color: colorHex,
            startMs: now,
            durMs: 800,
          });
          pendingParticleBurstsRef.current.push({
            row: r,
            col: c,
            color: colorHex,
            count: 16,
          });
          if (newCell.gold > 0) {
            for (let k = 0; k < Math.min(3, newCell.gold); k++) {
              coinFlightsRef.current.push({
                fromCell: null,
                toCell: { row: r, col: c },
                startMs: now + 180 + k * 90,
                durMs: 460,
                arcSign: k % 2 === 0 ? -1 : 1,
              });
            }
            floatsRef.current.push({
              row: r,
              col: c,
              text: `+${newCell.gold} vàng thưởng!`,
              color: "#fef08a",
              startMs: now + 260,
              durMs: 1250,
            });
          } else if (def) {
            floatsRef.current.push({
              row: r,
              col: c,
              text: def.nameVi,
              color: "#ecfdf5",
              startMs: now + 80,
              durMs: 1050,
            });
          }
        } else if (oldCell && newCell) {
          // Ownership takeover flip (Diplomat / Warlord)!
          if (oldCell.owner !== newCell.owner) {
            tileFlipsRef.current.push({
              row: r,
              col: c,
              fromOwner: oldCell.owner,
              toOwner: newCell.owner,
              startMs: now,
              durMs: 560,
            });
            pulsesRef.current.push({
              row: r,
              col: c,
              color: "#fb7185",
              startMs: now + 120,
              durMs: 900,
            });
            pendingParticleBurstsRef.current.push({
              row: r,
              col: c,
              color: "#fb7185",
              count: 18,
            });
            shakeStartRef.current = now + 80;
            floatsRef.current.push({
              row: r,
              col: c,
              text: "CHIẾM QUYỀN!",
              color: "#fda4af",
              startMs: now + 120,
              durMs: 1300,
            });
          }

          // Gold placed on or stolen from district
          if (newCell.gold > oldCell.gold) {
            const delta = newCell.gold - oldCell.gold;
            for (let k = 0; k < Math.min(3, delta); k++) {
              coinFlightsRef.current.push({
                fromCell: null,
                toCell: { row: r, col: c },
                startMs: now + k * 90,
                durMs: 460,
                arcSign: k % 2 === 0 ? 1 : -1,
              });
            }
            floatsRef.current.push({
              row: r,
              col: c,
              text: `+${delta} vàng`,
              color: "#fde047",
              startMs: now + 140,
              durMs: 1150,
            });
          } else if (newCell.gold < oldCell.gold) {
            const lost = oldCell.gold - newCell.gold;
            for (let k = 0; k < Math.min(3, lost); k++) {
              coinFlightsRef.current.push({
                fromCell: { row: r, col: c },
                toCell: null,
                startMs: now + k * 80,
                durMs: 440,
                arcSign: k % 2 === 0 ? -1 : 1,
              });
            }
            pulsesRef.current.push({
              row: r,
              col: c,
              color: "#c084fc",
              startMs: now,
              durMs: 750,
            });
            floatsRef.current.push({
              row: r,
              col: c,
              text: `-${lost} vàng`,
              color: "#e9d5ff",
              startMs: now + 80,
              durMs: 1150,
            });
          }
        }
      }
    }

    // 2. Diff King's Guard movement -> parabolic leap + 5-cell golden cross wave
    const prevG = prev.kingsGuardPos;
    const curG = view.kingsGuardPos;
    if (
      curG &&
      (!prevG || prevG.row !== curG.row || prevG.col !== curG.col)
    ) {
      guardLeapRef.current = {
        fromPos: prevG ? { ...prevG } : null,
        toPos: { ...curG },
        startMs: now,
        durMs: 560,
        crossWaveFired: false,
      };
    }

    // 3. Diff 9 Council Seats -> staggered 3D rose token flips!
    let flipDelay = 0;
    for (let i = 0; i < 9; i++) {
      if (prev.councilSeats[i] !== view.councilSeats[i]) {
        councilFlipsRef.current.push({
          seatIdx: i,
          fromOwner: prev.councilSeats[i],
          toOwner: view.councilSeats[i],
          startMs: now + flipDelay,
          durMs: 420,
        });
        flipDelay += 85;
      }
    }

    // 4. Dramatic non-blocking character reveal / assassination / victory banner
    if (view.actionSeq !== lastSeqRef.current && view.lastAction) {
      lastSeqRef.current = view.actionSeq;
      const act = view.lastAction;
      if (act.kind === "assassinate") {
        shakeStartRef.current = now;
        bannerRef.current = {
          title: act.rank
            ? `SÁT THỦ GỌI #${act.rank} ${CD_CHARACTER_BY_RANK[act.rank].nameVi.toUpperCase()}`
            : "SÁT THỦ HÀNH ĐỘNG!",
          subtitle: act.labelVi,
          accent: "#f43f5e",
          rank: act.rank ?? 1,
          startMs: now,
          durMs: 1850,
        };
      } else if (act.kind === "reveal" && act.rank) {
        const ch = CD_CHARACTER_BY_RANK[act.rank];
        bannerRef.current = {
          title: `#${ch.rank} ${ch.nameVi.toUpperCase()}`,
          subtitle: act.labelVi,
          accent: ch.accentHex,
          rank: ch.rank,
          startMs: now,
          durMs: 1500,
        };
      } else if (act.kind === "steal" && act.rank) {
        bannerRef.current = {
          title: "ĐẠO CHÍCH RA TAY!",
          subtitle: act.labelVi,
          accent: "#a855f7",
          rank: 2,
          startMs: now,
          durMs: 1650,
        };
      } else if (act.kind === "win") {
        bannerRef.current = {
          title: "THÀNH PHỐ HOÀN TẤT!",
          subtitle: act.labelVi,
          accent: "#facc15",
          startMs: now,
          durMs: 2600,
        };
      }
    }
  }, [view]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let rafId = 0;
    let width = 320;
    let height = 240;

    const resize = () => {
      const nextW = Math.max(240, Math.floor(container.clientWidth));
      const nextH = Math.max(180, Math.floor(container.clientHeight));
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
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const render = (nowMs: number) => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const {
        view: curView,
        highlightedCoords: curHighlights,
        highlightColor: curHlColor,
        selectedCoord: curSelected,
        tourAnchorsRef: anchorsOut,
      } = propsRef.current;

      const t = nowMs / 1000;
      const pulse = (Math.sin(t * 4) + 1) * 0.5;
      const hits: CellHitBox[] = [];
      const localAnchors: CdTourAnchors = {};

      ctx.save();

      // Subtle combat / takeover micro screen shake
      const shakeAge = nowMs - shakeStartRef.current;
      if (shakeAge >= 0 && shakeAge < 260) {
        const decay = 1 - shakeAge / 260;
        ctx.translate(
          Math.sin(shakeAge * 0.08) * 3.2 * decay,
          Math.cos(shakeAge * 0.1) * 2.2 * decay
        );
      }

      // Rich royal slate-velvet tabletop backdrop
      const bgGrad = ctx.createRadialGradient(
        width * 0.52,
        height * 0.48,
        20,
        width * 0.52,
        height * 0.48,
        Math.max(width, height) * 0.78
      );
      bgGrad.addColorStop(0, "#1c243a");
      bgGrad.addColorStop(0.6, "#111728");
      bgGrad.addColorStop(1, "#090d18");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Subtle architectural cobblestone grid texture
      ctx.save();
      ctx.strokeStyle = "rgba(148, 163, 184, 0.05)";
      ctx.lineWidth = 1;
      const step = 36;
      for (let gx = 0; gx < width; gx += step) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
        ctx.stroke();
      }
      for (let gy = 0; gy < height; gy += step) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
        ctx.stroke();
      }
      ctx.restore();

      // Determine layout mode (desktop / landscape / portrait)
      const isPortrait = width < 560 && height >= width * 0.92;
      const isCompactLandscape = width > height && height <= 460;

      if (!curView) {
        // Lobby preview with subtle ambient floating rose glow
        const boardImg = getCdImage(CD_SPRITES.councilBoard);
        const aspect = 750 / 1168;
        const bh = Math.min(height - 24, 340);
        const bw = bh * aspect;
        const bx = width * 0.5 - bw * 0.5;
        const by = (height - bh) / 2;

        if (boardImg) {
          ctx.save();
          drawCdRoundedRect(ctx, bx, by, bw, bh, 14);
          ctx.clip();
          ctx.drawImage(boardImg, bx, by, bw, bh);
          ctx.restore();
          ctx.strokeStyle = "rgba(234, 179, 8, 0.65)";
          ctx.lineWidth = 2;
          drawCdRoundedRect(ctx, bx, by, bw, bh, 14);
          ctx.stroke();

          const tokenD = Math.max(14, bw * 0.145);
          for (let i = 0; i < 9; i++) {
            if (i === 4) continue;
            const sc = CD_COUNCIL_SEAT_COORDS[i];
            const bob = Math.sin(t * 2.2 + i * 0.7) * 1.2;
            drawCdCouncilToken(
              ctx,
              i < 4 ? "black" : "white",
              bx + sc.x * bw,
              by + sc.y * bh + bob,
              tokenD
            );
          }
          drawCdKingsGuard(
            ctx,
            bx + 0.545 * bw,
            by + 0.498 * bh + Math.sin(t * 2.6) * 2,
            Math.max(24, bw * 0.24),
            pulse
          );
        }

        ctx.save();
        ctx.fillStyle = "rgba(9, 13, 24, 0.72)";
        drawCdRoundedRect(ctx, width / 2 - 140, height - 34, 280, 24, 12);
        ctx.fill();
        ctx.fillStyle = "#fde68a";
        ctx.font = "800 11px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("HOA HỒNG TRẮNG VS HOA HỒNG ĐEN", width / 2, height - 22);
        ctx.restore();

        ctx.restore();
        rafId = requestAnimationFrame(render);
        return;
      }

      // Prune expired council flips
      councilFlipsRef.current = councilFlipsRef.current.filter(
        (cf) => nowMs < cf.startMs + cf.durMs
      );

      // Helper to render a single council token with optional 3D flip animation
      const drawAnimatedCouncilToken = (
        seatIdx: number,
        owner: CdFaction | null,
        sx: number,
        sy: number,
        tokenD: number
      ) => {
        const flip = councilFlipsRef.current.find(
          (cf) => cf.seatIdx === seatIdx && nowMs >= cf.startMs
        );
        if (flip) {
          const p = Math.max(0, Math.min(1, (nowMs - flip.startMs) / flip.durMs));
          const shownOwner = p < 0.5 ? flip.fromOwner : flip.toOwner;
          const scaleX = Math.max(0.06, Math.abs(Math.cos(p * Math.PI)));
          const lift = Math.sin(p * Math.PI) * 5;
          ctx.save();
          ctx.translate(sx, sy - lift);
          ctx.scale(scaleX, 1 + Math.sin(p * Math.PI) * 0.14);
          if (shownOwner) {
            drawCdCouncilToken(ctx, shownOwner, 0, 0, tokenD);
          } else {
            ctx.beginPath();
            ctx.arc(0, 0, tokenD * 0.42, 0, Math.PI * 2);
            ctx.strokeStyle = "#fde047";
            ctx.lineWidth = 2;
            ctx.stroke();
          }
          ctx.restore();

          // Golden ring shimmer at peak of flip
          if (p > 0.35 && p < 0.95) {
            ctx.save();
            ctx.globalAlpha = (1 - p) * 0.9;
            ctx.beginPath();
            ctx.arc(sx, sy, tokenD * (0.48 + p * 0.45), 0, Math.PI * 2);
            ctx.strokeStyle = "#fde047";
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();
          }
          return;
        }

        if (owner) {
          drawCdCouncilToken(ctx, owner, sx, sy, tokenD);
        } else {
          ctx.beginPath();
          ctx.arc(sx, sy, tokenD * 0.42, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(254, 240, 138, 0.55)";
          ctx.lineWidth = 1.5;
          ctx.setLineDash([3, 3]);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      };

      // Track pedestal center pixel coords so King's Guard can leap cleanly from pedestal to city!
      let pedestalPx = { x: width * 0.2, y: height * 0.5 };
      let gridBoxX = 0;
      let gridBoxY = 0;
      let gridSizePx = 200;

      if (isPortrait) {
        // MOBILE PORTRAIT: Compact horizontal 9-Seat Council Bar at top + full-width 4x4 City Grid below
        const pad = 8;
        const barH = 44;
        const barX = pad;
        const barY = pad;
        const barW = width - pad * 2;
        localAnchors.councilBoard = { x: barX, y: barY, w: barW, h: barH };
        pedestalPx = { x: barX + barW - 22, y: barY + barH / 2 };

        ctx.save();
        drawCdRoundedRect(ctx, barX, barY, barW, barH, 12);
        ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
        ctx.fill();
        ctx.strokeStyle = "rgba(234, 179, 8, 0.55)";
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.fillStyle = "#fde68a";
        ctx.font = "900 9px system-ui, sans-serif";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText("HỘI ĐỒNG (9)", barX + 8, barY + 12);

        const slotStart = barX + 12;
        const slotSpan = barW - (curView.kingsGuardPos === null ? 54 : 24);
        const tokenD = Math.min(22, slotSpan / 9.8);
        for (let i = 0; i < 9; i++) {
          const sx = slotStart + (i + 0.5) * (slotSpan / 9);
          const sy = barY + 29;
          drawAnimatedCouncilToken(i, curView.councilSeats[i], sx, sy, tokenD);
        }
        if (curView.kingsGuardPos === null && !guardLeapRef.current) {
          drawCdKingsGuard(ctx, pedestalPx.x, pedestalPx.y, 26, pulse);
        }
        ctx.restore();

        const availW = width - pad * 2;
        const availH = height - barH - pad * 3;
        gridSizePx = Math.max(160, Math.min(availW, availH));
        gridBoxX = (width - gridSizePx) / 2;
        gridBoxY = barY + barH + pad + (availH - gridSizePx) / 2;
      } else {
        // DESKTOP & MOBILE LANDSCAPE: Official Council Board (left) + 4x4 City Grid (right)
        const pad = isCompactLandscape ? 6 : 12;
        const gap = isCompactLandscape ? 8 : 14;
        const councilAspect = 750 / 1168;
        const maxCouncilH = height - pad * 2;
        const maxCouncilW = Math.min(
          maxCouncilH * councilAspect,
          width * (isCompactLandscape ? 0.27 : 0.31)
        );
        const councilH = maxCouncilW / councilAspect;
        const councilW = maxCouncilW;

        const availGridW = width - pad * 2 - councilW - gap;
        const availGridH = height - pad * 2;
        gridSizePx = Math.max(150, Math.min(availGridW, availGridH));

        const totalW = councilW + gap + gridSizePx;
        const startX = (width - totalW) / 2;
        const councilX = startX;
        const councilY = (height - councilH) / 2;

        localAnchors.councilBoard = {
          x: councilX,
          y: councilY,
          w: councilW,
          h: councilH,
        };
        pedestalPx = {
          x: councilX + 0.545 * councilW,
          y: councilY + 0.498 * councilH,
        };

        const boardImg = getCdImage(CD_SPRITES.councilBoard);
        ctx.save();
        ctx.shadowColor = "rgba(0, 0, 0, 0.65)";
        ctx.shadowBlur = 14;
        ctx.shadowOffsetY = 4;
        drawCdRoundedRect(ctx, councilX, councilY, councilW, councilH, 12);
        ctx.fillStyle = "#1e1b2e";
        ctx.fill();
        ctx.shadowColor = "transparent";

        if (boardImg) {
          ctx.save();
          drawCdRoundedRect(ctx, councilX, councilY, councilW, councilH, 12);
          ctx.clip();
          ctx.drawImage(boardImg, councilX, councilY, councilW, councilH);
          ctx.restore();
        }
        drawCdRoundedRect(ctx, councilX, councilY, councilW, councilH, 12);
        ctx.lineWidth = 2;
        ctx.strokeStyle = "rgba(234, 179, 8, 0.65)";
        ctx.stroke();

        const tokenD = Math.max(14, councilW * 0.165);
        for (let i = 0; i < 9; i++) {
          const seatPos = CD_COUNCIL_SEAT_COORDS[i];
          const sx = councilX + seatPos.x * councilW;
          const sy = councilY + seatPos.y * councilH;
          drawAnimatedCouncilToken(i, curView.councilSeats[i], sx, sy, tokenD);
        }

        if (curView.kingsGuardPos === null && !guardLeapRef.current) {
          drawCdKingsGuard(
            ctx,
            pedestalPx.x,
            pedestalPx.y + Math.sin(t * 2.6) * 1.5,
            Math.max(24, councilW * 0.25),
            pulse
          );
        }

        // Council tally pills at top & bottom of council board
        const blackCount = curView.councilSeats.filter((s) => s === "black").length;
        const whiteCount = curView.councilSeats.filter((s) => s === "white").length;
        const pillW = Math.min(councilW - 14, 112);
        const pillH = isCompactLandscape ? 16 : 19;

        drawCdRoundedRect(ctx, councilX + (councilW - pillW) / 2, councilY + 6, pillW, pillH, 9);
        ctx.fillStyle = "rgba(9, 13, 24, 0.86)";
        ctx.fill();
        ctx.strokeStyle = "rgba(148, 163, 184, 0.55)";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = "#e2e8f0";
        ctx.font = `900 ${isCompactLandscape ? 9 : 10}px system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`Hồng Đen: ${blackCount} ghế`, councilX + councilW / 2, councilY + 6 + pillH / 2);

        drawCdRoundedRect(ctx, councilX + (councilW - pillW) / 2, councilY + councilH - pillH - 6, pillW, pillH, 9);
        ctx.fillStyle = "rgba(248, 250, 252, 0.92)";
        ctx.fill();
        ctx.strokeStyle = "rgba(234, 179, 8, 0.85)";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = "#0f172a";
        ctx.fillText(`Hồng Trắng: ${whiteCount} ghế`, councilX + councilW / 2, councilY + councilH - pillH / 2 - 6);

        ctx.restore();

        gridBoxX = councilX + councilW + gap;
        gridBoxY = (height - gridSizePx) / 2;
      }

      // ================= 4x4 SHARED CITY GRID =================
      localAnchors.cityGrid = {
        x: gridBoxX,
        y: gridBoxY,
        w: gridSizePx,
        h: gridSizePx,
      };

      ctx.save();
      drawCdRoundedRect(ctx, gridBoxX - 4, gridBoxY - 4, gridSizePx + 8, gridSizePx + 8, 14);
      ctx.fillStyle = "rgba(15, 23, 42, 0.65)";
      ctx.fill();
      ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();

      const cellGap = Math.max(3, Math.round(gridSizePx * 0.016));
      const tileSize = (gridSizePx - cellGap * 5) / 4;

      const cellCenter = (r: number, c: number) => ({
        x: gridBoxX + cellGap + c * (tileSize + cellGap) + tileSize / 2,
        y: gridBoxY + cellGap + r * (tileSize + cellGap) + tileSize / 2,
      });

      // Spawn queued particle bursts now that we have exact pixel coordinates
      if (pendingParticleBurstsRef.current.length > 0) {
        for (const b of pendingParticleBurstsRef.current) {
          const ctr = cellCenter(b.row, b.col);
          for (let i = 0; i < b.count; i++) {
            const ang = (Math.PI * 2 * i) / b.count + (i % 3) * 0.15;
            const spd = 48 + (i % 4) * 28;
            particlesRef.current.push({
              x: ctr.x,
              y: ctr.y,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 18,
              size: 2.5 + (i % 3) * 1.4,
              color: i % 3 === 0 ? "#fef08a" : b.color,
              startMs: nowMs,
              durMs: 520 + (i % 4) * 110,
              gravity: 110,
            });
          }
        }
        pendingParticleBurstsRef.current = [];
      }

      // Prune expired tile spawns & flips
      tileSpawnsRef.current = tileSpawnsRef.current.filter(
        (s) => nowMs < s.startMs + s.durMs
      );
      tileFlipsRef.current = tileFlipsRef.current.filter(
        (f) => nowMs < f.startMs + f.durMs
      );

      const isHl = (r: number, c: number) =>
        curHighlights.some((h) => h.row === r && h.col === c);

      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const tx = gridBoxX + cellGap + c * (tileSize + cellGap);
          const ty = gridBoxY + cellGap + r * (tileSize + cellGap);
          hits.push({ row: r, col: c, x: tx, y: ty, size: tileSize });

          const cell = curView.grid[r][c];
          const highlighted = isHl(r, c);
          const hovered =
            hoveredRef.current?.row === r && hoveredRef.current?.col === c;
          const selected =
            curSelected?.row === r && curSelected?.col === c;
          const locked = cell ? isDistrictLocked(curView, r, c) : false;

          if (!cell) {
            ctx.save();
            drawCdOctagonPath(ctx, tx + 2, ty + 2, tileSize - 4);
            if (highlighted) {
              ctx.fillStyle = hovered
                ? "rgba(52, 211, 153, 0.36)"
                : `rgba(52, 211, 153, ${0.14 + pulse * 0.14})`;
              ctx.fill();
              ctx.lineWidth = hovered ? 3 : 2.2;
              ctx.strokeStyle = curHlColor;
              ctx.stroke();

              const cx = tx + tileSize / 2;
              const cy = ty + tileSize / 2 + Math.sin(t * 4.5 + r + c) * 1.8;
              ctx.fillStyle = "#ecfdf5";
              ctx.font = `900 ${Math.max(14, Math.round(tileSize * 0.28))}px system-ui, sans-serif`;
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillText("+", cx, cy + 1);
            } else {
              ctx.fillStyle = "rgba(30, 41, 59, 0.32)";
              ctx.fill();
              ctx.lineWidth = 1;
              ctx.strokeStyle = "rgba(100, 116, 139, 0.22)";
              ctx.setLineDash([4, 4]);
              ctx.stroke();
              ctx.setLineDash([]);
            }
            ctx.restore();
            continue;
          }

          // Compute spawn bounce OR ownership 3D flip transform
          const spawn = tileSpawnsRef.current.find(
            (s) => s.row === r && s.col === c
          );
          const flip = tileFlipsRef.current.find(
            (f) => f.row === r && f.col === c
          );

          let scaleX = 1;
          let scaleY = 1;
          let liftY = hovered ? -2.2 : 0;
          let alpha = 1;
          let renderOwner: CdFaction = cell.owner;

          if (spawn) {
            const p = Math.max(0, Math.min(1, (nowMs - spawn.startMs) / spawn.durMs));
            const s = 0.45 + 0.55 * easeOutBack(p);
            scaleX = s;
            scaleY = s;
            liftY = (1 - easeOutCubic(p)) * -22;
            alpha = Math.min(1, p * 2.4);
          } else if (flip) {
            const p = Math.max(0, Math.min(1, (nowMs - flip.startMs) / flip.durMs));
            renderOwner = p < 0.5 ? flip.fromOwner : flip.toOwner;
            scaleX = Math.max(0.05, Math.abs(Math.cos(p * Math.PI)));
            scaleY = 1 + Math.sin(p * Math.PI) * 0.12;
            liftY = -Math.sin(p * Math.PI) * 10;
          }

          const cx = tx + tileSize / 2;
          const cy = ty + tileSize / 2;

          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(cx, cy + liftY);
          ctx.scale(scaleX, scaleY);
          drawCdDistrictTile(
            ctx,
            cell.districtId,
            renderOwner,
            -tileSize / 2,
            -tileSize / 2,
            tileSize
          );

          // Golden King's Guard protection halo on protected 5-cell cross
          if (locked) {
            drawCdOctagonPath(
              ctx,
              -tileSize / 2 + 1,
              -tileSize / 2 + 1,
              tileSize - 2
            );
            ctx.lineWidth = 2.2 + pulse * 0.8;
            ctx.strokeStyle = `rgba(250, 204, 21, ${0.7 + pulse * 0.25})`;
            ctx.stroke();

            const pillR = Math.max(7, tileSize * 0.11);
            const sx = tileSize / 2 - pillR - 4;
            const sy = -tileSize / 2 + pillR + 4;
            ctx.beginPath();
            ctx.arc(sx, sy, pillR, 0, Math.PI * 2);
            ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
            ctx.fill();
            ctx.strokeStyle = "#facc15";
            ctx.lineWidth = 1.4;
            ctx.stroke();
            ctx.fillStyle = "#fde047";
            ctx.font = `900 ${Math.max(8, Math.round(pillR * 1.15))}px system-ui, sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("K", sx, sy + 0.5);
          }

          // Stacked gold coins on district
          if (cell.gold > 0) {
            const coinSize = Math.max(18, Math.min(28, tileSize * 0.28));
            drawCdGoldBadge(
              ctx,
              -tileSize * 0.25,
              -tileSize * 0.26,
              coinSize,
              cell.gold
            );
          }

          // Interactive target highlight
          if (highlighted) {
            drawCdOctagonPath(
              ctx,
              -tileSize / 2 + 1.5,
              -tileSize / 2 + 1.5,
              tileSize - 3
            );
            ctx.lineWidth = hovered ? 3.5 : 2.6;
            ctx.strokeStyle = curHlColor;
            ctx.shadowColor = curHlColor;
            ctx.shadowBlur = hovered ? 12 : 7 + pulse * 4;
            ctx.stroke();
          } else if (selected || hovered) {
            drawCdOctagonPath(
              ctx,
              -tileSize / 2 + 1.5,
              -tileSize / 2 + 1.5,
              tileSize - 3
            );
            ctx.lineWidth = selected ? 2.8 : 1.8;
            ctx.strokeStyle = selected ? "#38bdf8" : "rgba(248, 250, 252, 0.65)";
            ctx.stroke();
          }

          ctx.restore();
        }
      }

      // ================= KING'S GUARD (PARABOLIC LEAP OR IDLE HOVER) =================
      const leap = guardLeapRef.current;
      const guardDrawSize = Math.max(28, tileSize * 0.44);
      if (leap) {
        const p = Math.max(0, Math.min(1, (nowMs - leap.startMs) / leap.durMs));
        const ep = easeOutCubic(p);
        const startPt = leap.fromPos
          ? cellCenter(leap.fromPos.row, leap.fromPos.col)
          : pedestalPx;
        const endPt = cellCenter(leap.toPos.row, leap.toPos.col);
        const arcH = Math.sin(p * Math.PI) * Math.max(36, tileSize * 0.6);
        const gx = startPt.x + (endPt.x - startPt.x) * ep;
        const gy =
          startPt.y -
          tileSize * 0.08 +
          (endPt.y - tileSize * 0.08 - (startPt.y - tileSize * 0.08)) * ep -
          arcH;
        const scale = 1 + Math.sin(p * Math.PI) * 0.28;

        drawCdKingsGuard(ctx, gx, gy, guardDrawSize * scale, pulse);

        // Fire golden 5-cell cross protection wave on landing!
        if (p >= 0.88 && !leap.crossWaveFired) {
          leap.crossWaveFired = true;
          const dirs = [
            [0, 0],
            [-1, 0],
            [1, 0],
            [0, -1],
            [0, 1],
          ];
          for (const [dr, dc] of dirs) {
            const nr = leap.toPos.row + dr;
            const nc = leap.toPos.col + dc;
            if (nr >= 0 && nr < 4 && nc >= 0 && nc < 4 && curView.grid[nr][nc]) {
              pulsesRef.current.push({
                row: nr,
                col: nc,
                color: "#facc15",
                startMs: nowMs,
                durMs: 720,
              });
            }
          }
          pendingParticleBurstsRef.current.push({
            row: leap.toPos.row,
            col: leap.toPos.col,
            color: "#facc15",
            count: 14,
          });
        }
        if (p >= 1) {
          guardLeapRef.current = null;
        }
      } else if (curView.kingsGuardPos) {
        const gPt = cellCenter(curView.kingsGuardPos.row, curView.kingsGuardPos.col);
        const bob = Math.sin(t * 2.8) * 1.8;
        drawCdKingsGuard(
          ctx,
          gPt.x,
          gPt.y - tileSize * 0.08 + bob,
          guardDrawSize,
          pulse
        );
      }

      // ================= FLYING GOLD COINS =================
      coinFlightsRef.current = coinFlightsRef.current.filter(
        (cf) => nowMs < cf.startMs + cf.durMs
      );
      const goldImg = getCdImage(CD_SPRITES.gold);
      const bankPt = { x: width * 0.5, y: 12 };
      for (const cf of coinFlightsRef.current) {
        if (nowMs < cf.startMs) continue;
        const p = Math.max(0, Math.min(1, (nowMs - cf.startMs) / cf.durMs));
        const ep = easeOutCubic(p);
        const fromPt = cf.fromCell
          ? cellCenter(cf.fromCell.row, cf.fromCell.col)
          : bankPt;
        const toPt = cf.toCell
          ? cellCenter(cf.toCell.row, cf.toCell.col)
          : bankPt;
        const midX = (fromPt.x + toPt.x) / 2 + cf.arcSign * 28;
        const midY = Math.min(fromPt.y, toPt.y) - 34;
        // Quadratic Bezier
        const u = 1 - ep;
        const x = u * u * fromPt.x + 2 * u * ep * midX + ep * ep * toPt.x;
        const y = u * u * fromPt.y + 2 * u * ep * midY + ep * ep * toPt.y;
        const cSz = Math.max(18, tileSize * 0.24) * (1 + Math.sin(p * Math.PI) * 0.25);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(p * Math.PI * 2);
        if (goldImg) {
          ctx.drawImage(goldImg, -cSz / 2, -cSz / 2, cSz, cSz);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, cSz / 2, 0, Math.PI * 2);
          ctx.fillStyle = "#facc15";
          ctx.fill();
        }
        ctx.restore();
      }

      // ================= ACTION RIPPLE PULSES =================
      pulsesRef.current = pulsesRef.current.filter(
        (p) => nowMs - p.startMs < p.durMs
      );
      for (const p of pulsesRef.current) {
        if (nowMs < p.startMs) continue;
        const prog = (nowMs - p.startMs) / p.durMs;
        const ctr = cellCenter(p.row, p.col);
        ctx.save();
        ctx.globalAlpha = 1 - prog;
        ctx.beginPath();
        ctx.arc(ctr.x, ctr.y, tileSize * (0.25 + prog * 0.58), 0, Math.PI * 2);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3.2 * (1 - prog * 0.55);
        ctx.stroke();
        ctx.restore();
      }

      // ================= SPARKLE PARTICLES =================
      particlesRef.current = particlesRef.current.filter(
        (pt) => nowMs - pt.startMs < pt.durMs
      );
      for (const pt of particlesRef.current) {
        const dt = (nowMs - pt.startMs) / 1000;
        const prog = (nowMs - pt.startMs) / pt.durMs;
        const px = pt.x + pt.vx * dt;
        const py = pt.y + pt.vy * dt + 0.5 * pt.gravity * dt * dt;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - prog);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(px, py, pt.size * (1 - prog * 0.4), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // ================= FLOATING CALLOUT TEXTS =================
      floatsRef.current = floatsRef.current.filter(
        (ft) => nowMs < ft.startMs + ft.durMs
      );
      for (const ft of floatsRef.current) {
        if (nowMs < ft.startMs) continue;
        const prog = (nowMs - ft.startMs) / ft.durMs;
        const ctr = cellCenter(ft.row, ft.col);
        const fy = ctr.y - tileSize * 0.25 - prog * 30;
        const alpha = prog < 0.15 ? prog / 0.15 : prog > 0.72 ? (1 - prog) / 0.28 : 1;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.font = "900 12px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.strokeStyle = "rgba(2, 6, 23, 0.92)";
        ctx.lineWidth = 4;
        ctx.strokeText(ft.text, ctr.x, fy);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ctr.x, fy);
        ctx.restore();
      }

      // ================= VICTORY CONFETTI =================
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

      // ================= CHARACTER REVEAL / ACTION BANNER =================
      const ban = bannerRef.current;
      if (ban) {
        const age = nowMs - ban.startMs;
        if (age >= ban.durMs) {
          bannerRef.current = null;
        } else {
          const prog = age / ban.durMs;
          const slideIn = prog < 0.16 ? easeOutBack(prog / 0.16) : 1;
          const fadeOut = prog > 0.78 ? 1 - (prog - 0.78) / 0.22 : 1;
          const bw = Math.min(width - 20, 340);
          const bh = isCompactLandscape ? 40 : 48;
          const bx = (width - bw) / 2;
          const by = 8 + (1 - slideIn) * -32;

          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, fadeOut));
          ctx.shadowColor = "rgba(0, 0, 0, 0.65)";
          ctx.shadowBlur = 12;
          drawCdRoundedRect(ctx, bx, by, bw, bh, 12);
          ctx.fillStyle = "rgba(9, 13, 24, 0.92)";
          ctx.fill();
          ctx.shadowColor = "transparent";
          ctx.lineWidth = 2;
          ctx.strokeStyle = ban.accent;
          ctx.stroke();

          let textLeft = bx + 14;
          if (ban.rank) {
            const portraitSheet = getCdImage(CD_SPRITES.smallChars);
            const pSize = bh - 10;
            if (portraitSheet) {
              const cw = portraitSheet.naturalWidth / 9;
              ctx.save();
              drawCdRoundedRect(ctx, bx + 6, by + 5, pSize, pSize, 7);
              ctx.clip();
              ctx.drawImage(
                portraitSheet,
                (ban.rank - 1) * cw,
                0,
                cw,
                portraitSheet.naturalHeight,
                bx + 6,
                by + 5,
                pSize,
                pSize
              );
              ctx.restore();
              textLeft = bx + pSize + 14;
            }
          }

          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillStyle = ban.accent;
          ctx.font = `900 ${isCompactLandscape ? 11 : 12.5}px system-ui, sans-serif`;
          ctx.fillText(
            ban.title,
            textLeft,
            by + (ban.subtitle ? bh * 0.36 : bh * 0.5),
            bw - (textLeft - bx) - 10
          );
          if (ban.subtitle) {
            ctx.fillStyle = "#e2e8f0";
            ctx.font = `600 ${isCompactLandscape ? 9.5 : 10.5}px system-ui, sans-serif`;
            ctx.fillText(
              ban.subtitle,
              textLeft,
              by + bh * 0.72,
              bw - (textLeft - bx) - 10
            );
          }
          ctx.restore();
        }
      }

      hitsRef.current = hits;
      if (anchorsOut) {
        anchorsOut.current = localAnchors;
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    const getCanvasPoint = (e: MouseEvent | TouchEvent) => {
      const rect = canvas.getBoundingClientRect();
      const clientX =
        "touches" in e
          ? (e.touches[0]?.clientX ?? e.changedTouches[0]?.clientX ?? 0)
          : e.clientX;
      const clientY =
        "touches" in e
          ? (e.touches[0]?.clientY ?? e.changedTouches[0]?.clientY ?? 0)
          : e.clientY;
      return { x: clientX - rect.left, y: clientY - rect.top };
    };

    const findHit = (x: number, y: number): CellHitBox | null => {
      for (const h of hitsRef.current) {
        if (x >= h.x && x <= h.x + h.size && y >= h.y && y <= h.y + h.size) {
          return h;
        }
      }
      return null;
    };

    const handleMove = (e: MouseEvent) => {
      const pt = getCanvasPoint(e);
      const hit = findHit(pt.x, pt.y);
      hoveredRef.current = hit ? { row: hit.row, col: hit.col } : null;
      canvas.style.cursor = hit ? "pointer" : "default";
    };

    const handleLeave = () => {
      hoveredRef.current = null;
      canvas.style.cursor = "default";
    };

    const handleClick = (e: MouseEvent) => {
      const pt = getCanvasPoint(e);
      const hit = findHit(pt.x, pt.y);
      if (hit && propsRef.current.onClickCell) {
        propsRef.current.onClickCell(hit.row, hit.col);
      }
    };

    canvas.addEventListener("mousemove", handleMove);
    canvas.addEventListener("mouseleave", handleLeave);
    canvas.addEventListener("click", handleClick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.removeEventListener("mousemove", handleMove);
      canvas.removeEventListener("mouseleave", handleLeave);
      canvas.removeEventListener("click", handleClick);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full min-h-[180px] rounded-2xl overflow-hidden border border-amber-500/30 bg-slate-950 shadow-2xl select-none"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
}
