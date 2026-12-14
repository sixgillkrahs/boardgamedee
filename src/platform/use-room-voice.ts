"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  VoiceBusEvent,
  VoiceParticipant,
  VoiceSignalPayload,
} from "@/platform/voice-bus";

const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
];

function getIceServers(): RTCIceServer[] {
  const raw = process.env.NEXT_PUBLIC_ICE_SERVERS_JSON;
  if (!raw) return DEFAULT_ICE_SERVERS;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as RTCIceServer[];
    }
  } catch {
    // ignore malformed env override
  }
  return DEFAULT_ICE_SERVERS;
}

export interface RoomVoiceController {
  joined: boolean;
  connecting: boolean;
  hasMic: boolean;
  muted: boolean;
  deafened: boolean;
  isSpeaking: boolean;
  pttMode: boolean;
  pttActive: boolean;
  participants: VoiceParticipant[];
  localMutedPeers: ReadonlySet<string>;
  noticeVi: string | null;
  clearNotice: () => void;
  joinVoice: () => Promise<void>;
  leaveVoice: () => Promise<void>;
  toggleMute: () => void;
  toggleDeafen: () => void;
  setPttMode: (enabled: boolean) => void;
  setPttPressed: (pressed: boolean) => void;
  toggleLocalMutePeer: (peerActorId: string) => void;
  handleVoiceBusEvent: (event: VoiceBusEvent) => void;
}

export function useRoomVoice(opts: {
  roomCode: string;
  actor: {
    id: string;
    displayName: string;
    avatarUrl?: string | null;
  } | null;
  viewerSeatNo: number | null;
  pttDisabled?: boolean;
}): RoomVoiceController {
  const { roomCode, actor, viewerSeatNo, pttDisabled = false } = opts;

  const [joined, setJoined] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [hasMic, setHasMic] = useState(false);
  const [muted, setMuted] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [pttMode, setPttModeState] = useState(false);
  const [pttActive, setPttActive] = useState(false);
  const [participants, setParticipants] = useState<VoiceParticipant[]>([]);
  const [localMutedPeers, setLocalMutedPeers] = useState<Set<string>>(
    () => new Set()
  );
  const [noticeVi, setNoticeVi] = useState<string | null>(null);

  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const audioElsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const localStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const vadTimerRef = useRef<number | null>(null);
  const lastSpeakSentRef = useRef(false);

  const joinedRef = useRef(joined);
  joinedRef.current = joined;
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const hasMicRef = useRef(hasMic);
  hasMicRef.current = hasMic;
  const deafenedRef = useRef(deafened);
  deafenedRef.current = deafened;
  const localMutedRef = useRef(localMutedPeers);
  localMutedRef.current = localMutedPeers;
  const actorRef = useRef(actor);
  actorRef.current = actor;
  const seatNoRef = useRef(viewerSeatNo);
  seatNoRef.current = viewerSeatNo;
  const roomCodeRef = useRef(roomCode);
  roomCodeRef.current = roomCode;
  const pttModeRef = useRef(pttMode);
  pttModeRef.current = pttMode;
  const pttActiveRef = useRef(pttActive);
  pttActiveRef.current = pttActive;

  const postVoice = useCallback(async (payload: Record<string, unknown>) => {
    const curActor = actorRef.current;
    const body = {
      ...payload,
      ...(curActor
        ? {
            displayName: curActor.displayName,
            avatarUrl: curActor.avatarUrl ?? null,
          }
        : {}),
    };
    const res = await fetch(`/api/rooms/${roomCodeRef.current}/voice`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(
        typeof data?.error === "string"
          ? data.error
          : "Không thể kết nối kênh thoại."
      );
    }
    return res.json();
  }, []);

  const syncTrackEnabled = useCallback((nextMuted: boolean) => {
    const stream = localStreamRef.current;
    if (!stream) return;
    for (const track of stream.getAudioTracks()) {
      track.enabled = !nextMuted;
    }
  }, []);

  const syncAudioElementsMute = useCallback(
    (nextDeafened: boolean, mutedSet: ReadonlySet<string>) => {
      for (const [peerId, el] of audioElsRef.current.entries()) {
        el.muted = nextDeafened || mutedSet.has(peerId);
      }
    },
    []
  );

  const closePeer = useCallback((peerId: string) => {
    const pc = peersRef.current.get(peerId);
    if (pc) {
      try {
        pc.onicecandidate = null;
        pc.ontrack = null;
        pc.onconnectionstatechange = null;
        pc.close();
      } catch {
        // ignore
      }
      peersRef.current.delete(peerId);
    }
    pendingIceRef.current.delete(peerId);
    const el = audioElsRef.current.get(peerId);
    if (el) {
      try {
        el.pause();
        el.srcObject = null;
        el.remove();
      } catch {
        // ignore
      }
      audioElsRef.current.delete(peerId);
    }
  }, []);

  const teardownMediaAndPeers = useCallback(() => {
    if (vadTimerRef.current !== null) {
      window.clearInterval(vadTimerRef.current);
      vadTimerRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (localStreamRef.current) {
      for (const t of localStreamRef.current.getTracks()) {
        t.stop();
      }
      localStreamRef.current = null;
    }
    for (const peerId of Array.from(peersRef.current.keys())) {
      closePeer(peerId);
    }
    lastSpeakSentRef.current = false;
    setIsSpeaking(false);
    setHasMic(false);
    setPttActive(false);
  }, [closePeer]);

  const flushPendingIce = useCallback(
    async (peerId: string, pc: RTCPeerConnection) => {
      const queued = pendingIceRef.current.get(peerId);
      if (!queued || queued.length === 0 || !pc.remoteDescription) return;
      pendingIceRef.current.delete(peerId);
      for (const cand of queued) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(cand));
        } catch {
          // ignore stale candidate
        }
      }
    },
    []
  );

  const ensurePeerConnection = useCallback(
    (peerId: string): RTCPeerConnection => {
      const existing = peersRef.current.get(peerId);
      if (existing) return existing;

      const pc = new RTCPeerConnection({ iceServers: getIceServers() });
      peersRef.current.set(peerId, pc);

      const stream = localStreamRef.current;
      if (stream && stream.getAudioTracks().length > 0) {
        for (const track of stream.getAudioTracks()) {
          pc.addTrack(track, stream);
        }
      } else {
        pc.addTransceiver("audio", { direction: "recvonly" });
      }

      pc.onicecandidate = (ev) => {
        if (!ev.candidate) return;
        const candidateJson = ev.candidate.toJSON();
        void postVoice({
          type: "SIGNAL",
          toActorId: peerId,
          payload: {
            kind: "ice",
            candidate: candidateJson,
          } satisfies VoiceSignalPayload,
        }).catch(() => {});
      };

      pc.ontrack = (ev) => {
        const remoteStream = ev.streams[0] ?? new MediaStream([ev.track]);
        let audio = audioElsRef.current.get(peerId);
        if (!audio) {
          audio = document.createElement("audio");
          audio.autoplay = true;
          audio.setAttribute("playsinline", "true");
          audio.style.display = "none";
          document.body.appendChild(audio);
          audioElsRef.current.set(peerId, audio);
        }
        audio.srcObject = remoteStream;
        audio.muted =
          deafenedRef.current || localMutedRef.current.has(peerId);
        audio.play().catch(() => {});
      };

      pc.onconnectionstatechange = () => {
        if (
          pc.connectionState === "failed" ||
          pc.connectionState === "closed"
        ) {
          // Keep entry until roster removes peer or retry via ICE restart if needed
        }
      };

      return pc;
    },
    [postVoice]
  );

  const reconcileMesh = useCallback(
    async (roster: VoiceParticipant[]) => {
      if (!joinedRef.current) return;
      const myId = actorRef.current?.id;
      if (!myId) return;

      const remoteIds = new Set(
        roster.filter((p) => p.actorId !== myId).map((p) => p.actorId)
      );

      for (const existingId of Array.from(peersRef.current.keys())) {
        if (!remoteIds.has(existingId)) {
          closePeer(existingId);
        }
      }

      for (const peerId of remoteIds) {
        if (peersRef.current.has(peerId)) continue;
        const pc = ensurePeerConnection(peerId);
        // Deterministic offer initiator avoids offer collision glare
        if (myId < peerId) {
          try {
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            if (pc.localDescription?.sdp) {
              await postVoice({
                type: "SIGNAL",
                toActorId: peerId,
                payload: {
                  kind: "offer",
                  sdp: pc.localDescription.sdp,
                },
              });
            }
          } catch {
            // ignore transient negotiation failure
          }
        }
      }
    },
    [closePeer, ensurePeerConnection, postVoice]
  );

  const handleIncomingSignal = useCallback(
    async (fromActorId: string, payload: VoiceSignalPayload) => {
      if (!joinedRef.current) return;
      const myId = actorRef.current?.id;
      if (!myId || fromActorId === myId) return;

      const pc = ensurePeerConnection(fromActorId);

      if (payload.kind === "offer") {
        const polite = myId > fromActorId;
        if (pc.signalingState !== "stable") {
          if (!polite) return;
          try {
            await pc.setLocalDescription({ type: "rollback" });
          } catch {
            // fallback if rollback unsupported
          }
        }
        try {
          await pc.setRemoteDescription({ type: "offer", sdp: payload.sdp });
          await flushPendingIce(fromActorId, pc);
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          if (pc.localDescription?.sdp) {
            await postVoice({
              type: "SIGNAL",
              toActorId: fromActorId,
              payload: {
                kind: "answer",
                sdp: pc.localDescription.sdp,
              },
            });
          }
        } catch {
          // ignore
        }
        return;
      }

      if (payload.kind === "answer") {
        if (pc.signalingState !== "have-local-offer") return;
        try {
          await pc.setRemoteDescription({ type: "answer", sdp: payload.sdp });
          await flushPendingIce(fromActorId, pc);
        } catch {
          // ignore
        }
        return;
      }

      if (payload.kind === "ice") {
        if (pc.remoteDescription) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(payload.candidate));
          } catch {
            // ignore stale candidate
          }
        } else {
          const list = pendingIceRef.current.get(fromActorId) ?? [];
          list.push(payload.candidate);
          pendingIceRef.current.set(fromActorId, list);
        }
      }
    },
    [ensurePeerConnection, flushPendingIce, postVoice]
  );

  const handleVoiceBusEvent = useCallback(
    (event: VoiceBusEvent) => {
      if (event.code !== roomCodeRef.current.toUpperCase()) return;
      if (event.type === "roster") {
        setParticipants(event.participants);
        if (joinedRef.current) {
          void reconcileMesh(event.participants);
        }
        return;
      }
      if (event.type === "signal") {
        void handleIncomingSignal(event.fromActorId, event.payload);
      }
    },
    [handleIncomingSignal, reconcileMesh]
  );

  const startVadLoop = useCallback(
    (stream: MediaStream) => {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;

      try {
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const data = new Uint8Array(analyser.fftSize);
        let lastLoudMs = 0;

        vadTimerRef.current = window.setInterval(() => {
          if (!joinedRef.current) return;
          const effectivelyMuted =
            mutedRef.current || (pttModeRef.current && !pttActiveRef.current);

          let nextSpeaking = false;
          if (!effectivelyMuted) {
            analyser.getByteTimeDomainData(data);
            let sumSq = 0;
            for (let i = 0; i < data.length; i++) {
              const v = (data[i] - 128) / 128;
              sumSq += v * v;
            }
            const rms = Math.sqrt(sumSq / data.length);
            const now = Date.now();
            if (rms > 0.032) {
              lastLoudMs = now;
              nextSpeaking = true;
            } else if (lastSpeakSentRef.current && now - lastLoudMs < 320) {
              nextSpeaking = true;
            }
          }

          if (nextSpeaking !== lastSpeakSentRef.current) {
            lastSpeakSentRef.current = nextSpeaking;
            setIsSpeaking(nextSpeaking);
            void postVoice({
              type: "STATE",
              speaking: nextSpeaking,
            }).catch(() => {});
          }
        }, 120);
      } catch {
        // VAD optional if AudioContext blocked
      }
    },
    [postVoice]
  );

  const joinVoice = useCallback(async () => {
    if (joinedRef.current || connecting) return;
    setConnecting(true);
    setNoticeVi(null);

    try {
      let acquiredMic = false;
      let stream: MediaStream | null = null;

      if (
        typeof navigator !== "undefined" &&
        navigator.mediaDevices &&
        typeof navigator.mediaDevices.getUserMedia === "function"
      ) {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
            video: false,
          });
          acquiredMic = stream.getAudioTracks().length > 0;
        } catch (err: unknown) {
          const name = err instanceof DOMException ? err.name : "";
          if (name === "NotAllowedError" || name === "PermissionDeniedError") {
            setNoticeVi(
              "Trình duyệt chưa cấp quyền micro — bạn đang ở chế độ Chỉ nghe."
            );
          } else {
            setNoticeVi(
              "Không tìm thấy micro khả dụng — bạn đang ở chế độ Chỉ nghe."
            );
          }
        }
      } else {
        setNoticeVi(
          "Môi trường không hỗ trợ thu micro (cần HTTPS hoặc localhost) — đang ở chế độ Chỉ nghe."
        );
      }

      localStreamRef.current = stream;
      setHasMic(acquiredMic);

      const initialMuted = !acquiredMic || pttModeRef.current;
      setMuted(initialMuted);
      syncTrackEnabled(initialMuted);

      const data = await postVoice({
        type: "JOIN",
        seatNo: seatNoRef.current,
        muted: initialMuted,
      });

      joinedRef.current = true;
      setJoined(true);
      if (Array.isArray(data?.participants)) {
        setParticipants(data.participants);
        await reconcileMesh(data.participants as VoiceParticipant[]);
      }

      if (acquiredMic && stream) {
        startVadLoop(stream);
      }
    } catch (err: unknown) {
      teardownMediaAndPeers();
      setNoticeVi(
        err instanceof Error
          ? err.message
          : "Không thể tham gia kênh đàm thoại."
      );
    } finally {
      setConnecting(false);
    }
  }, [
    connecting,
    postVoice,
    reconcileMesh,
    startVadLoop,
    syncTrackEnabled,
    teardownMediaAndPeers,
  ]);

  const leaveVoice = useCallback(async () => {
    const wasJoined = joinedRef.current;
    joinedRef.current = false;
    setJoined(false);
    setMuted(false);
    teardownMediaAndPeers();

    if (wasJoined) {
      try {
        const data = await postVoice({ type: "LEAVE" });
        if (Array.isArray(data?.participants)) {
          setParticipants(data.participants);
        }
      } catch {
        // ignore leave network failure
      }
    }
  }, [postVoice, teardownMediaAndPeers]);

  const toggleMute = useCallback(() => {
    if (!joinedRef.current || !hasMicRef.current) return;
    if (pttModeRef.current) {
      // Switching out of PTT mode back to open mic when tapping quick mute
      setPttModeState(false);
      setPttActive(false);
    }
    const nextMuted = !mutedRef.current;
    setMuted(nextMuted);
    syncTrackEnabled(nextMuted);
    if (nextMuted && lastSpeakSentRef.current) {
      lastSpeakSentRef.current = false;
      setIsSpeaking(false);
    }
    void postVoice({
      type: "STATE",
      muted: nextMuted,
      ...(nextMuted ? { speaking: false } : {}),
    }).catch(() => {});
  }, [postVoice, syncTrackEnabled]);

  const setPttMode = useCallback(
    (enabled: boolean) => {
      setPttModeState(enabled);
      setPttActive(false);
      if (!joinedRef.current || !hasMicRef.current) return;
      const nextMuted = enabled;
      setMuted(nextMuted);
      syncTrackEnabled(nextMuted);
      if (nextMuted && lastSpeakSentRef.current) {
        lastSpeakSentRef.current = false;
        setIsSpeaking(false);
      }
      void postVoice({
        type: "STATE",
        muted: nextMuted,
        ...(nextMuted ? { speaking: false } : {}),
      }).catch(() => {});
    },
    [postVoice, syncTrackEnabled]
  );

  const setPttPressed = useCallback(
    (pressed: boolean) => {
      if (!joinedRef.current || !hasMicRef.current || !pttModeRef.current) return;
      if (pressed === pttActiveRef.current) return;
      setPttActive(pressed);
      const nextMuted = !pressed;
      setMuted(nextMuted);
      syncTrackEnabled(nextMuted);
      if (nextMuted && lastSpeakSentRef.current) {
        lastSpeakSentRef.current = false;
        setIsSpeaking(false);
      }
      void postVoice({
        type: "STATE",
        muted: nextMuted,
        ...(nextMuted ? { speaking: false } : {}),
      }).catch(() => {});
    },
    [postVoice, syncTrackEnabled]
  );

  const toggleDeafen = useCallback(() => {
    const next = !deafenedRef.current;
    setDeafened(next);
    syncAudioElementsMute(next, localMutedRef.current);
  }, [syncAudioElementsMute]);

  const toggleLocalMutePeer = useCallback(
    (peerActorId: string) => {
      setLocalMutedPeers((prev) => {
        const next = new Set(prev);
        if (next.has(peerActorId)) next.delete(peerActorId);
        else next.add(peerActorId);
        syncAudioElementsMute(deafenedRef.current, next);
        return next;
      });
    },
    [syncAudioElementsMute]
  );

  // Space-to-talk shortcut in PTT mode (ignored when typing in inputs/chat)
  useEffect(() => {
    if (!joined || !pttMode || !hasMic || pttDisabled) return;

    const isEditableTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        target.isContentEditable
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat || isEditableTarget(e.target)) return;
      e.preventDefault();
      setPttPressed(true);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      if (pttActiveRef.current) {
        e.preventDefault();
        setPttPressed(false);
      }
    };

    const onBlur = () => {
      setPttPressed(false);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      setPttPressed(false);
    };
  }, [hasMic, joined, pttDisabled, pttMode, setPttPressed]);

  // Keepalive heartbeat + unload beacon cleanup while joined
  useEffect(() => {
    if (!joined) return;
    const hbTimer = window.setInterval(() => {
      void postVoice({ type: "HEARTBEAT" }).catch(() => {});
    }, 20_000);

    const onUnload = () => {
      if (!joinedRef.current) return;
      try {
        const curActor = actorRef.current;
        const blob = new Blob(
          [
            JSON.stringify({
              type: "LEAVE",
              ...(curActor ? { displayName: curActor.displayName } : {}),
            }),
          ],
          { type: "application/json" }
        );
        navigator.sendBeacon(`/api/rooms/${roomCodeRef.current}/voice`, blob);
      } catch {
        // ignore
      }
    };

    window.addEventListener("pagehide", onUnload);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      window.clearInterval(hbTimer);
      window.removeEventListener("pagehide", onUnload);
      window.removeEventListener("beforeunload", onUnload);
    };
  }, [joined, postVoice]);

  // Cleanup all streams and peers when leaving room page
  useEffect(() => {
    return () => {
      teardownMediaAndPeers();
    };
  }, [teardownMediaAndPeers]);

  return {
    joined,
    connecting,
    hasMic,
    muted,
    deafened,
    isSpeaking,
    pttMode,
    pttActive,
    participants,
    localMutedPeers,
    noticeVi,
    clearNotice: useCallback(() => setNoticeVi(null), []),
    joinVoice,
    leaveVoice,
    toggleMute,
    toggleDeafen,
    setPttMode,
    setPttPressed,
    toggleLocalMutePeer,
    handleVoiceBusEvent,
  };
}
