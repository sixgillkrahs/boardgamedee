"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  computeVoicePollIntervalMs,
  type VoiceBusEvent,
  type VoiceParticipant,
  type VoiceSignalPayload,
} from "@/platform/voice-bus";

export type VoicePeerConnectionStatus = "connecting" | "connected" | "failed";

export interface VoiceAudioInputDevice {
  deviceId: string;
  label: string;
}

export interface VoicePeerAudioStats {
  bytesSent: number;
  bytesReceived: number;
  remoteAudioLevel: number;
}

const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
  { urls: "stun:stun2.l.google.com:19302" },
  { urls: "stun:stun.cloudflare.com:3478" },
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
  localMicLevel: number;
  pttMode: boolean;
  pttActive: boolean;
  participants: VoiceParticipant[];
  peerStates: Record<string, VoicePeerConnectionStatus>;
  peerAudioStats: Record<string, VoicePeerAudioStats>;
  audioInputDevices: VoiceAudioInputDevice[];
  selectedDeviceId: string;
  audioBlocked: boolean;
  localMutedPeers: ReadonlySet<string>;
  noticeVi: string | null;
  clearNotice: () => void;
  unlockAudio: () => void;
  playTestTone: () => void;
  selectAudioInput: (deviceId: string) => Promise<void>;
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
  const [localMicLevel, setLocalMicLevel] = useState(0);
  const [pttMode, setPttModeState] = useState(false);
  const [pttActive, setPttActive] = useState(false);
  const [participants, setParticipants] = useState<VoiceParticipant[]>([]);
  const [peerStates, setPeerStates] = useState<
    Record<string, VoicePeerConnectionStatus>
  >({});
  const [peerAudioStats, setPeerAudioStats] = useState<
    Record<string, VoicePeerAudioStats>
  >({});
  const [audioInputDevices, setAudioInputDevices] = useState<
    VoiceAudioInputDevice[]
  >([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState("");
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [localMutedPeers, setLocalMutedPeers] = useState<Set<string>>(
    () => new Set()
  );
  const [noticeVi, setNoticeVi] = useState<string | null>(null);

  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const peerJoinedAtRef = useRef<Map<string, number>>(new Map());
  const iceRestartedPeersRef = useRef<Set<string>>(new Set());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const audioElsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const localStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const vadTimerRef = useRef<number | null>(null);
  const quickPollTimerRef = useRef<number | null>(null);
  const pollNowRef = useRef<(() => Promise<void>) | null>(null);
  const lastSpeakSentRef = useRef(false);
  const lastMicLevelRef = useRef(0);
  const lastSignalIdRef = useRef(0);
  const seenSignalIdsRef = useRef<Set<number>>(new Set());
  const myActorIdRef = useRef<string | null>(actor?.id ?? null);

  if (actor?.id) {
    myActorIdRef.current = actor.id;
  }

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
  const peerStatesRef = useRef(peerStates);
  peerStatesRef.current = peerStates;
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

  const ensureAudioContext = useCallback((): AudioContext | null => {
    if (typeof window === "undefined") return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
      try {
        audioCtxRef.current = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (audioCtxRef.current.state === "suspended") {
      void audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  }, []);

  const attemptPlayAudio = useCallback((el: HTMLAudioElement) => {
    el.play()
      .then(() => {
        setAudioBlocked(false);
      })
      .catch(() => {
        setAudioBlocked(true);
      });
  }, []);

  const unlockAudio = useCallback(() => {
    ensureAudioContext();
    for (const el of audioElsRef.current.values()) {
      attemptPlayAudio(el);
    }
    setAudioBlocked(false);
  }, [attemptPlayAudio, ensureAudioContext]);

  const playTestTone = useCallback(() => {
    unlockAudio();
    const ctx = ensureAudioContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.14);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.12, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.23);
    } catch {
      // ignore audio context error
    }
  }, [ensureAudioContext, unlockAudio]);

  const scheduleQuickPoll = useCallback((delayMs = 450) => {
    if (!joinedRef.current) return;
    if (quickPollTimerRef.current !== null) return;
    quickPollTimerRef.current = window.setTimeout(() => {
      quickPollTimerRef.current = null;
      if (joinedRef.current && pollNowRef.current) {
        void pollNowRef.current();
      }
    }, delayMs);
  }, []);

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

  const setSinglePeerState = useCallback(
    (peerId: string, status: VoicePeerConnectionStatus | null) => {
      setPeerStates((prev) => {
        if (status === null) {
          if (!(peerId in prev)) return prev;
          const copy = { ...prev };
          delete copy[peerId];
          return copy;
        }
        if (prev[peerId] === status) return prev;
        return { ...prev, [peerId]: status };
      });
    },
    []
  );

  const closePeer = useCallback(
    (peerId: string) => {
      const pc = peersRef.current.get(peerId);
      if (pc) {
        try {
          pc.onicecandidate = null;
          pc.ontrack = null;
          pc.onconnectionstatechange = null;
          pc.oniceconnectionstatechange = null;
          pc.close();
        } catch {
          // ignore
        }
        peersRef.current.delete(peerId);
      }
      peerJoinedAtRef.current.delete(peerId);
      iceRestartedPeersRef.current.delete(peerId);
      pendingIceRef.current.delete(peerId);
      setSinglePeerState(peerId, null);
      setPeerAudioStats((prev) => {
        if (!(peerId in prev)) return prev;
        const copy = { ...prev };
        delete copy[peerId];
        return copy;
      });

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
    },
    [setSinglePeerState]
  );

  const stopVad = useCallback(() => {
    if (vadTimerRef.current !== null) {
      window.clearInterval(vadTimerRef.current);
      vadTimerRef.current = null;
    }
    lastMicLevelRef.current = 0;
    setLocalMicLevel(0);
  }, []);

  const teardownMediaAndPeers = useCallback(() => {
    stopVad();
    if (quickPollTimerRef.current !== null) {
      window.clearTimeout(quickPollTimerRef.current);
      quickPollTimerRef.current = null;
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
    seenSignalIdsRef.current.clear();
    lastSignalIdRef.current = 0;
    lastSpeakSentRef.current = false;
    setIsSpeaking(false);
    setHasMic(false);
    setPttActive(false);
    setAudioBlocked(false);
    setAudioInputDevices([]);
    setSelectedDeviceId("");
  }, [closePeer, stopVad]);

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

  const sendOfferToPeer = useCallback(
    async (
      peerId: string,
      pc: RTCPeerConnection,
      options?: { iceRestart?: boolean }
    ) => {
      try {
        const offer = await pc.createOffer(options);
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
          scheduleQuickPoll(450);
        }
      } catch {
        // ignore transient negotiation failure
      }
    },
    [postVoice, scheduleQuickPoll]
  );

  const ensurePeerConnection = useCallback(
    (peerId: string, isOfferer: boolean): RTCPeerConnection => {
      const existing = peersRef.current.get(peerId);
      if (existing) return existing;

      const pc = new RTCPeerConnection({ iceServers: getIceServers() });
      peersRef.current.set(peerId, pc);
      setSinglePeerState(peerId, "connecting");

      // Only the offerer adds tracks/transceivers upfront; answerer binds after setRemoteDescription
      if (isOfferer) {
        const stream = localStreamRef.current;
        if (stream && stream.getAudioTracks().length > 0) {
          for (const track of stream.getAudioTracks()) {
            pc.addTrack(track, stream);
          }
        } else {
          pc.addTransceiver("audio", { direction: "recvonly" });
        }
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
          audio.volume = 1;
          audio.setAttribute("playsinline", "true");
          // Avoid `display: none`, which suppresses audio playback in some mobile/Safari browsers
          audio.style.position = "fixed";
          audio.style.width = "1px";
          audio.style.height = "1px";
          audio.style.opacity = "0";
          audio.style.pointerEvents = "none";
          audio.style.left = "-9999px";
          document.body.appendChild(audio);
          audioElsRef.current.set(peerId, audio);
        }
        audio.srcObject = remoteStream;
        audio.muted =
          deafenedRef.current || localMutedRef.current.has(peerId);
        attemptPlayAudio(audio);

        ev.track.onunmute = () => {
          const el = audioElsRef.current.get(peerId);
          if (el) attemptPlayAudio(el);
        };
      };

      const handleConnState = () => {
        const st = pc.connectionState;
        const iceSt = pc.iceConnectionState;
        if (
          st === "connected" ||
          iceSt === "connected" ||
          iceSt === "completed"
        ) {
          setSinglePeerState(peerId, "connected");
          const el = audioElsRef.current.get(peerId);
          if (el) attemptPlayAudio(el);
          return;
        }
        if (st === "failed" || iceSt === "failed") {
          const myId = myActorIdRef.current;
          if (
            myId &&
            myId < peerId &&
            !iceRestartedPeersRef.current.has(peerId)
          ) {
            iceRestartedPeersRef.current.add(peerId);
            setSinglePeerState(peerId, "connecting");
            void sendOfferToPeer(peerId, pc, { iceRestart: true });
            return;
          }
          setSinglePeerState(peerId, "failed");
          return;
        }
        if (st !== "closed") {
          setSinglePeerState(peerId, "connecting");
        }
      };

      pc.onconnectionstatechange = handleConnState;
      pc.oniceconnectionstatechange = handleConnState;

      return pc;
    },
    [attemptPlayAudio, postVoice, sendOfferToPeer, setSinglePeerState]
  );

  const reconcileMesh = useCallback(
    async (roster: VoiceParticipant[]) => {
      if (!joinedRef.current) return;
      const myId = myActorIdRef.current;
      if (!myId) return;

      const remoteMap = new Map(
        roster
          .filter((p) => p.actorId !== myId)
          .map((p) => [p.actorId, p] as const)
      );

      for (const existingId of Array.from(peersRef.current.keys())) {
        const remote = remoteMap.get(existingId);
        if (!remote) {
          closePeer(existingId);
          continue;
        }
        const prevJoinedAt = peerJoinedAtRef.current.get(existingId);
        if (
          prevJoinedAt !== undefined &&
          remote.joinedAtMs > 0 &&
          prevJoinedAt !== remote.joinedAtMs
        ) {
          closePeer(existingId);
        }
      }

      for (const [peerId, remote] of remoteMap.entries()) {
        if (peersRef.current.has(peerId)) continue;
        peerJoinedAtRef.current.set(peerId, remote.joinedAtMs);
        const isOfferer = myId < peerId;
        const pc = ensurePeerConnection(peerId, isOfferer);
        if (isOfferer) {
          await sendOfferToPeer(peerId, pc);
        }
      }
    },
    [closePeer, ensurePeerConnection, sendOfferToPeer]
  );

  const handleIncomingSignal = useCallback(
    async (
      fromActorId: string,
      payload: VoiceSignalPayload,
      signalId?: number
    ) => {
      if (!joinedRef.current) return;
      const myId = myActorIdRef.current;
      if (!myId || fromActorId === myId) return;

      if (typeof signalId === "number" && signalId > 0) {
        if (seenSignalIdsRef.current.has(signalId)) return;
        seenSignalIdsRef.current.add(signalId);
        if (seenSignalIdsRef.current.size > 500) {
          const first = seenSignalIdsRef.current.values().next().value;
          if (typeof first === "number") {
            seenSignalIdsRef.current.delete(first);
          }
        }
        if (signalId > lastSignalIdRef.current) {
          lastSignalIdRef.current = signalId;
        }
      }

      const pc = ensurePeerConnection(fromActorId, myId < fromActorId);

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

          // Bind local mic track cleanly to the negotiated remote audio transceiver on the answerer
          const stream = localStreamRef.current;
          const track = stream?.getAudioTracks()[0];
          if (stream && track) {
            const audioTransceiver = pc
              .getTransceivers()
              .find((t) => t.receiver.track?.kind === "audio");
            if (audioTransceiver) {
              await audioTransceiver.sender.replaceTrack(track);
              if (audioTransceiver.direction !== "sendrecv") {
                audioTransceiver.direction = "sendrecv";
              }
            } else if (!pc.getSenders().some((s) => s.track === track)) {
              pc.addTrack(track, stream);
            }
          }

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
            scheduleQuickPoll(450);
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
    [ensurePeerConnection, flushPendingIce, postVoice, scheduleQuickPoll]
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
        void handleIncomingSignal(
          event.fromActorId,
          event.payload,
          event.signalId
        );
      }
    },
    [handleIncomingSignal, reconcileMesh]
  );

  const startVadLoop = useCallback(
    (stream: MediaStream) => {
      stopVad();
      const ctx = ensureAudioContext();
      if (!ctx) return;

      try {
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
          let level = 0;
          if (!effectivelyMuted) {
            analyser.getByteTimeDomainData(data);
            let sumSq = 0;
            for (let i = 0; i < data.length; i++) {
              const v = (data[i] - 128) / 128;
              sumSq += v * v;
            }
            const rms = Math.sqrt(sumSq / data.length);
            level = Math.min(100, Math.round(rms * 420));
            const now = Date.now();
            if (rms > 0.025) {
              lastLoudMs = now;
              nextSpeaking = true;
            } else if (lastSpeakSentRef.current && now - lastLoudMs < 320) {
              nextSpeaking = true;
            }
          }

          if (Math.abs(level - lastMicLevelRef.current) >= 4 || level === 0) {
            if (level !== lastMicLevelRef.current) {
              lastMicLevelRef.current = level;
              setLocalMicLevel(level);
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
    [ensureAudioContext, postVoice, stopVad]
  );

  const refreshAudioInputs = useCallback(async (activeStream: MediaStream) => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const inputs = devices
        .filter((d) => d.kind === "audioinput" && d.deviceId)
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label.trim() || `Micro ${idx + 1}`,
        }));
      setAudioInputDevices(inputs);
      const activeId =
        activeStream.getAudioTracks()[0]?.getSettings?.().deviceId ?? "";
      if (activeId) {
        setSelectedDeviceId(activeId);
      } else if (inputs[0]) {
        setSelectedDeviceId(inputs[0].deviceId);
      }
    } catch {
      // ignore enumeration errors
    }
  }, []);

  const selectAudioInput = useCallback(
    async (deviceId: string) => {
      if (!joinedRef.current || !deviceId) return;
      if (!navigator.mediaDevices?.getUserMedia) return;
      try {
        const nextStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            deviceId: { exact: deviceId },
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: false,
        });
        const newTrack = nextStream.getAudioTracks()[0];
        if (!newTrack) {
          for (const t of nextStream.getTracks()) t.stop();
          return;
        }
        newTrack.enabled = !mutedRef.current;

        const oldStream = localStreamRef.current;
        localStreamRef.current = nextStream;
        setHasMic(true);
        setSelectedDeviceId(deviceId);

        for (const pc of peersRef.current.values()) {
          const audioSender = pc
            .getSenders()
            .find((s) => s.track?.kind === "audio" || !s.track);
          if (audioSender) {
            await audioSender.replaceTrack(newTrack).catch(() => {});
          }
        }

        if (oldStream) {
          for (const t of oldStream.getTracks()) t.stop();
        }
        startVadLoop(nextStream);
      } catch {
        setNoticeVi("Không thể chuyển sang micro đã chọn.");
      }
    },
    [startVadLoop]
  );

  const joinVoice = useCallback(async () => {
    if (joinedRef.current || connecting) return;
    setConnecting(true);
    setNoticeVi(null);

    // Unlock audio output immediately inside the user click gesture (critical for Safari/iOS)
    ensureAudioContext();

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

      if (typeof data?.actorId === "string" && data.actorId) {
        myActorIdRef.current = data.actorId;
      }
      if (typeof data?.latestSignalId === "number") {
        lastSignalIdRef.current = data.latestSignalId;
      }

      joinedRef.current = true;
      setJoined(true);
      if (Array.isArray(data?.participants)) {
        setParticipants(data.participants);
        await reconcileMesh(data.participants as VoiceParticipant[]);
      }

      if (acquiredMic && stream) {
        startVadLoop(stream);
        void refreshAudioInputs(stream);
      }
      scheduleQuickPoll(400);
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
    ensureAudioContext,
    postVoice,
    reconcileMesh,
    refreshAudioInputs,
    scheduleQuickPoll,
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
    unlockAudio();
    if (pttModeRef.current) {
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
  }, [postVoice, syncTrackEnabled, unlockAudio]);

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
      if (pressed) unlockAudio();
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
    [postVoice, syncTrackEnabled, unlockAudio]
  );

  const toggleDeafen = useCallback(() => {
    unlockAudio();
    const next = !deafenedRef.current;
    setDeafened(next);
    syncAudioElementsMute(next, localMutedRef.current);
  }, [syncAudioElementsMute, unlockAudio]);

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

  // Sample WebRTC RTP byte counters & remote audio level every 1.5s while joined
  useEffect(() => {
    if (!joined) {
      setPeerAudioStats({});
      return;
    }
    const timer = window.setInterval(async () => {
      const entries = Array.from(peersRef.current.entries());
      if (entries.length === 0) return;

      const nextStats: Record<string, VoicePeerAudioStats> = {};
      for (const [peerId, pc] of entries) {
        try {
          const report = await pc.getStats();
          let bytesSent = 0;
          let bytesReceived = 0;
          let remoteAudioLevel = 0;
          report.forEach((stat) => {
            const rec = stat as unknown as Record<string, unknown>;
            if (
              rec.type === "outbound-rtp" &&
              (rec.kind === "audio" || rec.mediaType === "audio")
            ) {
              bytesSent += Number(rec.bytesSent ?? 0);
            } else if (
              rec.type === "inbound-rtp" &&
              (rec.kind === "audio" || rec.mediaType === "audio")
            ) {
              bytesReceived += Number(rec.bytesReceived ?? 0);
              const lvl = Number(rec.audioLevel ?? 0);
              if (lvl > remoteAudioLevel) remoteAudioLevel = lvl;
            }
          });
          nextStats[peerId] = { bytesSent, bytesReceived, remoteAudioLevel };
        } catch {
          // ignore stats error on closing peer
        }
      }
      setPeerAudioStats(nextStats);
    }, 1_500);

    return () => window.clearInterval(timer);
  }, [joined]);

  // Adaptive Postgres polling loop (cross-container signaling on Vercel Serverless)
  useEffect(() => {
    let cancelled = false;
    let timer: number | null = null;

    const runPoll = async () => {
      if (cancelled) return;
      try {
        const afterId = joinedRef.current ? lastSignalIdRef.current : 0;
        const res = await fetch(
          `/api/rooms/${roomCodeRef.current}/voice?afterId=${afterId}`,
          { cache: "no-store" }
        );
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          participants?: VoiceParticipant[];
          signals?: Array<{
            id: number;
            fromActorId: string;
            toActorId: string;
            payload: VoiceSignalPayload;
          }>;
          latestSignalId?: number;
        };

        if (Array.isArray(data.participants)) {
          setParticipants(data.participants);
          if (joinedRef.current) {
            await reconcileMesh(data.participants);
          }
        }
        if (joinedRef.current && Array.isArray(data.signals)) {
          for (const sig of data.signals) {
            await handleIncomingSignal(sig.fromActorId, sig.payload, sig.id);
          }
        }
        if (
          typeof data.latestSignalId === "number" &&
          data.latestSignalId > lastSignalIdRef.current
        ) {
          lastSignalIdRef.current = data.latestSignalId;
        }
      } catch {
        // ignore transient poll error
      }
    };

    pollNowRef.current = runPoll;

    const loop = async () => {
      if (cancelled) return;
      await runPoll();
      if (cancelled) return;

      const myId = myActorIdRef.current;
      const hasPendingPeers =
        joinedRef.current &&
        Array.from(peersRef.current.entries()).some(
          ([pid]) => pid !== myId && peerStatesRef.current[pid] !== "connected"
        );
      const delay = computeVoicePollIntervalMs({
        joined: joinedRef.current,
        hasPendingPeers,
      });
      timer = window.setTimeout(loop, delay);
    };

    const initialDelay = joined ? 500 : 1_200;
    timer = window.setTimeout(loop, initialDelay);

    return () => {
      cancelled = true;
      pollNowRef.current = null;
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [roomCode, joined, handleIncomingSignal, reconcileMesh]);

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

  // Unload beacon cleanup while joined (DB polling already refreshes lastSeenMs)
  useEffect(() => {
    if (!joined) return;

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
      window.removeEventListener("pagehide", onUnload);
      window.removeEventListener("beforeunload", onUnload);
    };
  }, [joined]);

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
    localMicLevel,
    pttMode,
    pttActive,
    participants,
    peerStates,
    peerAudioStats,
    audioInputDevices,
    selectedDeviceId,
    audioBlocked,
    localMutedPeers,
    noticeVi,
    clearNotice: useCallback(() => setNoticeVi(null), []),
    unlockAudio,
    playTestTone,
    selectAudioInput,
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
