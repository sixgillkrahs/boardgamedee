import { and, asc, eq, gt, lt, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { voiceParticipants, voiceSignals } from "@/db/schema";
import {
  VOICE_SIGNAL_TTL_MS,
  VOICE_STALE_TTL_MS,
  broadcastVoiceRosterSnapshot,
  emitLocalVoiceSignal,
  validateVoiceSignalPayload,
  type VoiceParticipant,
  type VoiceSignalPayload,
} from "@/platform/voice-bus";

const globalForVoiceStore = globalThis as unknown as {
  voiceTablesReadyPromise?: Promise<void>;
};

/**
 * Ensures `voice_participants` and `voice_signals` tables exist in Postgres
 * once per serverless container cold start, avoiding manual migration steps on Vercel.
 */
async function ensureVoiceTables(): Promise<void> {
  if (!globalForVoiceStore.voiceTablesReadyPromise) {
    globalForVoiceStore.voiceTablesReadyPromise = (async () => {
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS voice_participants (
          room_code TEXT NOT NULL,
          actor_id TEXT NOT NULL,
          display_name TEXT NOT NULL,
          seat_no INTEGER,
          avatar_url TEXT,
          muted BOOLEAN NOT NULL DEFAULT FALSE,
          speaking BOOLEAN NOT NULL DEFAULT FALSE,
          joined_at_ms BIGINT NOT NULL,
          last_seen_ms BIGINT NOT NULL,
          PRIMARY KEY (room_code, actor_id)
        )
      `);
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS voice_signals (
          id SERIAL PRIMARY KEY,
          room_code TEXT NOT NULL,
          from_actor_id TEXT NOT NULL,
          to_actor_id TEXT NOT NULL,
          payload JSONB NOT NULL,
          created_at_ms BIGINT NOT NULL
        )
      `);
      await db.execute(sql`
        CREATE INDEX IF NOT EXISTS voice_signals_room_target_idx
        ON voice_signals (room_code, to_actor_id, id)
      `);
    })().catch((err) => {
      globalForVoiceStore.voiceTablesReadyPromise = undefined;
      throw err;
    });
  }
  await globalForVoiceStore.voiceTablesReadyPromise;
}

function normalizeCode(code: string): string {
  return code.trim().toUpperCase();
}

function mapParticipantRow(
  row: typeof voiceParticipants.$inferSelect
): VoiceParticipant {
  return {
    actorId: row.actorId,
    displayName: row.displayName,
    seatNo: row.seatNo,
    avatarUrl: row.avatarUrl,
    muted: Boolean(row.muted),
    speaking: Boolean(row.speaking),
    joinedAtMs: Number(row.joinedAtMs),
    lastSeenMs: Number(row.lastSeenMs),
  };
}

export async function getVoiceParticipantsDb(
  code: string,
  nowMs = Date.now()
): Promise<VoiceParticipant[]> {
  await ensureVoiceTables();
  const normalized = normalizeCode(code);
  const cutoff = nowMs - VOICE_STALE_TTL_MS;

  await db
    .delete(voiceParticipants)
    .where(
      and(
        eq(voiceParticipants.roomCode, normalized),
        lt(voiceParticipants.lastSeenMs, cutoff)
      )
    );

  const rows = await db
    .select()
    .from(voiceParticipants)
    .where(eq(voiceParticipants.roomCode, normalized))
    .orderBy(asc(voiceParticipants.joinedAtMs));

  return rows.map(mapParticipantRow);
}

export async function joinVoiceRoomDb(input: {
  code: string;
  actorId: string;
  displayName: string;
  seatNo: number | null;
  avatarUrl?: string | null;
  muted?: boolean;
  nowMs?: number;
}): Promise<{ participants: VoiceParticipant[]; latestSignalId: number }> {
  await ensureVoiceTables();
  const nowMs = input.nowMs ?? Date.now();
  const normalized = normalizeCode(input.code);
  const cleanName = input.displayName.trim().slice(0, 32) || "Người chơi";
  const initialMuted = input.muted ?? false;

  // Fresh joined_at_ms ensures remote peers detect rejoins and open a clean RTCPeerConnection
  await db
    .insert(voiceParticipants)
    .values({
      roomCode: normalized,
      actorId: input.actorId,
      displayName: cleanName,
      seatNo: input.seatNo,
      avatarUrl: input.avatarUrl ?? null,
      muted: initialMuted,
      speaking: false,
      joinedAtMs: nowMs,
      lastSeenMs: nowMs,
    })
    .onConflictDoUpdate({
      target: [voiceParticipants.roomCode, voiceParticipants.actorId],
      set: {
        displayName: cleanName,
        seatNo: input.seatNo,
        avatarUrl: input.avatarUrl ?? null,
        muted: initialMuted,
        speaking: false,
        joinedAtMs: nowMs,
        lastSeenMs: nowMs,
      },
    });

  // Drop old queued signals addressed to/from this actor in this room so new offers don't replay stale SDPs
  await db
    .delete(voiceSignals)
    .where(
      and(
        eq(voiceSignals.roomCode, normalized),
        or(
          eq(voiceSignals.toActorId, input.actorId),
          eq(voiceSignals.fromActorId, input.actorId)
        )
      )
    );

  const [participants, maxRow] = await Promise.all([
    getVoiceParticipantsDb(normalized, nowMs),
    db
      .select({
        maxId: sql<number>`COALESCE(MAX(${voiceSignals.id}), 0)`,
      })
      .from(voiceSignals)
      .where(eq(voiceSignals.roomCode, normalized)),
  ]);

  broadcastVoiceRosterSnapshot(normalized, participants);
  return {
    participants,
    latestSignalId: Number(maxRow[0]?.maxId ?? 0),
  };
}

export async function leaveVoiceRoomDb(
  code: string,
  actorId: string,
  nowMs = Date.now()
): Promise<VoiceParticipant[]> {
  await ensureVoiceTables();
  const normalized = normalizeCode(code);

  await Promise.all([
    db
      .delete(voiceParticipants)
      .where(
        and(
          eq(voiceParticipants.roomCode, normalized),
          eq(voiceParticipants.actorId, actorId)
        )
      ),
    db
      .delete(voiceSignals)
      .where(
        and(
          eq(voiceSignals.roomCode, normalized),
          or(
            eq(voiceSignals.toActorId, actorId),
            eq(voiceSignals.fromActorId, actorId)
          )
        )
      ),
  ]);

  const participants = await getVoiceParticipantsDb(normalized, nowMs);
  broadcastVoiceRosterSnapshot(normalized, participants);
  return participants;
}

export async function updateVoiceStateDb(input: {
  code: string;
  actorId: string;
  muted?: boolean;
  speaking?: boolean;
  nowMs?: number;
}): Promise<{ ok: boolean; participants: VoiceParticipant[] }> {
  await ensureVoiceTables();
  const nowMs = input.nowMs ?? Date.now();
  const normalized = normalizeCode(input.code);

  const rows = await db
    .select()
    .from(voiceParticipants)
    .where(
      and(
        eq(voiceParticipants.roomCode, normalized),
        eq(voiceParticipants.actorId, input.actorId)
      )
    )
    .limit(1);

  const existing = rows[0];
  if (!existing) {
    return {
      ok: false,
      participants: await getVoiceParticipantsDb(normalized, nowMs),
    };
  }

  const nextMuted = input.muted ?? Boolean(existing.muted);
  const nextSpeaking = nextMuted
    ? false
    : (input.speaking ?? Boolean(existing.speaking));
  const changed =
    nextMuted !== Boolean(existing.muted) ||
    nextSpeaking !== Boolean(existing.speaking);

  await db
    .update(voiceParticipants)
    .set({
      muted: nextMuted,
      speaking: nextSpeaking,
      lastSeenMs: nowMs,
    })
    .where(
      and(
        eq(voiceParticipants.roomCode, normalized),
        eq(voiceParticipants.actorId, input.actorId)
      )
    );

  const participants = await getVoiceParticipantsDb(normalized, nowMs);
  if (changed) {
    broadcastVoiceRosterSnapshot(normalized, participants);
  }
  return { ok: true, participants };
}

export async function relayVoiceSignalDb(input: {
  code: string;
  fromActorId: string;
  toActorId: string;
  payload: VoiceSignalPayload;
  nowMs?: number;
}): Promise<{ ok: boolean; signalId?: number; error?: string }> {
  await ensureVoiceTables();
  const nowMs = input.nowMs ?? Date.now();
  const normalized = normalizeCode(input.code);

  if (!input.toActorId || input.toActorId === input.fromActorId) {
    return { ok: false, error: "Người nhận tín hiệu thoại không hợp lệ." };
  }

  const validationError = validateVoiceSignalPayload(input.payload);
  if (validationError) {
    return { ok: false, error: validationError };
  }

  // Prune expired signals before checking active participants
  await db
    .delete(voiceSignals)
    .where(
      and(
        eq(voiceSignals.roomCode, normalized),
        lt(voiceSignals.createdAtMs, nowMs - VOICE_SIGNAL_TTL_MS)
      )
    );

  const participants = await getVoiceParticipantsDb(normalized, nowMs);
  const activeIds = new Set(participants.map((p) => p.actorId));
  if (!activeIds.has(input.fromActorId) || !activeIds.has(input.toActorId)) {
    return {
      ok: false,
      error: "Người gửi hoặc người nhận chưa tham gia kênh thoại.",
    };
  }

  const inserted = await db
    .insert(voiceSignals)
    .values({
      roomCode: normalized,
      fromActorId: input.fromActorId,
      toActorId: input.toActorId,
      payload: input.payload,
      createdAtMs: nowMs,
    })
    .returning({ id: voiceSignals.id });

  const signalId = Number(inserted[0]?.id ?? 0);

  // Best-effort instant delivery when both actors share the same server instance
  emitLocalVoiceSignal({
    code: normalized,
    fromActorId: input.fromActorId,
    toActorId: input.toActorId,
    payload: input.payload,
    signalId,
  });

  return { ok: true, signalId };
}

export async function pollVoiceRoomDb(input: {
  code: string;
  actorId: string | null;
  afterSignalId: number;
  nowMs?: number;
}): Promise<{
  participants: VoiceParticipant[];
  signals: Array<{
    id: number;
    fromActorId: string;
    toActorId: string;
    payload: VoiceSignalPayload;
  }>;
  latestSignalId: number;
}> {
  await ensureVoiceTables();
  const nowMs = input.nowMs ?? Date.now();
  const normalized = normalizeCode(input.code);

  if (input.actorId) {
    await db
      .update(voiceParticipants)
      .set({ lastSeenMs: nowMs })
      .where(
        and(
          eq(voiceParticipants.roomCode, normalized),
          eq(voiceParticipants.actorId, input.actorId)
        )
      );
  }

  await db
    .delete(voiceSignals)
    .where(
      and(
        eq(voiceSignals.roomCode, normalized),
        lt(voiceSignals.createdAtMs, nowMs - VOICE_SIGNAL_TTL_MS)
      )
    );

  const participants = await getVoiceParticipantsDb(normalized, nowMs);
  let latestSignalId = Math.max(0, Math.floor(input.afterSignalId || 0));
  let signals: Array<{
    id: number;
    fromActorId: string;
    toActorId: string;
    payload: VoiceSignalPayload;
  }> = [];

  if (input.actorId) {
    const rows = await db
      .select()
      .from(voiceSignals)
      .where(
        and(
          eq(voiceSignals.roomCode, normalized),
          eq(voiceSignals.toActorId, input.actorId),
          gt(voiceSignals.id, latestSignalId)
        )
      )
      .orderBy(asc(voiceSignals.id))
      .limit(60);

    signals = rows.map((row) => {
      const id = Number(row.id);
      if (id > latestSignalId) latestSignalId = id;
      return {
        id,
        fromActorId: row.fromActorId,
        toActorId: row.toActorId,
        payload: row.payload as VoiceSignalPayload,
      };
    });
  }

  return { participants, signals, latestSignalId };
}
