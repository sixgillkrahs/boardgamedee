export const VOICE_STALE_TTL_MS = 45_000;
export const VOICE_SIGNAL_TTL_MS = 30_000;
const MAX_SDP_LENGTH = 32_768;
const MAX_ICE_LENGTH = 2_048;

export function computeVoicePollIntervalMs(opts: {
  joined: boolean;
  hasPendingPeers: boolean;
}): number {
  if (!opts.joined) return 8_000;
  return opts.hasPendingPeers ? 750 : 3_500;
}

export interface VoiceParticipant {
  actorId: string;
  displayName: string;
  seatNo: number | null;
  avatarUrl: string | null;
  muted: boolean;
  speaking: boolean;
  joinedAtMs: number;
  lastSeenMs: number;
}

export type VoiceSignalPayload =
  | { kind: "offer"; sdp: string }
  | { kind: "answer"; sdp: string }
  | { kind: "ice"; candidate: RTCIceCandidateInit };

export type VoiceBusEvent =
  | {
      type: "roster";
      code: string;
      participants: VoiceParticipant[];
    }
  | {
      type: "signal";
      code: string;
      fromActorId: string;
      toActorId: string;
      payload: VoiceSignalPayload;
      signalId?: number;
    };

type VoiceListener = (event: VoiceBusEvent) => void;

const globalForVoice = globalThis as unknown as {
  voiceRoomParticipants?: Map<string, Map<string, VoiceParticipant>>;
  voiceRoomListeners?: Map<string, Map<string, Set<VoiceListener>>>;
  voiceRoomStreamCounts?: Map<string, Map<string, number>>;
};

function getParticipantsRoot(): Map<string, Map<string, VoiceParticipant>> {
  if (!globalForVoice.voiceRoomParticipants) {
    globalForVoice.voiceRoomParticipants = new Map();
  }
  return globalForVoice.voiceRoomParticipants;
}

function getListenersRoot(): Map<string, Map<string, Set<VoiceListener>>> {
  if (!globalForVoice.voiceRoomListeners) {
    globalForVoice.voiceRoomListeners = new Map();
  }
  return globalForVoice.voiceRoomListeners;
}

function getStreamCountsRoot(): Map<string, Map<string, number>> {
  if (!globalForVoice.voiceRoomStreamCounts) {
    globalForVoice.voiceRoomStreamCounts = new Map();
  }
  return globalForVoice.voiceRoomStreamCounts;
}

function normalizeCode(code: string): string {
  return code.trim().toUpperCase();
}

function pruneAndSnapshot(code: string, nowMs: number): VoiceParticipant[] {
  const normalized = normalizeCode(code);
  const root = getParticipantsRoot();
  const roomMap = root.get(normalized);
  if (!roomMap) return [];

  for (const [actorId, p] of roomMap.entries()) {
    if (nowMs - p.lastSeenMs > VOICE_STALE_TTL_MS) {
      roomMap.delete(actorId);
    }
  }
  if (roomMap.size === 0) {
    root.delete(normalized);
    return [];
  }
  return Array.from(roomMap.values()).sort((a, b) => a.joinedAtMs - b.joinedAtMs);
}

function broadcastRoster(code: string, participants: VoiceParticipant[]): void {
  const normalized = normalizeCode(code);
  const roomListeners = getListenersRoot().get(normalized);
  if (!roomListeners) return;

  const event: VoiceBusEvent = {
    type: "roster",
    code: normalized,
    participants,
  };

  for (const listenerSet of roomListeners.values()) {
    for (const listener of listenerSet) {
      try {
        listener(event);
      } catch {
        // ignore isolated listener errors
      }
    }
  }
}

export function getVoiceParticipants(
  code: string,
  nowMs = Date.now()
): VoiceParticipant[] {
  return pruneAndSnapshot(code, nowMs);
}

export function joinVoiceRoom(input: {
  code: string;
  actorId: string;
  displayName: string;
  seatNo: number | null;
  avatarUrl?: string | null;
  muted?: boolean;
  nowMs?: number;
}): VoiceParticipant[] {
  const nowMs = input.nowMs ?? Date.now();
  const normalized = normalizeCode(input.code);
  const root = getParticipantsRoot();
  pruneAndSnapshot(normalized, nowMs);

  let roomMap = root.get(normalized);
  if (!roomMap) {
    roomMap = new Map();
    root.set(normalized, roomMap);
  }

  const existing = roomMap.get(input.actorId);
  const participant: VoiceParticipant = {
    actorId: input.actorId,
    displayName: input.displayName.trim().slice(0, 32) || "Người chơi",
    seatNo: input.seatNo,
    avatarUrl: input.avatarUrl ?? null,
    muted: input.muted ?? existing?.muted ?? false,
    speaking: false,
    joinedAtMs: existing?.joinedAtMs ?? nowMs,
    lastSeenMs: nowMs,
  };
  roomMap.set(input.actorId, participant);

  const list = pruneAndSnapshot(normalized, nowMs);
  broadcastRoster(normalized, list);
  return list;
}

export function leaveVoiceRoom(
  code: string,
  actorId: string,
  nowMs = Date.now()
): VoiceParticipant[] {
  const normalized = normalizeCode(code);
  const root = getParticipantsRoot();
  const roomMap = root.get(normalized);
  const existed = Boolean(roomMap?.delete(actorId));
  if (roomMap && roomMap.size === 0) {
    root.delete(normalized);
  }
  const list = pruneAndSnapshot(normalized, nowMs);
  if (existed) {
    broadcastRoster(normalized, list);
  }
  return list;
}

export function updateVoiceState(input: {
  code: string;
  actorId: string;
  muted?: boolean;
  speaking?: boolean;
  nowMs?: number;
}): { ok: boolean; changed: boolean; participants: VoiceParticipant[] } {
  const nowMs = input.nowMs ?? Date.now();
  const normalized = normalizeCode(input.code);
  const roomMap = getParticipantsRoot().get(normalized);
  const existing = roomMap?.get(input.actorId);
  if (!existing) {
    return {
      ok: false,
      changed: false,
      participants: pruneAndSnapshot(normalized, nowMs),
    };
  }

  const nextMuted = input.muted ?? existing.muted;
  const nextSpeaking = nextMuted
    ? false
    : (input.speaking ?? existing.speaking);

  const changed =
    nextMuted !== existing.muted || nextSpeaking !== existing.speaking;

  existing.muted = nextMuted;
  existing.speaking = nextSpeaking;
  existing.lastSeenMs = nowMs;

  const list = pruneAndSnapshot(normalized, nowMs);
  if (changed) {
    broadcastRoster(normalized, list);
  }
  return { ok: true, changed, participants: list };
}

export function validateVoiceSignalPayload(
  payload: VoiceSignalPayload
): string | null {
  if (!payload || typeof payload !== "object") {
    return "Dữ liệu tín hiệu thoại không hợp lệ.";
  }
  if (payload.kind === "offer" || payload.kind === "answer") {
    if (
      typeof payload.sdp !== "string" ||
      payload.sdp.length === 0 ||
      payload.sdp.length > MAX_SDP_LENGTH
    ) {
      return "Kích thước SDP thoại không hợp lệ.";
    }
    return null;
  }
  if (payload.kind === "ice") {
    if (!payload.candidate || typeof payload.candidate !== "object") {
      return "Dữ liệu ICE thoại không hợp lệ.";
    }
    const serialized = JSON.stringify(payload.candidate);
    if (serialized.length > MAX_ICE_LENGTH) {
      return "Kích thước ICE candidate vượt giới hạn.";
    }
    return null;
  }
  return "Loại tín hiệu WebRTC không được hỗ trợ.";
}

export function broadcastVoiceRosterSnapshot(
  code: string,
  participants: VoiceParticipant[]
): void {
  broadcastRoster(code, participants);
}

export function emitLocalVoiceSignal(input: {
  code: string;
  fromActorId: string;
  toActorId: string;
  payload: VoiceSignalPayload;
  signalId?: number;
}): void {
  const normalized = normalizeCode(input.code);
  const targetListeners = getListenersRoot()
    .get(normalized)
    ?.get(input.toActorId);
  if (!targetListeners) return;

  const event: VoiceBusEvent = {
    type: "signal",
    code: normalized,
    fromActorId: input.fromActorId,
    toActorId: input.toActorId,
    payload: input.payload,
    ...(typeof input.signalId === "number" ? { signalId: input.signalId } : {}),
  };
  for (const listener of targetListeners) {
    try {
      listener(event);
    } catch {
      // ignore isolated listener error
    }
  }
}

export function relayVoiceSignal(input: {
  code: string;
  fromActorId: string;
  toActorId: string;
  payload: VoiceSignalPayload;
  nowMs?: number;
}): { ok: boolean; error?: string } {
  const nowMs = input.nowMs ?? Date.now();
  const normalized = normalizeCode(input.code);
  if (!input.toActorId || input.toActorId === input.fromActorId) {
    return { ok: false, error: "Người nhận tín hiệu thoại không hợp lệ." };
  }

  const validationError = validateVoiceSignalPayload(input.payload);
  if (validationError) {
    return { ok: false, error: validationError };
  }

  pruneAndSnapshot(normalized, nowMs);
  const roomMap = getParticipantsRoot().get(normalized);
  if (!roomMap?.has(input.fromActorId) || !roomMap?.has(input.toActorId)) {
    return {
      ok: false,
      error: "Người gửi hoặc người nhận chưa tham gia kênh thoại.",
    };
  }

  emitLocalVoiceSignal({
    code: normalized,
    fromActorId: input.fromActorId,
    toActorId: input.toActorId,
    payload: input.payload,
  });

  return { ok: true };
}

export function subscribeToRoomVoice(
  code: string,
  subscriberActorId: string,
  listener: VoiceListener
): () => void {
  const normalized = normalizeCode(code);
  const root = getListenersRoot();
  let roomMap = root.get(normalized);
  if (!roomMap) {
    roomMap = new Map();
    root.set(normalized, roomMap);
  }
  let actorSet = roomMap.get(subscriberActorId);
  if (!actorSet) {
    actorSet = new Set();
    roomMap.set(subscriberActorId, actorSet);
  }
  actorSet.add(listener);

  return () => {
    const curRoom = root.get(normalized);
    const curActorSet = curRoom?.get(subscriberActorId);
    if (!curRoom || !curActorSet) return;
    curActorSet.delete(listener);
    if (curActorSet.size === 0) {
      curRoom.delete(subscriberActorId);
    }
    if (curRoom.size === 0) {
      root.delete(normalized);
    }
  };
}

export function registerVoiceStream(code: string, actorId: string): void {
  const normalized = normalizeCode(code);
  const root = getStreamCountsRoot();
  let roomMap = root.get(normalized);
  if (!roomMap) {
    roomMap = new Map();
    root.set(normalized, roomMap);
  }
  roomMap.set(actorId, (roomMap.get(actorId) ?? 0) + 1);
}

export function unregisterVoiceStream(code: string, actorId: string): void {
  const normalized = normalizeCode(code);
  const root = getStreamCountsRoot();
  const roomMap = root.get(normalized);
  if (!roomMap) return;

  const next = (roomMap.get(actorId) ?? 0) - 1;
  if (next > 0) {
    roomMap.set(actorId, next);
    return;
  }

  roomMap.delete(actorId);
  if (roomMap.size === 0) {
    root.delete(normalized);
  }
  leaveVoiceRoom(normalized, actorId);
}

export function resetVoiceBusForTests(): void {
  getParticipantsRoot().clear();
  getListenersRoot().clear();
  getStreamCountsRoot().clear();
}
