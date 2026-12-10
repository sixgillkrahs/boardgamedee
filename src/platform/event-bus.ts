type RoomListener = (code: string) => void;

export type RoomPingKind =
  | "question"
  | "hurry"
  | "smirk"
  | "skull"
  | "target"
  | "clown";

export const VALID_ROOM_PING_KINDS: ReadonlySet<RoomPingKind> = new Set([
  "question",
  "hurry",
  "smirk",
  "skull",
  "target",
  "clown",
]);

export interface RoomPingEvent {
  id: string;
  code: string;
  kind: RoomPingKind;
  senderActorId: string;
  senderName: string;
  senderSeatNo: number | null;
  /** Optional world tile coordinates (used by Carcassonne map pings) */
  wx?: number;
  wy?: number;
  phraseVi?: string;
  createdAtMs: number;
}

type RoomPingListener = (event: RoomPingEvent) => void;

const PING_BURST_LIMIT = 3;
const PING_WINDOW_MS = 4_500;
const RECENT_PING_TTL_MS = 6_000;
const RECENT_PING_MAX_PER_ROOM = 6;

const globalForBus = globalThis as unknown as {
  roomListeners?: Map<string, Set<RoomListener>>;
  roomPingListeners?: Map<string, Set<RoomPingListener>>;
  roomPingTimestamps?: Map<string, number[]>;
  roomRecentPings?: Map<string, RoomPingEvent[]>;
};

function getListenerMap(): Map<string, Set<RoomListener>> {
  if (!globalForBus.roomListeners) {
    globalForBus.roomListeners = new Map();
  }
  return globalForBus.roomListeners;
}

function getPingListenerMap(): Map<string, Set<RoomPingListener>> {
  if (!globalForBus.roomPingListeners) {
    globalForBus.roomPingListeners = new Map();
  }
  return globalForBus.roomPingListeners;
}

function getPingRateMap(): Map<string, number[]> {
  if (!globalForBus.roomPingTimestamps) {
    globalForBus.roomPingTimestamps = new Map();
  }
  return globalForBus.roomPingTimestamps;
}

function getRecentPingsMap(): Map<string, RoomPingEvent[]> {
  if (!globalForBus.roomRecentPings) {
    globalForBus.roomRecentPings = new Map();
  }
  return globalForBus.roomRecentPings;
}

/**
 * Returns recent pings (within maxAgeMs) from the lightweight in-memory ring buffer
 * so SSE reconnects never drop pings sent during brief disconnects (zero DB load).
 */
export function getRecentRoomPings(
  code: string,
  maxAgeMs = 4_000,
  nowMs = Date.now()
): RoomPingEvent[] {
  const normalized = code.toUpperCase();
  const map = getRecentPingsMap();
  const list = map.get(normalized);
  if (!list || list.length === 0) return [];
  const fresh = list.filter((p) => nowMs - p.createdAtMs <= RECENT_PING_TTL_MS);
  if (fresh.length === 0) {
    map.delete(normalized);
    return [];
  }
  if (fresh.length !== list.length) {
    map.set(normalized, fresh);
  }
  return fresh.filter((p) => nowMs - p.createdAtMs <= maxAgeMs);
}

export function subscribeToRoom(
  code: string,
  listener: RoomListener
): () => void {
  const normalized = code.toUpperCase();
  const map = getListenerMap();
  let set = map.get(normalized);
  if (!set) {
    set = new Set();
    map.set(normalized, set);
  }
  set.add(listener);

  return () => {
    const currentSet = map.get(normalized);
    if (!currentSet) return;
    currentSet.delete(listener);
    if (currentSet.size === 0) {
      map.delete(normalized);
    }
  };
}

export function publishRoomUpdate(code: string): void {
  const normalized = code.toUpperCase();
  const set = getListenerMap().get(normalized);
  if (!set) return;
  for (const listener of set) {
    try {
      listener(normalized);
    } catch {
      // ignore individual listener errors
    }
  }
}

export function subscribeToRoomPings(
  code: string,
  listener: RoomPingListener
): () => void {
  const normalized = code.toUpperCase();
  const map = getPingListenerMap();
  let set = map.get(normalized);
  if (!set) {
    set = new Set();
    map.set(normalized, set);
  }
  set.add(listener);

  return () => {
    const currentSet = map.get(normalized);
    if (!currentSet) return;
    currentSet.delete(listener);
    if (currentSet.size === 0) {
      map.delete(normalized);
    }
  };
}

/**
 * Checks & records a LoL-style burst rate limit (max 3 pings per 4.5s window per actor per room).
 */
export function consumeRoomPingQuota(
  code: string,
  actorId: string,
  nowMs = Date.now()
): { allowed: boolean; retryAfterMs: number; remaining: number } {
  const key = `${code.toUpperCase()}:${actorId}`;
  const map = getPingRateMap();
  const recent = (map.get(key) ?? []).filter((ts) => nowMs - ts < PING_WINDOW_MS);

  if (recent.length >= PING_BURST_LIMIT) {
    const oldest = recent[0];
    const retryAfterMs = Math.max(250, PING_WINDOW_MS - (nowMs - oldest));
    map.set(key, recent);
    return { allowed: false, retryAfterMs, remaining: 0 };
  }

  recent.push(nowMs);
  map.set(key, recent);
  return {
    allowed: true,
    retryAfterMs: 0,
    remaining: Math.max(0, PING_BURST_LIMIT - recent.length),
  };
}

export function publishRoomPing(event: RoomPingEvent): void {
  const normalized = event.code.toUpperCase();
  const nowMs = Date.now();
  const recentMap = getRecentPingsMap();
  const prev = (recentMap.get(normalized) ?? []).filter(
    (p) => nowMs - p.createdAtMs <= RECENT_PING_TTL_MS
  );
  prev.push(event);
  recentMap.set(
    normalized,
    prev.length > RECENT_PING_MAX_PER_ROOM
      ? prev.slice(-RECENT_PING_MAX_PER_ROOM)
      : prev
  );

  const set = getPingListenerMap().get(normalized);
  if (!set) return;
  for (const listener of set) {
    try {
      listener(event);
    } catch {
      // ignore individual listener errors
    }
  }
}
