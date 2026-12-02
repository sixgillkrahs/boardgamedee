import { desc, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { listCartridges } from "@/cartridges/registry";
import { db } from "@/db";
import { matches, rooms, seats } from "@/db/schema";
import { isAdminActor } from "@/platform/admin";
import { getCurrentActor } from "@/platform/session";

export interface AdminLiveSeatSummary {
  seatNo: number;
  displayName: string;
  isBot: boolean;
  connected: boolean;
  isHost: boolean;
}

export interface AdminLiveRoomSummary {
  id: string;
  code: string;
  cartridgeId: string;
  gameTitle: string;
  status: "in_match" | "lobby" | "closed";
  matchStatus: string | null;
  matchPhase: string | null;
  matchVersion: number | null;
  humanCount: number;
  botCount: number;
  connectedHumans: number;
  seats: AdminLiveSeatSummary[];
  createdAt: string;
  updatedAt: string;
}

function extractMatchPhase(state: unknown): string | null {
  if (!state || typeof state !== "object") return null;
  const s = state as Record<string, unknown>;
  if (typeof s.phase === "string" && s.phase.trim()) return s.phase;
  if (typeof s.step === "string" && s.step.trim()) return s.step;
  return null;
}

export async function GET(request: Request) {
  try {
    const actor = await getCurrentActor();
    if (!isAdminActor(actor)) {
      return NextResponse.json(
        { error: "Bạn không có quyền xem danh sách bàn đang chơi." },
        { status: 403 }
      );
    }

    const url = new URL(request.url);
    const scope = url.searchParams.get("scope") ?? "active"; // 'in_match' | 'lobby' | 'active'
    const statuses =
      scope === "in_match"
        ? ["in_match"]
        : scope === "lobby"
          ? ["lobby"]
          : ["in_match", "lobby"];

    const roomRows = await db
      .select()
      .from(rooms)
      .where(inArray(rooms.status, statuses))
      .orderBy(desc(rooms.updatedAt))
      .limit(60);

    const roomIds = roomRows.map((r) => r.id);
    const activeMatchIds = roomRows
      .map((r) => r.activeMatchId)
      .filter((id): id is string => Boolean(id));

    const [seatRows, matchRows] = await Promise.all([
      roomIds.length > 0
        ? db.select().from(seats).where(inArray(seats.roomId, roomIds))
        : Promise.resolve([]),
      activeMatchIds.length > 0
        ? db.select().from(matches).where(inArray(matches.id, activeMatchIds))
        : Promise.resolve([]),
    ]);

    const seatsByRoom = new Map<string, typeof seatRows>();
    for (const s of seatRows) {
      const list = seatsByRoom.get(s.roomId) ?? [];
      list.push(s);
      seatsByRoom.set(s.roomId, list);
    }

    const matchById = new Map(matchRows.map((m) => [m.id, m]));
    const catalogById = new Map(listCartridges().map((c) => [c.cartridgeId, c]));

    const summaries: AdminLiveRoomSummary[] = roomRows
      .map((r) => {
        const rSeats = [...(seatsByRoom.get(r.id) ?? [])].sort(
          (a, b) => a.seatNo - b.seatNo
        );
        const activeMatch = r.activeMatchId
          ? matchById.get(r.activeMatchId)
          : undefined;
        const catalog = catalogById.get(r.cartridgeId);
        const humanSeats = rSeats.filter((s) => !s.isBot);
        const botSeats = rSeats.filter((s) => s.isBot);

        return {
          id: r.id,
          code: r.code,
          cartridgeId: r.cartridgeId,
          gameTitle: catalog?.title ?? r.cartridgeId,
          status: (r.status as AdminLiveRoomSummary["status"]) ?? "lobby",
          matchStatus: activeMatch?.status ?? null,
          matchPhase: activeMatch ? extractMatchPhase(activeMatch.state) : null,
          matchVersion: activeMatch?.version ?? null,
          humanCount: humanSeats.length,
          botCount: botSeats.length,
          connectedHumans: humanSeats.filter((s) => s.connected).length,
          seats: rSeats.map((s) => ({
            seatNo: s.seatNo,
            displayName: s.displayName,
            isBot: s.isBot,
            connected: s.connected,
            isHost: s.actorId === r.hostActorId,
          })),
          createdAt: r.createdAt.toISOString(),
          updatedAt: r.updatedAt.toISOString(),
        };
      })
      // Sort live in_match rooms first, then by most recently updated
      .sort((a, b) => {
        const aPlaying = a.status === "in_match" ? 0 : 1;
        const bPlaying = b.status === "in_match" ? 0 : 1;
        if (aPlaying !== bPlaying) return aPlaying - bPlaying;
        return (
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        );
      });

    const inMatchCount = summaries.filter((r) => r.status === "in_match").length;
    const lobbyCount = summaries.filter((r) => r.status === "lobby").length;
    const totalHumans = summaries.reduce((sum, r) => sum + r.humanCount, 0);
    const totalBots = summaries.reduce((sum, r) => sum + r.botCount, 0);

    return NextResponse.json({
      fetchedAt: Date.now(),
      counts: {
        total: summaries.length,
        inMatch: inMatchCount,
        lobby: lobbyCount,
        humanPlayers: totalHumans,
        botPlayers: totalBots,
      },
      rooms: summaries,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message ?? "Không thể tải danh sách bàn đang hoạt động." },
      { status: 500 }
    );
  }
}
