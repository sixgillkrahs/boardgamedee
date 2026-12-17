import type { RoomSnapshotForActor } from "@/platform/coordinator";
import type {
  RoomLivePreviewEvent,
  RoomPingEvent,
  RoomPingKind,
} from "@/platform/event-bus";

export type SendRoomAction = (payload: Record<string, unknown>) => Promise<void>;

export type SendRoomPing = (payload: {
  kind: RoomPingKind;
  wx?: number;
  wy?: number;
  phraseVi?: string;
}) => Promise<{ ok: boolean; retryAfterMs?: number; remaining?: number; error?: string }>;

export type SendLivePreview = (payload: {
  cartridgeId: string;
  actorSeatNo: number;
  preview: Record<string, unknown> | null;
}) => void;

export interface GameRoomModuleProps {
  snapshot: RoomSnapshotForActor | null;
  normalizedCode: string;
  isLobby: boolean;
  busy: boolean;
  soundEnabled: boolean;
  isExpanded?: boolean;
  incomingPing?: RoomPingEvent | null;
  incomingPings?: RoomPingEvent[];
  livePreview?: RoomLivePreviewEvent | null;
  sendRoomAction: SendRoomAction;
  sendRoomPing?: SendRoomPing;
  sendLivePreview?: SendLivePreview;
  setErrorMsg: (msg: string | null) => void;
  onOpenDrawer: () => void;
}

export interface GameConfigModalProps {
  snapshot: RoomSnapshotForActor | null;
  isLobby: boolean;
  busy: boolean;
  sendRoomAction: SendRoomAction;
}
