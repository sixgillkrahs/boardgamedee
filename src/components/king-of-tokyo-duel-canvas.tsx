"use client";

import React, { useEffect, useRef } from "react";
import {
  drawRoundedRect,
  findHitRegionAtPoint,
  getCanvasFontFamilies,
  ParticleSystem,
  type HitRegion,
} from "@/canvas/engine";
import {
  drawKotBuzzTilePreview2D,
  drawKotDeckBack2D,
  drawKotDie2D,
  drawKotEnergyStash2D,
  drawKotGameBoard2D,
  drawKotHealthDial2D,
  drawKotIcon2D,
  drawKotLobbyBackground2D,
  drawKotMonsterBoard2D,
  drawKotMonsterPortrait2D,
  drawKotPowerCardArt2D,
  drawKotRichText2D,
  drawKotTokyoBackground2D,
  getKotBoardAtlas,
  getKotBuzzMedalsAtlas,
  getKotBuzzPlacementAnchorPx,
  getKotBuzzTilesAtlas,
  getKotCardBackImage,
  getKotDiceAtlas,
  getKotEnergyCubeImage,
  getKotGameBoardImage,
  getKotHpDialsAtlas,
  getKotIconsAtlas,
  getKotLobbyBgImage,
  getKotMatchBgImage,
  getKotMonsterAtlas,
  getKotPowerCardsAtlas,
  getKotTokensAtlas,
} from "@/canvas/king-of-tokyo-duel-art";
import {
  getEffectiveCardCost,
  getValidBuzzPlacements,
  KOT_BUZZ_TILE_DEFS,
  KOT_DIE_FACES,
  KOT_MONSTER_IDS,
  KOT_MONSTERS,
  type KotCommand,
  type KotDieFace,
  type KotMonsterId,
  type KotPlayerView,
  type KotTrackType,
} from "@/cartridges/king-of-tokyo-duel";
import {
  fireKotSakugaAnim,
  fireKotSakugaClick,
  KotFxManager,
  playKotSfx,
  type KotFxAnchors,
} from "@/canvas/king-of-tokyo-duel-fx";
import type { LobbySeatItem } from "@/components/werewolf-canvas";

/** Draws a flat cel-shaded Kaiju comic button with bold ink border and hard offset shadow (no blur/gradients). */
function drawKotComicButton2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: {
    radius?: number;
    fill: string;
    border?: string;
    shadow?: string;
    hovered?: boolean;
    disabled?: boolean;
  }
) {
  const r = opts.radius ?? 10;
  const offX = opts.disabled ? 2 : opts.hovered ? 4 : 3;
  const offY = opts.disabled ? 2 : opts.hovered ? 5 : 4;
  const dx = opts.hovered && !opts.disabled ? -1 : 0;
  const dy = opts.hovered && !opts.disabled ? -1 : 0;

  // Hard flat cel shadow
  drawRoundedRect(ctx, x + offX, y + offY, w, h, r);
  ctx.fillStyle = opts.shadow ?? "#140b18";
  ctx.fill();

  // Main button face + thick ink outline
  drawRoundedRect(ctx, x + dx, y + dy, w, h, r);
  ctx.fillStyle = opts.fill;
  ctx.fill();
  ctx.strokeStyle = opts.border ?? "#140b18";
  ctx.lineWidth = opts.hovered && !opts.disabled ? 2.6 : 2.2;
  ctx.stroke();

  return { cx: x + dx + w / 2, cy: y + dy + h / 2 };
}

interface KingOfTokyoDuelCanvasProps {
  mode: "lobby" | "match";
  lobbySeats: LobbySeatItem[];
  viewerSeatNo: number | null;
  playerView: KotPlayerView | null;
  soundEnabled?: boolean;
  onDispatchCommand: (cmd: KotCommand) => void;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function KingOfTokyoDuelCanvas({
  mode,
  lobbySeats,
  viewerSeatNo,
  playerView,
  soundEnabled = true,
  onDispatchCommand,
}: KingOfTokyoDuelCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitRegionsRef = useRef<HitRegion[]>([]);
  const hoveredIdRef = useRef<string | null>(null);
  const inspectedMonsterRef = useRef<KotMonsterId>("gigazaur");
  const mobileInspectRef = useRef<
    | { kind: "market"; cardId: string }
    | { kind: "keep"; seatNo: number; index: number }
    | { kind: "monster"; seatNo: number }
    | null
  >(null);
  const particlesRef = useRef<ParticleSystem>(new ParticleSystem());
  const fxRef = useRef<KotFxManager>(new KotFxManager());
  const rollStartMsRef = useRef<number>(0);
  const rollSeedRef = useRef<number>(1);
  const landedDiceRef = useRef<Set<number>>(new Set());
  const rollingIndicesRef = useRef<Set<number> | null>(null);
  const lastRollKeyRef = useRef<string>("");
  const lastRollTurnRef = useRef<string>("");
  const lastDiceLenRef = useRef<number>(0);
  const lastAnimIdRef = useRef<number>(0);
  const smoothFameRef = useRef<number>(0);
  const smoothDestRef = useRef<number>(0);
  const smoothMyHpRef = useRef<number | null>(null);
  const smoothOppHpRef = useRef<number | null>(null);
  const anchorsRef = useRef<KotFxAnchors>({
    leftBoard: { x: 110, y: 155 },
    rightBoard: { x: 890, y: 155 },
    leftDial: { x: 80, y: 275 },
    rightDial: { x: 860, y: 275 },
    leftEnergy: { x: 145, y: 275 },
    rightEnergy: { x: 925, y: 275 },
    diceCenter: { x: 500, y: 30 },
    boardCenter: { x: 500, y: 360 },
    boardRect: { x: 250, y: 160, w: 500, h: 317 },
  });

  const stateRef = useRef({
    mode,
    lobbySeats,
    viewerSeatNo,
    playerView,
    soundEnabled,
    onDispatchCommand,
  });

  useEffect(() => {
    stateRef.current = {
      mode,
      lobbySeats,
      viewerSeatNo,
      playerView,
      soundEnabled,
      onDispatchCommand,
    };

    // Trigger simultaneous launch + staggered landing 3D dice animation on fresh turn, reroll, or White Bonus Die!
    if (mode === "match" && playerView && playerView.step === "RollDiceStep") {
      const turnRollKey = `${playerView.turnNumber}-${playerView.activeSeatNo}-${playerView.rollsLeft}`;
      const rollKey = `${turnRollKey}-${playerView.dice.length}`;
      if (rollKey !== lastRollKeyRef.current) {
        const addedOnlyBonusDie =
          turnRollKey === lastRollTurnRef.current &&
          playerView.dice.length > lastDiceLenRef.current;
        const prevLen = lastDiceLenRef.current;
        lastRollKeyRef.current = rollKey;
        lastRollTurnRef.current = turnRollKey;
        lastDiceLenRef.current = playerView.dice.length;

        const nowMs = performance.now();
        if (addedOnlyBonusDie) {
          const addedSet = new Set<number>();
          for (let i = prevLen; i < playerView.dice.length; i++) addedSet.add(i);
          rollingIndicesRef.current = addedSet;
          rollStartMsRef.current = nowMs;
          rollSeedRef.current = Math.floor(Math.random() * 10000) + 1;
          landedDiceRef.current = new Set();
          playKotSfx("roll", soundEnabled);
        } else {
          const alreadyOptimisticRolling =
            rollStartMsRef.current > 0 && nowMs - rollStartMsRef.current < 280;
          if (!alreadyOptimisticRolling) {
            rollingIndicesRef.current = null;
            rollStartMsRef.current = nowMs;
            rollSeedRef.current = Math.floor(Math.random() * 10000) + 1;
            landedDiceRef.current = new Set();
            playKotSfx("roll", soundEnabled);
          }
        }
      }
    }

    const anim = playerView?.lastAnim;
    if (mode === "match" && anim && anim.id !== lastAnimIdRef.current) {
      lastAnimIdRef.current = anim.id;
      const now = performance.now();
      const viewerSeat = viewerSeatNo ?? playerView?.seats[0]?.seatNo ?? 1;
      const viewerIsSeat1 = viewerSeat === playerView?.seats[0]?.seatNo;
      const trackSign: -1 | 1 = viewerIsSeat1 ? -1 : 1;

      if (anim.kind === "ROLL") {
        const alreadyRolling =
          rollStartMsRef.current > 0 && now - rollStartMsRef.current < 280;
        if (!alreadyRolling) {
          rollingIndicesRef.current = null;
          rollStartMsRef.current = now;
          rollSeedRef.current = anim.id * 37 + 13;
          landedDiceRef.current = new Set();
          playKotSfx("roll", soundEnabled);
        }
      }

      fxRef.current.triggerAnim(
        anim,
        viewerSeat,
        trackSign,
        anchorsRef.current,
        particlesRef.current,
        now,
        soundEnabled
      );
      fireKotSakugaAnim(
        anim,
        viewerSeat,
        trackSign,
        anchorsRef.current,
        canvasRef.current
      );
    }
  }, [mode, lobbySeats, viewerSeatNo, playerView, soundEnabled, onDispatchCommand]);

  useEffect(() => {
    getKotMonsterAtlas();
    getKotBoardAtlas();
    getKotGameBoardImage();
    getKotTokensAtlas();
    getKotIconsAtlas();
    getKotPowerCardsAtlas();
    getKotCardBackImage();
    getKotHpDialsAtlas();
    getKotEnergyCubeImage();
    getKotBuzzMedalsAtlas();
    getKotBuzzTilesAtlas();
    getKotLobbyBgImage();
    getKotMatchBgImage();
    getKotDiceAtlas();

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let resizeRaf = 0;
    let lastTime = performance.now();

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextW = Math.max(200, Math.floor(rect.width * dpr));
      const nextH = Math.max(200, Math.floor(rect.height * dpr));
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
    };

    const scheduleResize = () => {
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        resize();
      });
    };

    resize();
    const observer = new ResizeObserver(scheduleResize);
    if (canvas.parentElement) observer.observe(canvas.parentElement);

    const renderFrame = (now: number) => {
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const parent = canvas.parentElement;
      if (parent) {
        const rect = parent.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const nextW = Math.max(200, Math.floor(rect.width * dpr));
          const nextH = Math.max(200, Math.floor(rect.height * dpr));
          if (canvas.width !== nextW || canvas.height !== nextH) {
            canvas.width = nextW;
            canvas.height = nextH;
          }
        }
      }
      const width = canvas.width / dpr;
      const height = canvas.height / dpr;
      const isLandscape = width > height && height <= 500;
      const isPortrait = width < 640 && height >= width;
      const fonts = getCanvasFontFamilies();
      const {
        mode: curMode,
        lobbySeats: curLobby,
        viewerSeatNo: curViewer,
        playerView: pv,
      } = stateRef.current;

      ctx.save();
      ctx.scale(dpr, dpr);

      if (now < fxRef.current.screenShakeEndMs) {
        const rem = Math.max(0, (fxRef.current.screenShakeEndMs - now) / 420);
        const mag = fxRef.current.screenShakeMag * rem;
        ctx.translate(
          (Math.random() - 0.5) * 2 * mag,
          (Math.random() - 0.5) * 2 * mag
        );
      }

      if (curMode === "lobby" || !pv) {
        drawKotLobbyBackground2D(ctx, width, height, now);
      } else {
        drawKotTokyoBackground2D(ctx, width, height, now);
      }

      const newHitRegions: HitRegion[] = [];
      const particles = particlesRef.current;

      if (curMode === "lobby" || !pv) {
        // --- LOBBY: FULL-BLEED OFFICIAL 1920x1080 MEKA DRAGON VS GIGAZAUR COVER ART + TOP TITLE ---
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const titleSize = isLandscape
          ? Math.min(24, Math.max(16, Math.round(width * 0.03)))
          : Math.min(32, Math.max(18, Math.round(width * 0.044)));
        const titleY = isLandscape ? Math.max(22, height * 0.1) : height * 0.09;
        const subY = isLandscape ? titleY + 25 : height * 0.15;
        ctx.font = `900 ${titleSize}px ${fonts.pixel}`;
        ctx.lineJoin = "round";
        ctx.lineWidth = isLandscape ? 4 : 5;
        ctx.strokeStyle = "rgba(6, 10, 22, 0.92)";
        ctx.strokeText("KING OF TOKYO: DUEL", width * 0.5, titleY);
        ctx.fillStyle = "#fde047";
        ctx.fillText("KING OF TOKYO: DUEL", width * 0.5, titleY);

        const subText = "Đại Chiến 1v1 • 6 Quái Vật Kaiju • Kéo Co Danh Vọng & Phá Hủy";
        ctx.font = `700 ${isLandscape ? 11 : 12}px ${fonts.sans}`;
        const subH = isLandscape ? 20 : 24;
        const subW = Math.min(width - 28, ctx.measureText(subText).width + 24);
        drawRoundedRect(ctx, width * 0.5 - subW / 2, subY - subH / 2, subW, subH, 999);
        ctx.fillStyle = "rgba(6, 10, 22, 0.72)";
        ctx.fill();
        ctx.strokeStyle = "rgba(253, 224, 71, 0.38)";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = "#fef9c3";
        ctx.fillText(subText, width * 0.5, subY + 0.5, subW - 14);
      } else if (pv.step === "MonsterPickStep") {
        // --- INTERACTIVE 2D MONSTER SELECT SCREEN: RESPONSIVE ACROSS DESKTOP, MOBILE LANDSCAPE & PORTRAIT ---
        const isMyPick = pv.activeSeatNo === curViewer;
        const activeSeat = pv.seats.find((s) => s.seatNo === pv.activeSeatNo);
        const takenMap = new Map<string, string>();
        pv.seats.forEach((s) => {
          if (s.monsterId) takenMap.set(s.monsterId, s.displayName);
        });

        const selId = inspectedMonsterRef.current;
        const selMeta = KOT_MONSTERS[selId];
        const selTakenBy = takenMap.get(selId);
        const boardAspect = 220 / 168;

        const headerTitle = isMyPick
          ? "CHỌN QUÁI VẬT KAIJU CỦA BẠN"
          : `Đang chờ ${activeSeat?.displayName ?? "..."} chọn Quái Vật...`;

        if (isLandscape) {
          // MOBILE LANDSCAPE MONSTER PICK: Compact dark-backed header + Compact Left Inspector + Full 3x2 Right Grid!
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          const hdrFont = Math.min(15, Math.max(12, Math.round(width * 0.02)));
          ctx.font = `900 ${hdrFont}px ${fonts.sans}`;
          const pillW = Math.min(width - 24, ctx.measureText(headerTitle).width + 30);
          drawRoundedRect(ctx, width * 0.5 - pillW / 2, 4, pillW, 24, 999);
          ctx.fillStyle = "rgba(9, 13, 28, 0.84)";
          ctx.fill();
          ctx.strokeStyle = "rgba(250, 204, 21, 0.45)";
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.fillStyle = "#fde047";
          ctx.fillText(headerTitle, width * 0.5, 16.5, pillW - 14);

          const pad = 8;
          const splitGap = 10;
          const topY = 32;
          const contentH = Math.max(220, height - topY - 8);
          const leftW = Math.max(225, Math.min(315, Math.round(width * 0.37)));
          const leftX = pad;
          const leftY = topY;
          const leftH = contentH;

          // Left Power Inspector Panel
          drawRoundedRect(ctx, leftX + 4, leftY + 5, leftW, leftH, 14);
          ctx.fillStyle = "#090d1c";
          ctx.fill();
          drawRoundedRect(ctx, leftX, leftY, leftW, leftH, 14);
          ctx.fillStyle = "#121629";
          ctx.fill();
          ctx.strokeStyle = selMeta.accentColor;
          ctx.lineWidth = 2.4;
          ctx.stroke();

          const innerPad = 9;
          const innerW = leftW - innerPad * 2;
          const portSize = Math.min(62, Math.max(50, Math.round(leftH * 0.21)));
          const portX = leftX + innerPad;
          const portY = leftY + innerPad;
          drawKotMonsterPortrait2D(ctx, portX, portY, portSize, selId, true);

          // Name + Vietnamese Title + HP Badge beside Portrait
          const infoX = portX + portSize + 9;
          const infoW = Math.max(80, innerW - portSize - 9);
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#ffffff";
          ctx.font = `900 14px ${fonts.sans}`;
          ctx.fillText(selMeta.name.toUpperCase(), infoX, portY + 12, infoW);

          ctx.fillStyle = selMeta.accentColor;
          ctx.font = `800 11px ${fonts.sans}`;
          ctx.fillText(selMeta.titleVi, infoX, portY + 29, infoW);

          const hpPillW = 66;
          const hpPillH = 20;
          const hpPillY = portY + portSize - hpPillH;
          drawRoundedRect(ctx, infoX, hpPillY, hpPillW, hpPillH, 999);
          ctx.fillStyle = "rgba(244, 63, 94, 0.2)";
          ctx.fill();
          ctx.strokeStyle = "#fb7185";
          ctx.lineWidth = 1.2;
          ctx.stroke();
          drawKotIcon2D(ctx, infoX + 14, hpPillY + hpPillH / 2, 13, "heart");
          ctx.fillStyle = "#fecdd3";
          ctx.font = `900 11px ${fonts.mono}`;
          ctx.fillText(`${selMeta.maxHp} HP`, infoX + 24, hpPillY + hpPillH / 2 + 0.5);

          // Confirm Button anchored cleanly at bottom
          const btnH = 38;
          const btnY = leftY + leftH - innerPad - btnH;

          // Spacious Cream Comic Power Box between portrait header and button
          const powerBoxY = portY + portSize + 8;
          const powerBoxH = Math.max(80, btnY - powerBoxY - 8);
          drawRoundedRect(ctx, leftX + innerPad, powerBoxY, innerW, powerBoxH, 10);
          ctx.fillStyle = "#f5ebd6";
          ctx.fill();
          ctx.strokeStyle = "#1e293b";
          ctx.lineWidth = 2;
          ctx.stroke();

          const ribbonH = 21;
          drawRoundedRect(ctx, leftX + innerPad, powerBoxY, innerW, ribbonH, 8);
          ctx.fillStyle = "#0f172a";
          ctx.fill();
          drawKotIcon2D(ctx, leftX + innerPad + 14, powerBoxY + ribbonH / 2, 13, "energy");
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#fde047";
          ctx.font = `900 10px ${fonts.sans}`;
          ctx.fillText(
            "NĂNG LỰC QUÁI VẬT",
            leftX + innerPad + 25,
            powerBoxY + ribbonH / 2 + 0.5
          );

          const pContentX = leftX + innerPad + 8;
          const pContentW = innerW - 16;
          const badgeY = powerBoxY + ribbonH + 6;
          drawKotDie2D(ctx, pContentX, badgeY, 20, "special", false, false, false);
          ctx.fillStyle = "#0f172a";
          ctx.font = `900 12px ${fonts.sans}`;
          ctx.fillText(selMeta.powerNameVi, pContentX + 26, badgeY + 10.5, pContentW - 26);

          const descFontSize = leftW < 255 ? 10.5 : 11.5;
          const lineH = descFontSize + 5.5;
          const descStartY = badgeY + 29;
          const maxLines = Math.max(
            2,
            Math.floor((powerBoxY + powerBoxH - 6 - descStartY) / lineH) + 1
          );
          drawKotRichText2D(ctx, selMeta.powerDescVi, pContentX, descStartY, pContentW, {
            font: `700 ${descFontSize}px ${fonts.sans}`,
            color: "#1e293b",
            lineHeight: lineH,
            iconSize: descFontSize + 3.5,
            maxLines,
          });

          const confirmId = `confirm-monster-${selId}`;
          const confirmHov = hoveredIdRef.current === confirmId;
          const canConfirm = isMyPick && !selTakenBy;
          if (canConfirm) {
            newHitRegions.push({
              id: confirmId,
              shape: "rect",
              x: leftX + innerPad,
              y: btnY,
              width: innerW,
              height: btnH,
              cursor: "pointer",
              data: { type: "confirm-monster", monsterId: selId },
            });
            const center = drawKotComicButton2D(ctx, leftX + innerPad, btnY, innerW, btnH, {
              radius: 10,
              fill: confirmHov ? "#fde047" : "#facc15",
              border: "#140b18",
              shadow: "#ff2e4c",
              hovered: confirmHov,
            });
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillStyle = "#140b18";
            ctx.font = `900 12.5px ${fonts.sans}`;
            ctx.fillText(`CHỌN ${selMeta.name.toUpperCase()}`, center.cx, center.cy + 0.5, innerW - 12);
          } else {
            const center = drawKotComicButton2D(ctx, leftX + innerPad, btnY, innerW, btnH, {
              radius: 10,
              fill: "#1b2038",
              border: selTakenBy ? "#f59e0b" : "#3b4266",
              shadow: "#090d1c",
              disabled: true,
            });
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillStyle = selTakenBy ? "#fde047" : "#94a3b8";
            ctx.font = `800 11.5px ${fonts.sans}`;
            ctx.fillText(
              selTakenBy ? `ĐÃ CHỌN: ${selTakenBy}` : `Đang chờ ${activeSeat?.displayName ?? "..."}`,
              center.cx,
              center.cy + 0.5,
              innerW - 12
            );
          }

          // Right 3x2 Full-Art Kaiju Roster Grid (all 6 fit without scrolling!)
          const rightX = leftX + leftW + splitGap;
          const rightY = topY;
          const rightW = Math.max(200, width - rightX - pad);
          const rightH = contentH;
          const gridGap = 8;
          const cols = 3;
          const rows = 2;
          const maxW = (rightW - (cols - 1) * gridGap) / cols;
          const maxH = (rightH - (rows - 1) * gridGap) / rows;
          const cw = Math.max(76, Math.min(maxW, maxH * boardAspect));
          const ch = cw / boardAspect;
          const gridW = cols * cw + (cols - 1) * gridGap;
          const gridH = rows * ch + (rows - 1) * gridGap;
          const gx0 = rightX + (rightW - gridW) / 2;
          const gy0 = rightY + (rightH - gridH) / 2;

          KOT_MONSTER_IDS.forEach((mid, idx) => {
            const r = Math.floor(idx / cols);
            const c = idx % cols;
            const x = gx0 + c * (cw + gridGap);
            const y = gy0 + r * (ch + gridGap);
            const takenBy = takenMap.get(mid);
            const isSelected = selId === mid;
            const regionId = `inspect-monster-${mid}`;
            const hov = hoveredIdRef.current === regionId;

            newHitRegions.push({
              id: regionId,
              shape: "rect",
              x,
              y,
              width: cw,
              height: ch,
              cursor: "pointer",
              data: { type: "inspect-monster", monsterId: mid },
            });

            const lift = isSelected ? 3 : hov ? 2 : 0;
            drawKotMonsterBoard2D(ctx, x, y - lift, cw, ch, mid, {
              selected: isSelected,
              hovered: hov,
              takenBy,
            });

            if (isSelected) {
              const tagW = Math.min(cw - 10, 68);
              const tagH = 17;
              drawRoundedRect(ctx, x + 6, y - lift + 6, tagW, tagH, 999);
              ctx.fillStyle = "#fde047";
              ctx.fill();
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillStyle = "#0f172a";
              ctx.font = `900 9px ${fonts.sans}`;
              ctx.fillText("◀ ĐANG XEM", x + 6 + tagW / 2, y - lift + 6 + tagH / 2 + 0.5);
            }
          });
        } else if (isPortrait) {
          // MOBILE PORTRAIT MONSTER PICK: Top 3x2 Monster Grid + Bottom Inspector Card & Confirm Button!
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#fde047";
          ctx.font = `900 16px ${fonts.sans}`;
          ctx.fillText(headerTitle, width * 0.5, 22, width - 20);

          const pad = 10;
          const topY = 40;
          const availW = width - pad * 2;
          const gridGap = 8;
          const cols = 3;
          const rows = 2;
          const cw = (availW - (cols - 1) * gridGap) / cols;
          const ch = cw / boardAspect;
          const gridH = rows * ch + (rows - 1) * gridGap;

          KOT_MONSTER_IDS.forEach((mid, idx) => {
            const r = Math.floor(idx / cols);
            const c = idx % cols;
            const x = pad + c * (cw + gridGap);
            const y = topY + r * (ch + gridGap);
            const takenBy = takenMap.get(mid);
            const isSelected = selId === mid;
            const regionId = `inspect-monster-${mid}`;
            const hov = hoveredIdRef.current === regionId;

            newHitRegions.push({
              id: regionId,
              shape: "rect",
              x,
              y,
              width: cw,
              height: ch,
              cursor: "pointer",
              data: { type: "inspect-monster", monsterId: mid },
            });

            drawKotMonsterBoard2D(ctx, x, y - (isSelected ? 2 : 0), cw, ch, mid, {
              selected: isSelected,
              hovered: hov,
              takenBy,
            });
          });

          const inspY = topY + gridH + 12;
          const inspH = Math.max(200, height - inspY - pad);
          drawRoundedRect(ctx, pad + 4, inspY + 5, availW, inspH, 16);
          ctx.fillStyle = "#090d1c";
          ctx.fill();
          drawRoundedRect(ctx, pad, inspY, availW, inspH, 16);
          ctx.fillStyle = "#121629";
          ctx.fill();
          ctx.strokeStyle = selMeta.accentColor;
          ctx.lineWidth = 2.6;
          ctx.stroke();

          const innerPad = 12;
          const innerW = availW - innerPad * 2;
          const portSize = 62;
          drawKotMonsterPortrait2D(ctx, pad + innerPad, inspY + innerPad, portSize, selId, true);
          const ix = pad + innerPad + portSize + 10;
          const iw = innerW - portSize - 10;
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#ffffff";
          ctx.font = `900 15px ${fonts.sans}`;
          ctx.fillText(selMeta.name.toUpperCase(), ix, inspY + innerPad + 14, iw);
          ctx.fillStyle = selMeta.accentColor;
          ctx.font = `800 12px ${fonts.sans}`;
          ctx.fillText(selMeta.titleVi, ix, inspY + innerPad + 33, iw);
          drawKotIcon2D(ctx, ix + 8, inspY + innerPad + 52, 14, "heart");
          ctx.fillStyle = "#fecdd3";
          ctx.font = `900 12px ${fonts.mono}`;
          ctx.fillText(`${selMeta.maxHp} HP`, ix + 20, inspY + innerPad + 52.5);

          const btnH = 44;
          const btnY = inspY + inspH - innerPad - btnH;
          const powerBoxY = inspY + innerPad + portSize + 10;
          const powerBoxH = Math.max(84, btnY - powerBoxY - 10);
          drawRoundedRect(ctx, pad + innerPad, powerBoxY, innerW, powerBoxH, 12);
          ctx.fillStyle = "#f5ebd6";
          ctx.fill();
          ctx.strokeStyle = "#1e293b";
          ctx.lineWidth = 2;
          ctx.stroke();

          const ribbonH = 22;
          drawRoundedRect(ctx, pad + innerPad, powerBoxY, innerW, ribbonH, 10);
          ctx.fillStyle = "#0f172a";
          ctx.fill();
          drawKotIcon2D(ctx, pad + innerPad + 14, powerBoxY + ribbonH / 2, 14, "energy");
          ctx.fillStyle = "#fde047";
          ctx.font = `900 10.5px ${fonts.sans}`;
          ctx.fillText("NĂNG LỰC QUÁI VẬT", pad + innerPad + 26, powerBoxY + ribbonH / 2 + 0.5);

          const pX = pad + innerPad + 10;
          const pW = innerW - 20;
          const bY = powerBoxY + ribbonH + 8;
          drawKotDie2D(ctx, pX, bY, 22, "special", false, false, false);
          ctx.fillStyle = "#0f172a";
          ctx.font = `900 13px ${fonts.sans}`;
          ctx.fillText(selMeta.powerNameVi, pX + 28, bY + 11.5, pW - 28);
          drawKotRichText2D(ctx, selMeta.powerDescVi, pX, bY + 32, pW, {
            font: `700 12px ${fonts.sans}`,
            color: "#1e293b",
            lineHeight: 19,
            iconSize: 16,
            maxLines: 5,
          });

          const confirmId = `confirm-monster-${selId}`;
          const confirmHov = hoveredIdRef.current === confirmId;
          const canConfirm = isMyPick && !selTakenBy;
          if (canConfirm) {
            newHitRegions.push({
              id: confirmId,
              shape: "rect",
              x: pad + innerPad,
              y: btnY,
              width: innerW,
              height: btnH,
              cursor: "pointer",
              data: { type: "confirm-monster", monsterId: selId },
            });
            const center = drawKotComicButton2D(ctx, pad + innerPad, btnY, innerW, btnH, {
              radius: 12,
              fill: confirmHov ? "#fde047" : "#facc15",
              border: "#140b18",
              shadow: "#ff2e4c",
              hovered: confirmHov,
            });
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillStyle = "#140b18";
            ctx.font = `900 13px ${fonts.sans}`;
            ctx.fillText(`CHỌN ${selMeta.name.toUpperCase()}`, center.cx, center.cy + 0.5, innerW - 14);
          } else {
            const center = drawKotComicButton2D(ctx, pad + innerPad, btnY, innerW, btnH, {
              radius: 12,
              fill: "#1b2038",
              border: selTakenBy ? "#f59e0b" : "#3b4266",
              shadow: "#090d1c",
              disabled: true,
            });
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillStyle = selTakenBy ? "#fde047" : "#94a3b8";
            ctx.font = `800 12px ${fonts.sans}`;
            ctx.fillText(
              selTakenBy ? `ĐÃ CHỌN: ${selTakenBy}` : `Đang chờ ${activeSeat?.displayName ?? "..."}`,
              center.cx,
              center.cy + 0.5,
              innerW - 14
            );
          }
        } else {
        // DESKTOP MONSTER PICK: Header + Left Hero Power Inspector + Right Big Roster
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#fde047";
        ctx.font = `900 ${Math.min(20, Math.round(width * 0.03))}px ${fonts.sans}`;
        ctx.fillText(
          headerTitle,
          width * 0.5,
          24
        );
        ctx.fillStyle = "#94a3b8";
        ctx.font = `600 11px ${fonts.sans}`;
        ctx.fillText(
          "Bấm vào Quái Vật bên phải để xem toàn cảnh & Năng Lực chi tiết bên trái",
          width * 0.5,
          43
        );

        const pad = 14;
        const splitGap = 16;
        const topY = 56;
        const contentH = Math.max(260, height - topY - 12);

        // Left Power Inspector Panel (~33-36% width)
        const leftW = Math.max(220, Math.min(340, Math.floor(width * 0.34)));
        const leftX = pad;
        const leftY = topY;
        const leftH = contentH;

        // Hard cel-shaded comic shadow + flat midnight obsidian panel
        drawRoundedRect(ctx, leftX + 5, leftY + 6, leftW, leftH, 16);
        ctx.fillStyle = "#090d1c";
        ctx.fill();
        drawRoundedRect(ctx, leftX, leftY, leftW, leftH, 16);
        ctx.fillStyle = "#121629";
        ctx.fill();
        ctx.strokeStyle = selMeta.accentColor;
        ctx.lineWidth = 2.8;
        ctx.stroke();

        // Top section of Left Inspector: Large Hero Monster Board
        const innerPad = 12;
        const innerW = leftW - innerPad * 2;
        const maxHeroH = Math.floor(leftH * 0.42);
        const heroW = Math.min(innerW, Math.floor(maxHeroH * boardAspect));
        const heroH = Math.round(heroW / boardAspect);
        const heroX = leftX + (leftW - heroW) / 2;
        const heroY = leftY + 12;

        drawKotMonsterBoard2D(ctx, heroX, heroY, heroW, heroH, selId, {
          selected: true,
          takenBy: selTakenBy,
        });

        // Subtitle & Max HP badge
        let curY = heroY + heroH + 14;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillStyle = selMeta.accentColor;
        ctx.font = `800 13px ${fonts.sans}`;
        ctx.fillText(selMeta.titleVi, leftX + innerPad, curY, innerW - 76);

        // HP pill on right of subtitle row
        const hpPillW = 70;
        const hpPillH = 22;
        drawRoundedRect(
          ctx,
          leftX + leftW - innerPad - hpPillW,
          curY - hpPillH / 2,
          hpPillW,
          hpPillH,
          999
        );
        ctx.fillStyle = "rgba(244, 63, 94, 0.18)";
        ctx.fill();
        ctx.strokeStyle = "#fb7185";
        ctx.lineWidth = 1.2;
        ctx.stroke();
        drawKotIcon2D(
          ctx,
          leftX + leftW - innerPad - hpPillW + 16,
          curY,
          15,
          "heart"
        );
        ctx.textAlign = "left";
        ctx.fillStyle = "#fecdd3";
        ctx.font = `800 11px ${fonts.mono}`;
        ctx.fillText(
          `${selMeta.maxHp} HP`,
          leftX + leftW - innerPad - hpPillW + 27,
          curY + 0.5
        );

        // Official-style Cream Comic Power Box ("NĂNG LỰC QUÁI VẬT")
        const btnH = 44;
        const btnY = leftY + leftH - innerPad - btnH;
        const powerBoxY = curY + 18;
        const powerBoxH = Math.max(92, btnY - powerBoxY - 12);

        drawRoundedRect(ctx, leftX + innerPad, powerBoxY, innerW, powerBoxH, 12);
        ctx.fillStyle = "#f5ebd6";
        ctx.fill();
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Dark comic header ribbon inside Power Box
        const ribbonH = 24;
        drawRoundedRect(ctx, leftX + innerPad, powerBoxY, innerW, ribbonH, 10);
        ctx.fillStyle = "#0f172a";
        ctx.fill();
        drawKotIcon2D(
          ctx,
          leftX + innerPad + 16,
          powerBoxY + ribbonH / 2,
          15,
          "energy"
        );
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#fde047";
        ctx.font = `900 11px ${fonts.sans}`;
        ctx.fillText(
          "NĂNG LỰC QUÁI VẬT",
          leftX + innerPad + 28,
          powerBoxY + ribbonH / 2 + 0.5
        );

        // Power Name + official 16-bit Red Special [!] Die sprite (matching official card!)
        const pContentX = leftX + innerPad + 10;
        const pContentW = innerW - 20;
        const badgeY = powerBoxY + ribbonH + 9;
        drawKotDie2D(ctx, pContentX, badgeY, 22, "special", false, false, false);

        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#0f172a";
        ctx.font = `900 13px ${fonts.sans}`;
        ctx.fillText(selMeta.powerNameVi, pContentX + 29, badgeY + 11.5, pContentW - 29);

        // Wrapped Vietnamese Power Description with crisp inline official icons (no raw "[!]" text!)
        const descFontSize = leftW < 255 ? 11 : 12;
        const lineH = descFontSize + 7;
        const descStartY = badgeY + 34;
        const maxLines = Math.max(
          2,
          Math.floor((powerBoxY + powerBoxH - 8 - descStartY) / lineH) + 1
        );
        drawKotRichText2D(ctx, selMeta.powerDescVi, pContentX, descStartY, pContentW, {
          font: `700 ${descFontSize}px ${fonts.sans}`,
          color: "#1e293b",
          lineHeight: lineH,
          iconSize: descFontSize + 4,
          maxLines,
        });

        // Bottom Confirm Button inside Left Inspector
        const confirmId = `confirm-monster-${selId}`;
        const confirmHov = hoveredIdRef.current === confirmId;
        const canConfirm = isMyPick && !selTakenBy;

        if (canConfirm) {
          newHitRegions.push({
            id: confirmId,
            shape: "rect",
            x: leftX + innerPad,
            y: btnY,
            width: innerW,
            height: btnH,
            cursor: "pointer",
            data: { type: "confirm-monster", monsterId: selId },
          });
        }

        if (canConfirm) {
          const center = drawKotComicButton2D(ctx, leftX + innerPad, btnY, innerW, btnH, {
            radius: 12,
            fill: confirmHov ? "#fde047" : "#facc15",
            border: "#140b18",
            shadow: "#ff2e4c",
            hovered: confirmHov,
          });
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#140b18";
          ctx.font = `900 13px ${fonts.sans}`;
          ctx.fillText(
            `CHỌN ${selMeta.name.toUpperCase()}`,
            center.cx,
            center.cy + 0.5,
            innerW - 14
          );
        } else {
          const center = drawKotComicButton2D(ctx, leftX + innerPad, btnY, innerW, btnH, {
            radius: 12,
            fill: "#1b2038",
            border: selTakenBy ? "#f59e0b" : "#3b4266",
            shadow: "#090d1c",
            disabled: true,
          });
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = selTakenBy ? "#fde047" : "#94a3b8";
          ctx.font = `800 12px ${fonts.sans}`;
          ctx.fillText(
            selTakenBy
              ? `ĐÃ CHỌN: ${selTakenBy}`
              : `Đang chờ ${activeSeat?.displayName ?? "..."}`,
            center.cx,
            center.cy + 0.5,
            innerW - 14
          );
        }

        // Right Big Full-Art Kaiju Roster Grid (choose 2x3 or 3x2 — whichever maximizes big board size!)
        const rightX = leftX + leftW + splitGap;
        const rightY = topY;
        const rightW = Math.max(220, width - rightX - pad);
        const rightH = contentH;
        const gridGap = 14;

        const calcLayout = (cols: number, rows: number) => {
          const maxW = (rightW - (cols - 1) * gridGap) / cols;
          const maxH = (rightH - (rows - 1) * gridGap) / rows;
          const cw = Math.max(80, Math.min(maxW, maxH * boardAspect));
          const ch = cw / boardAspect;
          return { cols, rows, cw, ch, area: cw * ch };
        };
        const layout3x2 = calcLayout(3, 2);
        const layout2x3 = calcLayout(2, 3);
        const chosen = layout3x2.area >= layout2x3.area ? layout3x2 : layout2x3;

        const gridW = chosen.cols * chosen.cw + (chosen.cols - 1) * gridGap;
        const gridH = chosen.rows * chosen.ch + (chosen.rows - 1) * gridGap;
        const gx0 = rightX + (rightW - gridW) / 2;
        const gy0 = rightY + (rightH - gridH) / 2;

        KOT_MONSTER_IDS.forEach((mid, idx) => {
          const r = Math.floor(idx / chosen.cols);
          const c = idx % chosen.cols;
          const x = gx0 + c * (chosen.cw + gridGap);
          const y = gy0 + r * (chosen.ch + gridGap);
          const takenBy = takenMap.get(mid);
          const isSelected = selId === mid;
          const regionId = `inspect-monster-${mid}`;
          const hov = hoveredIdRef.current === regionId;

          newHitRegions.push({
            id: regionId,
            shape: "rect",
            x,
            y,
            width: chosen.cw,
            height: chosen.ch,
            cursor: "pointer",
            data: { type: "inspect-monster", monsterId: mid },
          });

          const lift = isSelected ? 4 : hov ? 2 : 0;
          drawKotMonsterBoard2D(ctx, x, y - lift, chosen.cw, chosen.ch, mid, {
            selected: isSelected,
            hovered: hov,
            takenBy,
          });

          if (isSelected) {
            const tagW = 74;
            const tagH = 19;
            drawRoundedRect(ctx, x + 8, y - lift + 8, tagW, tagH, 999);
            ctx.fillStyle = "#fde047";
            ctx.fill();
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillStyle = "#0f172a";
            ctx.font = `900 10px ${fonts.sans}`;
            ctx.fillText("◀ ĐANG XEM", x + 8 + tagW / 2, y - lift + 8 + tagH / 2 + 0.5);
          }
        });
        }
      } else {
        // --- ACTIVE 1v1 TOKYO DUEL ARENA (OFFICIAL TABLETOP LAYOUT: TOP DICE BAR + SIDE KAIJU BOARDS + CENTER BOARD WITH TOP 3 MARKET SLOTS!) ---
        const isMyTurn =
          pv.activeSeatNo === curViewer && pv.step !== "Finished";
        const mySeat =
          pv.seats.find((s) => s.seatNo === curViewer) ?? pv.seats[0];
        const oppSeat =
          pv.seats.find((s) => s.seatNo !== mySeat.seatNo) ?? pv.seats[1];
        const viewerIsSeat1 = mySeat.seatNo === pv.seats[0]?.seatNo;
        const trackSign: -1 | 1 = viewerIsSeat1 ? -1 : 1;
        // Orient tracks so Opponent Win Zone = LEFT (-7) and YOUR Win Zone = RIGHT (+7)!
        const orient = (rawPos: number) => rawPos * trackSign;
        const placedBuzzTiles = pv.placedBuzzTiles ?? [];
        const activePendingBuzzId =
          isMyTurn && pv.step === "PlaceBuzzStep" && pv.pendingBuzzTileId
            ? pv.pendingBuzzTileId
            : null;
        const validBuzzSpots = activePendingBuzzId
          ? getValidBuzzPlacements(placedBuzzTiles, activePendingBuzzId, {
              famePos: pv.famePos,
              destructionPos: pv.destructionPos,
            })
          : [];

        const registerBuzzPlacementHitRegions = (
          bx: number,
          by: number,
          bw: number,
          bh: number
        ): { track: KotTrackType; startPos: number } | null => {
          if (!activePendingBuzzId) return null;
          const def = KOT_BUZZ_TILE_DEFS[activePendingBuzzId];
          const hitR = isLandscape
            ? Math.max(15, Math.min(22, Math.round(bw * 0.042)))
            : Math.max(12, Math.min(20, Math.round(bw * 0.028)));
          let hoveredSpot: { track: KotTrackType; startPos: number } | null = null;
          for (const spot of validBuzzSpots) {
            const id = `kot-place-buzz-${spot.track}-${spot.startPos}`;
            const { cx, cy } = getKotBuzzPlacementAnchorPx(
              bx,
              by,
              bw,
              bh,
              spot.track,
              spot.startPos,
              def.span,
              trackSign
            );
            newHitRegions.push({
              id,
              shape: "circle",
              x: cx,
              y: cy,
              radius: hitR,
              cursor: "pointer",
              data: {
                type: "place-buzz",
                track: spot.track,
                startPos: spot.startPos,
              },
            });
            if (hoveredIdRef.current === id) {
              hoveredSpot = spot;
            }
          }
          return hoveredSpot;
        };
        const targetFame = orient(pv.famePos);
        const targetDest = orient(pv.destructionPos);
        smoothFameRef.current += (targetFame - smoothFameRef.current) * Math.min(1, dt * 10);
        smoothDestRef.current += (targetDest - smoothDestRef.current) * Math.min(1, dt * 10);
        if (smoothMyHpRef.current === null) smoothMyHpRef.current = mySeat.hp;
        else smoothMyHpRef.current += (mySeat.hp - smoothMyHpRef.current) * Math.min(1, dt * 7);
        if (smoothOppHpRef.current === null) smoothOppHpRef.current = oppSeat.hp;
        else smoothOppHpRef.current += (oppSeat.hp - smoothOppHpRef.current) * Math.min(1, dt * 7);

        const boardAspect = 1024 / 650;
        const orientedBuzz = pv.buzzTokens.map((b) => ({
          id: b.id,
          track: b.track,
          orientedPos: orient(b.pos),
          kind: b.kind,
        }));

        // Computes simultaneous launch + staggered landing 3D tumble, face cycling, impact bounce & sparks!
        // All rolling dice begin spinning IMMEDIATELY at t=0 (never flashing their final result first!),
        // then land one by one from left to right to reveal each final face at impact.
        const computeDieRollState = (
          idx: number,
          die: (typeof pv.dice)[number],
          dx: number,
          dy: number,
          dieSize: number
        ): {
          displayFace: KotDieFace;
          offsetX: number;
          anim?: {
            angle: number;
            scaleX: number;
            scaleY: number;
            jumpY: number;
            flash: number;
          };
        } => {
          if (die.locked || rollStartMsRef.current === 0) {
            return { displayFace: die.face, offsetX: 0 };
          }
          if (rollingIndicesRef.current && !rollingIndicesRef.current.has(idx)) {
            return { displayFace: die.face, offsetX: 0 };
          }

          // Clamp negative rAF clock skew to 0 so a die NEVER leaks its final face on frame 0!
          const elapsed = Math.max(0, now - rollStartMsRef.current);
          const staggerRank = rollingIndicesRef.current ? 0 : idx;
          const airDur = 360 + staggerRank * 52;
          const settleDur = 175;
          const totalDur = airDur + settleDur;

          if (elapsed >= totalDur) {
            return { displayFace: die.face, offsetX: 0 };
          }

          const dir = idx % 2 === 0 ? 1 : -1;

          if (elapsed < airDur) {
            const air = elapsed / airDur; // 0..1 airborne arc
            const jumpY = -Math.sin(air * Math.PI) * 22;
            const offsetX = Math.sin(air * Math.PI * 3 + idx) * (1 - air) * 5;
            const angle = (1 - air) * (1 - air) * dir * Math.PI * 2.8;
            const flipWave = Math.abs(Math.cos(air * Math.PI * 4.5 + idx * 0.7));
            const scaleX = 0.56 + 0.44 * flipWave;
            const scaleY = 1.04 + 0.14 * Math.sin(air * Math.PI);
            const cycleStep = Math.floor(elapsed / 58);
            const faceIdx =
              (rollSeedRef.current + idx * 5 + cycleStep) % KOT_DIE_FACES.length;
            return {
              displayFace: KOT_DIE_FACES[faceIdx],
              offsetX,
              anim: { angle, scaleX, scaleY, jumpY, flash: 0 },
            };
          } else {
            // Impact landing + elastic squash-stretch + secondary bounce + golden spark burst!
            if (!landedDiceRef.current.has(idx)) {
              landedDiceRef.current.add(idx);
              for (let s = 0; s < 6; s++) {
                const ang = (Math.PI * 2 * s) / 6 + Math.random() * 0.4;
                const spd = 28 + Math.random() * 48;
                particles.spawn({
                  x: dx + dieSize / 2,
                  y: dy + dieSize / 2,
                  vx: Math.cos(ang) * spd,
                  vy: Math.sin(ang) * spd - 14,
                  radius: 1.6 + Math.random() * 1.4,
                  color: s % 2 === 0 ? "#fde047" : "#f8fafc",
                  life: 0.34,
                  maxLife: 0.34,
                });
              }
            }
            const bp = (elapsed - airDur) / settleDur; // 0..1 settle
            const jumpY = -Math.abs(Math.sin(bp * Math.PI)) * 5 * (1 - bp);
            const squash = Math.sin(bp * Math.PI) * (1 - bp) * 0.16;
            const scaleX = 1 + squash;
            const scaleY = 1 - squash;
            const angle = Math.sin(bp * Math.PI * 2) * (1 - bp) * 0.12 * dir;
            const flash = Math.max(0, 1 - bp * 2.4);
            return {
              displayFace: die.face,
              offsetX: 0,
              anim: { angle, scaleX, scaleY, jumpY, flash },
            };
          }
        };

        // Shared helper: Draws the 100% official 5:7 Vietnamese-localized HD Power Card cleanly!
        const drawVerticalMarketCard = (
          cx: number,
          cy: number,
          cw: number,
          ch: number,
          card: (typeof pv.market)[number],
          effCost: number,
          canBuy: boolean,
          hov: boolean,
          isDiscountSlot: boolean
        ) => {
          const lift = hov ? 7 : 0;
          const dy = cy - lift;
          const rad = Math.max(7, Math.round(cw * 0.065));

          ctx.save();
          ctx.shadowColor = canBuy
            ? hov
              ? "rgba(250, 204, 21, 0.9)"
              : "rgba(245, 158, 11, 0.5)"
            : "rgba(0, 0, 0, 0.7)";
          ctx.shadowBlur = hov ? 20 : 12;
          ctx.shadowOffsetY = hov ? 7 : 3;

          drawKotPowerCardArt2D(ctx, cx, dy, cw, ch, card.id, {
            effCost: effCost !== card.cost ? effCost : undefined,
            highlighted: canBuy || hov,
            radius: rad,
          });
          ctx.shadowBlur = 0;
          ctx.shadowOffsetY = 0;

          // Subtle buyable / discount ring around the official card
          if (canBuy || hov || isDiscountSlot) {
            drawRoundedRect(ctx, cx, dy, cw, ch, rad);
            ctx.strokeStyle = canBuy
              ? hov
                ? "#fde047"
                : "#f59e0b"
              : hov
                ? "#e2e8f0"
                : "rgba(132, 204, 22, 0.7)";
            ctx.lineWidth = canBuy ? (hov ? 3 : 2.2) : hov ? 2 : 1.4;
            ctx.stroke();
          }
          ctx.restore();
        };

        // Shared Hover Full-Art Zoom Card renderer (for Market Cards & Owned Keep Cards!)
        let zoomedCardInfo: {
          card: (typeof pv.market)[number];
          effCost?: number;
          canBuy?: boolean;
          statusText: string;
          anchorX: number;
          anchorY: number;
        } | null = null;

        const isDesktopTable = width >= 820 && height > 500;

        if (isDesktopTable) {
          // =================================================================
          // 1. TOP DICE & ACTION BAR (Ultra-slim centered glass bar so the Tokyo Board gets maximum height!)
          // =================================================================
          const topBarH = 46;
          const topBarY = 4;
          const diceCount = pv.dice.length;
          const dieSize = 36;
          const dieGap = 6;
          const diceRowW = diceCount * dieSize + Math.max(0, diceCount - 1) * dieGap;
          const canUseDiceToken =
            isMyTurn &&
            pv.step === "RollDiceStep" &&
            mySeat.bonusDiceNextTurn > 0 &&
            pv.dice.length < 8;
          const actionsW =
            isMyTurn && pv.step === "PlaceBuzzStep"
              ? 430
              : isMyTurn && pv.step === "RollDiceStep"
                ? canUseDiceToken
                  ? 344
                  : 236
                : isMyTurn && pv.step === "BuyCardsStep"
                  ? 236
                  : 186;
          const barInnerW =
            isMyTurn && pv.step === "PlaceBuzzStep"
              ? actionsW
              : diceRowW + 14 + actionsW;
          const barW = Math.min(width - 16, barInnerW + 24);
          const barX = Math.round((width - barW) / 2);

          drawRoundedRect(ctx, barX, topBarY, barW, topBarH, 14);
          ctx.fillStyle =
            isMyTurn && pv.step === "PlaceBuzzStep"
              ? "rgba(6, 46, 38, 0.96)"
              : "rgba(10, 15, 30, 0.92)";
          ctx.fill();
          ctx.strokeStyle =
            isMyTurn && pv.step === "PlaceBuzzStep"
              ? "#34d399"
              : isMyTurn
                ? "rgba(250, 204, 21, 0.6)"
                : "rgba(148, 163, 184, 0.3)";
          ctx.lineWidth = isMyTurn ? 2 : 1.2;
          ctx.stroke();

          const contentStartX = barX + Math.max(12, Math.round((barW - barInnerW) / 2));
          const dieY = topBarY + Math.round((topBarH - dieSize) / 2);
          const baseDiceCount = pv.turnNumber === 1 ? 5 : 6;

          if (isMyTurn && pv.step === "PlaceBuzzStep" && activePendingBuzzId) {
            const bDef = KOT_BUZZ_TILE_DEFS[activePendingBuzzId];
            const isMoving = placedBuzzTiles.some((t) => t.tileId === activePendingBuzzId);
            drawKotBuzzTilePreview2D(ctx, activePendingBuzzId, contentStartX, topBarY + 3, 52, topBarH - 6);
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            ctx.fillStyle = "#6ee7b7";
            ctx.font = `900 12px ${fonts.sans}`;
            ctx.fillText(
              `${isMoving ? "DI CHUYỂN" : "ĐẶT"} BUZZ ${bDef.nameVi.toUpperCase()} (${bDef.span} Ô)`,
              contentStartX + 60,
              topBarY + 15,
              actionsW - 140
            );
            ctx.fillStyle = "#d1fae5";
            ctx.font = `700 10.5px ${fonts.sans}`;
            ctx.fillText(
              `${bDef.summaryVi} • Bấm vào dấu (+) trên bàn chơi!`,
              contentStartX + 60,
              topBarY + 32,
              actionsW - 140
            );
            const skipW = 70;
            const skipX = contentStartX + actionsW - skipW;
            const skipY = topBarY + Math.round((topBarH - 28) / 2);
            const skipId = "kot-btn-skip-buzz";
            const skipHov = hoveredIdRef.current === skipId;
            newHitRegions.push({
              id: skipId,
              shape: "rect",
              x: skipX,
              y: skipY,
              width: skipW,
              height: 28,
              cursor: "pointer",
              data: { type: "skip-buzz" },
            });
            drawRoundedRect(ctx, skipX, skipY, skipW, 28, 8);
            ctx.fillStyle = skipHov ? "rgba(148, 163, 184, 0.35)" : "rgba(15, 23, 42, 0.65)";
            ctx.fill();
            ctx.strokeStyle = "rgba(148, 163, 184, 0.6)";
            ctx.lineWidth = 1.2;
            ctx.stroke();
            ctx.textAlign = "center";
            ctx.fillStyle = "#e2e8f0";
            ctx.font = `800 10.5px ${fonts.sans}`;
            ctx.fillText("Bỏ qua", skipX + skipW / 2, skipY + 14.5);
          } else {
            pv.dice.forEach((die, idx) => {
              const dx = contentStartX + idx * (dieSize + dieGap);
              const rId = `kot-die-${idx}`;
              const hov = hoveredIdRef.current === rId;
              const canToggle = isMyTurn && pv.step === "RollDiceStep" && pv.rollsLeft > 0;

              if (canToggle) {
                newHitRegions.push({
                  id: rId,
                  shape: "rect",
                  x: dx,
                  y: dieY - 4,
                  width: dieSize,
                  height: dieSize + 8,
                  cursor: "pointer",
                  data: { type: "toggle-die", dieIndex: idx },
                });
              }

              const rollAnim = computeDieRollState(idx, die, dx, dieY, dieSize);
              drawKotDie2D(
                ctx,
                dx + rollAnim.offsetX,
                dieY,
                dieSize,
                rollAnim.displayFace,
                die.locked,
                canToggle && hov,
                idx >= baseDiceCount,
                rollAnim.anim
              );
            });

            // Action buttons right beside dice in Top Bar
            const actX = contentStartX + diceRowW + 14;
            const actBtnH = 30;
            const actBtnY = topBarY + Math.round((topBarH - actBtnH) / 2);

            if (isMyTurn && pv.step === "RollDiceStep") {
              const canReroll = pv.rollsLeft > 0 && pv.dice.some((d) => !d.locked);
              const w1 = 114;
              const w2 = 114;
              const wTok = 100;
              let cursorX = actX;

              if (canUseDiceToken) {
                const tokId = "kot-btn-use-dice-token";
                const tokHov = hoveredIdRef.current === tokId;
                newHitRegions.push({
                  id: tokId,
                  shape: "rect",
                  x: cursorX,
                  y: actBtnY,
                  width: wTok,
                  height: actBtnH,
                  cursor: "pointer",
                  data: { type: "use-dice-token" },
                });
                const tokCenter = drawKotComicButton2D(ctx, cursorX, actBtnY, wTok, actBtnH, {
                  radius: 10,
                  fill: tokHov ? "#fff6cc" : "#f5ebd6",
                  border: "#140b18",
                  shadow: "#f59e0b",
                  hovered: tokHov,
                });
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillStyle = "#140b18";
                ctx.font = `900 10.5px ${fonts.sans}`;
                ctx.fillText(
                  `+1 Trắng (${mySeat.bonusDiceNextTurn})`,
                  tokCenter.cx,
                  tokCenter.cy + 0.5
                );
                cursorX += wTok + 8;
              }

              if (canReroll) {
                const id = "kot-btn-reroll";
                const hov = hoveredIdRef.current === id;
                newHitRegions.push({
                  id,
                  shape: "rect",
                  x: cursorX,
                  y: actBtnY,
                  width: w1,
                  height: actBtnH,
                  cursor: "pointer",
                  data: { type: "reroll" },
                });
                const rrCenter = drawKotComicButton2D(ctx, cursorX, actBtnY, w1, actBtnH, {
                  radius: 10,
                  fill: hov ? "#38bdf8" : "#0ea5e9",
                  border: "#140b18",
                  shadow: "#090d1c",
                  hovered: hov,
                });
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillStyle = "#090d1c";
                ctx.font = `900 11px ${fonts.sans}`;
                ctx.fillText(`Tung lại (${pv.rollsLeft})`, rrCenter.cx, rrCenter.cy + 0.5);
              }
              const resX = canReroll ? cursorX + w1 + 8 : cursorX;
              const resW = canReroll ? w2 : w1 + w2 + 8;
              const resId = "kot-btn-resolve";
              const resHov = hoveredIdRef.current === resId;
              newHitRegions.push({
                id: resId,
                shape: "rect",
                x: resX,
                y: actBtnY,
                width: resW,
                height: actBtnH,
                cursor: "pointer",
                data: { type: "resolve" },
              });
              const resCenter = drawKotComicButton2D(ctx, resX, actBtnY, resW, actBtnH, {
                radius: 10,
                fill: resHov ? "#fde047" : "#facc15",
                border: "#140b18",
                shadow: "#ff2e4c",
                hovered: resHov,
              });
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillStyle = "#140b18";
              ctx.font = `900 11px ${fonts.sans}`;
              ctx.fillText("Chốt xúc xắc", resCenter.cx, resCenter.cy + 0.5);
            } else if (isMyTurn && pv.step === "BuyCardsStep") {
              const w1 = 114;
              const w2 = 114;
              const canFlush = mySeat.energy >= 2 && pv.deckCount > 0;
              const flId = "kot-btn-flush";
              const flHov = hoveredIdRef.current === flId;
              if (canFlush) {
                newHitRegions.push({
                  id: flId,
                  shape: "rect",
                  x: actX,
                  y: actBtnY,
                  width: w1,
                  height: actBtnH,
                  cursor: "pointer",
                  data: { type: "flush-market" },
                });
              }
              const flCenter = drawKotComicButton2D(ctx, actX, actBtnY, w1, actBtnH, {
                radius: 10,
                fill: canFlush ? (flHov ? "#163459" : "#10253f") : "#1b2038",
                border: canFlush ? "#38bdf8" : "#3b4266",
                shadow: "#090d1c",
                hovered: flHov,
                disabled: !canFlush,
              });
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillStyle = canFlush ? "#7dd3fc" : "#64748b";
              ctx.font = `900 10.5px ${fonts.sans}`;
              ctx.fillText("Đổi 3 thẻ (-2 NL)", flCenter.cx, flCenter.cy + 0.5);

              const endX = actX + w1 + 8;
              const endId = "kot-btn-end";
              const endHov = hoveredIdRef.current === endId;
              newHitRegions.push({
                id: endId,
                shape: "rect",
                x: endX,
                y: actBtnY,
                width: w2,
                height: actBtnH,
                cursor: "pointer",
                data: { type: "end-turn" },
              });
              const endCenter = drawKotComicButton2D(ctx, endX, actBtnY, w2, actBtnH, {
                radius: 10,
                fill: endHov ? "#86efac" : "#4ade80",
                border: "#140b18",
                shadow: "#090d1c",
                hovered: endHov,
              });
              ctx.fillStyle = "#140b18";
              ctx.font = `900 11px ${fonts.sans}`;
              ctx.fillText("Xong lượt", endCenter.cx, endCenter.cy + 0.5);
            } else {
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillStyle = pv.step === "Finished" ? "#fde047" : "#94a3b8";
              ctx.font = `800 11.5px ${fonts.sans}`;
              ctx.fillText(
                pv.step === "Finished"
                  ? "TRẬN ĐẤU KẾT THÚC"
                  : pv.step === "PlaceBuzzStep"
                    ? `${oppSeat.displayName} đang đặt Token Buzz...`
                    : `Lượt của ${oppSeat.displayName}...`,
                actX + actionsW / 2,
                topBarY + topBarH / 2 + 0.5,
                actionsW
              );
            }
          }

          // =================================================================
          // 2. THREE-COLUMN TABLETOP: SLEEK SIDE KAIJU PANELS + MASSIVE CENTER TOKYO BOARD!
          // =================================================================
          const bodyTop = topBarY + topBarH + 5;
          const bodyH = Math.max(320, height - bodyTop - 4);
          const padEdge = 6;
          const colGap = 8;
          const sideW = Math.max(166, Math.min(222, Math.round(width * 0.168)));
          const leftColX = padEdge;
          const rightColX = width - padEdge - sideW;
          const centerColX = leftColX + sideW + colGap;
          const centerColW = Math.max(400, rightColX - colGap - centerColX);

          // Helper: Draw a full vertical Side Kaiju Column (Monster Board + Health Dial + Energy + Owned Keep Cards!)
          const drawSideKaijuColumn = (
            seat: typeof mySeat,
            colX: number,
            isViewer: boolean
          ) => {
            const side = isViewer ? "right" : "left";
            const active = seat.seatNo === pv.activeSeatNo && pv.step !== "Finished";
            const winner = pv.winnerSeatNo === seat.seatNo;
            const mId = seat.monsterId ?? "gigazaur";
            const meta = KOT_MONSTERS[mId];
            const motion = fxRef.current.getBoardMotion(side, now);
            const dShake = fxRef.current.getDialShake(side, now);

            drawRoundedRect(ctx, colX, bodyTop, sideW, bodyH, 16);
            ctx.fillStyle = winner
              ? "rgba(120, 53, 15, 0.55)"
              : active
                ? "rgba(22, 32, 54, 0.92)"
                : "rgba(10, 15, 30, 0.84)";
            ctx.fill();
            ctx.strokeStyle = winner
              ? "#fde047"
              : active
                ? "#facc15"
                : "rgba(148, 163, 184, 0.24)";
            ctx.lineWidth = active || winner ? 2.4 : 1.2;
            ctx.stroke();

            // Player name header
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillStyle = active ? "#fde047" : isViewer ? "#6ee7b7" : "#fca5a5";
            ctx.font = `900 12px ${fonts.sans}`;
            ctx.fillText(
              `${active ? "▶ " : ""}${seat.displayName}${isViewer ? " (BẠN)" : ""}`,
              colX + sideW / 2,
              bodyTop + 16,
              sideW - 16
            );

            // Official Full-Art Kaiju Monster Board (440:336 ratio) with live lunge/knockback/heal/power kinetic motion!
            const mbPad = 10;
            const mbW = sideW - mbPad * 2;
            const mbH = Math.round(mbW * (336 / 440));
            const mbX = colX + mbPad;
            const mbY = bodyTop + 30;
            const mbCx = mbX + mbW / 2;
            const mbCy = mbY + mbH / 2;

            ctx.save();
            ctx.translate(mbCx + motion.dx, mbCy + motion.dy);
            if (motion.angle !== 0) ctx.rotate(motion.angle);
            if (motion.scaleX !== 1 || motion.scaleY !== 1) {
              ctx.scale(motion.scaleX, motion.scaleY);
            }
            if (motion.auraColor && motion.auraAlpha > 0.02) {
              ctx.shadowColor = motion.auraColor;
              ctx.shadowBlur = 24 * motion.auraAlpha;
            } else if (motion.healGlow > 0.02) {
              ctx.shadowColor = "#34d399";
              ctx.shadowBlur = 22 * motion.healGlow;
            }
            drawKotMonsterBoard2D(ctx, -mbW / 2, -mbH / 2, mbW, mbH, mId, {
              selected: active,
            });
            ctx.shadowBlur = 0;

            if (motion.hitFlash > 0.02) {
              drawRoundedRect(ctx, -mbW / 2, -mbH / 2, mbW, mbH, 10);
              ctx.fillStyle = `rgba(239, 68, 68, ${motion.hitFlash * 0.52})`;
              ctx.fill();
            } else if (motion.healGlow > 0.02) {
              drawRoundedRect(ctx, -mbW / 2, -mbH / 2, mbW, mbH, 10);
              ctx.fillStyle = `rgba(52, 211, 153, ${motion.healGlow * 0.24})`;
              ctx.fill();
            }
            ctx.restore();

            // Official Rotating Two-Layer Health Dial + Energy Counter right beneath Monster Board!
            const dialR = Math.max(36, Math.min(48, Math.round(sideW * 0.19)));
            const dialY = mbY + mbH + dialR + 10;
            const dialX = colX + Math.round(sideW * 0.34);
            drawKotHealthDial2D(
              ctx,
              dialX + dShake.dx,
              dialY + dShake.dy,
              dialR,
              seat.hp,
              seat.maxHp,
              isViewer ? "blue" : "red",
              isViewer ? (smoothMyHpRef.current ?? seat.hp) : (smoothOppHpRef.current ?? seat.hp)
            );

            // Tabletop Translucent Green Energy Cubes Stash on the right half next to Health Dial!
            const enBoxX = colX + Math.round(sideW * 0.59);
            const enBoxW = sideW - Math.round(sideW * 0.59) - 8;
            const enBoxH = Math.round(dialR * 1.85);
            const enBoxY = dialY - enBoxH / 2;
            drawKotEnergyStash2D(ctx, enBoxX, enBoxY, enBoxW, enBoxH, seat.energy);

            // Store exact FX anchors for this column!
            if (isViewer) {
              anchorsRef.current.rightBoard = { x: mbCx, y: mbCy };
              anchorsRef.current.rightDial = { x: dialX, y: dialY };
              anchorsRef.current.rightEnergy = { x: enBoxX + enBoxW / 2, y: dialY };
            } else {
              anchorsRef.current.leftBoard = { x: mbCx, y: mbCy };
              anchorsRef.current.leftDial = { x: dialX, y: dialY };
              anchorsRef.current.leftEnergy = { x: enBoxX + enBoxW / 2, y: dialY };
            }

            // Held Dice Tokens badge (up to 2 White Bonus Dice tokens — clickable during your RollDiceStep!)
            let curRowY = dialY + dialR + 14;
            if (seat.bonusDiceNextTurn > 0) {
              const canClickBadge =
                isViewer && isMyTurn && pv.step === "RollDiceStep" && pv.dice.length < 8;
              const bId = `kot-side-dice-tok-${seat.seatNo}`;
              const bHov = hoveredIdRef.current === bId;
              if (canClickBadge) {
                newHitRegions.push({
                  id: bId,
                  shape: "rect",
                  x: colX + 12,
                  y: curRowY,
                  width: sideW - 24,
                  height: 24,
                  cursor: "pointer",
                  data: { type: "use-dice-token" },
                });
              }
              drawRoundedRect(ctx, colX + 12, curRowY, sideW - 24, 24, 8);
              ctx.fillStyle = canClickBadge && bHov
                ? "rgba(254, 243, 199, 0.34)"
                : "rgba(244, 224, 186, 0.18)";
              ctx.fill();
              ctx.strokeStyle = canClickBadge ? "#fde047" : "#f4e0ba";
              ctx.lineWidth = canClickBadge ? 1.6 : 1.2;
              ctx.stroke();
              drawKotIcon2D(ctx, colX + 27, curRowY + 12, 16, "dice");
              ctx.textAlign = "left";
              ctx.fillStyle = "#fef3c7";
              ctx.font = `800 10.5px ${fonts.sans}`;
              ctx.fillText(
                canClickBadge
                  ? `Dùng Token Xúc Xắc (${seat.bonusDiceNextTurn}/2)`
                  : `${seat.bonusDiceNextTurn}/2 Token Xúc Xắc Trắng`,
                colX + 39,
                curRowY + 12.5,
                sideW - 52
              );
              curRowY += 30;
            }

            // Owned Keep Power Cards Grid (mini illustrated cards — hover to zoom!)
            const keepAvailH = bodyTop + bodyH - curRowY - 10;
            if (keepAvailH >= 48) {
              ctx.textAlign = "left";
              ctx.fillStyle = "#94a3b8";
              ctx.font = `800 9.5px ${fonts.sans}`;
              ctx.fillText(
                seat.keepCards.length > 0
                  ? `THẺ ĐANG GIỮ (${seat.keepCards.length})`
                  : meta.powerNameVi,
                colX + 12,
                curRowY + 6,
                sideW - 24
              );

              if (seat.keepCards.length === 0) {
                drawKotRichText2D(
                  ctx,
                  meta.powerDescVi,
                  colX + 12,
                  curRowY + 22,
                  sideW - 24,
                  {
                    font: `600 9.5px ${fonts.sans}`,
                    color: "#94a3b8",
                    lineHeight: 15,
                    iconSize: 13,
                    maxLines: 4,
                  }
                );
              } else {
                const kCols = 3;
                const kGap = 6;
                const kW = Math.floor((sideW - 24 - (kCols - 1) * kGap) / kCols);
                const kH = Math.min(Math.round(kW * 1.38), keepAvailH - 18);
                seat.keepCards.slice(0, 6).forEach((kc, ki) => {
                  const kr = Math.floor(ki / kCols);
                  const kcIdx = ki % kCols;
                  const kx = colX + 12 + kcIdx * (kW + kGap);
                  const ky = curRowY + 16 + kr * (kH + kGap);
                  if (ky + kH > bodyTop + bodyH - 6) return;
                  const kRegId = `kot-keep-${seat.seatNo}-${kc.id}`;
                  const kHov = hoveredIdRef.current === kRegId;
                  newHitRegions.push({
                    id: kRegId,
                    shape: "rect",
                    x: kx,
                    y: ky,
                    width: kW,
                    height: kH,
                    cursor: "help",
                    data: { type: "noop" },
                  });
                  drawKotPowerCardArt2D(ctx, kx, ky - (kHov ? 3 : 0), kW, kH, kc.id, {
                    highlighted: kHov,
                    radius: 6,
                  });
                  if (kHov) {
                    zoomedCardInfo = {
                      card: kc,
                      statusText: `Thẻ GIỮ của ${seat.displayName}`,
                      anchorX: isViewer ? colX - 14 : colX + sideW + 14,
                      anchorY: ky + kH / 2,
                    };
                  }
                });
              }
            }
          };

          drawSideKaijuColumn(oppSeat, leftColX, false);
          drawSideKaijuColumn(mySeat, rightColX, true);

          // =================================================================
          // 3. CENTER TABLETOP: MASSIVE HD TOKYO BOARD + EXACT 5:7 VIETNAMESE POWER CARDS IN TOP 3 GREEN SLOTS!
          // =================================================================
          const cardWRatio = 0.209; // fits snugly edge-to-edge inside each of the 3 green board trays!
          const cardAspect = 1.40;  // EXACT 5:7 (200x280) official card aspect ratio — zero stretching!
          const overlapRatio = 0.052; // bottom edge rests flush inside the 3 green board slots
          const deckLeftProtrude = 0.112; // deck back nestled cleanly beside Slot 0
          const totalHRatio = 1 + cardWRatio * cardAspect * boardAspect - overlapRatio;
          const totalWRatio = 1 + deckLeftProtrude;

          const maxBoardHByH = bodyH / totalHRatio;
          const maxBoardHByW = centerColW / (totalWRatio * boardAspect);
          const boardH = Math.max(190, Math.floor(Math.min(maxBoardHByH, maxBoardHByW)));
          const boardW = Math.round(boardH * boardAspect);

          const mCardW = Math.round(boardW * cardWRatio);
          const mCardH = Math.round(mCardW * cardAspect);
          const overlapPx = Math.round(boardH * overlapRatio);
          const deckOffsetLeft = Math.round(boardW * deckLeftProtrude);

          const groupTotalW = boardW + deckOffsetLeft;
          const groupTotalH = boardH + mCardH - overlapPx;
          const groupX = centerColX + Math.round((centerColW - groupTotalW) / 2);
          const groupY = bodyTop + Math.round((bodyH - groupTotalH) / 2);

          const boardX = groupX + deckOffsetLeft;
          const boardY = groupY + mCardH - overlapPx;

          // Sync live Tokyo Board & Dice Bar anchors for FX Manager
          anchorsRef.current.diceCenter = {
            x: width * 0.5,
            y: topBarY + topBarH / 2,
          };
          anchorsRef.current.boardCenter = {
            x: boardX + boardW / 2,
            y: boardY + boardH / 2,
          };
          anchorsRef.current.boardRect = {
            x: boardX,
            y: boardY,
            w: boardW,
            h: boardH,
          };

          // A. Draw the HUGE 1024x650 HD Tokyo Board FIRST (so the 3 top cards tuck cleanly onto its top 3 green slots!)
          const hoveredBuzzSpot = registerBuzzPlacementHitRegions(
            boardX,
            boardY,
            boardW,
            boardH
          );
          drawKotGameBoard2D(ctx, boardX, boardY, boardW, boardH, {
            nowMs: now,
            smoothFame: smoothFameRef.current,
            smoothDest: smoothDestRef.current,
            sign: trackSign,
            placedBuzzTiles,
            pendingPlacement: activePendingBuzzId
              ? {
                  tileId: activePendingBuzzId,
                  validSpots: validBuzzSpots,
                  hoveredSpot: hoveredBuzzSpot,
                }
              : null,
            buzzTokens: orientedBuzz,
          });

          // B. Draw Lightning-Bolt Power Deck Back right to the left of Slot 0!
          const slotCentersNx = [0.228, 0.476, 0.726];
          const slot0X = boardX + Math.round(slotCentersNx[0] * boardW - mCardW / 2);
          const deckBackX = Math.max(centerColX, slot0X - mCardW - Math.max(8, Math.round(boardW * 0.018)));
          const marketRowY = groupY;
          const canFlushDeck =
            isMyTurn &&
            pv.step === "BuyCardsStep" &&
            mySeat.energy >= 2 &&
            pv.deckCount > 0;
          const deckHitId = "kot-deck-flush";
          const deckHov = hoveredIdRef.current === deckHitId;
          if (canFlushDeck) {
            newHitRegions.push({
              id: deckHitId,
              shape: "rect",
              x: deckBackX,
              y: marketRowY,
              width: mCardW,
              height: mCardH,
              cursor: "pointer",
              data: { type: "flush-market" },
            });
          }
          drawKotDeckBack2D(
            ctx,
            deckBackX,
            marketRowY,
            mCardW,
            mCardH,
            pv.deckCount,
            { canFlush: canFlushDeck, hovered: deckHov }
          );

          // C. Draw the 3 Official Market Power Cards tucked directly into the 3 green board slots!
          pv.market.slice(0, 3).forEach((card, ci) => {
            const cx = boardX + Math.round(slotCentersNx[ci] * boardW - mCardW / 2);
            const cy = marketRowY;
            const effCost = getEffectiveCardCost(mySeat, card);
            const canBuy =
              isMyTurn &&
              pv.step === "BuyCardsStep" &&
              mySeat.energy >= effCost;
            const cId = `kot-market-${card.id}`;
            const hov = hoveredIdRef.current === cId;

            newHitRegions.push({
              id: cId,
              shape: "rect",
              x: cx,
              y: cy - 6,
              width: mCardW,
              height: mCardH + 6,
              cursor: canBuy ? "pointer" : "help",
              data: canBuy ? { type: "buy-card", cardId: card.id } : { type: "noop" },
            });

            drawVerticalMarketCard(
              cx,
              cy,
              mCardW,
              mCardH,
              card,
              effCost,
              canBuy,
              hov,
              ci === 2
            );

            if (hov) {
              const buzzTag = card.buzzTileId
                ? ` • Buzz ${KOT_BUZZ_TILE_DEFS[card.buzzTileId].nameVi}`
                : "";
              zoomedCardInfo = {
                card,
                effCost,
                canBuy,
                statusText: canBuy
                  ? `BẤM MUA NGAY${buzzTag}`
                  : pv.step === "PlaceBuzzStep"
                    ? "Hãy đặt Token Buzz trên bàn trước!"
                    : pv.step !== "BuyCardsStep"
                      ? `Chốt xúc xắc để mua${buzzTag}`
                      : `Thiếu ${Math.max(0, effCost - mySeat.energy)} năng lượng${buzzTag}`,
                anchorX: cx + mCardW / 2,
                anchorY: cy + mCardH + 14,
              };
            }
          });

          // D. Render Full-Art Exact 5:7 Vietnamese-Localized Zoomed Card on hover!
          if (zoomedCardInfo) {
            const zi = zoomedCardInfo as {
              card: (typeof pv.market)[number];
              effCost?: number;
              canBuy?: boolean;
              statusText: string;
              anchorX: number;
              anchorY: number;
            };
            const zW = 230;
            const zCardH = Math.round(zW * 1.4); // 230 x 322 exact 5:7 official card!
            const zFootH = 26;
            const zH = zCardH + zFootH + 6;
            let zX = Math.round(zi.anchorX - zW / 2);
            let zY = Math.round(zi.anchorY);
            if (zX < 10) zX = 10;
            if (zX + zW > width - 10) zX = width - zW - 10;
            if (zY + zH > height - 10) zY = height - zH - 10;
            if (zY < bodyTop) zY = bodyTop;

            ctx.save();
            ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
            ctx.shadowBlur = 28;
            ctx.shadowOffsetY = 10;
            drawKotPowerCardArt2D(ctx, zX, zY, zW, zCardH, zi.card.id, {
              effCost:
                zi.effCost !== undefined && zi.effCost !== zi.card.cost
                  ? zi.effCost
                  : undefined,
              highlighted: zi.canBuy,
              radius: 13,
            });
            ctx.shadowBlur = 0;
            ctx.shadowOffsetY = 0;

            // Crisp floating status pill directly beneath the full Vietnamese card
            const pillY = zY + zCardH + 6;
            drawRoundedRect(ctx, zX + 6, pillY, zW - 12, zFootH, 8);
            ctx.fillStyle = zi.canBuy ? "#f59e0b" : "rgba(15, 23, 42, 0.94)";
            ctx.fill();
            ctx.strokeStyle = zi.canBuy ? "#fde047" : "rgba(148, 163, 184, 0.45)";
            ctx.lineWidth = 1.5;
            ctx.stroke();
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillStyle = zi.canBuy ? "#0f172a" : "#e2e8f0";
            ctx.font = `900 10.5px ${fonts.sans}`;
            ctx.fillText(zi.statusText, zX + zW / 2, pillY + zFootH / 2 + 0.5);
            ctx.restore();
          }
        } else if (isLandscape) {
          // =================================================================
          // DEDICATED MOBILE LANDSCAPE 3-COLUMN ARENA (h <= 500px, w > h)
          // Left: Stacked Opponent & Viewer Kaiju Cards (Big HP, Energy, Power, Keep Cards)
          // Center: MASSIVE Tokyo Duel Board + Big Tappable Dice & Action Dock
          // Right: BIG 2x2 Power Card Market Grid (3 Cards + Deck, tap to open side-by-side Lightbox!)
          // =================================================================
          const pad = 6;
          const colGap = 6;
          const innerH = Math.max(200, height - pad * 2);
          const cardAspect = 1.4;

          // Right Column sizing: 2x2 BIG Power Card Market Grid
          const mktHeaderH = 16;
          const mGap = 5;
          const maxCardHByH = Math.floor((innerH - mktHeaderH - 12 - mGap) / 2);
          const maxCardWByH = Math.floor(maxCardHByH / cardAspect);
          const maxCardWByW = Math.floor((width * 0.285 - mGap - 10) / 2);
          const mCardW = Math.max(66, Math.min(124, maxCardWByH, maxCardWByW));
          const mCardH = Math.round(mCardW * cardAspect);
          const rightW = mCardW * 2 + mGap + 10;
          const rightX = width - pad - rightW;

          // Left Column sizing: Stacked Opponent (top) + Viewer (bottom)
          const leftW = Math.max(142, Math.min(188, Math.round(width * 0.205)));
          const leftX = pad;

          // Center Column: Remaining width for MASSIVE Tokyo Board + Big Dice Dock!
          const centerX = leftX + leftW + colGap;
          const centerW = Math.max(240, rightX - colGap - centerX);

          // -----------------------------------------------------------------
          // 1. LEFT COLUMN: STACKED OPPONENT (TOP) & VIEWER (BOTTOM) KAIJU CARDS
          // -----------------------------------------------------------------
          const pCardGap = 6;
          const topCardH = Math.floor((innerH - pCardGap) / 2);
          const botCardH = innerH - pCardGap - topCardH;

          const drawLandscapePlayerCard = (
            seat: typeof mySeat,
            yPos: number,
            cardH: number,
            isViewer: boolean
          ) => {
            const side = isViewer ? "right" : "left";
            const active = seat.seatNo === pv.activeSeatNo && pv.step !== "Finished";
            const winner = pv.winnerSeatNo === seat.seatNo;
            const mId = seat.monsterId ?? "gigazaur";
            const meta = KOT_MONSTERS[mId];
            const motion = fxRef.current.getBoardMotion(side, now);
            const dShake = fxRef.current.getDialShake(side, now);

            drawRoundedRect(ctx, leftX, yPos, leftW, cardH, 12);
            ctx.fillStyle = winner
              ? "rgba(120, 53, 15, 0.72)"
              : active
                ? "rgba(22, 32, 54, 0.96)"
                : "rgba(10, 15, 30, 0.9)";
            ctx.fill();
            ctx.strokeStyle = winner
              ? "#fde047"
              : active
                ? "#facc15"
                : isViewer
                  ? "rgba(52, 211, 153, 0.45)"
                  : "rgba(248, 113, 113, 0.42)";
            ctx.lineWidth = active || winner ? 2.4 : 1.3;
            ctx.stroke();

            // Row 1: Name + Direction Tag
            const pPad = 7;
            const dirTag = isViewer ? "BẠN ▶" : "◀ ĐỐI THỦ";
            ctx.textAlign = "right";
            ctx.textBaseline = "middle";
            ctx.fillStyle = isViewer ? "#34d399" : "#fb7185";
            ctx.font = `900 8.5px ${fonts.sans}`;
            ctx.fillText(dirTag, leftX + leftW - pPad, yPos + 12);

            ctx.textAlign = "left";
            ctx.fillStyle = active ? "#fde047" : "#f8fafc";
            ctx.font = `900 11px ${fonts.sans}`;
            ctx.fillText(
              `${active ? "▶ " : ""}${seat.displayName}`,
              leftX + pPad,
              yPos + 12,
              leftW - pPad * 2 - 48
            );

            // Row 2: Portrait (tappable for Monster Power Lightbox!) + Big HP & Energy Readout
            const portSize = Math.max(42, Math.min(54, Math.round(cardH * 0.34)));
            const portX = leftX + pPad;
            const portY = yPos + 23;
            const portCx = portX + portSize / 2;
            const portCy = portY + portSize / 2;

            const mInspId = `kot-land-monster-${seat.seatNo}`;
            newHitRegions.push({
              id: mInspId,
              shape: "rect",
              x: portX,
              y: portY,
              width: portSize,
              height: portSize,
              cursor: "pointer",
              data: { type: "mobile-inspect-monster", seatNo: seat.seatNo },
            });

            ctx.save();
            ctx.translate(portCx + motion.dx * 0.45, portCy + motion.dy * 0.45);
            if (motion.angle !== 0) ctx.rotate(motion.angle * 0.7);
            if (motion.scaleX !== 1 || motion.scaleY !== 1) {
              ctx.scale(motion.scaleX, motion.scaleY);
            }
            drawKotMonsterPortrait2D(
              ctx,
              -portSize / 2,
              -portSize / 2,
              portSize,
              mId,
              active
            );
            if (motion.hitFlash > 0.02) {
              drawRoundedRect(ctx, -portSize / 2, -portSize / 2, portSize, portSize, 8);
              ctx.fillStyle = `rgba(239, 68, 68, ${motion.hitFlash * 0.55})`;
              ctx.fill();
            } else if (motion.healGlow > 0.02) {
              drawRoundedRect(ctx, -portSize / 2, -portSize / 2, portSize, portSize, 8);
              ctx.fillStyle = `rgba(52, 211, 153, ${motion.healGlow * 0.3})`;
              ctx.fill();
            }
            ctx.restore();

            // Big HP + Mini HP Bar + Big Energy on the right of Portrait
            const statX = portX + portSize + 8;
            const statW = leftX + leftW - pPad - statX;
            const hpY = portY + 11;
            drawKotIcon2D(
              ctx,
              statX + 8 + dShake.dx * 0.4,
              hpY + dShake.dy * 0.4,
              15,
              seat.hp <= 0 ? "skull" : "heart"
            );
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            ctx.fillStyle = seat.hp <= 3 ? "#fca5a5" : "#ffffff";
            ctx.font = `900 13.5px ${fonts.mono}`;
            ctx.fillText(
              `${seat.hp}/${seat.maxHp}`,
              statX + 19 + dShake.dx * 0.4,
              hpY + 0.5 + dShake.dy * 0.4,
              statW - 19
            );

            // Crisp HP Bar
            const barY = portY + 23;
            const barH = 5;
            const hpRatio = Math.max(0, Math.min(1, seat.hp / Math.max(1, seat.maxHp)));
            drawRoundedRect(ctx, statX, barY, statW, barH, 3);
            ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
            ctx.fill();
            if (hpRatio > 0) {
              drawRoundedRect(ctx, statX, barY, Math.max(4, statW * hpRatio), barH, 3);
              ctx.fillStyle = hpRatio <= 0.3 ? "#ef4444" : isViewer ? "#34d399" : "#fb7185";
              ctx.fill();
            }

            // Big Energy Counter
            const enY = portY + Math.max(39, portSize - 9);
            drawKotIcon2D(ctx, statX + 8, enY, 15, "energy");
            ctx.fillStyle = "#bef264";
            ctx.font = `900 13.5px ${fonts.mono}`;
            ctx.fillText(`${seat.energy} NL`, statX + 19, enY + 0.5, statW - 19);

            // Sync live FX anchors
            if (isViewer) {
              anchorsRef.current.rightBoard = { x: portCx, y: portCy };
              anchorsRef.current.rightDial = { x: statX + 24, y: hpY };
              anchorsRef.current.rightEnergy = { x: statX + 24, y: enY };
            } else {
              anchorsRef.current.leftBoard = { x: portCx, y: portCy };
              anchorsRef.current.leftDial = { x: statX + 24, y: hpY };
              anchorsRef.current.leftEnergy = { x: statX + 24, y: enY };
            }

            // Row 3: Compact Tappable Power Pill + Keep Cards / White Dice Token Action Row
            const row3Y = portY + portSize + 6;
            const bottomLimit = yPos + cardH - pPad;
            const remH = bottomLimit - row3Y;
            const innerCardW = leftW - pPad * 2;

            // Monster Power Quick Button (tap to inspect full Kaiju power!)
            const pwrH = Math.min(24, Math.max(20, Math.floor(remH * 0.42)));
            const pwrId = `kot-land-pwr-${seat.seatNo}`;
            const pwrHov = hoveredIdRef.current === pwrId;
            newHitRegions.push({
              id: pwrId,
              shape: "rect",
              x: leftX + pPad,
              y: row3Y,
              width: innerCardW,
              height: pwrH,
              cursor: "pointer",
              data: { type: "mobile-inspect-monster", seatNo: seat.seatNo },
            });
            drawRoundedRect(ctx, leftX + pPad, row3Y, innerCardW, pwrH, 6);
            ctx.fillStyle = pwrHov ? "rgba(250, 204, 21, 0.22)" : "rgba(15, 23, 42, 0.72)";
            ctx.fill();
            ctx.strokeStyle = pwrHov ? "#fde047" : "rgba(148, 163, 184, 0.3)";
            ctx.lineWidth = 1;
            ctx.stroke();
            drawKotDie2D(ctx, leftX + pPad + 4, row3Y + Math.round((pwrH - 14) / 2), 14, "special", false, false, false);
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            ctx.fillStyle = "#e2e8f0";
            ctx.font = `800 9.5px ${fonts.sans}`;
            ctx.fillText(
              meta.powerNameVi,
              leftX + pPad + 22,
              row3Y + pwrH / 2 + 0.5,
              innerCardW - 26
            );

            // Bottom Action Row inside Player Card: Keep Cards + Dice Tokens (or Monster Name)
            const botRowY = row3Y + pwrH + 5;
            const botRowH = Math.max(22, bottomLimit - botRowY);
            const hasKeep = seat.keepCards.length > 0;
            const hasBonusDice = seat.bonusDiceNextTurn > 0;
            const canUseDiceTok =
              isViewer && isMyTurn && pv.step === "RollDiceStep" && hasBonusDice && pv.dice.length < 8;

            if (botRowH >= 20) {
              if (hasKeep && hasBonusDice) {
                const halfW = Math.floor((innerCardW - 4) / 2);
                const kpId = `kot-land-keep-${seat.seatNo}`;
                const kpHov = hoveredIdRef.current === kpId;
                newHitRegions.push({
                  id: kpId,
                  shape: "rect",
                  x: leftX + pPad,
                  y: botRowY,
                  width: halfW,
                  height: botRowH,
                  cursor: "pointer",
                  data: { type: "mobile-inspect-keep", seatNo: seat.seatNo },
                });
                drawRoundedRect(ctx, leftX + pPad, botRowY, halfW, botRowH, 6);
                ctx.fillStyle = kpHov ? "#facc15" : "rgba(250, 204, 21, 0.22)";
                ctx.fill();
                ctx.strokeStyle = "#facc15";
                ctx.lineWidth = 1.2;
                ctx.stroke();
                ctx.textAlign = "center";
                ctx.fillStyle = kpHov ? "#0f172a" : "#fde047";
                ctx.font = `900 9.5px ${fonts.sans}`;
                ctx.fillText(`Thẻ (${seat.keepCards.length})`, leftX + pPad + halfW / 2, botRowY + botRowH / 2 + 0.5);

                const dtX = leftX + pPad + halfW + 4;
                const dtId = `kot-land-dtok-${seat.seatNo}`;
                const dtHov = hoveredIdRef.current === dtId;
                if (canUseDiceTok) {
                  newHitRegions.push({
                    id: dtId,
                    shape: "rect",
                    x: dtX,
                    y: botRowY,
                    width: halfW,
                    height: botRowH,
                    cursor: "pointer",
                    data: { type: "use-dice-token" },
                  });
                }
                drawRoundedRect(ctx, dtX, botRowY, halfW, botRowH, 6);
                ctx.fillStyle = canUseDiceTok
                  ? dtHov
                    ? "#fff6cc"
                    : "#f5ebd6"
                  : "rgba(244, 224, 186, 0.16)";
                ctx.fill();
                ctx.strokeStyle = canUseDiceTok ? "#fde047" : "#94a3b8";
                ctx.lineWidth = 1.2;
                ctx.stroke();
                ctx.fillStyle = canUseDiceTok ? "#140b18" : "#fef3c7";
                ctx.font = `900 9.5px ${fonts.sans}`;
                ctx.fillText(`+1 Trắng (${seat.bonusDiceNextTurn})`, dtX + halfW / 2, botRowY + botRowH / 2 + 0.5, halfW - 6);
              } else if (hasKeep) {
                const kpId = `kot-land-keep-${seat.seatNo}`;
                const kpHov = hoveredIdRef.current === kpId;
                newHitRegions.push({
                  id: kpId,
                  shape: "rect",
                  x: leftX + pPad,
                  y: botRowY,
                  width: innerCardW,
                  height: botRowH,
                  cursor: "pointer",
                  data: { type: "mobile-inspect-keep", seatNo: seat.seatNo },
                });
                drawRoundedRect(ctx, leftX + pPad, botRowY, innerCardW, botRowH, 7);
                ctx.fillStyle = kpHov ? "#facc15" : "rgba(250, 204, 21, 0.22)";
                ctx.fill();
                ctx.strokeStyle = "#facc15";
                ctx.lineWidth = 1.4;
                ctx.stroke();
                ctx.textAlign = "center";
                ctx.fillStyle = kpHov ? "#0f172a" : "#fde047";
                ctx.font = `900 10.5px ${fonts.sans}`;
                ctx.fillText(
                  `Xem Thẻ Giữ (${seat.keepCards.length})`,
                  leftX + pPad + innerCardW / 2,
                  botRowY + botRowH / 2 + 0.5,
                  innerCardW - 8
                );
              } else if (hasBonusDice) {
                const dtId = `kot-land-dtok-${seat.seatNo}`;
                const dtHov = hoveredIdRef.current === dtId;
                if (canUseDiceTok) {
                  newHitRegions.push({
                    id: dtId,
                    shape: "rect",
                    x: leftX + pPad,
                    y: botRowY,
                    width: innerCardW,
                    height: botRowH,
                    cursor: "pointer",
                    data: { type: "use-dice-token" },
                  });
                }
                drawRoundedRect(ctx, leftX + pPad, botRowY, innerCardW, botRowH, 7);
                ctx.fillStyle = canUseDiceTok
                  ? dtHov
                    ? "#fff6cc"
                    : "#f5ebd6"
                  : "rgba(244, 224, 186, 0.16)";
                ctx.fill();
                ctx.strokeStyle = canUseDiceTok ? "#fde047" : "#94a3b8";
                ctx.lineWidth = 1.3;
                ctx.stroke();
                drawKotIcon2D(ctx, leftX + pPad + 14, botRowY + botRowH / 2, 14, "dice");
                ctx.textAlign = "left";
                ctx.fillStyle = canUseDiceTok ? "#140b18" : "#fef3c7";
                ctx.font = `900 10px ${fonts.sans}`;
                ctx.fillText(
                  canUseDiceTok
                    ? `Dùng +1 Trắng (${seat.bonusDiceNextTurn}/2)`
                    : `${seat.bonusDiceNextTurn}/2 Xúc Xắc Trắng`,
                  leftX + pPad + 24,
                  botRowY + botRowH / 2 + 0.5,
                  innerCardW - 28
                );
              } else {
                ctx.textAlign = "left";
                ctx.textBaseline = "middle";
                ctx.fillStyle = "#94a3b8";
                ctx.font = `700 9.5px ${fonts.sans}`;
                ctx.fillText(
                  `${meta.name} • Bấm xem năng lực`,
                  leftX + pPad + 2,
                  botRowY + botRowH / 2 + 0.5,
                  innerCardW - 4
                );
              }
            }
          };

          drawLandscapePlayerCard(oppSeat, pad, topCardH, false);
          drawLandscapePlayerCard(mySeat, pad + topCardH + pCardGap, botCardH, true);

          // -----------------------------------------------------------------
          // 2. CENTER COLUMN: MASSIVE TOKYO BOARD + BIG BOTTOM DICE & ACTION DOCK
          // -----------------------------------------------------------------
          const isBuzzPlacing =
            isMyTurn && pv.step === "PlaceBuzzStep" && Boolean(activePendingBuzzId);
          const diceCount = pv.dice.length;
          const dieGap = diceCount >= 8 ? 4 : 6;
          const dieSize = Math.max(
            32,
            Math.min(
              44,
              Math.floor(
                (centerW - 8 - Math.max(0, diceCount - 1) * dieGap) /
                  Math.max(6, diceCount)
              )
            )
          );
          const actBtnH = 34;
          const dockH = isBuzzPlacing
            ? 56
            : dieSize + (isMyTurn ? 6 + actBtnH : 4 + 22) + 8;

          const availBoardH = Math.max(148, innerH - dockH - 6);
          const boardH = Math.max(
            148,
            Math.min(availBoardH, Math.floor(centerW / boardAspect))
          );
          const boardW = Math.round(boardH * boardAspect);
          const totalCenterH = boardH + 6 + dockH;
          const centerTopY = pad + Math.max(0, Math.floor((innerH - totalCenterH) / 2));

          const boardX = centerX + Math.round((centerW - boardW) / 2);
          const boardY = centerTopY;

          anchorsRef.current.boardCenter = {
            x: boardX + boardW / 2,
            y: boardY + boardH / 2,
          };
          anchorsRef.current.boardRect = {
            x: boardX,
            y: boardY,
            w: boardW,
            h: boardH,
          };

          const landHoveredBuzz = registerBuzzPlacementHitRegions(
            boardX,
            boardY,
            boardW,
            boardH
          );
          drawKotGameBoard2D(ctx, boardX, boardY, boardW, boardH, {
            nowMs: now,
            smoothFame: smoothFameRef.current,
            smoothDest: smoothDestRef.current,
            sign: trackSign,
            placedBuzzTiles,
            pendingPlacement: activePendingBuzzId
              ? {
                  tileId: activePendingBuzzId,
                  validSpots: validBuzzSpots,
                  hoveredSpot: landHoveredBuzz,
                }
              : null,
            buzzTokens: orientedBuzz,
          });

          // Bottom Dice & Action Dock directly below the HUGE Tokyo Board
          const dockY = boardY + boardH + 6;
          drawRoundedRect(ctx, centerX, dockY, centerW, dockH, 12);
          ctx.fillStyle = isBuzzPlacing
            ? "rgba(6, 46, 38, 0.96)"
            : "rgba(10, 15, 30, 0.9)";
          ctx.fill();
          ctx.strokeStyle = isBuzzPlacing
            ? "#34d399"
            : isMyTurn
              ? "rgba(250, 204, 21, 0.58)"
              : "rgba(148, 163, 184, 0.26)";
          ctx.lineWidth = isMyTurn || isBuzzPlacing ? 1.8 : 1.1;
          ctx.stroke();

          if (isBuzzPlacing && activePendingBuzzId) {
            const bDef = KOT_BUZZ_TILE_DEFS[activePendingBuzzId];
            const isMoving = placedBuzzTiles.some((t) => t.tileId === activePendingBuzzId);
            drawKotBuzzTilePreview2D(
              ctx,
              activePendingBuzzId,
              centerX + 8,
              dockY + 6,
              48,
              dockH - 12
            );
            const skipW = 72;
            const skipX = centerX + centerW - skipW - 8;
            const skipY = dockY + Math.round((dockH - 34) / 2);
            const textMaxW = Math.max(80, skipX - (centerX + 64) - 8);
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            ctx.fillStyle = "#6ee7b7";
            ctx.font = `900 11.5px ${fonts.sans}`;
            ctx.fillText(
              `${isMoving ? "DI CHUYỂN" : "ĐẶT"} BUZZ ${bDef.nameVi.toUpperCase()} (${bDef.span} Ô)`,
              centerX + 64,
              dockY + 19,
              textMaxW
            );
            ctx.fillStyle = "#d1fae5";
            ctx.font = `700 10px ${fonts.sans}`;
            ctx.fillText(
              `${bDef.summaryVi} • Bấm (+) trên bàn!`,
              centerX + 64,
              dockY + 38,
              textMaxW
            );

            const skipId = "kot-btn-skip-buzz";
            const skipHov = hoveredIdRef.current === skipId;
            newHitRegions.push({
              id: skipId,
              shape: "rect",
              x: skipX,
              y: skipY,
              width: skipW,
              height: 34,
              cursor: "pointer",
              data: { type: "skip-buzz" },
            });
            const skC = drawKotComicButton2D(ctx, skipX, skipY, skipW, 34, {
              radius: 8,
              fill: skipHov ? "#334155" : "#1e293b",
              border: "#94a3b8",
              shadow: "#090d1c",
              hovered: skipHov,
            });
            ctx.textAlign = "center";
            ctx.fillStyle = "#f1f5f9";
            ctx.font = `800 11px ${fonts.sans}`;
            ctx.fillText("Bỏ qua", skC.cx, skC.cy + 0.5);
          } else {
            const diceStripW =
              diceCount * dieSize + Math.max(0, diceCount - 1) * dieGap;
            const diceStartX = centerX + Math.round((centerW - diceStripW) / 2);
            const dieY = dockY + 4;
            const baseDiceCount = pv.turnNumber === 1 ? 5 : 6;
            anchorsRef.current.diceCenter = {
              x: centerX + centerW / 2,
              y: dieY + dieSize / 2,
            };

            pv.dice.forEach((die, idx) => {
              const dx = diceStartX + idx * (dieSize + dieGap);
              const rId = `kot-die-${idx}`;
              const hov = hoveredIdRef.current === rId;
              const canToggle =
                isMyTurn && pv.step === "RollDiceStep" && pv.rollsLeft > 0;
              if (canToggle) {
                newHitRegions.push({
                  id: rId,
                  shape: "rect",
                  x: dx - 2,
                  y: dieY - 3,
                  width: dieSize + 4,
                  height: dieSize + 6,
                  cursor: "pointer",
                  data: { type: "toggle-die", dieIndex: idx },
                });
              }
              const rollAnim = computeDieRollState(idx, die, dx, dieY, dieSize);
              drawKotDie2D(
                ctx,
                dx + rollAnim.offsetX,
                dieY,
                dieSize,
                rollAnim.displayFace,
                die.locked,
                canToggle && hov,
                idx >= baseDiceCount,
                rollAnim.anim
              );
            });

            const btnY = dieY + dieSize + 5;
            if (isMyTurn) {
              const padB = 8;
              const gapB = 7;
              const availBtnW = centerW - padB * 2;
              if (pv.step === "RollDiceStep") {
                const canReroll = pv.rollsLeft > 0 && pv.dice.some((d) => !d.locked);
                const canUseToken = mySeat.bonusDiceNextTurn > 0 && pv.dice.length < 8;
                const countBtns = (canUseToken ? 1 : 0) + (canReroll ? 1 : 0) + 1;
                const tokW = canUseToken ? Math.min(92, Math.floor(availBtnW * 0.27)) : 0;
                const remW = availBtnW - (canUseToken ? tokW + gapB : 0);
                const rerollW = canReroll ? Math.floor((remW - gapB) / 2) : 0;
                const resolveW = canReroll ? remW - gapB - rerollW : Math.min(220, remW);
                const totalBW =
                  (canUseToken ? tokW + gapB : 0) +
                  (canReroll ? rerollW + gapB : 0) +
                  resolveW;
                let curBx = centerX + Math.round((centerW - totalBW) / 2);

                if (canUseToken) {
                  const tokId = "kot-btn-token";
                  const tokHov = hoveredIdRef.current === tokId;
                  newHitRegions.push({
                    id: tokId,
                    shape: "rect",
                    x: curBx,
                    y: btnY,
                    width: tokW,
                    height: actBtnH,
                    cursor: "pointer",
                    data: { type: "use-dice-token" },
                  });
                  const tc = drawKotComicButton2D(ctx, curBx, btnY, tokW, actBtnH, {
                    radius: 9,
                    fill: tokHov ? "#fff6cc" : "#f5ebd6",
                    border: "#140b18",
                    shadow: "#f59e0b",
                    hovered: tokHov,
                  });
                  ctx.textAlign = "center";
                  ctx.textBaseline = "middle";
                  ctx.fillStyle = "#140b18";
                  ctx.font = `900 10.5px ${fonts.sans}`;
                  ctx.fillText(`+1 Trắng (${mySeat.bonusDiceNextTurn})`, tc.cx, tc.cy + 0.5, tokW - 6);
                  curBx += tokW + gapB;
                }
                if (canReroll) {
                  const id = "kot-btn-reroll";
                  const hov = hoveredIdRef.current === id;
                  newHitRegions.push({
                    id,
                    shape: "rect",
                    x: curBx,
                    y: btnY,
                    width: rerollW,
                    height: actBtnH,
                    cursor: "pointer",
                    data: { type: "reroll" },
                  });
                  const rrC = drawKotComicButton2D(ctx, curBx, btnY, rerollW, actBtnH, {
                    radius: 9,
                    fill: hov ? "#38bdf8" : "#0ea5e9",
                    border: "#140b18",
                    shadow: "#090d1c",
                    hovered: hov,
                  });
                  ctx.textAlign = "center";
                  ctx.textBaseline = "middle";
                  ctx.fillStyle = "#090d1c";
                  ctx.font = `900 11.5px ${fonts.sans}`;
                  ctx.fillText(`Tung lại (${pv.rollsLeft})`, rrC.cx, rrC.cy + 0.5, rerollW - 8);
                  curBx += rerollW + gapB;
                }
                const resId = "kot-btn-resolve";
                const resHov = hoveredIdRef.current === resId;
                newHitRegions.push({
                  id: resId,
                  shape: "rect",
                  x: curBx,
                  y: btnY,
                  width: resolveW,
                  height: actBtnH,
                  cursor: "pointer",
                  data: { type: "resolve" },
                });
                const resC = drawKotComicButton2D(ctx, curBx, btnY, resolveW, actBtnH, {
                  radius: 9,
                  fill: resHov ? "#fde047" : "#facc15",
                  border: "#140b18",
                  shadow: "#ff2e4c",
                  hovered: resHov,
                });
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillStyle = "#140b18";
                ctx.font = `900 ${countBtns === 3 ? 11 : 12}px ${fonts.sans}`;
                ctx.fillText("Chốt xúc xắc", resC.cx, resC.cy + 0.5, resolveW - 8);
              } else if (pv.step === "BuyCardsStep") {
                const canFlush = mySeat.energy >= 2 && pv.deckCount > 0;
                const flushW = canFlush ? Math.floor((availBtnW - gapB) * 0.46) : 0;
                const endW = canFlush ? availBtnW - gapB - flushW : Math.min(220, availBtnW);
                const totalBW = (canFlush ? flushW + gapB : 0) + endW;
                let curBx = centerX + Math.round((centerW - totalBW) / 2);

                if (canFlush) {
                  const flId = "kot-btn-flush";
                  const flHov = hoveredIdRef.current === flId;
                  newHitRegions.push({
                    id: flId,
                    shape: "rect",
                    x: curBx,
                    y: btnY,
                    width: flushW,
                    height: actBtnH,
                    cursor: "pointer",
                    data: { type: "flush-market" },
                  });
                  const flC = drawKotComicButton2D(ctx, curBx, btnY, flushW, actBtnH, {
                    radius: 9,
                    fill: flHov ? "#163459" : "#10253f",
                    border: "#38bdf8",
                    shadow: "#090d1c",
                    hovered: flHov,
                  });
                  ctx.textAlign = "center";
                  ctx.textBaseline = "middle";
                  ctx.fillStyle = "#7dd3fc";
                  ctx.font = `900 11px ${fonts.sans}`;
                  ctx.fillText("Đổi chợ (-2 NL)", flC.cx, flC.cy + 0.5, flushW - 8);
                  curBx += flushW + gapB;
                }

                const endId = "kot-btn-end";
                const endHov = hoveredIdRef.current === endId;
                newHitRegions.push({
                  id: endId,
                  shape: "rect",
                  x: curBx,
                  y: btnY,
                  width: endW,
                  height: actBtnH,
                  cursor: "pointer",
                  data: { type: "end-turn" },
                });
                const endC = drawKotComicButton2D(ctx, curBx, btnY, endW, actBtnH, {
                  radius: 9,
                  fill: endHov ? "#86efac" : "#4ade80",
                  border: "#140b18",
                  shadow: "#090d1c",
                  hovered: endHov,
                });
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillStyle = "#140b18";
                ctx.font = `900 12px ${fonts.sans}`;
                ctx.fillText("Xong lượt", endC.cx, endC.cy + 0.5, endW - 8);
              }
            } else {
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillStyle = pv.step === "Finished" ? "#fde047" : "#cbd5e1";
              ctx.font = `800 11px ${fonts.sans}`;
              ctx.fillText(
                pv.step === "Finished"
                  ? "TRẬN ĐẤU KẾT THÚC"
                  : pv.step === "PlaceBuzzStep"
                    ? `${oppSeat.displayName} đang đặt Token Buzz...`
                    : `Lượt của ${oppSeat.displayName}...`,
                centerX + centerW / 2,
                btnY + 10,
                centerW - 16
              );
            }
          }

          // -----------------------------------------------------------------
          // 3. RIGHT COLUMN: BIG 2x2 POWER CARD MARKET GRID (3 Cards + Deck)
          // -----------------------------------------------------------------
          drawRoundedRect(ctx, rightX, pad, rightW, innerH, 12);
          ctx.fillStyle = "rgba(10, 15, 30, 0.88)";
          ctx.fill();
          ctx.strokeStyle =
            isMyTurn && pv.step === "BuyCardsStep"
              ? "rgba(250, 204, 21, 0.72)"
              : "rgba(148, 163, 184, 0.26)";
          ctx.lineWidth = isMyTurn && pv.step === "BuyCardsStep" ? 2 : 1.2;
          ctx.stroke();

          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle =
            isMyTurn && pv.step === "BuyCardsStep" ? "#fde047" : "#94a3b8";
          ctx.font = `900 9.5px ${fonts.sans}`;
          ctx.fillText(
            isMyTurn && pv.step === "BuyCardsStep"
              ? "CHỢ THẺ • BẤM XEM / MUA"
              : "CHỢ THẺ • BẤM PHÓNG TO",
            rightX + rightW / 2,
            pad + 10,
            rightW - 10
          );

          const gridTopY =
            pad +
            mktHeaderH +
            Math.max(2, Math.floor((innerH - mktHeaderH - (mCardH * 2 + mGap)) / 2));
          const gridLeftX = rightX + Math.round((rightW - (mCardW * 2 + mGap)) / 2);

          // Slots 0, 1, 2 = Market Power Cards; Slot 3 (bottom-right) = Deck Back
          pv.market.slice(0, 3).forEach((card, ci) => {
            const col = ci % 2;
            const row = Math.floor(ci / 2);
            const cx = gridLeftX + col * (mCardW + mGap);
            const cy = gridTopY + row * (mCardH + mGap);
            const effCost = getEffectiveCardCost(mySeat, card);
            const canBuy =
              isMyTurn && pv.step === "BuyCardsStep" && mySeat.energy >= effCost;
            const cId = `kot-land-market-${card.id}`;
            const hov = hoveredIdRef.current === cId;

            newHitRegions.push({
              id: cId,
              shape: "rect",
              x: cx,
              y: cy,
              width: mCardW,
              height: mCardH,
              cursor: "pointer",
              data: { type: "mobile-inspect-market", cardId: card.id },
            });

            drawVerticalMarketCard(
              cx,
              cy,
              mCardW,
              mCardH,
              card,
              effCost,
              canBuy,
              hov,
              ci === 2
            );

            if (canBuy) {
              const tagW = Math.min(mCardW - 8, 66);
              const tagH = 16;
              drawRoundedRect(
                ctx,
                cx + (mCardW - tagW) / 2,
                cy + mCardH - tagH - 4,
                tagW,
                tagH,
                5
              );
              ctx.fillStyle = "#f59e0b";
              ctx.fill();
              ctx.strokeStyle = "#140b18";
              ctx.lineWidth = 1.4;
              ctx.stroke();
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillStyle = "#0f172a";
              ctx.font = `900 9.5px ${fonts.sans}`;
              ctx.fillText(`MUA (${effCost})`, cx + mCardW / 2, cy + mCardH - tagH / 2 - 3.5);
            }
          });

          // Bottom-right slot: Power Deck Back (clickable to flush when BuyCardsStep & energy >= 2)
          const deckX = gridLeftX + (mCardW + mGap);
          const deckY = gridTopY + (mCardH + mGap);
          const canFlushDeck =
            isMyTurn &&
            pv.step === "BuyCardsStep" &&
            mySeat.energy >= 2 &&
            pv.deckCount > 0;
          const deckHitId = "kot-land-deck-flush";
          const deckHov = hoveredIdRef.current === deckHitId;
          if (canFlushDeck) {
            newHitRegions.push({
              id: deckHitId,
              shape: "rect",
              x: deckX,
              y: deckY,
              width: mCardW,
              height: mCardH,
              cursor: "pointer",
              data: { type: "flush-market" },
            });
          }
          drawKotDeckBack2D(ctx, deckX, deckY, mCardW, mCardH, pv.deckCount, {
            canFlush: canFlushDeck,
            hovered: deckHov,
          });
        } else {
          // =================================================================
          // NARROW / MOBILE STACKED LAYOUT (Opponent HUD + Power Cards Market + Tokyo Board + Dice/Actions + Viewer HUD + Tap-to-Zoom Inspector!)
          // =================================================================
          const hudH = 56;
          const padX = 8;
          const hudW = width - padX * 2;
          const topHudY = 6;
          const botHudY = height - hudH - 6;

          const drawCompactHud = (seat: typeof mySeat, yPos: number, isViewer: boolean) => {
            const active = seat.seatNo === pv.activeSeatNo && pv.step !== "Finished";
            const mId = seat.monsterId ?? "gigazaur";
            const meta = KOT_MONSTERS[mId];
            drawRoundedRect(ctx, padX, yPos, hudW, hudH, 12);
            ctx.fillStyle = active ? "rgba(24, 34, 54, 0.94)" : "rgba(12, 18, 32, 0.88)";
            ctx.fill();
            ctx.strokeStyle = active ? "#facc15" : "rgba(148, 163, 184, 0.28)";
            ctx.lineWidth = active ? 2 : 1;
            ctx.stroke();

            const pSize = hudH - 12;
            drawKotMonsterPortrait2D(ctx, padX + 7, yPos + 6, pSize, mId, active);
            const ix = padX + pSize + 14;
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            ctx.fillStyle = active ? "#fde047" : "#f8fafc";
            ctx.font = `900 11.5px ${fonts.sans}`;
            ctx.fillText(
              `${seat.displayName} — ${meta.name}${isViewer ? " (BẠN)" : ""}`,
              ix,
              yPos + 16,
              hudW - pSize - 76
            );

            drawKotIcon2D(ctx, ix + 7, yPos + 38, 13, seat.hp <= 0 ? "skull" : "heart");
            ctx.fillStyle = "#f8fafc";
            ctx.font = `800 11px ${fonts.mono}`;
            ctx.fillText(`${seat.hp}/${seat.maxHp}`, ix + 18, yPos + 38.5);

            // Tappable Keep Power Cards badge pill on mobile HUD!
            if (seat.keepCards.length > 0) {
              const kpText = `Thẻ giữ (${seat.keepCards.length})`;
              ctx.font = `900 9.5px ${fonts.sans}`;
              const kpW = Math.max(62, ctx.measureText(kpText).width + 14);
              const kpH = 19;
              const kpX = ix + 74;
              const kpY = yPos + 29;
              const kpId = `kot-mob-keep-${seat.seatNo}`;
              const kpHov = hoveredIdRef.current === kpId;
              newHitRegions.push({
                id: kpId,
                shape: "rect",
                x: kpX,
                y: kpY,
                width: kpW,
                height: kpH,
                cursor: "pointer",
                data: { type: "mobile-inspect-keep", seatNo: seat.seatNo },
              });
              drawRoundedRect(ctx, kpX, kpY, kpW, kpH, 6);
              ctx.fillStyle = kpHov ? "#facc15" : "rgba(250, 204, 21, 0.2)";
              ctx.fill();
              ctx.strokeStyle = "#facc15";
              ctx.lineWidth = 1.2;
              ctx.stroke();
              ctx.textAlign = "center";
              ctx.fillStyle = kpHov ? "#0f172a" : "#fde047";
              ctx.fillText(kpText, kpX + kpW / 2, kpY + kpH / 2 + 0.5);
            }

            // Energy Counter on right
            ctx.textAlign = "right";
            ctx.fillStyle = "#bef264";
            ctx.font = `900 13px ${fonts.mono}`;
            ctx.fillText(`${seat.energy}`, padX + hudW - 10, yPos + 28);
            const ew = ctx.measureText(`${seat.energy}`).width;
            drawKotIcon2D(ctx, padX + hudW - 20 - ew, yPos + 28, 15, "energy");
          };

          drawCompactHud(oppSeat, topHudY, false);
          drawCompactHud(mySeat, botHudY, true);

          // Sync mobile FX anchors so combat effects target real Mobile HUD positions
          anchorsRef.current.leftBoard = { x: padX + 34, y: topHudY + hudH / 2 };
          anchorsRef.current.leftDial = { x: padX + 90, y: topHudY + 38 };
          anchorsRef.current.leftEnergy = { x: padX + hudW - 28, y: topHudY + 28 };
          anchorsRef.current.rightBoard = { x: padX + 34, y: botHudY + hudH / 2 };
          anchorsRef.current.rightDial = { x: padX + 90, y: botHudY + 38 };
          anchorsRef.current.rightEnergy = { x: padX + hudW - 28, y: botHudY + 28 };

          const midTop = topHudY + hudH + 6;
          const midBot = botHudY - 6;
          const midH = Math.max(220, midBot - midTop);
          const diceStripAreaH = isMyTurn ? 82 : 48;
          const cardGap = 6;
          const cardAspect = 1.4; // official 5:7 Vietnamese power card ratio

          // Compute responsive sizes for [Power Cards Market Row] + [Tokyo Board] so both fit cleanly on every phone height!
          const remForMarketAndBoard = Math.max(150, midH - diceStripAreaH - 12);
          const maxCardWByWidth = Math.floor((hudW - cardGap * 3) / 4);
          const maxCardHByHeight = Math.floor(remForMarketAndBoard * 0.37);
          const mCardW = Math.max(
            54,
            Math.min(96, maxCardWByWidth, Math.floor(maxCardHByHeight / cardAspect))
          );
          const mCardH = Math.round(mCardW * cardAspect);

          const availBoardH = Math.max(104, remForMarketAndBoard - mCardH - 8);
          const boardW = Math.min(hudW, Math.round(availBoardH * boardAspect));
          const boardH = Math.round(boardW / boardAspect);

          const totalStackH = mCardH + 6 + boardH + 8 + diceStripAreaH;
          const stackTop =
            midTop + Math.max(0, Math.floor((midH - totalStackH) / 2));

          // 1. POWER CARDS MARKET ROW (Deck Back + 3 Official Vietnamese Power Cards — tap any card to zoom/buy!)
          const marketRowW = mCardW * 4 + cardGap * 3;
          const marketStartX = Math.round((width - marketRowW) / 2);
          const marketY = stackTop;

          const canFlushDeck =
            isMyTurn &&
            pv.step === "BuyCardsStep" &&
            mySeat.energy >= 2 &&
            pv.deckCount > 0;
          const deckHitId = "kot-mob-deck-flush";
          const deckHov = hoveredIdRef.current === deckHitId;
          if (canFlushDeck) {
            newHitRegions.push({
              id: deckHitId,
              shape: "rect",
              x: marketStartX,
              y: marketY,
              width: mCardW,
              height: mCardH,
              cursor: "pointer",
              data: { type: "flush-market" },
            });
          }
          drawKotDeckBack2D(
            ctx,
            marketStartX,
            marketY,
            mCardW,
            mCardH,
            pv.deckCount,
            { canFlush: canFlushDeck, hovered: deckHov }
          );

          pv.market.slice(0, 3).forEach((card, ci) => {
            const cx = marketStartX + (ci + 1) * (mCardW + cardGap);
            const cy = marketY;
            const effCost = getEffectiveCardCost(mySeat, card);
            const canBuy =
              isMyTurn &&
              pv.step === "BuyCardsStep" &&
              mySeat.energy >= effCost;
            const cId = `kot-mob-market-${card.id}`;
            const hov = hoveredIdRef.current === cId;

            newHitRegions.push({
              id: cId,
              shape: "rect",
              x: cx,
              y: cy,
              width: mCardW,
              height: mCardH,
              cursor: "pointer",
              data: { type: "mobile-inspect-market", cardId: card.id },
            });

            drawVerticalMarketCard(
              cx,
              cy,
              mCardW,
              mCardH,
              card,
              effCost,
              canBuy,
              hov,
              ci === 2
            );

            // Crisp mobile hint badge at bottom of card when affordable during BuyCardsStep
            if (canBuy) {
              const tagW = Math.min(mCardW - 8, 56);
              const tagH = 14;
              drawRoundedRect(
                ctx,
                cx + (mCardW - tagW) / 2,
                cy + mCardH - tagH - 3,
                tagW,
                tagH,
                4
              );
              ctx.fillStyle = "#f59e0b";
              ctx.fill();
              ctx.strokeStyle = "#140b18";
              ctx.lineWidth = 1.2;
              ctx.stroke();
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillStyle = "#0f172a";
              ctx.font = `900 8.5px ${fonts.sans}`;
              ctx.fillText("MUA NGAY", cx + mCardW / 2, cy + mCardH - tagH / 2 - 2.5);
            }
          });

          // 2. TOKYO DUEL BOARD directly beneath the Power Cards Market!
          const boardX = padX + Math.round((hudW - boardW) / 2);
          const boardY = marketY + mCardH + 6;
          anchorsRef.current.boardCenter = {
            x: boardX + boardW / 2,
            y: boardY + boardH / 2,
          };
          anchorsRef.current.boardRect = {
            x: boardX,
            y: boardY,
            w: boardW,
            h: boardH,
          };

          const compactHoveredBuzz = registerBuzzPlacementHitRegions(
            boardX,
            boardY,
            boardW,
            boardH
          );
          drawKotGameBoard2D(ctx, boardX, boardY, boardW, boardH, {
            nowMs: now,
            smoothFame: smoothFameRef.current,
            smoothDest: smoothDestRef.current,
            sign: trackSign,
            placedBuzzTiles,
            pendingPlacement: activePendingBuzzId
              ? {
                  tileId: activePendingBuzzId,
                  validSpots: validBuzzSpots,
                  hoveredSpot: compactHoveredBuzz,
                }
              : null,
            buzzTokens: orientedBuzz,
          });

          // 3. DICE STRIP & ACTION BUTTONS
          const diceZoneTop = boardY + boardH + 8;
          const diceCount = pv.dice.length;
          const dieGap = 6;
          const dieSize = Math.max(
            34,
            Math.min(
              44,
              Math.floor(
                (hudW - 12 - Math.max(0, diceCount - 1) * dieGap) /
                  Math.max(6, diceCount)
              )
            )
          );
          const diceStripW =
            diceCount * dieSize + Math.max(0, diceCount - 1) * dieGap;
          const diceStartX = width * 0.5 - diceStripW / 2;
          const dieY = diceZoneTop;
          const baseDiceCount = pv.turnNumber === 1 ? 5 : 6;
          anchorsRef.current.diceCenter = {
            x: width * 0.5,
            y: dieY + dieSize / 2,
          };

          pv.dice.forEach((die, idx) => {
            const dx = diceStartX + idx * (dieSize + dieGap);
            const rId = `kot-die-${idx}`;
            const hov = hoveredIdRef.current === rId;
            const canToggle =
              isMyTurn && pv.step === "RollDiceStep" && pv.rollsLeft > 0;
            if (canToggle) {
              newHitRegions.push({
                id: rId,
                shape: "rect",
                x: dx,
                y: dieY - 4,
                width: dieSize,
                height: dieSize + 8,
                cursor: "pointer",
                data: { type: "toggle-die", dieIndex: idx },
              });
            }
            const rollAnim = computeDieRollState(idx, die, dx, dieY, dieSize);
            drawKotDie2D(
              ctx,
              dx + rollAnim.offsetX,
              dieY,
              dieSize,
              rollAnim.displayFace,
              die.locked,
              canToggle && hov,
              idx >= baseDiceCount,
              rollAnim.anim
            );
          });

          const btnY = dieY + dieSize + 6;
          const btnH = 28;
          if (isMyTurn && btnY + btnH <= midBot + 6) {
            if (pv.step === "RollDiceStep") {
              const canReroll = pv.rollsLeft > 0 && pv.dice.some((d) => !d.locked);
              const canUseToken = mySeat.bonusDiceNextTurn > 0 && pv.dice.length < 8;
              const gapB = 8;
              const tokW = canUseToken ? 64 : 0;
              const rerollW = canReroll ? (canUseToken ? 116 : 136) : 0;
              const resolveW = canUseToken ? 116 : 136;
              const totalBW =
                (canUseToken ? tokW + gapB : 0) +
                (canReroll ? rerollW + gapB : 0) +
                resolveW;
              let curBx = width * 0.5 - totalBW / 2;

              if (canUseToken) {
                const tokId = "kot-btn-token";
                const tokHov = hoveredIdRef.current === tokId;
                newHitRegions.push({
                  id: tokId,
                  shape: "rect",
                  x: curBx,
                  y: btnY,
                  width: tokW,
                  height: btnH,
                  cursor: "pointer",
                  data: { type: "use-dice-token" },
                });
                const tc = drawKotComicButton2D(ctx, curBx, btnY, tokW, btnH, {
                  radius: 8,
                  fill: tokHov ? "#e2e8f0" : "#cbd5e1",
                  border: "#140b18",
                  shadow: "#090d1c",
                  hovered: tokHov,
                });
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillStyle = "#0f172a";
                ctx.font = `900 10px ${fonts.sans}`;
                ctx.fillText(`+1 Trắng (${mySeat.bonusDiceNextTurn})`, tc.cx, tc.cy + 0.5, tokW - 4);
                curBx += tokW + gapB;
              }
              if (canReroll) {
                const id = "kot-btn-reroll";
                const hov = hoveredIdRef.current === id;
                newHitRegions.push({
                  id,
                  shape: "rect",
                  x: curBx,
                  y: btnY,
                  width: rerollW,
                  height: btnH,
                  cursor: "pointer",
                  data: { type: "reroll" },
                });
                const rrC = drawKotComicButton2D(ctx, curBx, btnY, rerollW, btnH, {
                  radius: 8,
                  fill: hov ? "#38bdf8" : "#0ea5e9",
                  border: "#140b18",
                  shadow: "#090d1c",
                  hovered: hov,
                });
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillStyle = "#090d1c";
                ctx.font = `900 10px ${fonts.sans}`;
                ctx.fillText(`Tung lại (${pv.rollsLeft})`, rrC.cx, rrC.cy + 0.5);
                curBx += rerollW + gapB;
              }
              const resId = "kot-btn-resolve";
              const resHov = hoveredIdRef.current === resId;
              newHitRegions.push({
                id: resId,
                shape: "rect",
                x: curBx,
                y: btnY,
                width: resolveW,
                height: btnH,
                cursor: "pointer",
                data: { type: "resolve" },
              });
              const resC = drawKotComicButton2D(ctx, curBx, btnY, resolveW, btnH, {
                radius: 8,
                fill: resHov ? "#fde047" : "#facc15",
                border: "#140b18",
                shadow: "#ff2e4c",
                hovered: resHov,
              });
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillStyle = "#140b18";
              ctx.font = `900 10px ${fonts.sans}`;
              ctx.fillText("Chốt xúc xắc", resC.cx, resC.cy + 0.5);
            } else if (pv.step === "BuyCardsStep") {
              const gapB = 8;
              const flushW = canFlushDeck ? 116 : 0;
              const endW = canFlushDeck ? 136 : 164;
              const totalBW = (canFlushDeck ? flushW + gapB : 0) + endW;
              let curBx = width * 0.5 - totalBW / 2;

              if (canFlushDeck) {
                const flId = "kot-btn-flush";
                const flHov = hoveredIdRef.current === flId;
                newHitRegions.push({
                  id: flId,
                  shape: "rect",
                  x: curBx,
                  y: btnY,
                  width: flushW,
                  height: btnH,
                  cursor: "pointer",
                  data: { type: "flush-market" },
                });
                const flC = drawKotComicButton2D(ctx, curBx, btnY, flushW, btnH, {
                  radius: 8,
                  fill: flHov ? "#fde047" : "#f59e0b",
                  border: "#140b18",
                  shadow: "#090d1c",
                  hovered: flHov,
                });
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillStyle = "#140b18";
                ctx.font = `900 10px ${fonts.sans}`;
                ctx.fillText("Đổi chợ (2 NL)", flC.cx, flC.cy + 0.5);
                curBx += flushW + gapB;
              }

              const endId = "kot-btn-end";
              const hov = hoveredIdRef.current === endId;
              newHitRegions.push({
                id: endId,
                shape: "rect",
                x: curBx,
                y: btnY,
                width: endW,
                height: btnH,
                cursor: "pointer",
                data: { type: "end-turn" },
              });
              const endC = drawKotComicButton2D(ctx, curBx, btnY, endW, btnH, {
                radius: 8,
                fill: hov ? "#86efac" : "#4ade80",
                border: "#140b18",
                shadow: "#090d1c",
                hovered: hov,
              });
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillStyle = "#140b18";
              ctx.font = `900 10px ${fonts.sans}`;
              ctx.fillText("Xong lượt", endC.cx, endC.cy + 0.5);
            }
          }
        }

        // SHARED MOBILE (LANDSCAPE & PORTRAIT) FULL-SIZE TAP-TO-INSPECT LIGHTBOX OVERLAY!
        if (!isDesktopTable && mobileInspectRef.current) {
          const mobInsp = mobileInspectRef.current;
          if (mobInsp.kind === "monster") {
            const targetSeat =
              pv.seats.find((s) => s.seatNo === mobInsp.seatNo) ?? mySeat;
            const mId = targetSeat.monsterId ?? "gigazaur";
            const meta = KOT_MONSTERS[mId];

            newHitRegions.length = 0;
            newHitRegions.push({
              id: "kot-mob-inspect-backdrop",
              shape: "rect",
              x: 0,
              y: 0,
              width,
              height,
              cursor: "pointer",
              data: { type: "mobile-close-inspect" },
            });

            ctx.save();
            ctx.fillStyle = "rgba(6, 10, 22, 0.82)";
            ctx.fillRect(0, 0, width, height);

            const mAspect = 220 / 168;
            if (isLandscape) {
              const boardH = Math.min(250, height - 36);
              const boardW = Math.round(boardH * mAspect);
              const panelW = Math.min(270, Math.max(200, width - boardW - 44));
              const gap = 14;
              const totalW = boardW + gap + panelW;
              const startX = Math.round((width - totalW) / 2);
              const startY = Math.round((height - boardH) / 2);

              newHitRegions.push({
                id: "kot-mob-inspect-card-body",
                shape: "rect",
                x: startX,
                y: startY,
                width: totalW,
                height: boardH,
                cursor: "default",
                data: { type: "noop" },
              });

              drawKotMonsterBoard2D(ctx, startX, startY, boardW, boardH, mId, {
                selected: true,
              });

              const rx = startX + boardW + gap;
              drawRoundedRect(ctx, rx, startY, panelW, boardH, 14);
              ctx.fillStyle = "#121629";
              ctx.fill();
              ctx.strokeStyle = meta.accentColor;
              ctx.lineWidth = 2.4;
              ctx.stroke();

              ctx.textAlign = "left";
              ctx.textBaseline = "middle";
              ctx.fillStyle = "#fde047";
              ctx.font = `900 14px ${fonts.sans}`;
              ctx.fillText(
                `${targetSeat.displayName} — ${meta.name}`,
                rx + 12,
                startY + 20,
                panelW - 24
              );
              ctx.fillStyle = meta.accentColor;
              ctx.font = `800 11px ${fonts.sans}`;
              ctx.fillText(
                `${meta.titleVi} • ${targetSeat.hp}/${targetSeat.maxHp} HP • ${targetSeat.energy} NL`,
                rx + 12,
                startY + 38,
                panelW - 24
              );

              const closeH = 38;
              const closeY = startY + boardH - closeH - 10;
              const pBoxY = startY + 52;
              const pBoxH = Math.max(82, closeY - pBoxY - 10);
              drawRoundedRect(ctx, rx + 10, pBoxY, panelW - 20, pBoxH, 10);
              ctx.fillStyle = "#f5ebd6";
              ctx.fill();
              ctx.strokeStyle = "#1e293b";
              ctx.lineWidth = 2;
              ctx.stroke();

              drawKotDie2D(ctx, rx + 18, pBoxY + 9, 20, "special", false, false, false);
              ctx.fillStyle = "#0f172a";
              ctx.font = `900 12.5px ${fonts.sans}`;
              ctx.fillText(meta.powerNameVi, rx + 44, pBoxY + 19.5, panelW - 58);

              drawKotRichText2D(ctx, meta.powerDescVi, rx + 18, pBoxY + 38, panelW - 36, {
                font: `700 11.5px ${fonts.sans}`,
                color: "#1e293b",
                lineHeight: 17,
                iconSize: 15,
                maxLines: 5,
              });

              newHitRegions.push({
                id: "kot-mob-close",
                shape: "rect",
                x: rx + 10,
                y: closeY,
                width: panelW - 20,
                height: closeH,
                cursor: "pointer",
                data: { type: "mobile-close-inspect" },
              });
              const cC = drawKotComicButton2D(ctx, rx + 10, closeY, panelW - 20, closeH, {
                radius: 10,
                fill: "#334155",
                border: "#140b18",
                shadow: "#090d1c",
                hovered: hoveredIdRef.current === "kot-mob-close",
              });
              ctx.textAlign = "center";
              ctx.fillStyle = "#f8fafc";
              ctx.font = `900 12px ${fonts.sans}`;
              ctx.fillText("Đóng", cC.cx, cC.cy + 0.5);
            } else {
              const boxW = Math.min(310, width - 32);
              const boardW = boxW - 24;
              const boardH = Math.round(boardW / mAspect);
              const boxH = boardH + 178;
              const bx = Math.round((width - boxW) / 2);
              const by = Math.max(16, Math.round((height - boxH) / 2));

              newHitRegions.push({
                id: "kot-mob-inspect-card-body",
                shape: "rect",
                x: bx,
                y: by,
                width: boxW,
                height: boxH,
                cursor: "default",
                data: { type: "noop" },
              });

              drawRoundedRect(ctx, bx, by, boxW, boxH, 16);
              ctx.fillStyle = "#121629";
              ctx.fill();
              ctx.strokeStyle = meta.accentColor;
              ctx.lineWidth = 2.4;
              ctx.stroke();

              drawKotMonsterBoard2D(ctx, bx + 12, by + 12, boardW, boardH, mId, {
                selected: true,
              });

              const pBoxY = by + boardH + 22;
              const pBoxH = 98;
              drawRoundedRect(ctx, bx + 12, pBoxY, boardW, pBoxH, 10);
              ctx.fillStyle = "#f5ebd6";
              ctx.fill();
              drawKotDie2D(ctx, bx + 20, pBoxY + 8, 20, "special", false, false, false);
              ctx.textAlign = "left";
              ctx.textBaseline = "middle";
              ctx.fillStyle = "#0f172a";
              ctx.font = `900 12.5px ${fonts.sans}`;
              ctx.fillText(meta.powerNameVi, bx + 46, pBoxY + 18.5, boardW - 44);
              drawKotRichText2D(ctx, meta.powerDescVi, bx + 20, pBoxY + 36, boardW - 18, {
                font: `700 11.5px ${fonts.sans}`,
                color: "#1e293b",
                lineHeight: 17,
                iconSize: 15,
                maxLines: 3,
              });

              const closeY = pBoxY + pBoxH + 10;
              newHitRegions.push({
                id: "kot-mob-close",
                shape: "rect",
                x: bx + 12,
                y: closeY,
                width: boardW,
                height: 38,
                cursor: "pointer",
                data: { type: "mobile-close-inspect" },
              });
              const cC = drawKotComicButton2D(ctx, bx + 12, closeY, boardW, 38, {
                radius: 10,
                fill: "#334155",
                border: "#140b18",
                shadow: "#090d1c",
                hovered: hoveredIdRef.current === "kot-mob-close",
              });
              ctx.textAlign = "center";
              ctx.fillStyle = "#f8fafc";
              ctx.font = `900 12px ${fonts.sans}`;
              ctx.fillText("Đóng", cC.cx, cC.cy + 0.5);
            }
            ctx.restore();
          } else {
            let inspCard: (typeof pv.market)[number] | null = null;
            let inspTitle = "";
            let inspCanBuy = false;
            let inspEffCost: number | undefined;
            let keepTotal = 0;
            let keepIdx = 0;

            if (mobInsp.kind === "market") {
              inspCard = pv.market.find((c) => c.id === mobInsp.cardId) ?? null;
              if (inspCard) {
                const effCost = getEffectiveCardCost(mySeat, inspCard);
                inspEffCost = effCost;
                inspCanBuy =
                  isMyTurn &&
                  pv.step === "BuyCardsStep" &&
                  mySeat.energy >= effCost;
                const buzzTag = inspCard.buzzTileId
                  ? ` • Buzz ${KOT_BUZZ_TILE_DEFS[inspCard.buzzTileId].nameVi}`
                  : "";
                inspTitle = inspCanBuy
                  ? `Đủ năng lượng mua ngay!${buzzTag}`
                  : pv.step === "PlaceBuzzStep"
                    ? "Đặt Token Buzz trên bàn trước!"
                    : pv.step !== "BuyCardsStep"
                      ? `Chốt xúc xắc để mở mua thẻ${buzzTag}`
                      : `Thiếu ${Math.max(0, effCost - mySeat.energy)} năng lượng${buzzTag}`;
              } else {
                mobileInspectRef.current = null;
              }
            } else {
              const ownerSeat =
                pv.seats.find((s) => s.seatNo === mobInsp.seatNo) ?? mySeat;
              keepTotal = ownerSeat.keepCards.length;
              if (keepTotal > 0) {
                keepIdx = ((mobInsp.index % keepTotal) + keepTotal) % keepTotal;
                inspCard = ownerSeat.keepCards[keepIdx];
                inspTitle = `Thẻ GIỮ của ${ownerSeat.displayName} (${keepIdx + 1}/${keepTotal})`;
              } else {
                mobileInspectRef.current = null;
              }
            }

            if (inspCard) {
              // Capture all taps behind the lightbox so tapping outside dismisses cleanly!
              newHitRegions.length = 0;
              newHitRegions.push({
                id: "kot-mob-inspect-backdrop",
                shape: "rect",
                x: 0,
                y: 0,
                width,
                height,
                cursor: "pointer",
                data: { type: "mobile-close-inspect" },
              });

              ctx.save();
              ctx.fillStyle = "rgba(6, 10, 22, 0.82)";
              ctx.fillRect(0, 0, width, height);

              if (isLandscape) {
                // SIDE-BY-SIDE FULL-HEIGHT LANDSCAPE LIGHTBOX: HUGE 5:7 Card on LEFT + Big Action Panel on RIGHT!
                const zCardH = Math.min(310, height - 20);
                const zW = Math.round(zCardH / 1.4);
                const sideW = Math.min(260, Math.max(195, width - zW - 44));
                const gap = 14;
                const totalW = zW + gap + sideW;
                const zX = Math.round((width - totalW) / 2);
                const zY = Math.round((height - zCardH) / 2);
                const panelX = zX + zW + gap;

                newHitRegions.push({
                  id: "kot-mob-inspect-card-body",
                  shape: "rect",
                  x: zX,
                  y: zY,
                  width: totalW,
                  height: zCardH,
                  cursor: "default",
                  data: { type: "noop" },
                });

                ctx.shadowColor = "rgba(0, 0, 0, 0.9)";
                ctx.shadowBlur = 28;
                ctx.shadowOffsetY = 10;
                drawKotPowerCardArt2D(ctx, zX, zY, zW, zCardH, inspCard.id, {
                  effCost:
                    inspEffCost !== undefined && inspEffCost !== inspCard.cost
                      ? inspEffCost
                      : undefined,
                  highlighted: inspCanBuy,
                  radius: 13,
                });
                ctx.shadowBlur = 0;
                ctx.shadowOffsetY = 0;

                // Right-side info & giant touch controls panel
                const panelH = Math.min(zCardH, 232);
                const panelY = Math.round((height - panelH) / 2);
                drawRoundedRect(ctx, panelX, panelY, sideW, panelH, 14);
                ctx.fillStyle = "#121629";
                ctx.fill();
                ctx.strokeStyle = inspCanBuy ? "#facc15" : "rgba(148, 163, 184, 0.45)";
                ctx.lineWidth = 2.2;
                ctx.stroke();

                const pInX = panelX + 12;
                const pInW = sideW - 24;
                ctx.textAlign = "left";
                ctx.textBaseline = "middle";
                ctx.fillStyle = "#fde047";
                ctx.font = `900 13.5px ${fonts.sans}`;
                ctx.fillText(inspCard.nameVi, pInX, panelY + 22, pInW);

                const costVal = inspEffCost ?? inspCard.cost;
                ctx.fillStyle = "#bef264";
                ctx.font = `800 11.5px ${fonts.sans}`;
                ctx.fillText(
                  `${inspCard.kind === "KEEP" ? "THẺ GIỮ" : "THẺ BỎ ĐI"} • Giá ${costVal} NL`,
                  pInX,
                  panelY + 42,
                  pInW
                );

                // Status message wrapped cleanly
                const stLines = wrapCanvasText(ctx, inspTitle, pInW);
                ctx.fillStyle = inspCanBuy ? "#86efac" : "#e2e8f0";
                ctx.font = `700 11px ${fonts.sans}`;
                stLines.slice(0, 2).forEach((ln, li) => {
                  ctx.fillText(ln, pInX, panelY + 66 + li * 16, pInW);
                });

                // Optional Buzz tile preview if this card grants a Buzz token
                if (inspCard.buzzTileId) {
                  const bDef = KOT_BUZZ_TILE_DEFS[inspCard.buzzTileId];
                  drawKotBuzzTilePreview2D(ctx, inspCard.buzzTileId, pInX, panelY + 96, 48, 28);
                  ctx.fillStyle = "#6ee7b7";
                  ctx.font = `700 10px ${fonts.sans}`;
                  ctx.fillText(
                    `Buzz: ${bDef.summaryVi}`,
                    pInX + 54,
                    panelY + 110,
                    pInW - 54
                  );
                }

                // Giant Action Buttons at bottom of Right Panel
                const zBtnH = 40;
                const botY = panelY + panelH - zBtnH - 12;

                if (mobInsp.kind === "market" && inspCanBuy) {
                  const buyY = botY - zBtnH - 8;
                  newHitRegions.push({
                    id: "kot-mob-buy-confirm",
                    shape: "rect",
                    x: pInX,
                    y: buyY,
                    width: pInW,
                    height: zBtnH,
                    cursor: "pointer",
                    data: { type: "buy-card", cardId: inspCard.id },
                  });
                  const bC = drawKotComicButton2D(ctx, pInX, buyY, pInW, zBtnH, {
                    radius: 10,
                    fill: "#facc15",
                    border: "#140b18",
                    shadow: "#ff2e4c",
                    hovered: hoveredIdRef.current === "kot-mob-buy-confirm",
                  });
                  ctx.textAlign = "center";
                  ctx.fillStyle = "#140b18";
                  ctx.font = `900 13px ${fonts.sans}`;
                  ctx.fillText(`MUA NGAY (${costVal} NL)`, bC.cx, bC.cy + 0.5);

                  newHitRegions.push({
                    id: "kot-mob-close",
                    shape: "rect",
                    x: pInX,
                    y: botY,
                    width: pInW,
                    height: zBtnH,
                    cursor: "pointer",
                    data: { type: "mobile-close-inspect" },
                  });
                  const cC = drawKotComicButton2D(ctx, pInX, botY, pInW, zBtnH, {
                    radius: 10,
                    fill: "#334155",
                    border: "#140b18",
                    shadow: "#090d1c",
                    hovered: hoveredIdRef.current === "kot-mob-close",
                  });
                  ctx.fillStyle = "#f8fafc";
                  ctx.font = `900 12px ${fonts.sans}`;
                  ctx.fillText("Đóng", cC.cx, cC.cy + 0.5);
                } else if (mobInsp.kind === "keep" && keepTotal > 1) {
                  const navW = 48;
                  const closeW = pInW - navW * 2 - 12;
                  newHitRegions.push({
                    id: "kot-mob-keep-prev",
                    shape: "rect",
                    x: pInX,
                    y: botY,
                    width: navW,
                    height: zBtnH,
                    cursor: "pointer",
                    data: { type: "mobile-keep-step", delta: -1 },
                  });
                  const pC = drawKotComicButton2D(ctx, pInX, botY, navW, zBtnH, {
                    radius: 10,
                    fill: "#1e293b",
                    border: "#facc15",
                    shadow: "#090d1c",
                    hovered: hoveredIdRef.current === "kot-mob-keep-prev",
                  });
                  ctx.textAlign = "center";
                  ctx.fillStyle = "#fde047";
                  ctx.font = `900 14px ${fonts.sans}`;
                  ctx.fillText("◀", pC.cx, pC.cy + 0.5);

                  const clX = pInX + navW + 6;
                  newHitRegions.push({
                    id: "kot-mob-close",
                    shape: "rect",
                    x: clX,
                    y: botY,
                    width: closeW,
                    height: zBtnH,
                    cursor: "pointer",
                    data: { type: "mobile-close-inspect" },
                  });
                  const cC = drawKotComicButton2D(ctx, clX, botY, closeW, zBtnH, {
                    radius: 10,
                    fill: "#334155",
                    border: "#140b18",
                    shadow: "#090d1c",
                    hovered: hoveredIdRef.current === "kot-mob-close",
                  });
                  ctx.fillStyle = "#f8fafc";
                  ctx.font = `900 12px ${fonts.sans}`;
                  ctx.fillText("Đóng", cC.cx, cC.cy + 0.5);

                  const nxX = clX + closeW + 6;
                  newHitRegions.push({
                    id: "kot-mob-keep-next",
                    shape: "rect",
                    x: nxX,
                    y: botY,
                    width: navW,
                    height: zBtnH,
                    cursor: "pointer",
                    data: { type: "mobile-keep-step", delta: 1 },
                  });
                  const nC = drawKotComicButton2D(ctx, nxX, botY, navW, zBtnH, {
                    radius: 10,
                    fill: "#1e293b",
                    border: "#facc15",
                    shadow: "#090d1c",
                    hovered: hoveredIdRef.current === "kot-mob-keep-next",
                  });
                  ctx.fillStyle = "#fde047";
                  ctx.font = `900 14px ${fonts.sans}`;
                  ctx.fillText("▶", nC.cx, nC.cy + 0.5);
                } else {
                  newHitRegions.push({
                    id: "kot-mob-close",
                    shape: "rect",
                    x: pInX,
                    y: botY,
                    width: pInW,
                    height: zBtnH,
                    cursor: "pointer",
                    data: { type: "mobile-close-inspect" },
                  });
                  const cC = drawKotComicButton2D(ctx, pInX, botY, pInW, zBtnH, {
                    radius: 10,
                    fill: "#334155",
                    border: "#140b18",
                    shadow: "#090d1c",
                    hovered: hoveredIdRef.current === "kot-mob-close",
                  });
                  ctx.textAlign = "center";
                  ctx.fillStyle = "#f8fafc";
                  ctx.font = `900 12px ${fonts.sans}`;
                  ctx.fillText("Đóng", cC.cx, cC.cy + 0.5);
                }
              } else {
                // PORTRAIT STACKED LIGHTBOX (clamped safely within height!)
                const maxPortraitCardH = Math.max(180, height - 120);
                const zW = Math.min(256, width - 56, Math.floor(maxPortraitCardH / 1.4));
                const zCardH = Math.round(zW * 1.4);
                const zBtnH = 38;
                const zTotalH = zCardH + 34 + zBtnH;
                const zX = Math.round((width - zW) / 2);
                const zY = Math.max(18, Math.round((height - zTotalH) / 2));

                newHitRegions.push({
                  id: "kot-mob-inspect-card-body",
                  shape: "rect",
                  x: zX,
                  y: zY,
                  width: zW,
                  height: zCardH,
                  cursor: "default",
                  data: { type: "noop" },
                });

                ctx.shadowColor = "rgba(0, 0, 0, 0.9)";
                ctx.shadowBlur = 30;
                ctx.shadowOffsetY = 12;
                drawKotPowerCardArt2D(ctx, zX, zY, zW, zCardH, inspCard.id, {
                  effCost:
                    inspEffCost !== undefined && inspEffCost !== inspCard.cost
                      ? inspEffCost
                      : undefined,
                  highlighted: inspCanBuy,
                  radius: 14,
                });
                ctx.shadowBlur = 0;
                ctx.shadowOffsetY = 0;

                const infoY = zY + zCardH + 8;
                drawRoundedRect(ctx, zX, infoY, zW, 22, 7);
                ctx.fillStyle = "rgba(15, 23, 42, 0.95)";
                ctx.fill();
                ctx.strokeStyle = inspCanBuy
                  ? "#facc15"
                  : "rgba(148, 163, 184, 0.45)";
                ctx.lineWidth = 1.4;
                ctx.stroke();
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillStyle = inspCanBuy ? "#fde047" : "#e2e8f0";
                ctx.font = `800 10.5px ${fonts.sans}`;
                ctx.fillText(inspTitle, zX + zW / 2, infoY + 11.5, zW - 14);

                const actY = infoY + 28;
                if (mobInsp.kind === "market" && inspCanBuy) {
                  const buyW = Math.round(zW * 0.64);
                  const closeW = zW - buyW - 8;
                  newHitRegions.push({
                    id: "kot-mob-buy-confirm",
                    shape: "rect",
                    x: zX,
                    y: actY,
                    width: buyW,
                    height: zBtnH,
                    cursor: "pointer",
                    data: { type: "buy-card", cardId: inspCard.id },
                  });
                  const bC = drawKotComicButton2D(ctx, zX, actY, buyW, zBtnH, {
                    radius: 10,
                    fill: "#facc15",
                    border: "#140b18",
                    shadow: "#ff2e4c",
                    hovered: hoveredIdRef.current === "kot-mob-buy-confirm",
                  });
                  ctx.fillStyle = "#140b18";
                  ctx.font = `900 12.5px ${fonts.sans}`;
                  ctx.fillText(
                    `MUA NGAY (${inspEffCost ?? inspCard.cost} NL)`,
                    bC.cx,
                    bC.cy + 0.5
                  );

                  const clX = zX + buyW + 8;
                  newHitRegions.push({
                    id: "kot-mob-close",
                    shape: "rect",
                    x: clX,
                    y: actY,
                    width: closeW,
                    height: zBtnH,
                    cursor: "pointer",
                    data: { type: "mobile-close-inspect" },
                  });
                  const cC = drawKotComicButton2D(ctx, clX, actY, closeW, zBtnH, {
                    radius: 10,
                    fill: "#334155",
                    border: "#140b18",
                    shadow: "#090d1c",
                    hovered: hoveredIdRef.current === "kot-mob-close",
                  });
                  ctx.fillStyle = "#f8fafc";
                  ctx.font = `900 11.5px ${fonts.sans}`;
                  ctx.fillText("Đóng", cC.cx, cC.cy + 0.5);
                } else if (mobInsp.kind === "keep" && keepTotal > 1) {
                  const navW = 46;
                  const closeW = zW - navW * 2 - 16;
                  newHitRegions.push({
                    id: "kot-mob-keep-prev",
                    shape: "rect",
                    x: zX,
                    y: actY,
                    width: navW,
                    height: zBtnH,
                    cursor: "pointer",
                    data: { type: "mobile-keep-step", delta: -1 },
                  });
                  const pC = drawKotComicButton2D(ctx, zX, actY, navW, zBtnH, {
                    radius: 10,
                    fill: "#1e293b",
                    border: "#facc15",
                    shadow: "#090d1c",
                    hovered: hoveredIdRef.current === "kot-mob-keep-prev",
                  });
                  ctx.fillStyle = "#fde047";
                  ctx.font = `900 14px ${fonts.sans}`;
                  ctx.fillText("◀", pC.cx, pC.cy + 0.5);

                  const clX = zX + navW + 8;
                  newHitRegions.push({
                    id: "kot-mob-close",
                    shape: "rect",
                    x: clX,
                    y: actY,
                    width: closeW,
                    height: zBtnH,
                    cursor: "pointer",
                    data: { type: "mobile-close-inspect" },
                  });
                  const cC = drawKotComicButton2D(ctx, clX, actY, closeW, zBtnH, {
                    radius: 10,
                    fill: "#334155",
                    border: "#140b18",
                    shadow: "#090d1c",
                    hovered: hoveredIdRef.current === "kot-mob-close",
                  });
                  ctx.fillStyle = "#f8fafc";
                  ctx.font = `900 12px ${fonts.sans}`;
                  ctx.fillText("Đóng", cC.cx, cC.cy + 0.5);

                  const nxX = clX + closeW + 8;
                  newHitRegions.push({
                    id: "kot-mob-keep-next",
                    shape: "rect",
                    x: nxX,
                    y: actY,
                    width: navW,
                    height: zBtnH,
                    cursor: "pointer",
                    data: { type: "mobile-keep-step", delta: 1 },
                  });
                  const nC = drawKotComicButton2D(ctx, nxX, actY, navW, zBtnH, {
                    radius: 10,
                    fill: "#1e293b",
                    border: "#facc15",
                    shadow: "#090d1c",
                    hovered: hoveredIdRef.current === "kot-mob-keep-next",
                  });
                  ctx.fillStyle = "#fde047";
                  ctx.font = `900 14px ${fonts.sans}`;
                  ctx.fillText("▶", nC.cx, nC.cy + 0.5);
                } else {
                  newHitRegions.push({
                    id: "kot-mob-close",
                    shape: "rect",
                    x: zX,
                    y: actY,
                    width: zW,
                    height: zBtnH,
                    cursor: "pointer",
                    data: { type: "mobile-close-inspect" },
                  });
                  const cC = drawKotComicButton2D(ctx, zX, actY, zW, zBtnH, {
                    radius: 10,
                    fill: "#334155",
                    border: "#140b18",
                    shadow: "#090d1c",
                    hovered: hoveredIdRef.current === "kot-mob-close",
                  });
                  ctx.fillStyle = "#f8fafc";
                  ctx.font = `900 12px ${fonts.sans}`;
                  ctx.fillText("Đóng", cC.cx, cC.cy + 0.5);
                }
              }

              ctx.restore();
            }
          }
        }

        // Victory confetti
        if (pv.step === "Finished" && Math.random() < 0.35) {
          particles.spawn({
            x: Math.random() * width,
            y: -6,
            vx: (Math.random() - 0.5) * 45,
            vy: 50 + Math.random() * 70,
            radius: 2.5 + Math.random() * 2.5,
            color: ["#fde047", "#38bdf8", "#f43f5e", "#34d399"][
              Math.floor(Math.random() * 4)
            ],
            life: 2.4,
            maxLife: 2.4,
          });
        }
      }

      // Render all rich Kaiju Action FX (Claw Slashes, Shockwaves, Flying Energy Cubes, Hearts, Signature Powers, Banners!)
      particles.update(dt);
      particles.draw(ctx);
      fxRef.current.render(ctx, particles, now);

      hitRegionsRef.current = newHitRegions;
      ctx.restore();
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      cancelAnimationFrame(rafId);
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      observer.disconnect();
    };
  }, []);

  const getPointerCoords = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pt = getPointerCoords(e);
    const hit = findHitRegionAtPoint(hitRegionsRef.current, pt.x, pt.y);
    hoveredIdRef.current = hit?.id ?? null;
    e.currentTarget.style.cursor = hit?.cursor ?? "default";
  };

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pt = getPointerCoords(e);
    const hit = findHitRegionAtPoint(hitRegionsRef.current, pt.x, pt.y);
    if (!hit?.data) return;
    const data = hit.data as Record<string, any>;
    const dispatch = stateRef.current.onDispatchCommand;
    const hitCx =
      hit.shape === "rect" ? hit.x + hit.width / 2 : pt.x;
    const hitCy =
      hit.shape === "rect" ? hit.y + hit.height / 2 : pt.y;
    const hitW = hit.shape === "rect" ? hit.width : 56;
    const hitH = hit.shape === "rect" ? hit.height : 34;

    if (data.type === "inspect-monster") {
      inspectedMonsterRef.current = data.monsterId as KotMonsterId;
      fireKotSakugaClick("inspect-monster", canvasRef.current, hitCx, hitCy, hitW, hitH);
    } else if (data.type === "confirm-monster" || data.type === "pick-monster") {
      fireKotSakugaClick("confirm-monster", canvasRef.current, hitCx, hitCy, hitW, hitH);
      dispatch({ type: "PICK_MONSTER", monsterId: data.monsterId });
    } else if (data.type === "toggle-die") {
      fireKotSakugaClick("toggle-die", canvasRef.current, hitCx, hitCy, hitW, hitH);
      dispatch({ type: "TOGGLE_DIE", dieIndex: data.dieIndex });
    } else if (data.type === "use-dice-token") {
      fireKotSakugaClick("use-dice-token", canvasRef.current, hitCx, hitCy, hitW, hitH);
      dispatch({ type: "USE_DICE_TOKEN" });
    } else if (data.type === "reroll") {
      rollingIndicesRef.current = null;
      rollStartMsRef.current = performance.now();
      rollSeedRef.current = Math.floor(Math.random() * 10000) + 1;
      landedDiceRef.current = new Set();
      playKotSfx("roll", stateRef.current.soundEnabled);
      fireKotSakugaClick("reroll", canvasRef.current, hitCx, hitCy, hitW, hitH);
      dispatch({ type: "REROLL" });
    } else if (data.type === "resolve") {
      fireKotSakugaClick("resolve", canvasRef.current, hitCx, hitCy, hitW, hitH);
      dispatch({ type: "RESOLVE_DICE" });
    } else if (data.type === "buy-card") {
      mobileInspectRef.current = null;
      fireKotSakugaClick("buy-card", canvasRef.current, hitCx, hitCy, hitW, hitH);
      dispatch({ type: "BUY_CARD", cardId: data.cardId });
    } else if (data.type === "mobile-inspect-market") {
      mobileInspectRef.current = { kind: "market", cardId: String(data.cardId) };
    } else if (data.type === "mobile-inspect-monster") {
      mobileInspectRef.current = {
        kind: "monster",
        seatNo: Number(data.seatNo),
      };
    } else if (data.type === "mobile-inspect-keep") {
      mobileInspectRef.current = {
        kind: "keep",
        seatNo: Number(data.seatNo),
        index: 0,
      };
    } else if (data.type === "mobile-keep-step") {
      const cur = mobileInspectRef.current;
      if (cur && cur.kind === "keep") {
        mobileInspectRef.current = {
          ...cur,
          index: cur.index + Number(data.delta || 1),
        };
      }
    } else if (data.type === "mobile-close-inspect") {
      mobileInspectRef.current = null;
    } else if (data.type === "place-buzz") {
      dispatch({
        type: "PLACE_BUZZ",
        track: data.track as KotTrackType,
        startPos: Number(data.startPos),
      });
    } else if (data.type === "skip-buzz") {
      dispatch({ type: "SKIP_BUZZ" });
    } else if (data.type === "flush-market") {
      fireKotSakugaClick("flush-market", canvasRef.current, hitCx, hitCy, hitW, hitH);
      dispatch({ type: "FLUSH_MARKET" });
    } else if (data.type === "end-turn") {
      fireKotSakugaClick("end-turn", canvasRef.current, hitCx, hitCy, hitW, hitH);
      dispatch({ type: "END_TURN" });
    }
  };

  return (
    <canvas
      ref={canvasRef}
      onMouseMove={handleMouseMove}
      onClick={handleClick}
      onMouseLeave={() => {
        hoveredIdRef.current = null;
      }}
      className="absolute inset-0 w-full h-full block select-none"
    />
  );
}
