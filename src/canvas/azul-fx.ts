import { drawRoundedRect, getCanvasFontFamilies, lerp } from "@/canvas/engine";
import { AZUL_COLOR_HEX, drawAzulTile2D } from "@/canvas/azul-art";
import {
  AZUL_FLOOR_PENALTIES,
  type AzulAnimRecord,
  type AzulColor,
  type AzulFloorItem,
  type AzulPlayerView,
} from "@/cartridges/azul";

export type AzulSfxKind =
  | "select"
  | "draft"
  | "wall"
  | "floor"
  | "round"
  | "win";

let sharedAudioCtx: AudioContext | null = null;

function getAudioCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (sharedAudioCtx.state === "suspended") {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function playAzulSfx(kind: AzulSfxKind, enabled: boolean, points = 1) {
  if (!enabled) return;
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    const t0 = ctx.currentTime;
    const tone = (
      type: OscillatorType,
      f0: number,
      f1: number,
      offset: number,
      dur: number,
      vol: number
    ) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f0, t0 + offset);
      if (f1 !== f0) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(40, f1),
          t0 + offset + dur
        );
      }
      g.gain.setValueAtTime(0.0001, t0 + offset);
      g.gain.linearRampToValueAtTime(vol, t0 + offset + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + offset + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t0 + offset);
      osc.stop(t0 + offset + dur + 0.02);
    };

    switch (kind) {
      case "select":
        tone("sine", 920, 1180, 0, 0.075, 0.055);
        break;
      case "draft":
        tone("triangle", 660, 880, 0, 0.11, 0.075);
        tone("sine", 990, 1220, 0.08, 0.12, 0.065);
        break;
      case "wall": {
        const pitchBoost = Math.min(6, Math.max(0, points - 1)) * 65;
        tone("triangle", 520 + pitchBoost, 780 + pitchBoost, 0, 0.18, 0.085);
        tone("sine", 1040 + pitchBoost, 1320 + pitchBoost, 0.07, 0.24, 0.06);
        break;
      }
      case "floor":
        tone("sawtooth", 210, 115, 0, 0.18, 0.065);
        tone("triangle", 160, 95, 0.09, 0.18, 0.06);
        break;
      case "round":
        tone("triangle", 392, 392, 0, 0.16, 0.065);
        tone("triangle", 493.88, 493.88, 0.11, 0.16, 0.065);
        tone("triangle", 587.33, 587.33, 0.22, 0.28, 0.075);
        break;
      case "win":
        tone("triangle", 523.25, 523.25, 0, 0.16, 0.09);
        tone("triangle", 659.25, 659.25, 0.14, 0.16, 0.09);
        tone("triangle", 783.99, 783.99, 0.28, 0.18, 0.09);
        tone("triangle", 1046.5, 1046.5, 0.44, 0.48, 0.11);
        break;
    }
  } catch {
    // ignore WebAudio restrictions
  }
}

export interface AzulFxAnchors {
  factoryCenters: Array<{ x: number; y: number }>;
  centerPool: { x: number; y: number };
  bagCenter: { x: number; y: number };
  seatCenter: (seatNo: number) => { x: number; y: number };
  seatPatternLine: (seatNo: number, lineIdx: number) => { x: number; y: number };
  seatWallCell: (
    seatNo: number,
    row: number,
    col: number
  ) => { x: number; y: number };
  seatFloorCenter: (seatNo: number) => { x: number; y: number };
  tileSize: number;
}

interface FlyingAzulTile {
  item: AzulFloorItem;
  fromX: number;
  fromY: number;
  ctrlX: number;
  ctrlY: number;
  toX: number;
  toY: number;
  size: number;
  startMs: number;
  durationMs: number;
  startRot: number;
  endRot: number;
}

interface FloatingScorePop {
  text: string;
  color: string;
  x: number;
  y: number;
  startMs: number;
  durationMs: number;
}

interface ShimmerRing {
  x: number;
  y: number;
  r0: number;
  r1: number;
  color: string;
  startMs: number;
  durationMs: number;
}

interface ActiveBannerState {
  text: string;
  accent: string;
  untilMs: number;
}

interface PendingVisualCommit {
  commitAtMs: number;
  apply: (v: AzulPlayerView) => void;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function clonePlayerView(view: AzulPlayerView): AzulPlayerView {
  return {
    ...view,
    seats: view.seats.map((s) => ({
      ...s,
      patternLines: s.patternLines.map((pl) => ({ ...pl })),
      wall: s.wall.map((row) => [...row]),
      floorLine: [...s.floorLine],
      endGameBonus: s.endGameBonus ? { ...s.endGameBonus } : null,
    })),
    factories: view.factories.map((f) => [...f]),
    centerTiles: [...view.centerTiles],
    pendingWallChoice: view.pendingWallChoice
      ? {
          ...view.pendingWallChoice,
          validCols: [...view.pendingWallChoice.validCols],
        }
      : null,
    winnerSeatNos: [...view.winnerSeatNos],
    recentAnims: [...view.recentAnims],
  };
}

function pushFloorVisual(
  view: AzulPlayerView,
  seatNo: number,
  items: AzulFloorItem[]
) {
  const seat = view.seats.find((s) => s.seatNo === seatNo);
  if (!seat) return;
  for (const item of items) {
    if (seat.floorLine.length < AZUL_FLOOR_PENALTIES.length) {
      seat.floorLine.push(item);
    } else if (item !== "first_player") {
      view.lidDiscardCount += 1;
    }
  }
}

/**
 * Staged sequential animation engine for Azul:
 * Keeps a `stagedView` clone that updates strictly IN SYNC with flying tiles so
 * tiles NEVER appear on Pattern Lines, the 5×5 Wall, or next-round Factories
 * before their flight animation actually lands!
 */
export class AzulFxEngine {
  private lastSeenAnimId = 0;
  private queue: AzulAnimRecord[] = [];
  private nextSlotMs = 0;
  private flyingTiles: FlyingAzulTile[] = [];
  private scorePops: FloatingScorePop[] = [];
  private rings: ShimmerRing[] = [];
  private banner: ActiveBannerState | null = null;
  private stagedView: AzulPlayerView | null = null;
  private targetView: AzulPlayerView | null = null;
  private pendingCommits: PendingVisualCommit[] = [];

  reset() {
    this.lastSeenAnimId = 0;
    this.queue = [];
    this.nextSlotMs = 0;
    this.flyingTiles = [];
    this.scorePops = [];
    this.rings = [];
    this.banner = null;
    this.stagedView = null;
    this.targetView = null;
    this.pendingCommits = [];
  }

  ingestSnapshot(liveView: AzulPlayerView) {
    this.targetView = liveView;
    const recent = liveView.recentAnims;

    // First mount (or after reset): snap directly without replaying historical turns
    if (!this.stagedView) {
      this.stagedView = clonePlayerView(liveView);
      this.lastSeenAnimId =
        recent.length > 0 ? recent[recent.length - 1].id : 0;
      return;
    }

    // If a brand new match started in the same room (anim IDs reset/dropped), snap cleanly
    const latestId = recent.length > 0 ? recent[recent.length - 1].id : 0;
    if (latestId < this.lastSeenAnimId) {
      this.reset();
      this.stagedView = clonePlayerView(liveView);
      this.targetView = liveView;
      this.lastSeenAnimId = latestId;
      return;
    }

    const fresh = recent.filter((a) => a.id > this.lastSeenAnimId);
    if (fresh.length === 0) {
      if (
        this.queue.length === 0 &&
        this.pendingCommits.length === 0 &&
        this.flyingTiles.length === 0
      ) {
        this.stagedView = clonePlayerView(liveView);
      }
      return;
    }

    this.lastSeenAnimId = fresh[fresh.length - 1].id;
    // Keep up to 40 steps so full 4-player Wall-Tiling + New Round never drops an animation
    this.queue.push(...fresh.slice(-40));
  }

  getDisplayView(fallbackLiveView: AzulPlayerView): AzulPlayerView {
    return this.stagedView ?? fallbackLiveView;
  }

  isQueueBusy(nowMs: number): boolean {
    if (this.queue.length > 0) return true;
    if (this.pendingCommits.length > 0) return true;
    if (nowMs < this.nextSlotMs) return true;
    if (this.flyingTiles.some((t) => nowMs < t.startMs + t.durationMs)) {
      return true;
    }
    return false;
  }

  getActiveBanner(nowMs: number): { text: string; accent: string } | null {
    if (!this.banner || nowMs > this.banner.untilMs) return null;
    return { text: this.banner.text, accent: this.banner.accent };
  }

  step(nowMs: number, anchors: AzulFxAnchors, soundEnabled: boolean) {
    // 1. Apply any visual state commits whose tile just landed
    if (this.stagedView && this.pendingCommits.length > 0) {
      const remaining: PendingVisualCommit[] = [];
      for (const c of this.pendingCommits) {
        if (nowMs >= c.commitAtMs) {
          c.apply(this.stagedView);
        } else {
          remaining.push(c);
        }
      }
      this.pendingCommits = remaining;
    }

    // 2. Launch next queued animation step once current slot finishes
    if (this.queue.length > 0 && nowMs >= this.nextSlotMs) {
      const anim = this.queue.shift()!;
      this.triggerAnim(anim, nowMs, anchors, soundEnabled);
    }

    // 3. Prune finished visual effects
    this.flyingTiles = this.flyingTiles.filter(
      (t) => nowMs < t.startMs + t.durationMs + 40
    );
    this.scorePops = this.scorePops.filter(
      (p) => nowMs < p.startMs + p.durationMs + 40
    );
    this.rings = this.rings.filter(
      (r) => nowMs < r.startMs + r.durationMs + 40
    );

    // 4. Once completely idle, sync stagedView to exact authoritative targetView so zero drift is possible
    if (
      this.targetView &&
      this.queue.length === 0 &&
      this.pendingCommits.length === 0 &&
      this.flyingTiles.length === 0 &&
      nowMs >= this.nextSlotMs
    ) {
      this.stagedView = clonePlayerView(this.targetView);
    }
  }

  private triggerAnim(
    anim: AzulAnimRecord,
    nowMs: number,
    anchors: AzulFxAnchors,
    soundEnabled: boolean
  ) {
    const accent = anim.color ? AZUL_COLOR_HEX[anim.color] : "#FACC15";

    if (anim.kind === "DRAFT_TILES" && anim.color) {
      const durationMs = 540;
      const count = Math.min(4, Math.max(1, anim.count ?? 1));
      const overflow = Math.max(0, anim.overflowCount ?? 0);
      const targetLine = anim.targetLine ?? -1;
      const toLineCount =
        targetLine >= 0 ? Math.max(0, count - overflow) : 0;
      const staggerMs = 55;
      const landMs = nowMs + durationMs + (count - 1) * staggerMs - 40;

      this.nextSlotMs = landMs + 90;
      this.banner = {
        text: anim.labelVi,
        accent,
        untilMs: landMs + 650,
      };
      playAzulSfx("draft", soundEnabled);

      // Immediately lift drafted tiles off their source in stagedView (and push factory leftovers to center!)
      if (this.stagedView && anim.source) {
        if (anim.source.kind === "factory") {
          const fIdx = anim.source.factoryIdx;
          const fTiles = this.stagedView.factories[fIdx] ?? [];
          const leftovers = fTiles.filter((t) => t !== anim.color);
          this.stagedView.factories[fIdx] = [];
          this.stagedView.centerTiles.push(...leftovers);
        } else {
          this.stagedView.centerTiles = this.stagedView.centerTiles.filter(
            (t) => t !== anim.color
          );
          if (anim.tookFirstPlayer) {
            this.stagedView.centerHasFirstPlayer = false;
            this.stagedView.nextRoundStarterSeatNo = anim.actorSeatNo;
          }
        }
      }

      const src =
        anim.source?.kind === "factory"
          ? anchors.factoryCenters[anim.source.factoryIdx] ?? anchors.centerPool
          : anchors.centerPool;

      const lineTarget =
        targetLine >= 0
          ? anchors.seatPatternLine(anim.actorSeatNo, targetLine)
          : anchors.seatFloorCenter(anim.actorSeatNo);
      const floorTarget = anchors.seatFloorCenter(anim.actorSeatNo);

      for (let i = 0; i < count; i++) {
        const goesFloor = i >= toLineCount;
        const dst = goesFloor ? floorTarget : lineTarget;
        const jitterX = (i - (count - 1) / 2) * 14;
        const midX = (src.x + dst.x) / 2 + jitterX * 0.7;
        const midY = Math.min(src.y, dst.y) - 42 - i * 6;
        this.flyingTiles.push({
          item: anim.color,
          fromX: src.x + jitterX * 0.45,
          fromY: src.y,
          ctrlX: midX,
          ctrlY: midY,
          toX: dst.x + (goesFloor ? 0 : jitterX * 0.3),
          toY: dst.y,
          size: Math.max(22, Math.min(40, anchors.tileSize)),
          startMs: nowMs + i * staggerMs,
          durationMs,
          startRot: (i % 2 === 0 ? -1 : 1) * 0.18,
          endRot: 0,
        });
      }

      if (anim.tookFirstPlayer) {
        this.flyingTiles.push({
          item: "first_player",
          fromX: anchors.centerPool.x,
          fromY: anchors.centerPool.y,
          ctrlX: (anchors.centerPool.x + floorTarget.x) / 2,
          ctrlY: Math.min(anchors.centerPool.y, floorTarget.y) - 50,
          toX: floorTarget.x - 16,
          toY: floorTarget.y,
          size: Math.max(22, Math.min(36, anchors.tileSize * 0.92)),
          startMs: nowMs + 70,
          durationMs: 560,
          startRot: -0.28,
          endRot: 0,
        });
      }

      // Commit landed tiles onto Pattern Line & Floor Line right when flight completes!
      const draftedColor = anim.color;
      this.pendingCommits.push({
        commitAtMs: landMs,
        apply: (v) => {
          const seat = v.seats.find((s) => s.seatNo === anim.actorSeatNo);
          if (!seat) return;
          if (anim.tookFirstPlayer) {
            pushFloorVisual(v, anim.actorSeatNo, ["first_player"]);
          }
          if (targetLine >= 0) {
            const line = seat.patternLines[targetLine];
            if (line) {
              const space = Math.max(0, line.capacity - line.count);
              const add = Math.min(space, count);
              line.color = draftedColor;
              line.count += add;
              const ovf = Math.max(0, count - add);
              if (ovf > 0) {
                pushFloorVisual(
                  v,
                  anim.actorSeatNo,
                  Array.from({ length: ovf }, () => draftedColor)
                );
              }
            }
          } else {
            pushFloorVisual(
              v,
              anim.actorSeatNo,
              Array.from({ length: count }, () => draftedColor)
            );
          }
        },
      });

      this.rings.push({
        x: src.x,
        y: src.y,
        r0: 14,
        r1: 56,
        color: accent,
        startMs: nowMs,
        durationMs: 420,
      });
      return;
    }

    if (
      anim.kind === "WALL_TILE" &&
      anim.color &&
      anim.wallRow !== undefined &&
      anim.wallCol !== undefined
    ) {
      const durationMs = 460;
      const landMs = nowMs + durationMs - 30;
      this.nextSlotMs = nowMs + 500;
      this.banner = {
        text: anim.labelVi,
        accent: "#FACC15",
        untilMs: nowMs + 1150,
      };
      playAzulSfx("wall", soundEnabled, anim.points ?? 1);

      const wallRow = anim.wallRow;
      const wallCol = anim.wallCol;
      const tileColor = anim.color;
      const pts = anim.points ?? 0;

      // Immediately lift completed Pattern Line tiles off the Pattern Line BEFORE the tile arrives on the Wall!
      if (this.stagedView) {
        const seat = this.stagedView.seats.find(
          (s) => s.seatNo === anim.actorSeatNo
        );
        if (seat) {
          const line = seat.patternLines[wallRow];
          if (line) {
            this.stagedView.lidDiscardCount += Math.max(0, line.count - 1);
            line.color = null;
            line.count = 0;
          }
        }
      }

      const src = anchors.seatPatternLine(anim.actorSeatNo, wallRow);
      const dst = anchors.seatWallCell(anim.actorSeatNo, wallRow, wallCol);

      this.flyingTiles.push({
        item: tileColor,
        fromX: src.x,
        fromY: src.y,
        ctrlX: (src.x + dst.x) / 2,
        ctrlY: Math.min(src.y, dst.y) - 24,
        toX: dst.x,
        toY: dst.y,
        size: Math.max(20, Math.min(40, anchors.tileSize)),
        startMs: nowMs,
        durationMs,
        startRot: -0.08,
        endRot: 0,
      });

      // Place tile onto the 5×5 Wall & increment score RIGHT as the tile lands!
      this.pendingCommits.push({
        commitAtMs: landMs,
        apply: (v) => {
          const seat = v.seats.find((s) => s.seatNo === anim.actorSeatNo);
          if (!seat) return;
          seat.wall[wallRow][wallCol] = tileColor;
          seat.score += pts;
        },
      });

      this.rings.push({
        x: dst.x,
        y: dst.y,
        r0: 8,
        r1: 40,
        color: "#FDE047",
        startMs: landMs - 20,
        durationMs: 400,
      });

      if (pts > 0) {
        this.scorePops.push({
          text: `+${pts}`,
          color: "#FDE047",
          x: dst.x,
          y: dst.y - 10,
          startMs: landMs - 30,
          durationMs: 850,
        });
      }
      return;
    }

    if (anim.kind === "FLOOR_PENALTY") {
      const clearMs = nowMs + 340;
      this.nextSlotMs = nowMs + 480;
      this.banner = {
        text: anim.labelVi,
        accent: "#F87171",
        untilMs: nowMs + 1100,
      };
      playAzulSfx("floor", soundEnabled);
      const pt = anchors.seatFloorCenter(anim.actorSeatNo);
      const pen = anim.points ?? -1;
      this.scorePops.push({
        text: `${pen}`,
        color: "#FCA5A5",
        x: pt.x,
        y: pt.y - 12,
        startMs: nowMs,
        durationMs: 860,
      });

      this.pendingCommits.push({
        commitAtMs: clearMs,
        apply: (v) => {
          const seat = v.seats.find((s) => s.seatNo === anim.actorSeatNo);
          if (!seat) return;
          for (const item of seat.floorLine) {
            if (item !== "first_player") v.lidDiscardCount += 1;
          }
          seat.floorLine = [];
          seat.score = Math.max(0, seat.score + pen);
        },
      });
      return;
    }

    if (anim.kind === "NEW_ROUND") {
      const nextFactories: AzulColor[][] =
        anim.factoriesSnapshot ?? this.targetView?.factories ?? [];
      const dealStaggerMs = 60;
      const dealFlightMs = 380;
      const totalDealMs =
        Math.max(1, nextFactories.length) * dealStaggerMs + dealFlightMs;

      this.nextSlotMs = nowMs + totalDealMs + 140;
      this.banner = {
        text: anim.labelVi,
        accent: "#38BDF8",
        untilMs: nowMs + totalDealMs + 900,
      };
      playAzulSfx("round", soundEnabled);

      // Update round metadata & clear center cleanly right as the new round deal starts
      if (this.stagedView) {
        if (anim.roundNo !== undefined) this.stagedView.roundNo = anim.roundNo;
        if (anim.bagCount !== undefined) this.stagedView.bagCount = anim.bagCount;
        if (anim.lidDiscardCount !== undefined) {
          this.stagedView.lidDiscardCount = anim.lidDiscardCount;
        }
        this.stagedView.centerTiles = [];
        this.stagedView.centerHasFirstPlayer = true;
        this.stagedView.activeSeatNo = anim.actorSeatNo;
        this.stagedView.nextRoundStarterSeatNo = anim.actorSeatNo;
        this.stagedView.factories = nextFactories.map(() => []);
      }

      // Deal 4 ceramic tiles smoothly from the Azul Drawstring Bag onto each Factory coaster!
      const bag = anchors.bagCenter;
      const tileOffsets = [
        [-10, -10],
        [10, -10],
        [-10, 10],
        [10, 10],
      ];

      nextFactories.forEach((fTiles, fIdx) => {
        const dst = anchors.factoryCenters[fIdx] ?? anchors.centerPool;
        const startAt = nowMs + fIdx * dealStaggerMs;
        const landAt = startAt + dealFlightMs - 25;

        fTiles.forEach((tileColor, tIdx) => {
          const [ox, oy] = tileOffsets[tIdx] ?? [0, 0];
          this.flyingTiles.push({
            item: tileColor,
            fromX: bag.x,
            fromY: bag.y,
            ctrlX: (bag.x + dst.x) / 2,
            ctrlY: Math.min(bag.y, dst.y) - 36,
            toX: dst.x + ox,
            toY: dst.y + oy,
            size: Math.max(18, Math.min(32, anchors.tileSize * 0.85)),
            startMs: startAt + tIdx * 18,
            durationMs: dealFlightMs,
            startRot: (tIdx % 2 === 0 ? -1 : 1) * 0.25,
            endRot: 0,
          });
        });

        const factoryCopy = [...fTiles];
        this.pendingCommits.push({
          commitAtMs: landAt,
          apply: (v) => {
            v.factories[fIdx] = factoryCopy;
          },
        });
      });
      return;
    }

    if (anim.kind === "MATCH_OVER") {
      this.nextSlotMs = nowMs + 750;
      this.banner = {
        text: anim.labelVi,
        accent: "#FACC15",
        untilMs: nowMs + 2200,
      };
      playAzulSfx("win", soundEnabled);
      if (this.targetView) {
        this.stagedView = clonePlayerView(this.targetView);
      }
    }
  }

  render(ctx: CanvasRenderingContext2D, nowMs: number) {
    // 1. Expanding glaze shimmer rings
    for (const ring of this.rings) {
      const p = (nowMs - ring.startMs) / ring.durationMs;
      if (p < 0 || p > 1) continue;
      const eased = easeOutCubic(p);
      const r = lerp(ring.r0, ring.r1, eased);
      ctx.save();
      ctx.globalAlpha = (1 - p) * 0.78;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, r, 0, Math.PI * 2);
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = Math.max(1.5, 4 * (1 - p));
      ctx.stroke();
      ctx.restore();
    }

    // 2. Flying ceramic tiles on quadratic Bézier arcs
    for (const tile of this.flyingTiles) {
      const p = (nowMs - tile.startMs) / tile.durationMs;
      if (p < 0 || p > 1) continue;
      const t = easeOutCubic(p);
      const inv = 1 - t;
      const x =
        inv * inv * tile.fromX + 2 * inv * t * tile.ctrlX + t * t * tile.toX;
      const y =
        inv * inv * tile.fromY + 2 * inv * t * tile.ctrlY + t * t * tile.toY;
      const arcLift = Math.sin(t * Math.PI) * 0.16;
      const rot = lerp(tile.startRot, tile.endRot, t);

      drawAzulTile2D(ctx, tile.item, x, y, tile.size, {
        scale: 1 + arcLift,
        rotation: rot,
        shadow: true,
      });
    }

    // 3. Floating +N / -N score callouts
    const { sans } = getCanvasFontFamilies();
    for (const pop of this.scorePops) {
      const p = (nowMs - pop.startMs) / pop.durationMs;
      if (p < 0 || p > 1) continue;
      const y = pop.y - easeOutCubic(p) * 34;
      const alpha = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 18px ${sans}`;
      const tw = ctx.measureText(pop.text).width;
      drawRoundedRect(ctx, pop.x - tw / 2 - 10, y - 14, tw + 20, 26, 13);
      ctx.fillStyle = "rgba(8, 19, 36, 0.9)";
      ctx.fill();
      ctx.strokeStyle = pop.color;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = pop.color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(pop.text, pop.x, y - 1);
      ctx.restore();
    }
  }
}
