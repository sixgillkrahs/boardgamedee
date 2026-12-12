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
  drawDmdCard2D,
  drawDmdPirateBackground2D,
  drawDmdTraitGem2D,
  getDmdCardPixelAtlas,
} from "@/canvas/dead-mans-draw-art";
import { DmdFxEngine } from "@/canvas/dead-mans-draw-fx";
import { playDmdSfx } from "@/canvas/dead-mans-draw-sfx";
import { getSakugaFX } from "@/components/sakuga-vfx";
import {
  DMD_SUITS,
  DMD_SUIT_META,
  DMD_TRAIT_META,
  type DmdCard,
  type DmdCommand,
  type DmdPlayerView,
  type DmdSuit,
} from "@/cartridges/dead-mans-draw";
import type { LobbySeatItem } from "@/components/werewolf-canvas";

interface FloatingBannerFx {
  text: string;
  color: string;
  x: number;
  y: number;
  startMs: number;
  durationMs: number;
}

interface DeadMansDrawCanvasProps {
  mode: "lobby" | "match";
  lobbySeats: LobbySeatItem[];
  viewerSeatNo: number | null;
  playerView: DmdPlayerView | null;
  soundEnabled?: boolean;
  busy?: boolean;
  isExpanded?: boolean;
  onDispatchCommand: (cmd: DmdCommand) => void;
}

export function DeadMansDrawCanvas({
  mode,
  lobbySeats,
  viewerSeatNo,
  playerView,
  soundEnabled = true,
  busy = false,
  isExpanded = false,
  onDispatchCommand,
}: DeadMansDrawCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitRegionsRef = useRef<HitRegion[]>([]);
  const hoveredIdRef = useRef<string | null>(null);
  const particlesRef = useRef<ParticleSystem>(new ParticleSystem());
  const fxRef = useRef<DmdFxEngine>(new DmdFxEngine());
  const bannersRef = useRef<FloatingBannerFx[]>([]);
  const inFlightCardRef = useRef<{ cardId: string; untilMs: number } | null>(
    null
  );
  const pointerPosRef = useRef<{ x: number; y: number } | null>(null);
  const pinnedVaultRef = useRef<"opp" | "my" | null>(null);
  const savedVaultPulseUntilRef = useRef<number>(0);
  const oppSlideRef = useRef<number>(0);
  const mySlideRef = useRef<number>(0);
  const lastAnimIdRef = useRef<number>(0);
  const prevStepRef = useRef<string>("");
  const layoutAnchorsRef = useRef<{
    deckX: number;
    deckY: number;
    discardX: number;
    discardY: number;
    playLeft: number;
    stepX: number;
    playLeftX: number;
    playCenterX: number;
    playCenterY: number;
    cardW: number;
    cardH: number;
    seatPos: Record<number, { x: number; y: number }>;
  }>({
    deckX: 160,
    deckY: 260,
    discardX: 740,
    discardY: 260,
    playLeft: 214,
    stepX: 60,
    playLeftX: 250,
    playCenterX: 450,
    playCenterY: 260,
    cardW: 72,
    cardH: 102,
    seatPos: {},
  });

  const stateRef = useRef({
    mode,
    lobbySeats,
    viewerSeatNo,
    playerView,
    soundEnabled,
    busy,
    isExpanded,
    onDispatchCommand,
  });

  useEffect(() => {
    stateRef.current = {
      mode,
      lobbySeats,
      viewerSeatNo,
      playerView,
      soundEnabled,
      busy,
      isExpanded,
      onDispatchCommand,
    };

    const sfx = getSakugaFX();
    const reducedMotion =
      Boolean(sfx?.calm) ||
      (typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    fxRef.current.setReducedMotion(reducedMotion);

    const toPagePt = (cx: number, cy: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return { x: cx, y: cy };
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const scaleX = rect.width > 0 ? canvas.width / dpr / rect.width : 1;
      const scaleY = rect.height > 0 ? canvas.height / dpr / rect.height : 1;
      return {
        x: rect.left + cx / scaleX,
        y: rect.top + cy / scaleY,
      };
    };

    const scheduleSakuga = (ms: number, fn: () => void) => {
      if (sfx) {
        sfx.later(ms, fn);
      } else {
        window.setTimeout(fn, ms);
      }
    };

    if (mode === "match" && playerView?.step === "Finished" && prevStepRef.current !== "Finished") {
      playDmdSfx("victory", soundEnabled);
      if (sfx && !sfx.calm) {
        const pt = toPagePt(layoutAnchorsRef.current.playCenterX, layoutAnchorsRef.current.playCenterY);
        sfx.burst(pt.x, pt.y, { r: 72, spikes: 14, life: 0.4 });
        sfx.kira(pt.x - 48, pt.y - 24, { r: 12, life: 0.55 });
        sfx.kira(pt.x + 52, pt.y - 18, { r: 11, life: 0.52 });
      }
    }
    prevStepRef.current = playerView?.step ?? "";

    // Trigger realistic 60fps 2D physics & Sakuga beat FX for unseen match actions
    const unseenAnims =
      mode === "match" && playerView
        ? playerView.recentAnims && playerView.recentAnims.length > 0
          ? playerView.recentAnims.filter((a) => a.id > lastAnimIdRef.current)
          : playerView.lastAnim && playerView.lastAnim.id > lastAnimIdRef.current
            ? [playerView.lastAnim]
            : []
        : [];
    if (unseenAnims.length > 0) {
      lastAnimIdRef.current = unseenAnims[unseenAnims.length - 1].id;
      const priorityBust = unseenAnims.find(
        (a) =>
          a.kind === "BUST" &&
          (a.actorSeatNo === viewerSeatNo || (a.savedCount ?? 0) > 0)
      );
      const latestAnim = unseenAnims[unseenAnims.length - 1];
      const toPlay =
        priorityBust && priorityBust.id !== latestAnim.id
          ? [priorityBust, latestAnim]
          : [latestAnim];

      const baseNow = performance.now();
      const anchors = layoutAnchorsRef.current;
      const fx = fxRef.current;

      for (let playIdx = 0; playIdx < toPlay.length; playIdx++) {
        const anim = toPlay[playIdx];
        const delayMs = playIdx > 0 ? 520 : 0;
        const now = baseNow + delayMs;

      const foundIdx =
        anim.card && playerView?.playArea
          ? playerView.playArea.findIndex((c) => c.id === anim.card?.id)
          : -1;
      const landedIdx =
        foundIdx >= 0
          ? foundIdx
          : Math.max(0, (playerView?.playArea.length ?? 1) - 1);
      const landedX =
        anchors.playLeft + landedIdx * anchors.stepX + anchors.cardW / 2;
      const landedY = anchors.playCenterY;

      const actorPt = anchors.seatPos[anim.actorSeatNo] ?? {
        x: landedX,
        y: landedY + 140,
      };
      const targetPt =
        anim.targetSeatNo !== undefined
          ? anchors.seatPos[anim.targetSeatNo] ?? {
              x: landedX,
              y: landedY - 140,
            }
          : actorPt;

      // Helper: trigger suit-specific signature effect when a card lands in Play Area
      const triggerLandedSuitFx = (card: DmdCard | undefined, landDelayMs: number) => {
        if (!card) return;
        const lx = landedX;
        const ly = landedY;
        const t = now + landDelayMs;

        if (card.suit === "Anchor") {
          playDmdSfx("anchor_splash", soundEnabled);
          fx.triggerShake(t, 4.5, 190);
          fx.spawnWaterSplash(lx, ly + 22, 22, "#7dd3fc");
          fx.specials.push({
            kind: "anchor_drop",
            fromX: lx,
            fromY: ly,
            toX: lx,
            toY: ly,
            extraX: anchors.playLeftX,
            startMs: t,
            durationMs: 760,
          });
          bannersRef.current.push({
            text: "MỎ NEO BẢO VỆ!",
            color: "#7dd3fc",
            x: lx,
            y: ly - 58,
            startMs: t,
            durationMs: 1200,
          });
          if (sfx && !sfx.calm) {
            scheduleSakuga(landDelayMs, () => {
              const pt = toPagePt(lx, ly);
              sfx.splash(pt.x, pt.y + 18, { w: 46, h: 24, life: 0.42 });
              sfx.sfx("don", pt.x, pt.y - 34, { size: 68, ...sfx.hollow() });
            });
          }
        } else if (card.suit === "Mermaid") {
          fx.spawnPearlBubbles(lx, ly, 22);
          fx.spawnWaterSplash(lx, ly + 18, 16, "#5eead4");
          fx.specials.push({
            kind: "mermaid_wave",
            fromX: lx,
            fromY: ly,
            toX: lx,
            toY: ly,
            startMs: t,
            durationMs: 820,
          });
          if (sfx && !sfx.calm) {
            scheduleSakuga(landDelayMs, () => {
              const pt = toPagePt(lx, ly);
              sfx.kira(pt.x + 18, pt.y - 24, { r: 11, life: 0.55 });
              sfx.ring(pt.x, pt.y, { rx: 34, ry: 22, life: 0.4, w: 3.5 });
            });
          }
        } else if (card.suit === "Chest" || card.suit === "Key") {
          fx.spawnParchmentDust(lx, ly, 16, "#fde047");
          if (playerView?.hasKeyAndChestInPlay) {
            fx.specials.push({
              kind: "chest_key_unlock",
              fromX: lx,
              fromY: ly,
              toX: lx,
              toY: ly,
              startMs: t,
              durationMs: 700,
            });
            if (sfx && !sfx.calm) {
              scheduleSakuga(landDelayMs, () => {
                const pt = toPagePt(lx, ly);
                sfx.kira(pt.x, pt.y - 28, { r: 12, life: 0.55 });
                sfx.ticks(pt.x, pt.y, { dir: -Math.PI / 2, n: 6, r: 24, len: 12, fan: 0.8, life: 0.36 });
              });
            }
          }
        } else if (card.suit === "Kraken") {
          playDmdSfx("kraken_roar", soundEnabled);
          fx.triggerShake(t, 9, 420);
          fx.spawnWaterSplash(lx, ly + 16, 28, "#fb7185");
          fx.spawnWaterSplash(anchors.deckX, anchors.deckY + 14, 20, "#67e8f9");
          fx.specials.push({
            kind: "kraken_tentacles",
            fromX: anchors.deckX,
            fromY: anchors.deckY,
            toX: lx,
            toY: ly,
            startMs: t,
            durationMs: 1100,
          });
          bannersRef.current.push({
            text: `KRAKEN! RÚT TIẾP ${anim.count ?? 2} LÁ!`,
            color: "#fda4af",
            x: lx,
            y: ly - 64,
            startMs: t,
            durationMs: 1500,
          });
          if (sfx && !sfx.calm) {
            scheduleSakuga(landDelayMs, () => {
              const pt = toPagePt(lx, ly);
              sfx.wob(pt.x - 28, pt.y, { dir: -1, r: 16, life: 0.5 });
              sfx.wob(pt.x + 28, pt.y, { dir: 1, r: 16, life: 0.5 });
              sfx.sfx("gogo", pt.x, pt.y - 42, { size: 78, ...sfx.hollow() });
            });
          }
        } else if (card.suit === "Oracle") {
          playDmdSfx("oracle_chime", soundEnabled);
          fx.spawnParchmentDust(anchors.deckX, anchors.deckY, 20, "#d8b4fe");
          fx.specials.push({
            kind: "oracle_vision",
            fromX: lx,
            fromY: ly,
            toX: anchors.deckX,
            toY: anchors.deckY,
            startMs: t,
            durationMs: 950,
          });
          bannersRef.current.push({
            text: "TIÊN TRI SOI BÀI!",
            color: "#e9d5ff",
            x: anchors.deckX + 36,
            y: anchors.deckY - 68,
            startMs: t,
            durationMs: 1250,
          });
          if (sfx && !sfx.calm) {
            scheduleSakuga(landDelayMs, () => {
              const pt = toPagePt(anchors.deckX, anchors.deckY);
              sfx.kira(pt.x + 24, pt.y - 24, { r: 11, life: 0.5 });
              sfx.sfx("kachi", pt.x, pt.y - 36, { size: 64, ...sfx.hollow() });
            });
          }
        } else {
          fx.spawnParchmentDust(lx, ly, 10, "#fde68a");
        }
      };

      if (anim.kind === "DRAW" || anim.kind === "ORACLE" || anim.kind === "KRAKEN") {
        playDmdSfx("draw_flip", soundEnabled);
        if (anim.card) {
          inFlightCardRef.current = {
            cardId: anim.card.id,
            untilMs: now + 390,
          };
        }
        fx.flyingCards.push({
          card: anim.card ?? null,
          fromX: anchors.deckX,
          fromY: anchors.deckY,
          toX: landedX,
          toY: landedY,
          startMs: now,
          durationMs: 400,
          w: anchors.cardW,
          h: anchors.cardH,
          flipFromBack: true,
          arcHeight: 46,
        });
        if (sfx && !sfx.calm && anim.kind === "DRAW") {
          scheduleSakuga(240, () => {
            const pt = toPagePt(landedX, landedY);
            sfx.lines(pt.x - 24, pt.y, { n: 5, dir: Math.PI, len: 34, spread: 36, life: 0.28 });
            sfx.ticks(pt.x, pt.y - 18, { dir: -Math.PI / 2, n: 4, r: 16, len: 10, fan: 0.6, life: 0.32 });
            if (anim.card && (anim.card.value >= 7 || anim.card.suit === "Mermaid")) {
              sfx.sfx("shu", pt.x + 18, pt.y - 36, { size: 64, ...sfx.hollow() });
            }
          });
        }
        triggerLandedSuitFx(anim.card, 260);
      } else if (anim.kind === "BANK" || anim.kind === "CHEST_KEY") {
        playDmdSfx(anim.kind === "CHEST_KEY" ? "chest_key" : "bank_coins", soundEnabled);
        const count = Math.min(anim.count ?? 3, 7);
        for (let i = 0; i < count; i++) {
          fx.flyingCards.push({
            card: null,
            fromX: anchors.playLeft + i * anchors.stepX + anchors.cardW / 2,
            fromY: landedY,
            toX: actorPt.x,
            toY: actorPt.y,
            startMs: now + i * 55,
            durationMs: 420,
            w: 58,
            h: 82,
            arcHeight: 34,
          });
        }
        fx.spawnGoldCoins(
          anchors.playCenterX,
          landedY,
          actorPt.x,
          actorPt.y,
          anim.kind === "CHEST_KEY" ? 28 : 14
        );
        if (anim.kind === "CHEST_KEY") {
          fx.triggerShake(now, 5, 240);
          fx.specials.push({
            kind: "chest_key_unlock",
            fromX: anchors.discardX,
            fromY: anchors.discardY,
            toX: actorPt.x,
            toY: actorPt.y,
            startMs: now,
            durationMs: 920,
          });
          fx.spawnGoldCoins(
            anchors.discardX,
            anchors.discardY,
            actorPt.x,
            actorPt.y,
            18
          );
        }
        if (sfx && !sfx.calm) {
          const pt = toPagePt(actorPt.x, actorPt.y);
          if (anim.kind === "CHEST_KEY") {
            sfx.burst(pt.x, pt.y, { r: 58, spikes: 12, life: 0.36 });
            sfx.sfx("don", pt.x, pt.y - 34, { size: 84, ...sfx.hollow() });
            scheduleSakuga(110, () => {
              sfx.shards(pt.x, pt.y, { n: 8, speed: 200, size: 5.5, life: 0.55 });
              sfx.kira(pt.x + 32, pt.y - 24, { r: 10, life: 0.48 });
            });
          } else {
            sfx.ring(pt.x, pt.y, { rx: 46, ry: 28, life: 0.38, w: 4 });
            sfx.sfx("pon", pt.x + 16, pt.y - 28, { size: 68, ...sfx.hollow() });
            scheduleSakuga(100, () => {
              sfx.shards(pt.x, pt.y, { n: 5, speed: 160, size: 4.5, life: 0.45 });
            });
          }
        }
        bannersRef.current.push({
          text:
            anim.kind === "CHEST_KEY"
              ? `COMBO MỞ RƯƠNG! +${anim.bonusCount ?? 0} LÁ THƯỞNG!`
              : `THU ${anim.count ?? 1} LÁ VÀO KHO!`,
          color: "#fde047",
          x: actorPt.x,
          y: actorPt.y - 38,
          startMs: now,
          durationMs: 1550,
        });
      } else if (anim.kind === "BUST") {
        playDmdSfx("bust_boom", soundEnabled);
        const bustIdx = Math.min(9, Math.max(0, (anim.count ?? 1) - 1));
        const bustX = anchors.playLeft + bustIdx * anchors.stepX + anchors.cardW / 2;
        fx.triggerShake(now, 12, 460);
        fx.spawnFireExplosion(bustX, landedY, 34);
        fx.specials.push({
          kind: "bust_vignette",
          fromX: bustX,
          fromY: landedY,
          toX: bustX,
          toY: landedY,
          startMs: now,
          durationMs: 900,
        });
        const hasLocker = anim.traitId === "davy_jones_locker";
        const bustDestX = hasLocker ? targetPt.x : anchors.discardX;
        const bustDestY = hasLocker ? targetPt.y : anchors.discardY;
        fx.flyingCards.push({
          card: anim.card ?? null,
          fromX: bustX,
          fromY: landedY,
          toX: bustDestX,
          toY: bustDestY,
          startMs: now + 60,
          durationMs: 560,
          w: anchors.cardW,
          h: anchors.cardH,
          tumble: !hasLocker,
          arcHeight: 62,
        });
        if (hasLocker) {
          fx.spawnGoldCoins(bustX, landedY, targetPt.x, targetPt.y, 16);
        }
        const savedList = anim.savedCards ?? [];
        const savedCount = Math.max(anim.savedCount ?? 0, savedList.length);
        if (savedCount > 0) {
          if (anim.actorSeatNo === viewerSeatNo) {
            savedVaultPulseUntilRef.current = now + 2600;
          }
          savedList.forEach((sc, idx) => {
            fx.flyingCards.push({
              card: sc,
              fromX: anchors.playLeft + idx * anchors.stepX + anchors.cardW / 2,
              fromY: landedY,
              toX: actorPt.x,
              toY: actorPt.y,
              startMs: now + 80 + idx * 70,
              durationMs: 540,
              w: Math.max(46, Math.round(anchors.cardW * 0.86)),
              h: Math.max(66, Math.round(anchors.cardH * 0.86)),
              arcHeight: 44,
            });
          });
          fx.spawnWaterSplash(anchors.playLeftX + 20, landedY, 20, "#38bdf8");
          fx.spawnGoldCoins(
            anchors.playLeftX + 24,
            landedY,
            actorPt.x,
            actorPt.y,
            12
          );
        }
        if (sfx && !sfx.calm) {
          const bPt = toPagePt(bustX, landedY);
          sfx.burst(bPt.x, bPt.y, { r: 68, spikes: 14, life: 0.4 });
          sfx.slash(bPt.x, bPt.y, { len: 130, ang: -0.42, thick: 16, life: 0.36 });
          sfx.sfx("don", bPt.x + 12, bPt.y - 42, { size: 94, ...sfx.hollow() });
          scheduleSakuga(95, () => {
            sfx.donut(bPt.x, bPt.y, { r: 34, life: 0.48, tilt: 0.6 });
            sfx.shards(bPt.x, bPt.y, { n: 9, speed: 220, size: 5.5, life: 0.58 });
            sfx.puff(bPt.x - 18, bPt.y + 12, { size: 12, n: 4, life: 0.5 });
          });
          if (savedCount > 0) {
            scheduleSakuga(170, () => {
              const sPt = toPagePt(anchors.playLeftX + 20, landedY);
              sfx.splash(sPt.x, sPt.y + 14, { w: 42, h: 22, life: 0.42 });
              sfx.kira(sPt.x, sPt.y - 20, { r: 10, life: 0.5 });
            });
          }
        }
        const savedLabel =
          savedList.length > 0
            ? savedList
                .map((c) => `${DMD_SUIT_META[c.suit].shortVi} ${c.value}`)
                .join(", ")
            : `${savedCount} LÁ`;
        bannersRef.current.push({
          text: hasLocker
            ? `DAVY JONES! CƯỚP ${anim.count ?? 1} LÁ CHÁY!`
            : savedCount > 0
              ? `CHÁY BÀI! MỎ NEO CỨU ${savedLabel} VÀO KHO!`
              : "CHÁY BÀI! MẤT TRẮNG!",
          color: hasLocker ? "#fda4af" : savedCount > 0 ? "#7dd3fc" : "#fca5a5",
          x: bustX,
          y: landedY - 58,
          startMs: now,
          durationMs: 2000,
        });
      } else if (anim.kind === "CANNON") {
        playDmdSfx("cannon_fire", soundEnabled);
        const isScavenger = anim.traitId === "scavenger";
        const cannonDestX = isScavenger ? actorPt.x : anchors.discardX;
        const cannonDestY = isScavenger ? actorPt.y : anchors.discardY;
        fx.spawnSmokeCloud(landedX, landedY, 12, 42, false);
        fx.specials.push({
          kind: "cannon_shot",
          fromX: landedX,
          fromY: landedY,
          toX: targetPt.x,
          toY: targetPt.y,
          startMs: now,
          durationMs: 820,
        });
        fx.flyingCards.push({
          card: anim.card ?? null,
          fromX: targetPt.x,
          fromY: targetPt.y,
          toX: cannonDestX,
          toY: cannonDestY,
          startMs: now + 390,
          durationMs: 520,
          w: 62,
          h: 88,
          tumble: !isScavenger,
          arcHeight: 56,
        });
        if (sfx && !sfx.calm) {
          const lPt = toPagePt(landedX, landedY);
          sfx.puff(lPt.x, lPt.y, { size: 11, n: 4, life: 0.45 });
          sfx.ticks(lPt.x, lPt.y, { dir: -Math.PI / 2, n: 5, r: 18, len: 11, fan: 0.7, life: 0.32 });
          scheduleSakuga(380, () => {
            const tPt = toPagePt(targetPt.x, targetPt.y);
            sfx.burst(tPt.x, tPt.y, { r: 64, spikes: 13, life: 0.38 });
            sfx.donut(tPt.x, tPt.y, { r: 30, life: 0.46, tilt: 0.65 });
            sfx.shards(tPt.x, tPt.y, { n: 8, speed: 210, size: 5.5, life: 0.56 });
            sfx.sfx("don", tPt.x, tPt.y + 34, { size: 88, ...sfx.hollow() });
          });
        }
        bannersRef.current.push({
          text: isScavenger
            ? "NHẶT XÁC! THU THẲNG VÀO KHO!"
            : anim.traitId === "master_gunner"
              ? `PHÁO THỦ! QUÉT SẠCH ${anim.count ?? 1} LÁ!`
              : "ĐẠI BÁC PHÁ KHO!",
          color: "#fdba74",
          x: targetPt.x,
          y: targetPt.y + 34,
          startMs: now + 350,
          durationMs: 1400,
        });
      } else if (anim.kind === "TRAIT_AUTO_BANK") {
        playDmdSfx("bank_coins", soundEnabled);
        fx.flyingCards.push({
          card: anim.card ?? null,
          fromX: anchors.deckX,
          fromY: anchors.deckY,
          toX: actorPt.x,
          toY: actorPt.y,
          startMs: now,
          durationMs: 460,
          w: anchors.cardW,
          h: anchors.cardH,
          flipFromBack: true,
          arcHeight: 42,
        });
        fx.spawnGoldCoins(anchors.deckX, anchors.deckY, actorPt.x, actorPt.y, 16);
        if (sfx && !sfx.calm) {
          const pt = toPagePt(actorPt.x, actorPt.y);
          sfx.kira(pt.x, pt.y - 16, { r: 12, life: 0.55 });
          sfx.sfx("pon", pt.x, pt.y - 32, { size: 68, ...sfx.hollow() });
        }
        const stoneName = anim.traitId
          ? DMD_TRAIT_META[anim.traitId].shortVi.toUpperCase()
          : "ĐÁ SỨC MẠNH";
        bannersRef.current.push({
          text: `${stoneName}! CẤT THẲNG KHO!`,
          color: "#6ee7b7",
          x: actorPt.x,
          y: actorPt.y - 36,
          startMs: now,
          durationMs: 1450,
        });
      } else if (anim.kind === "PARRY_BLOCK" || anim.kind === "MISFIRE") {
        playDmdSfx("sword_slash", soundEnabled);
        fx.triggerShake(now, 6, 220);
        if (sfx && !sfx.calm) {
          const pt = toPagePt(landedX, landedY);
          sfx.burst(pt.x, pt.y, { r: 52, spikes: 10, life: 0.34 });
          sfx.sfx("kachi", pt.x, pt.y - 34, { size: 70, ...sfx.hollow() });
        }
        bannersRef.current.push({
          text:
            anim.kind === "PARRY_BLOCK"
              ? "ĐỠ KIẾM PHẢN ĐÒN! VÔ HIỆU!"
              : "PHÁO PHẢN CHỦ! TỰ HỦY 1 LÁ!",
          color: "#fca5a5",
          x: landedX,
          y: landedY - 58,
          startMs: now,
          durationMs: 1450,
        });
      } else if (anim.kind === "SWORD") {
        playDmdSfx("sword_slash", soundEnabled);
        if (anim.card) {
          inFlightCardRef.current = {
            cardId: anim.card.id,
            untilMs: now + 540,
          };
        }
        fx.specials.push({
          kind: "sword_slash",
          fromX: landedX,
          fromY: landedY,
          toX: targetPt.x,
          toY: targetPt.y,
          startMs: now,
          durationMs: 580,
        });
        fx.flyingCards.push({
          card: anim.card ?? null,
          fromX: targetPt.x,
          fromY: targetPt.y,
          toX: landedX,
          toY: landedY,
          startMs: now + 130,
          durationMs: 420,
          w: anchors.cardW,
          h: anchors.cardH,
          arcHeight: 44,
        });
        if (sfx && !sfx.calm) {
          scheduleSakuga(80, () => {
            const tPt = toPagePt(targetPt.x, targetPt.y);
            sfx.slash(tPt.x, tPt.y, { len: 120, ang: -0.48, thick: 15, life: 0.36 });
            sfx.lines(tPt.x - 36, tPt.y, { n: 6, dir: 0, len: 42, spread: 40, life: 0.3 });
            sfx.sfx("shu", tPt.x, tPt.y + 30, { size: 78, ...sfx.hollow() });
            sfx.later(85, () => {
              sfx.shards(tPt.x, tPt.y, { n: 6, speed: 190, size: 5, life: 0.5 });
            });
          });
        }
        triggerLandedSuitFx(anim.card, 480);
        bannersRef.current.push({
          text: "KIẾM CƯỚP KHO BÁU!",
          color: "#93c5fd",
          x: targetPt.x,
          y: targetPt.y + 30,
          startMs: now + 80,
          durationMs: 1250,
        });
      } else if (anim.kind === "HOOK") {
        playDmdSfx("hook_clink", soundEnabled);
        if (anim.card) {
          inFlightCardRef.current = {
            cardId: anim.card.id,
            untilMs: now + 640,
          };
        }
        fx.specials.push({
          kind: "hook_grapple",
          fromX: landedX,
          fromY: landedY,
          toX: actorPt.x,
          toY: actorPt.y,
          startMs: now,
          durationMs: 680,
        });
        fx.flyingCards.push({
          card: anim.card ?? null,
          fromX: actorPt.x,
          fromY: actorPt.y,
          toX: landedX,
          toY: landedY,
          startMs: now + 240,
          durationMs: 410,
          w: anchors.cardW,
          h: anchors.cardH,
          arcHeight: 20,
        });
        if (sfx && !sfx.calm) {
          scheduleSakuga(190, () => {
            const aPt = toPagePt(actorPt.x, actorPt.y);
            sfx.ticks(aPt.x, aPt.y, { dir: -Math.PI / 2, n: 5, r: 16, len: 11, fan: 0.65, life: 0.35 });
            sfx.wob(aPt.x + 26, aPt.y, { dir: 1, r: 12, life: 0.38 });
            sfx.sfx("kachi", aPt.x, aPt.y - 32, { size: 68, ...sfx.hollow() });
          });
        }
        triggerLandedSuitFx(anim.card, 620);
        bannersRef.current.push({
          text: "MÓC SẮT KÉO BÀI!",
          color: "#e2e8f0",
          x: landedX,
          y: landedY - 58,
          startMs: now + 220,
          durationMs: 1250,
        });
      } else if (anim.kind === "MAP") {
        playDmdSfx("map_rustle", soundEnabled);
        if (anim.card) {
          inFlightCardRef.current = {
            cardId: anim.card.id,
            untilMs: now + 540,
          };
        }
        fx.spawnParchmentDust(anchors.discardX, anchors.discardY, 18, "#fde68a");
        fx.specials.push({
          kind: "map_trail",
          fromX: anchors.discardX,
          fromY: anchors.discardY,
          toX: landedX,
          toY: landedY,
          startMs: now,
          durationMs: 780,
        });
        fx.flyingCards.push({
          card: anim.card ?? null,
          fromX: anchors.discardX,
          fromY: anchors.discardY,
          toX: landedX,
          toY: landedY,
          startMs: now + 110,
          durationMs: 440,
          w: anchors.cardW,
          h: anchors.cardH,
          arcHeight: 48,
        });
        if (sfx && !sfx.calm) {
          scheduleSakuga(100, () => {
            const pt = toPagePt(landedX, landedY);
            sfx.puff(pt.x, pt.y, { size: 10, n: 4, life: 0.42 });
            sfx.ticks(pt.x, pt.y - 12, { dir: -Math.PI / 2, n: 5, r: 18, len: 11, fan: 0.7, life: 0.34 });
            sfx.sfx("zuza", pt.x, pt.y - 34, { size: 70, ...sfx.hollow() });
          });
        }
        triggerLandedSuitFx(anim.card, 500);
        bannersRef.current.push({
          text: "ĐÀO KHO TỪ MỘ BÀI!",
          color: "#fde68a",
          x: landedX,
          y: landedY - 58,
          startMs: now + 100,
          durationMs: 1250,
        });
      }
      }
    }
  }, [mode, lobbySeats, viewerSeatNo, playerView, soundEnabled, busy, isExpanded, onDispatchCommand]);

  useEffect(() => {
    // Pre-warm sprite atlas
    getDmdCardPixelAtlas();

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const drawScene = (now: number) => {
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = canvas.width / dpr;
      const height = canvas.height / dpr;
      const fonts = getCanvasFontFamilies();

      const {
        mode: curMode,
        lobbySeats: curLobby,
        viewerSeatNo: curViewer,
        playerView: pv,
      } = stateRef.current;

      const layoutMode: "desktop" | "landscape" | "portrait" =
        width < 640 && height >= width
          ? "portrait"
          : height <= 500 && width > height
            ? "landscape"
            : "desktop";

      ctx.save();
      ctx.scale(dpr, dpr);

      // Subtle tactile camera screen-shake on Cannon blasts, Kraken slams, Anchor drops & Busts
      const shakeOff = fxRef.current.getShakeOffset(now);
      if (shakeOff.dx !== 0 || shakeOff.dy !== 0) {
        ctx.translate(shakeOff.dx, shakeOff.dy);
      }

      // 1. Pirate Galleon 16-bit Pixel Background
      drawDmdPirateBackground2D(ctx, width, height, now);

      const newHitRegions: HitRegion[] = [];
      const particles = particlesRef.current;

      if (curMode === "lobby" || !pv) {
        // --- LOBBY VIEW (plain at rest; bottom area reserved for HTML Lobby overlay) ---
        const compactLobby = height < 420;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#fde047";
        ctx.font = `900 ${Math.min(28, Math.max(15, Math.round(width * 0.044)))}px ${fonts.pixel}`;
        ctx.fillText(
          "DEAD MAN'S DRAW",
          width * 0.5,
          height * (compactLobby ? 0.08 : 0.14)
        );

        ctx.fillStyle = "#cbd5e1";
        ctx.font = `600 ${compactLobby ? 10.5 : 12}px ${fonts.sans}`;
        ctx.fillText(
          "2-4 Hải Tặc | 60 Lá Kho Báu | Cược May Rủi & Kích Hoạt Chuỗi Kỹ Năng",
          width * 0.5,
          height * (compactLobby ? 0.145 : 0.21),
          width - 24
        );

        const cardW = compactLobby
          ? Math.min(38, Math.max(28, Math.round(height * 0.105)))
          : Math.min(72, Math.max(44, Math.round(width * 0.092)));
        const cardH = Math.round(cardW * 1.42);
        const sampleSuits: DmdCard[] = [
          { id: "p1", suit: "Anchor", value: 6 },
          { id: "p2", suit: "Cannon", value: 5 },
          { id: "p3", suit: "Mermaid", value: 9 },
          { id: "p4", suit: "Kraken", value: 7 },
          { id: "p5", suit: "Chest", value: 6 },
        ];
        sampleSuits.forEach((c, i) => {
          const offset = i - 2;
          ctx.save();
          ctx.translate(
            width * 0.5 + offset * (cardW * 0.62),
            height * (compactLobby ? 0.27 : 0.37) + Math.abs(offset) * (compactLobby ? 4 : 6)
          );
          ctx.rotate(offset * 0.11);
          drawDmdCard2D(ctx, -cardW / 2, -cardH / 2, cardW, cardH, c);
          ctx.restore();
        });
        void curLobby;
      } else {
        // --- ACTIVE MATCH TABLETOP (3-Mode Responsive Layout) ---
        const isMyTurn =
          pv.activeSeatNo === curViewer && pv.step !== "Finished";
        const mySeat =
          pv.seats.find((s) => s.seatNo === curViewer) ?? pv.seats[0];
        const opponents = pv.seats.filter((s) => s.seatNo !== mySeat.seatNo);
        const suitsInPlay = new Set(pv.playArea.map((c) => c.suit));

        const isOppTargetStep =
          isMyTurn &&
          (pv.step === "CannonTargetStep" || pv.step === "SwordTargetStep");
        const isHookStep = isMyTurn && pv.step === "HookPickStep";
        const isMisfireStep = isMyTurn && pv.step === "MisfireDiscardStep";
        const isOwnVaultStep = isHookStep || isMisfireStep;
        const validSwordSet = new Set(
          (pv.validSwordTargets ?? []).map((t) => `${t.seatNo}:${t.suit}`)
        );

        const oppH =
          layoutMode === "portrait"
            ? Math.max(84, Math.min(104, Math.round(height * 0.2)))
            : layoutMode === "landscape"
              ? Math.max(60, Math.min(76, Math.round(height * 0.24)))
              : Math.max(118, Math.min(144, Math.round(height * 0.23)));
        const bottomH =
          layoutMode === "portrait"
            ? Math.max(94, Math.min(116, Math.round(height * 0.22)))
            : layoutMode === "landscape"
              ? Math.max(66, Math.min(82, Math.round(height * 0.26)))
              : Math.max(130, Math.min(156, Math.round(height * 0.25)));
        const oppVisibleTucked = Math.round(oppH * 0.72);
        const botVisibleTucked = Math.round(bottomH * 0.72);

        const ptr = pointerPosRef.current;
        const hoveringOppZone =
          ptr !== null &&
          ptr.y <= (oppSlideRef.current > 0.3 ? oppH + 14 : oppVisibleTucked + 6);
        const hoveringMyZone =
          ptr !== null &&
          ptr.y >= height - (mySlideRef.current > 0.3 ? bottomH + 14 : botVisibleTucked + 6);

        const targetOppSlide =
          isOppTargetStep || pinnedVaultRef.current === "opp" || hoveringOppZone
            ? 1
            : 0;
        const targetMySlide =
          isOwnVaultStep ||
          pinnedVaultRef.current === "my" ||
          hoveringMyZone ||
          now < savedVaultPulseUntilRef.current
            ? 1
            : 0;
        const slideRate = Math.min(1, dt * 11);
        oppSlideRef.current += (targetOppSlide - oppSlideRef.current) * slideRate;
        mySlideRef.current += (targetMySlide - mySlideRef.current) * slideRate;

        const oppSlide = oppSlideRef.current;
        const mySlide = mySlideRef.current;

        const oppGap = 8;
        const oppCount = Math.max(1, opponents.length);
        const oppW = Math.min(
          oppCount === 1 ? 560 : 420,
          Math.floor((width - 20 - oppGap * (oppCount - 1)) / oppCount)
        );
        const oppStartX =
          width * 0.5 - (oppW * oppCount + oppGap * (oppCount - 1)) / 2;
        const oppY = Math.round(
          -oppH * 0.28 * (1 - oppSlide) + 6 * oppSlide
        );

        const botX = 10;
        const botW = width - 20;
        const botY = Math.round(
          (height - botVisibleTucked) * (1 - mySlide) +
            (height - bottomH - 6) * mySlide
        );

        const seatAnchors: Record<number, { x: number; y: number }> = {};
        opponents.forEach((opp, idx) => {
          const ox = oppStartX + idx * (oppW + oppGap);
          seatAnchors[opp.seatNo] = {
            x: ox + oppW * 0.5,
            y: Math.max(24, oppY + oppH * 0.55),
          };
        });
        seatAnchors[mySeat.seatNo] = {
          x: botX + botW * 0.5,
          y: Math.min(height - 30, botY + bottomH * 0.5),
        };

        // 2. CENTER ARENA: Branch explicitly across Portrait / Landscape / Desktop
        const arenaTop = oppVisibleTucked + 8;
        const arenaBottom = height - botVisibleTucked - 8;
        const arenaH = Math.max(105, arenaBottom - arenaTop);

        let pileW: number;
        let pileH: number;
        let deckX: number;
        let deckY: number;
        let discardX: number;
        let discardY: number;
        let playLeft: number;
        let playRight: number;
        let playAvailW: number;
        let playMidX: number;
        let fixedCardW: number;
        let fixedCardH: number;
        let fixedStepX: number;
        let playCardY: number;
        let statusCenterX: number;
        let statusY: number;
        let statusMaxW: number;

        if (layoutMode === "portrait") {
          const upperStripH = Math.max(68, Math.min(92, Math.round(arenaH * 0.36)));
          pileH = Math.max(58, upperStripH - 8);
          pileW = Math.max(41, Math.round(pileH / 1.42));
          deckX = 12;
          deckY = arenaTop + 4;
          discardX = width - pileW - 12;
          discardY = deckY;

          statusCenterX = width * 0.5;
          statusY = deckY + pileH * 0.48;
          statusMaxW = Math.max(120, discardX - (deckX + pileW) - 18);

          playLeft = 12;
          playRight = width - 12;
          playAvailW = Math.max(200, playRight - playLeft);
          playMidX = width * 0.5;

          const lowerTop = deckY + pileH + 14;
          const lowerH = Math.max(76, arenaBottom - lowerTop - 4);
          fixedCardH = Math.min(136, Math.max(72, Math.round(lowerH * 0.88)));
          fixedCardW = Math.max(50, Math.round(fixedCardH / 1.42));
          fixedStepX = Math.min(
            fixedCardW + 6,
            Math.max(26, Math.floor((playAvailW - fixedCardW) / 9))
          );
          playCardY = lowerTop + Math.max(2, (lowerH - fixedCardH) / 2);
        } else {
          const arenaMidY = arenaTop + arenaH * 0.5;
          const stageW = layoutMode === "desktop" ? Math.min(width, 1140) : width;
          const stageLeft = (width - stageW) / 2;
          pileW =
            layoutMode === "landscape"
              ? Math.max(46, Math.min(64, Math.round(arenaH * 0.38)))
              : Math.max(60, Math.min(88, Math.round(stageW * 0.088)));
          pileH = Math.round(pileW * 1.42);
          deckX =
            stageLeft +
            Math.max(
              12,
              Math.round(stageW * (layoutMode === "landscape" ? 0.03 : 0.065))
            );
          deckY = Math.round(arenaMidY - pileH / 2);
          discardX =
            stageLeft +
            Math.min(
              stageW - pileW - 12,
              Math.round(
                stageW * (layoutMode === "landscape" ? 0.97 : 0.935) - pileW
              )
            );
          discardY = deckY;

          playLeft = deckX + pileW + (layoutMode === "landscape" ? 16 : 24);
          playRight = discardX - (layoutMode === "landscape" ? 14 : 20);
          playAvailW = Math.max(140, playRight - playLeft);
          playMidX = (playLeft + playRight) / 2;

          fixedCardH = Math.min(
            Math.round(arenaH * (layoutMode === "landscape" ? 0.68 : 0.72)),
            layoutMode === "desktop"
              ? 160
              : Math.round(Math.min(82, Math.max(52, stageW * 0.088)) * 1.42)
          );
          fixedCardW = Math.max(42, Math.round(fixedCardH / 1.42));
          fixedStepX = Math.min(
            fixedCardW + 8,
            Math.max(22, Math.floor((playAvailW - fixedCardW) / 9))
          );
          playCardY =
            arenaMidY -
            fixedCardH / 2 +
            (layoutMode === "desktop" ? 2 : 6);
          statusCenterX = playMidX;
          statusY = arenaTop + 12;
          statusMaxW = playAvailW + 40;
        }
        void playMidX;

        const nextSlotIdx = Math.min(9, Math.max(0, pv.playArea.length - 1));
        const activeSlotCenterX =
          playLeft + nextSlotIdx * fixedStepX + fixedCardW / 2;

        layoutAnchorsRef.current = {
          deckX: deckX + pileW / 2,
          deckY: deckY + pileH / 2,
          discardX: discardX + pileW / 2,
          discardY: discardY + pileH / 2,
          playLeft,
          stepX: fixedStepX,
          playLeftX: playLeft + fixedCardW / 2,
          playCenterX: activeSlotCenterX,
          playCenterY: playCardY + fixedCardH / 2,
          cardW: fixedCardW,
          cardH: fixedCardH,
          seatPos: seatAnchors,
        };

        // --- LEFT: DRAW PILE ---
        const canDrawNow =
          isMyTurn &&
          pv.step === "DrawOrBankStep" &&
          pv.drawPileCount > 0;
        const deckRegionId = "dmd-draw-pile";
        const deckHovered = hoveredIdRef.current === deckRegionId;

        if (canDrawNow) {
          newHitRegions.push({
            id: deckRegionId,
            shape: "rect",
            x: deckX - 6,
            y: deckY - 6,
            width: pileW + 12,
            height: pileH + 12,
            cursor: "pointer",
            data: { type: "draw" },
          });
        }

        // Plain crisp frame at rest — steady rose ring only when Kraken forces mandatory draws
        if (pv.forcedDrawsRemaining > 0 && pv.drawPileCount > 0) {
          ctx.save();
          drawRoundedRect(ctx, deckX - 6, deckY - 6, pileW + 10, pileH + 10, 10);
          ctx.strokeStyle = "#f43f5e";
          ctx.lineWidth = 2.4;
          ctx.stroke();
          ctx.restore();
        }

        const deckLayers = Math.min(3, Math.ceil(pv.drawPileCount / 16));
        for (let l = deckLayers; l >= 1; l--) {
          drawDmdCard2D(
            ctx,
            deckX - l * 2,
            deckY - l * 2,
            pileW,
            pileH,
            null,
            {
              highlighted: l === 1 && canDrawNow && deckHovered,
            }
          );
        }

        if (pv.drawPileCount > 0) {
          const topX = deckX - 2;
          const topY = deckY - 2;
          const medCx = topX + pileW * 0.5;
          const medCy = topY + pileH * 0.495;
          const medR = Math.max(11, Math.round(pileW * 0.22));

          ctx.save();
          ctx.fillStyle = "rgba(18, 13, 8, 0.94)";
          ctx.beginPath();
          ctx.arc(medCx, medCy, medR, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle =
            canDrawNow && deckHovered
              ? "#fde047"
              : canDrawNow
                ? "#f59e0b"
                : "#c89b44";
          ctx.lineWidth = Math.max(1.4, pileW * 0.024);
          ctx.stroke();

          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.font = `900 ${Math.max(12, Math.round(medR * 1.16))}px ${fonts.mono}`;
          ctx.fillStyle = "rgba(0, 0, 0, 0.85)";
          ctx.fillText(String(pv.drawPileCount), medCx + 1, medCy + 1.5);
          ctx.fillStyle = canDrawNow ? "#fef08a" : "#e5c878";
          ctx.fillText(String(pv.drawPileCount), medCx, medCy + 0.5);
          ctx.restore();
        } else {
          drawRoundedRect(ctx, deckX, deckY, pileW, pileH, 8);
          ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
          ctx.setLineDash([4, 4]);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#64748b";
          ctx.font = `800 14px ${fonts.mono}`;
          ctx.fillText("0", deckX + pileW / 2, deckY + pileH / 2);
        }

        // Private ORACLE PEEK indicator badge cleanly positioned under Draw Pile (full cards render in HTML tray)
        const peekList =
          pv.oraclePeekedCards && pv.oraclePeekedCards.length > 0
            ? pv.oraclePeekedCards
            : pv.oraclePeekedCard
              ? [pv.oraclePeekedCard]
              : [];
        if (peekList.length > 0) {
          drawRoundedRect(
            ctx,
            deckX - 4,
            deckY + pileH + 4,
            pileW + 8,
            18,
            9
          );
          ctx.fillStyle = "rgba(59, 7, 100, 0.94)";
          ctx.fill();
          ctx.strokeStyle = "#c084fc";
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#e9d5ff";
          ctx.font = `800 9.5px ${fonts.sans}`;
          ctx.fillText(
            `Soi: ${peekList.length} lá`,
            deckX + pileW / 2,
            deckY + pileH + 13
          );
        }

        // --- RIGHT: DISCARD PILE ---
        if (pv.discardPileCount > 0) {
          drawDmdCard2D(
            ctx,
            discardX,
            discardY,
            pileW,
            pileH,
            pv.discardTopCard,
            { dimmed: pv.step !== "MapPickStep" }
          );
        } else {
          drawRoundedRect(ctx, discardX, discardY, pileW, pileH, 8);
          ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
          ctx.setLineDash([4, 4]);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        drawRoundedRect(
          ctx,
          discardX - 4,
          discardY + pileH + 4,
          pileW + 8,
          18,
          9
        );
        ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
        ctx.fill();
        ctx.strokeStyle = "#64748b";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#cbd5e1";
        ctx.font = `700 9.5px ${fonts.sans}`;
        ctx.fillText(
          `Mộ bài: ${pv.discardPileCount}`,
          discardX + pileW / 2,
          discardY + pileH + 13
        );

        // --- CENTER: ACTIVE PLAY AREA ---
        const statusText =
          pv.step === "Finished"
            ? pv.winReasonVi ?? "Trận đấu kết thúc!"
            : pv.step === "TraitSelectStep"
              ? "ĐÁ SỨC MẠNH: Chọn 1 trong 3 viên đá để nhận kỹ năng suốt ván!"
              : pv.step === "CannonTargetStep"
                ? isMyTurn
                  ? "ĐẠI BÁC: Chạm 1 chồng kho báu ĐỐI THỦ phía trên để bắn hủy!"
                  : "Đối thủ đang ngắm bắn Đại Bác..."
                : pv.step === "MisfireDiscardStep"
                  ? isMyTurn
                    ? "PHÁO PHẢN CHỦ: Chạm 1 chồng kho báu CỦA BẠN phía dưới để tự hủy!"
                    : "Đối thủ đang chịu Pháo Phản Chủ..."
                  : pv.step === "SwordTargetStep"
                    ? isMyTurn
                      ? "KIẾM HẢI TẶC: Chạm 1 chồng kho báu ĐỐI THỦ phía trên để cướp!"
                      : "Đối thủ đang chọn mục tiêu cướp kho báu..."
                    : pv.step === "HookPickStep"
                      ? isMyTurn
                        ? pv.hookPicksRemaining > 1
                          ? `MÓC THUYỀN TRƯỞNG: Chạm kho CỦA BẠN để kéo tiếp (còn ${pv.hookPicksRemaining} lá)!`
                          : "MÓC SẮT: Chạm 1 chồng kho báu CỦA BẠN phía dưới để kéo ra bàn!"
                        : "Đối thủ đang kéo bài từ kho báu..."
                      : pv.step === "MapPickStep"
                        ? isMyTurn
                          ? "BẢN ĐỒ: Chọn 1 lá từ Mộ bài để đánh ngay lên bàn!"
                          : "Đối thủ đang chọn kho báu từ Mộ bài..."
                        : pv.forcedDrawsRemaining > 0
                          ? `LỜI NGUYỀN KRAKEN: Bắt buộc rút thêm ${pv.forcedDrawsRemaining} lá!`
                          : pv.hasKeyAndChestInPlay
                            ? "COMBO CHÌA KHÓA + RƯƠNG! Thu kho để rút thêm bài thưởng!"
                            : isMyTurn
                              ? pv.playArea.length === 0
                                ? "Lượt của bạn! Chạm Bộ bài rút hoặc bấm Space để lật lá đầu"
                                : "Rút tiếp để ăn lớn, hoặc bấm THU KHO BÁU (B) giữ an toàn!"
                              : `Đang chờ ${pv.seats.find((s) => s.seatNo === pv.activeSeatNo)?.displayName ?? ""}...`;

        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle =
          pv.forcedDrawsRemaining > 0
            ? "#fda4af"
            : pv.hasKeyAndChestInPlay
              ? "#fde047"
              : "#e2e8f0";
        ctx.font = `800 ${
          layoutMode === "portrait"
            ? 11
            : Math.min(12.5, Math.max(10, Math.round(width * 0.015)))
        }px ${fonts.sans}`;
        ctx.fillText(statusText, statusCenterX, statusY, statusMaxW);

        if (pv.playArea.length === 0) {
          drawRoundedRect(
            ctx,
            playLeft,
            playCardY,
            fixedCardW,
            fixedCardH,
            10
          );
          ctx.strokeStyle = "rgba(251, 191, 36, 0.28)";
          ctx.lineWidth = 1.6;
          ctx.setLineDash([6, 5]);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = "rgba(251, 191, 36, 0.55)";
          ctx.font = `700 10.5px ${fonts.sans}`;
          ctx.fillText(
            "Khu Vực",
            playLeft + fixedCardW / 2,
            playCardY + fixedCardH / 2 - 8
          );
          ctx.fillText(
            "Lật Bài",
            playLeft + fixedCardW / 2,
            playCardY + fixedCardH / 2 + 8
          );
        } else {
          const protectedSet = new Set(pv.protectedPlayIndices ?? []);
          if (protectedSet.size > 0) {
            const chainIndices = [...protectedSet];
            const anchorIdx = pv.playArea.findIndex((c) => c.suit === "Anchor");
            if (anchorIdx >= 0 && !protectedSet.has(anchorIdx)) {
              chainIndices.push(anchorIdx);
            }
            chainIndices.sort((a, b) => a - b);
            const firstIdx = chainIndices[0];
            const lastIdx = chainIndices[chainIndices.length - 1];
            const chainLeft = playLeft + firstIdx * fixedStepX + fixedCardW * 0.5;
            const chainRight =
              playLeft + lastIdx * fixedStepX + fixedCardW * 0.5;
            const chainY = playCardY + fixedCardH + 6;
            ctx.save();
            ctx.strokeStyle = "rgba(56, 189, 248, 0.65)";
            ctx.lineWidth = 2.5;
            ctx.setLineDash([7, 4]);
            ctx.beginPath();
            ctx.moveTo(chainLeft, chainY);
            ctx.lineTo(chainRight, chainY);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
          }

          const inFlight = inFlightCardRef.current;
          pv.playArea.forEach((card, idx) => {
            if (inFlight && inFlight.cardId === card.id && now < inFlight.untilMs) {
              return;
            }
            const cxCard = playLeft + idx * fixedStepX;
            const isProtected = protectedSet.has(idx);
            drawDmdCard2D(ctx, cxCard, playCardY, fixedCardW, fixedCardH, card, {
              protectedByAnchor: isProtected,
              highlighted:
                pv.hasKeyAndChestInPlay &&
                (card.suit === "Key" || card.suit === "Chest"),
            });
          });
        }

        // 3. TOP & BOTTOM SLIDE-OUT VAULT TRAYS
        if (isOppTargetStep || isOwnVaultStep) {
          ctx.save();
          ctx.fillStyle = "rgba(2, 6, 23, 0.42)";
          ctx.fillRect(0, 0, width, height);
          ctx.restore();
        }

        // --- 3A. TOP OPPONENT VAULT TRAYS ---
        opponents.forEach((opp, idx) => {
          const ox = oppStartX + idx * (oppW + oppGap);
          const oy = oppY;
          const isActive =
            opp.seatNo === pv.activeSeatNo && pv.step !== "Finished";
          const isWinner = pv.winnerSeatNos.includes(opp.seatNo);
          const isCannon = pv.step === "CannonTargetStep";
          const isSword = pv.step === "SwordTargetStep";

          // Allow mobile users to tap the opponent lip to expand/collapse their banked cards!
          if (!isOppTargetStep) {
            newHitRegions.push({
              id: `opp-lip-${opp.seatNo}`,
              shape: "rect",
              x: ox,
              y: oy + oppH - 26,
              width: oppW,
              height: 28,
              cursor: "pointer",
              data: { type: "toggle-vault", target: "opp" },
            });
          }

          drawRoundedRect(ctx, ox, oy, oppW, oppH, 14);
          ctx.fillStyle = isWinner
            ? "rgba(120, 53, 15, 0.85)"
            : isOppTargetStep
              ? "rgba(22, 18, 16, 0.96)"
              : isActive
                ? "rgba(26, 36, 54, 0.94)"
                : "rgba(15, 23, 42, 0.9)";
          ctx.fill();
          ctx.strokeStyle = isWinner
            ? "#facc15"
            : isOppTargetStep
              ? isCannon
                ? "#f97316"
                : "#38bdf8"
              : isActive
                ? "#fbbf24"
                : "rgba(148, 163, 184, 0.32)";
          ctx.lineWidth = isActive || isWinner || isOppTargetStep ? 2.4 : 1.3;
          ctx.stroke();

          const ownedSuits = DMD_SUITS.filter((s) => opp.bank[s].length > 0);
          if (ownedSuits.length === 0) {
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillStyle = "#64748b";
            ctx.font = `600 10.5px ${fonts.sans}`;
            ctx.fillText(
              "Kho báu đang trống",
              ox + oppW * 0.5,
              oy + oppH * 0.45
            );
          } else {
            const n = ownedSuits.length;
            const availW = Math.max(60, oppW - 20);
            const gap = 5;
            const maxCardH = Math.max(38, oppH - 32);
            const cardW = Math.min(60, Math.round(maxCardH / 1.42), availW);
            const cardH = Math.min(maxCardH, Math.round(cardW * 1.42));
            const stepX =
              n > 1
                ? Math.min(cardW + gap, Math.max(14, (availW - cardW) / (n - 1)))
                : 0;
            const stripW = cardW + stepX * (n - 1);
            const sx0 = ox + (oppW - stripW) / 2;
            const sy0 = oy + 6;

            let hoveredIdx = -1;
            ownedSuits.forEach((suit, sIdx) => {
              const cxCard = sx0 + sIdx * stepX;
              const regionId = `opp-bank-${opp.seatNo}-${suit}`;
              const isValidTarget =
                isOppTargetStep &&
                (isCannon || validSwordSet.has(`${opp.seatNo}:${suit}`));
              if (hoveredIdRef.current === regionId) hoveredIdx = sIdx;
              const hitW =
                sIdx === n - 1 ? cardW : Math.min(cardW, Math.max(14, stepX));
              newHitRegions.push({
                id: regionId,
                shape: "rect",
                x: cxCard,
                y: sy0,
                width: hitW,
                height: cardH,
                cursor: isValidTarget ? "pointer" : "default",
                data: isValidTarget
                  ? {
                      type: isCannon ? "cannon-target" : "sword-target",
                      targetSeatNo: opp.seatNo,
                      suit,
                    }
                  : undefined,
              });
            });

            const drawOrder = ownedSuits
              .map((_, i) => i)
              .filter((i) => i !== hoveredIdx);
            if (hoveredIdx >= 0) drawOrder.push(hoveredIdx);

            for (const sIdx of drawOrder) {
              const suit = ownedSuits[sIdx];
              const stack = opp.bank[suit];
              const topCard = stack[stack.length - 1];
              const cxCard = sx0 + sIdx * stepX;
              const hovered = sIdx === hoveredIdx;
              const isValidTarget =
                isOppTargetStep &&
                (isCannon || validSwordSet.has(`${opp.seatNo}:${suit}`));
              const willBust = isValidTarget && isSword && suitsInPlay.has(suit);

              drawDmdCard2D(
                ctx,
                cxCard,
                sy0 + (hovered && isValidTarget ? 6 : hovered ? 3 : 0),
                cardW,
                cardH,
                topCard,
                {
                  highlighted: isValidTarget || (!isOppTargetStep && hovered),
                  dimmed: isOppTargetStep && !isValidTarget,
                  bustRisk: willBust,
                  stackCount: stack.length,
                  badgeText:
                    isValidTarget && hovered
                      ? isCannon
                        ? "BẮN"
                        : willBust
                          ? "TRÙNG!"
                          : "CƯỚP"
                      : undefined,
                }
              );
            }
          }

          const lipY = oy + oppH - 14;
          const hasTrait = Boolean(opp.trait);
          if (opp.trait) {
            drawDmdTraitGem2D(ctx, opp.trait, ox + 17, lipY, 13);
          }
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillStyle = isActive ? "#fde047" : "#f1f5f9";
          ctx.font = `800 ${layoutMode === "landscape" ? 10.5 : 11.5}px ${fonts.sans}`;
          const oppNameStr =
            opp.trait && oppW >= 250
              ? `${isActive ? "> " : ""}${opp.displayName} · ${DMD_TRAIT_META[opp.trait].shortVi}`
              : `${isActive ? "> " : ""}${opp.displayName}`;
          ctx.fillText(
            oppNameStr,
            ox + (hasTrait ? 28 : 12),
            lipY,
            oppW - (hasTrait ? 124 : 110)
          );

          ctx.textAlign = "right";
          ctx.fillStyle = "#fde68a";
          ctx.font = `900 ${layoutMode === "landscape" ? 11 : 12}px ${fonts.mono}`;
          ctx.fillText(
            `${opp.score}đ (${opp.totalBankedCards} lá)`,
            ox + oppW - 12,
            lipY
          );
        });

        // --- 3B. BOTTOM VIEWER VAULT TRAY ---
        const myActive =
          mySeat.seatNo === pv.activeSeatNo && pv.step !== "Finished";
        const myWinner = pv.winnerSeatNos.includes(mySeat.seatNo);

        if (!isOwnVaultStep) {
          newHitRegions.push({
            id: "my-vault-lip",
            shape: "rect",
            x: botX,
            y: botY,
            width: botW,
            height: 28,
            cursor: "pointer",
            data: { type: "toggle-vault", target: "my" },
          });
        }

        drawRoundedRect(ctx, botX, botY, botW, bottomH, 14);
        ctx.fillStyle = myWinner
          ? "rgba(120, 53, 15, 0.85)"
          : isMisfireStep
            ? "rgba(44, 18, 14, 0.96)"
            : isHookStep
              ? "rgba(18, 28, 44, 0.96)"
              : myActive
                ? "rgba(22, 33, 52, 0.94)"
                : "rgba(15, 23, 42, 0.9)";
        ctx.fill();
        ctx.strokeStyle = myWinner
          ? "#facc15"
          : isMisfireStep
            ? "#f97316"
            : isHookStep
              ? "#38bdf8"
              : myActive
                ? "#fbbf24"
                : "rgba(148, 163, 184, 0.32)";
        ctx.lineWidth = myActive || myWinner || isOwnVaultStep ? 2.4 : 1.4;
        ctx.stroke();

        const myHasTrait = Boolean(mySeat.trait);
        if (mySeat.trait) {
          drawDmdTraitGem2D(ctx, mySeat.trait, botX + 18, botY + 15, 14);
        }
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillStyle = isMisfireStep
          ? "#fdba74"
          : myActive
            ? "#fde047"
            : "#f8fafc";
        ctx.font = `800 ${layoutMode === "landscape" ? 11 : 12}px ${fonts.sans}`;
        const myLipLabel = isMisfireStep
          ? "PHÁO PHẢN CHỦ — CHẠM 1 LÁ CỦA BẠN ĐỂ TỰ HỦY"
          : isHookStep
            ? pv.hookPicksRemaining > 1
              ? `MÓC THUYỀN TRƯỞNG — KÉO TIẾP (CÒN ${pv.hookPicksRemaining} LÁ)`
              : "MÓC SẮT — CHỌN 1 LÁ TRONG KHO BÁU CỦA BẠN"
            : mySeat.trait && botW >= 440
              ? `KHO CỦA BẠN (${DMD_TRAIT_META[mySeat.trait].shortVi}) — ${mySeat.displayName}`
              : `KHO BÁU CỦA BẠN — ${mySeat.displayName}`;
        ctx.fillText(
          myLipLabel,
          botX + (myHasTrait ? 30 : 12),
          botY + 15,
          botW - (myHasTrait ? 156 : 130)
        );

        ctx.textAlign = "right";
        ctx.fillStyle = "#fde68a";
        ctx.font = `900 ${layoutMode === "landscape" ? 11.5 : 13}px ${fonts.mono}`;
        ctx.fillText(
          `${mySeat.score} điểm (${mySeat.totalBankedCards} lá)`,
          botX + botW - 12,
          botY + 15
        );

        const myOwned = DMD_SUITS.filter((s) => mySeat.bank[s].length > 0);
        if (myOwned.length === 0) {
          ctx.textAlign = "center";
          ctx.fillStyle = "#64748b";
          ctx.font = `600 11px ${fonts.sans}`;
          ctx.fillText(
            "Chưa có kho báu — Rút bài và THU KHO để ghi điểm (tính lá cao nhất mỗi nhóm)",
            botX + botW * 0.5,
            botY + bottomH * 0.54,
            botW - 24
          );
        } else {
          const n = myOwned.length;
          const availW = Math.max(80, botW - 24);
          const gap = 8;
          const maxCardH = Math.max(42, bottomH - 34);
          const cardW = Math.min(72, Math.round(maxCardH / 1.42), availW);
          const cardH = Math.min(maxCardH, Math.round(cardW * 1.42));
          const stepX =
            n > 1
              ? Math.min(cardW + gap, Math.max(18, (availW - cardW) / (n - 1)))
              : 0;
          const stripW = cardW + stepX * (n - 1);
          const sx0 = botX + (botW - stripW) / 2;
          const sy0 = botY + 28;

          let hoveredIdx = -1;
          myOwned.forEach((suit, idx) => {
            const cxCard = sx0 + idx * stepX;
            const regionId = `my-bank-${suit}`;
            if (hoveredIdRef.current === regionId) hoveredIdx = idx;
            const hitW =
              idx === n - 1 ? cardW : Math.min(cardW, Math.max(18, stepX));
            newHitRegions.push({
              id: regionId,
              shape: "rect",
              x: cxCard,
              y: sy0,
              width: hitW,
              height: cardH,
              cursor: isOwnVaultStep ? "pointer" : "default",
              data: isMisfireStep
                ? { type: "misfire-discard", suit }
                : isHookStep
                  ? { type: "hook-pick", suit }
                  : undefined,
            });
          });

          const drawOrder = myOwned
            .map((_, i) => i)
            .filter((i) => i !== hoveredIdx);
          if (hoveredIdx >= 0) drawOrder.push(hoveredIdx);

          for (const idx of drawOrder) {
            const suit = myOwned[idx];
            const stack = mySeat.bank[suit];
            const topCard = stack[stack.length - 1];
            const cxCard = sx0 + idx * stepX;
            const hov = idx === hoveredIdx;
            const willBust = isHookStep && suitsInPlay.has(suit);

            drawDmdCard2D(
              ctx,
              cxCard,
              sy0 - (hov ? (isOwnVaultStep ? 6 : 4) : 0),
              cardW,
              cardH,
              topCard,
              {
                highlighted: isOwnVaultStep || hov,
                bustRisk: isMisfireStep || willBust,
                stackCount: stack.length,
                badgeText:
                  isMisfireStep && hov
                    ? "TỰ HỦY"
                    : isHookStep && hov
                      ? willBust
                        ? "TRÙNG!"
                        : "KÉO LÊN"
                      : undefined,
              }
            );
          }
        }

        // 4. INTERACTIVE 2D MAP MODAL OVERLAY (<= 3 cards; Navigator > 3 uses scrollable HTML overlay)
        if (
          isMyTurn &&
          pv.step === "MapPickStep" &&
          pv.mapChoices.length > 0 &&
          pv.mapChoices.length <= 3
        ) {
          ctx.save();
          ctx.fillStyle = "rgba(2, 6, 23, 0.82)";
          ctx.fillRect(0, 0, width, height);

          const modalW = Math.min(width - 20, 440);
          const modalH = Math.min(height - 20, 270);
          const mx = (width - modalW) / 2;
          const my = (height - modalH) / 2;

          drawRoundedRect(ctx, mx, my, modalW, modalH, 18);
          ctx.fillStyle = "#17120e";
          ctx.fill();
          ctx.strokeStyle = "#eab308";
          ctx.lineWidth = 2.5;
          ctx.stroke();

          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#fde047";
          ctx.font = `900 ${height < 400 ? 12.5 : 14}px ${fonts.sans}`;
          ctx.fillText(
            "BẢN ĐỒ KHO BÁU — CHỌN 1 LÁ TỪ MỘ BÀI",
            width * 0.5,
            my + 24,
            modalW - 24
          );
          ctx.fillStyle = "#cbd5e1";
          ctx.font = `600 10.5px ${fonts.sans}`;
          ctx.fillText(
            "Lá được chọn sẽ đánh ngay lên Bàn chơi và kích hoạt kỹ năng!",
            width * 0.5,
            my + 42,
            modalW - 24
          );

          const n = pv.mapChoices.length;
          const maxCh = Math.max(70, modalH - 94);
          const cW = Math.min(92, Math.floor(maxCh / 1.42), Math.floor((modalW - 44 - (n - 1) * 14) / n));
          const cH = Math.round(cW * 1.42);
          const gap = 14;
          const sx = width * 0.5 - (n * cW + (n - 1) * gap) / 2;
          const cy = my + 60;

          pv.mapChoices.forEach((card, i) => {
            const cxCard = sx + i * (cW + gap);
            const rId = `map-choice-${card.id}`;
            const hov = hoveredIdRef.current === rId;
            const willBust = suitsInPlay.has(card.suit);

            newHitRegions.push({
              id: rId,
              shape: "rect",
              x: cxCard,
              y: cy,
              width: cW,
              height: cH + 24,
              cursor: "pointer",
              data: { type: "map-pick", cardId: card.id },
            });

            drawDmdCard2D(
              ctx,
              cxCard,
              cy - (hov ? 6 : 0),
              cW,
              cH,
              card,
              {
                highlighted: true,
                bustRisk: willBust,
                badgeText: willBust ? "TRÙNG!" : "CHỌN LÁ NÀY",
              }
            );
          });

          ctx.restore();
        }
      }

      // 5. Render Sakuga Suit FX, 3D Flipping Cards, Physics Particles & Floating Banners
      particles.update(dt);
      particles.draw(ctx);
      fxRef.current.updateAndDraw(ctx, dt, now, width, height);

      bannersRef.current = bannersRef.current.filter((bn) => {
        const p = (now - bn.startMs) / bn.durationMs;
        if (p < 0) return true;
        if (p >= 1) return false;
        const scaleExit = p > 0.72 ? Math.max(0.4, (1 - p) / 0.28) : 1;
        const rise = p * 26;
        ctx.save();
        ctx.translate(bn.x, bn.y - rise);
        ctx.scale(scaleExit, scaleExit);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = `900 14.5px ${fonts.sans}`;
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = "#1a110b";
        ctx.strokeText(bn.text, 0, 0);
        ctx.fillStyle = bn.color;
        ctx.fillText(bn.text, 0, 0);
        ctx.restore();
        return true;
      });

      hitRegionsRef.current = newHitRegions;
      ctx.restore();
    };

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextW = Math.max(220, Math.floor(rect.width * dpr));
      const nextH = Math.max(180, Math.floor(rect.height * dpr));
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
        drawScene(performance.now());
      }
    };

    resize();
    const observer = new ResizeObserver(resize);
    if (canvas.parentElement) observer.observe(canvas.parentElement);

    const loop = (now: number) => {
      drawScene(now);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, []);

  const getPointerCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = e.currentTarget;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const scaleX = rect.width > 0 ? canvas.width / dpr / rect.width : 1;
    const scaleY = rect.height > 0 ? canvas.height / dpr / rect.height : 1;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getPointerCoords(e);
    pointerPosRef.current = pt;
    const hit = findHitRegionAtPoint(hitRegionsRef.current, pt.x, pt.y);
    hoveredIdRef.current = hit?.id ?? null;
    e.currentTarget.style.cursor = hit?.cursor ?? "default";
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getPointerCoords(e);
    pointerPosRef.current = pt;
    const hit = findHitRegionAtPoint(hitRegionsRef.current, pt.x, pt.y);
    if (!hit?.data) {
      pinnedVaultRef.current = null;
      return;
    }

    const data = hit.data as Record<string, any>;
    if (data.type === "toggle-vault") {
      pinnedVaultRef.current =
        pinnedVaultRef.current === data.target ? null : (data.target as "opp" | "my");
      return;
    }

    if (stateRef.current.busy) return;
    const dispatch = stateRef.current.onDispatchCommand;

    if (data.type === "draw") {
      dispatch({ type: "DRAW" });
    } else if (data.type === "bank") {
      dispatch({ type: "BANK" });
    } else if (data.type === "cannon-target") {
      dispatch({
        type: "CANNON_TARGET",
        targetSeatNo: data.targetSeatNo,
        suit: data.suit as DmdSuit,
      });
    } else if (data.type === "misfire-discard") {
      dispatch({
        type: "MISFIRE_DISCARD",
        suit: data.suit as DmdSuit,
      });
    } else if (data.type === "sword-target") {
      dispatch({
        type: "SWORD_TARGET",
        targetSeatNo: data.targetSeatNo,
        suit: data.suit as DmdSuit,
      });
    } else if (data.type === "hook-pick") {
      dispatch({
        type: "HOOK_PICK",
        suit: data.suit as DmdSuit,
      });
    } else if (data.type === "map-pick") {
      dispatch({
        type: "MAP_PICK",
        cardId: data.cardId,
      });
    }
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      onPointerLeave={() => {
        hoveredIdRef.current = null;
        pointerPosRef.current = null;
      }}
      className="w-full h-full block select-none touch-none"
    />
  );
}
