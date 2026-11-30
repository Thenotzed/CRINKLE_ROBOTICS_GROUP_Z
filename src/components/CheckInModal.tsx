"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
  ChevronDown,
  Globe2,
  Loader2,
  Lock,
  MapPin,
  MessageCircleHeart,
  Mic,
  Navigation,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Square,
  Upload,
  UserPlus,
  X,
} from "lucide-react";
import { ALL, MEMBERS, MEMBER_IDS, SAVED_PLACES } from "@/lib/seed";
import { grabMedia } from "@/lib/media";
import type { CheckInKind, MemberId, Mood } from "@/lib/types";
import { Avatar } from "./Avatar";

export type PostCheckInPayload = {
  place: string;
  lat: number | null;
  lng: number | null;
  isLiveGps: boolean;
  kind: CheckInKind;
  dur: number;
  thumb: string | null;
  selfie: string | null;
  frames: string[];
  caption: string;
  audience: "all" | MemberId[];
  mood: Mood;
  why: string;
  gist: string;
  transcript?: string;
  careCue?: string;
  engine: string;
  file: File | null;
  to: MemberId | null;
};

type CheckInModalProps = {
  viewer: MemberId;
  directedTo: MemberId | null;
  onClose: () => void;
  onPost: (payload: PostCheckInPayload) => void;
};

type ComposerMode = "voice" | "photo" | "quick";

const MAX_VOICE_SECONDS = 45;

const MODES: ComposerMode[] = ["voice", "photo", "quick"];
const MODE_TABS: Array<{
  id: ComposerMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "voice", label: "Speak", icon: Mic },
  { id: "photo", label: "Photo", icon: Camera },
  { id: "quick", label: "Quick Note", icon: MessageCircleHeart },
];

const QUICK_PRESETS = [
  { emoji: "😊", label: "I'm okay today!", text: "Okay lang ako today, wag kayo mag-alala!" },
  { emoji: "🍽️", label: "Just finished eating", text: "Kumain na ako, kumain na ba kayo?" },
  { emoji: "🏡", label: "Resting at home", text: "Nasa bahay lang, nagpapahinga." },
  { emoji: "❤️", label: "Miss you all!", text: "Miss ko na kayong lahat, ingat palagi!" },
] as const;

function snapshotVideoToDataUrl(
  video: HTMLVideoElement,
  maxDim: number
): string | null {
  try {
    const w0 = video.videoWidth;
    const h0 = video.videoHeight;
    if (!w0 || !h0) return null;
    const canvas = document.createElement("canvas");
    const sc = Math.min(1, maxDim / Math.max(w0, h0));
    canvas.width = Math.max(1, Math.round(w0 * sc));
    canvas.height = Math.max(1, Math.round(h0 * sc));
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.78);
  } catch {
    return null;
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read audio"));
    };
    reader.onerror = () => reject(new Error("Could not read audio"));
    reader.readAsDataURL(blob);
  });
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function CheckInModal({
  viewer,
  directedTo,
  onClose,
  onPost,
}: CheckInModalProps) {
  const savedPlaces = SAVED_PLACES[viewer];
  const [mode, setMode] = useState<ComposerMode>(
    directedTo ? "voice" : "quick"
  );

  // Location & Audience (smart defaults, collapsible drawers)
  const [selectedPlaceName, setSelectedPlaceName] = useState<string>(
    savedPlaces[0]?.name || "Home"
  );
  const [gpsLocation, setGpsLocation] = useState<{
    lat: number;
    lng: number;
    label: string;
  } | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [showLocationPicker, setShowLocationPicker] = useState(false);

  const [audienceMode, setAudienceMode] = useState<"all" | "custom">(
    directedTo ? "custom" : "all"
  );
  const [selectedAudience, setSelectedAudience] = useState<MemberId[]>(
    directedTo ? [directedTo] : []
  );
  const [showAudiencePicker, setShowAudiencePicker] = useState(false);

  // Camera & Photo/Video state
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<"environment" | "user">(
    "environment"
  );
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [capturingSelfie, setCapturingSelfie] = useState(false);

  const [kind, setKind] = useState<CheckInKind>(
    directedTo ? "voice" : "text"
  );
  const [file, setFile] = useState<File | null>(null);
  const [thumb, setThumb] = useState<string | null>(null);
  const [selfie, setSelfie] = useState<string | null>(null);
  const [frames, setFrames] = useState<string[]>([]);
  const [durSec, setDurSec] = useState<number>(0);

  // Live Voice Recorder state
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [audioDataUrl, setAudioDataUrl] = useState<string | null>(null);
  const [audioPlaybackUrl, setAudioPlaybackUrl] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [waveBars, setWaveBars] = useState<number[]>(() =>
    Array.from({ length: 12 }, () => 18)
  );

  // Caption / Quick status
  const [caption, setCaption] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  // Refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const selfieInputRef = useRef<HTMLInputElement | null>(null);
  const audioFileInputRef = useRef<HTMLInputElement | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const waveRafRef = useRef<number>(0);
  const recordTimerRef = useRef<number>(0);
  const recordStartRef = useRef<number>(0);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const stopVoiceResources = useCallback(() => {
    window.clearInterval(recordTimerRef.current);
    cancelAnimationFrame(waveRafRef.current);
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setWaveBars(Array.from({ length: 12 }, () => 18));
  }, []);

  const stopRecording = useCallback(() => {
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== "inactive") {
      rec.stop();
    }
    setRecording(false);
    stopVoiceResources();
  }, [stopVoiceResources]);

  const startCamera = useCallback(
    async (facing: "environment" | "user") => {
      stopCamera();
      setCameraError(null);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facing } },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraActive(true);
      } catch {
        setCameraError(
          "Could not open the camera. You can choose a photo from your device instead."
        );
      }
    },
    [stopCamera]
  );

  useEffect(() => {
    if (mode === "photo" && cameraOpen) {
      void startCamera(cameraFacing);
    } else {
      stopCamera();
    }
    return () => stopCamera();
  }, [mode, cameraOpen, cameraFacing, startCamera, stopCamera]);

  useEffect(() => {
    return () => {
      stopCamera();
      stopVoiceResources();
      if (audioPlaybackUrl) {
        URL.revokeObjectURL(audioPlaybackUrl);
      }
    };
  }, [stopCamera, stopVoiceResources, audioPlaybackUrl]);

  const clearVoiceNote = () => {
    if (audioPlaybackUrl) URL.revokeObjectURL(audioPlaybackUrl);
    setAudioPlaybackUrl(null);
    setAudioDataUrl(null);
    setRecordSeconds(0);
    setDurSec(0);
    setFile(null);
    setVoiceError(null);
  };

  const startRecording = async () => {
    setVoiceError(null);
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setVoiceError(
        "Voice recording isn't supported in this browser. You can upload an audio file instead."
      );
      return;
    }

    clearVoiceNote();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;

      const preferredMime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : MediaRecorder.isTypeSupported("audio/mp4")
            ? "audio/mp4"
            : "";

      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const mimeType = recorder.mimeType || preferredMime || "audio/webm";
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        const elapsed = Math.max(
          1,
          Math.round((Date.now() - recordStartRef.current) / 1000)
        );
        setDurSec(elapsed);
        setRecordSeconds(elapsed);

        if (blob.size > 0) {
          const ext = mimeType.includes("mp4") ? "m4a" : "webm";
          const recordedFile = new File([blob], `voice-note.${ext}`, {
            type: mimeType.split(";")[0],
          });
          setFile(recordedFile);
          setKind("voice");
          setAudioPlaybackUrl(URL.createObjectURL(blob));
          try {
            const dataUrl = await blobToDataUrl(blob);
            setAudioDataUrl(dataUrl);
          } catch {
            setAudioDataUrl(null);
          }
        }
      };

      // Live audio waveform bars via Web Audio API
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          src.connect(analyser);
          const data = new Uint8Array(analyser.frequencyBinCount);

          const drawWave = () => {
            analyser.getByteFrequencyData(data);
            const bars = Array.from({ length: 12 }, (_, i) => {
              const sample = data[i + 1] ?? 0;
              return Math.max(16, Math.min(100, Math.round((sample / 255) * 100)));
            });
            setWaveBars(bars);
            waveRafRef.current = requestAnimationFrame(drawWave);
          };
          waveRafRef.current = requestAnimationFrame(drawWave);
        }
      } catch {
        // Fallback gentle animated bars if AudioContext is blocked
      }

      recordStartRef.current = Date.now();
      setRecordSeconds(0);
      setRecording(true);
      recorder.start(250);

      recordTimerRef.current = window.setInterval(() => {
        const sec = Math.floor((Date.now() - recordStartRef.current) / 1000);
        setRecordSeconds(sec);
        if (sec >= MAX_VOICE_SECONDS) {
          stopRecording();
        }
      }, 250);
    } catch {
      stopVoiceResources();
      setVoiceError(
        "Microphone permission was blocked. Allow mic access or choose an audio file below."
      );
    }
  };

  const handleAudioFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    clearVoiceNote();
    setFile(picked);
    setKind("voice");
    setAudioPlaybackUrl(URL.createObjectURL(picked));
    setDurSec(10);
    try {
      const dataUrl = await blobToDataUrl(picked);
      setAudioDataUrl(dataUrl);
    } catch {
      setAudioDataUrl(null);
    }
  };

  const handleCaptureSnapshot = () => {
    const video = videoRef.current;
    if (!video) return;
    const dataUrl = snapshotVideoToDataUrl(video, 720);
    if (!dataUrl) return;

    if (capturingSelfie) {
      setSelfie(dataUrl);
      setCapturingSelfie(false);
      setCameraOpen(false);
      stopCamera();
      return;
    }

    setThumb(dataUrl);
    setFrames([dataUrl]);
    setKind("photo");
    setDurSec(0);
    setCameraOpen(false);
    stopCamera();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    setExtracting(true);
    setStatusNote(
      picked.type.startsWith("video/")
        ? "Preparing your video…"
        : "Preparing your photo…"
    );
    try {
      const result = await grabMedia(picked);
      setFile(picked);
      setKind(picked.type.startsWith("video/") ? "video" : "photo");
      setThumb(result.thumb);
      setFrames(result.frames);
      setDurSec(result.dur);
      setStatusNote(null);
    } catch {
      setStatusNote("Could not read that file. Please try another photo or video.");
    } finally {
      setExtracting(false);
    }
  };

  const handleSelfieFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    try {
      const result = await grabMedia(picked);
      if (result.thumb) setSelfie(result.thumb);
    } catch {
      // ignore
    }
  };

  const handleUseLiveGps = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsError("Location isn't available on this device.");
      return;
    }
    setGpsLoading(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        setGpsLocation({ lat, lng, label: "My Current Location" });
        setGpsLoading(false);
        setShowLocationPicker(false);
      },
      () => {
        setGpsError("Couldn't get GPS right now — using your saved place instead.");
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  const toggleAudienceMember = (id: MemberId) => {
    setAudienceMode("custom");
    setSelectedAudience((prev) => {
      const next = prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [...prev, id];
      if (next.length === 0) {
        setAudienceMode("all");
      }
      return next;
    });
  };

  const switchMode = (nextMode: ComposerMode) => {
    if (recording) stopRecording();
    if (cameraOpen) {
      setCameraOpen(false);
      stopCamera();
    }
    setMode(nextMode);
    if (nextMode === "voice") setKind("voice");
    else if (nextMode === "photo") setKind(frames.length > 1 ? "video" : "photo");
    else setKind("text");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || extracting) return;
    if (recording) {
      stopRecording();
      return;
    }

    setSubmitting(true);
    setStatusNote(
      audioDataUrl
        ? "Listening to your voice note…"
        : "Sharing with your family…"
    );

    const saved =
      savedPlaces.find((p) => p.name === selectedPlaceName) || savedPlaces[0];
    const finalPlace = gpsLocation ? gpsLocation.label : saved.name;
    const finalLat = gpsLocation ? gpsLocation.lat : saved.lat;
    const finalLng = gpsLocation ? gpsLocation.lng : saved.lng;

    const finalKind: CheckInKind =
      mode === "voice"
        ? "voice"
        : mode === "quick"
          ? "text"
          : kind === "video"
            ? "video"
            : thumb
              ? "photo"
              : "text";

    const fallbackCaption =
      caption.trim() ||
      (mode === "quick" ? QUICK_PRESETS[0].text : "");

    try {
      const res = await fetch("/api/analyze-checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          posterName: MEMBERS[viewer].name,
          posterRole: MEMBERS[viewer].role,
          place: finalPlace,
          caption: fallbackCaption,
          kind: finalKind,
          image: mode === "photo" ? thumb : null,
          frames: mode === "photo" ? frames : [],
          audio: mode === "voice" ? audioDataUrl : null,
        }),
      });
      const data = await res.json();

      const audience: "all" | MemberId[] =
        audienceMode === "all" ? ALL : [...selectedAudience];

      onPost({
        place: finalPlace,
        lat: finalLat,
        lng: finalLng,
        isLiveGps: Boolean(gpsLocation),
        kind: finalKind,
        dur: finalKind === "voice" ? durSec || recordSeconds || 5 : durSec,
        thumb: mode === "photo" ? thumb || saved.photoUrl : saved.photoUrl,
        selfie: mode === "photo" ? selfie : null,
        frames: mode === "photo" ? frames : [],
        caption: fallbackCaption,
        audience,
        mood: data.mood || "content",
        why: data.why || "Shared check-in",
        gist:
          data.gist ||
          `${MEMBERS[viewer].name} checked in from ${finalPlace}.`,
        transcript: data.transcript,
        careCue: data.careCue,
        engine: data.engine || "Gemini",
        file: mode === "voice" || mode === "photo" ? file : null,
        to: directedTo,
      });
    } catch {
      const audience: "all" | MemberId[] =
        audienceMode === "all" ? ALL : [...selectedAudience];
      onPost({
        place: finalPlace,
        lat: finalLat,
        lng: finalLng,
        isLiveGps: Boolean(gpsLocation),
        kind: finalKind,
        dur: finalKind === "voice" ? durSec || recordSeconds || 5 : durSec,
        thumb: mode === "photo" ? thumb || saved.photoUrl : saved.photoUrl,
        selfie: mode === "photo" ? selfie : null,
        frames: mode === "photo" ? frames : [],
        caption: fallbackCaption,
        audience,
        mood: "content",
        why: "Shared check-in",
        gist: fallbackCaption
          ? `${MEMBERS[viewer].name} checked in from ${finalPlace}: “${fallbackCaption}”`
          : `${MEMBERS[viewer].name} checked in from ${finalPlace}.`,
        engine: "Taglish Fallback Rules",
        file: mode === "voice" || mode === "photo" ? file : null,
        to: directedTo,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const otherMembers = MEMBER_IDS.filter((id) => id !== viewer);
  const currentPlaceLabel = gpsLocation ? gpsLocation.label : selectedPlaceName;
  const currentAudienceLabel =
    audienceMode === "all"
      ? "Everyone"
      : selectedAudience.map((id) => MEMBERS[id].name.split(" ")[0]).join(", ");

  const canSubmit =
    !submitting &&
    !extracting &&
    !recording &&
    (mode === "quick"
      ? true
      : mode === "voice"
        ? Boolean(audioPlaybackUrl || caption.trim())
        : Boolean(thumb || caption.trim()));

  return (
    <div
      className="animate-backdrop-in fixed inset-0 z-[1200] flex items-end justify-center bg-slate-950/55 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Check In"
    >
      <div className="animate-sheet-up flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        {/* Header — Large, Clear, Warm */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-3">
            <Avatar id={viewer} size={40} />
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                {directedTo
                  ? `Voice Note to ${MEMBERS[directedTo].name}`
                  : "Say Hello to Family"}
              </h2>
              <p className="text-xs font-medium text-slate-500">
                Posting as {MEMBERS[viewer].name}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              if (recording) stopRecording();
              onClose();
            }}
            aria-label="Close check-in"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-700 transition hover:bg-slate-200 active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 space-y-4 overflow-y-auto px-5 py-4"
        >
          {/* 3 Big, Senior-Friendly Mode Cards (sliding selection thumb) */}
          <div
            className="relative grid grid-cols-3 gap-1 rounded-[22px] bg-slate-100 p-1"
            role="tablist"
            aria-label="Choose how to check in"
          >
            <span
              aria-hidden="true"
              className="segment-thumb absolute top-1 bottom-1 left-1 w-[calc((100%-1rem)/3)] rounded-[18px] bg-white shadow-[0_4px_14px_-4px_rgba(15,23,42,0.18)] ring-2 ring-primary"
              style={{
                transform: `translateX(calc(${MODES.indexOf(mode)} * (100% + 0.25rem)))`,
              }}
            />
            {MODE_TABS.map(({ id, label, icon: Icon }) => {
              const active = mode === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => switchMode(id)}
                  className={`relative z-10 flex min-h-[74px] flex-col items-center justify-center gap-1.5 rounded-[18px] px-2 py-3 text-sm font-bold transition-[color,transform] duration-200 active:scale-95 ${
                    active ? "text-primary-ink" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Icon
                    className={`h-6 w-6 transition-transform duration-300 ease-[cubic-bezier(0.34,1.36,0.64,1)] ${
                      active ? "scale-110" : "scale-100"
                    }`}
                  />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {/* MODE 1: SPEAK (LIVE VOICE-NOTE + MULTIMODAL AUDIO AI) */}
          {mode === "voice" && (
            <div className="animate-fade-up space-y-3">
              <input
                ref={audioFileInputRef}
                type="file"
                accept="audio/*"
                onChange={handleAudioFileUpload}
                className="hidden"
              />

              <div className="flex flex-col items-center rounded-3xl border border-primary-line/60 bg-gradient-to-b from-primary-soft to-white px-4 py-6 text-center">
                {!audioPlaybackUrl ? (
                  <>
                    <div className="relative flex items-center justify-center">
                      {recording && (
                        <>
                          <span className="animate-live-pulse pointer-events-none absolute h-24 w-24 rounded-full bg-red-500/35" />
                          <span
                            className="animate-live-pulse pointer-events-none absolute h-24 w-24 rounded-full bg-red-400/25"
                            style={{ animationDelay: "0.7s" }}
                          />
                        </>
                      )}
                      <button
                        type="button"
                        onClick={recording ? stopRecording : startRecording}
                        aria-label={
                          recording
                            ? "Stop recording voice note"
                            : "Tap to start speaking"
                        }
                        className={`relative z-10 flex h-[88px] w-[88px] items-center justify-center rounded-full shadow-xl transition-[background-color,box-shadow,transform] duration-300 ease-[cubic-bezier(0.34,1.36,0.64,1)] active:scale-90 ${
                          recording
                            ? "scale-95 bg-red-600 text-white shadow-red-500/40"
                            : "bg-primary text-on-brand shadow-primary/40 hover:scale-105 hover:bg-primary-hover"
                        }`}
                      >
                        {recording ? (
                          <Square className="animate-pop h-8 w-8 fill-white" />
                        ) : (
                          <Mic className="animate-pop h-9 w-9" />
                        )}
                      </button>
                    </div>

                    <p className="mt-4 text-base font-extrabold text-slate-900">
                      {recording
                        ? `Listening… ${formatTimer(recordSeconds)}`
                        : "Tap the button and speak"}
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      {recording
                        ? "Tap the red square when you're done"
                        : "Tagalog, English, or Taglish — no typing needed"}
                    </p>

                    {/* Live Animated Waveform Bars */}
                    <div
                      className="mt-4 flex h-10 items-center justify-center gap-1.5"
                      aria-hidden="true"
                    >
                      {waveBars.map((height, idx) => (
                        <span
                          key={idx}
                          className={`w-1.5 rounded-full transition-[height,background-color] duration-100 ease-out ${
                            recording ? "bg-red-500" : "bg-primary-line"
                          }`}
                          style={{
                            height: `${recording ? height : 18}%`,
                          }}
                        />
                      ))}
                    </div>

                    {!recording && (
                      <button
                        type="button"
                        onClick={() => audioFileInputRef.current?.click()}
                        className="mt-3 text-xs font-semibold text-slate-500 underline underline-offset-2 hover:text-slate-700"
                      >
                        Or choose an audio file
                      </button>
                    )}
                  </>
                ) : (
                  <div className="animate-fade-up w-full space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary/30 px-3 py-1 text-xs font-bold text-secondary-ink">
                        <Check className="h-3.5 w-3.5" />
                        Voice note ready ({formatTimer(durSec || recordSeconds)})
                      </span>
                      <button
                        type="button"
                        onClick={clearVoiceNote}
                        className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Record again
                      </button>
                    </div>
                    <audio
                      src={audioPlaybackUrl}
                      controls
                      className="w-full"
                    />
                    <p className="text-xs text-slate-500">
                      Gemini will gently summarize and transcribe your voice note for family.
                    </p>
                  </div>
                )}

                {voiceError && (
                  <p className="mt-3 animate-fade-up rounded-xl bg-highlight-soft px-3 py-2 text-xs font-medium text-highlight-ink ring-1 ring-highlight-line">
                    {voiceError}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* MODE 2: PHOTO / VIDEO */}
          {mode === "photo" && (
            <div className="animate-fade-up space-y-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*"
                onChange={handleFileChange}
                className="hidden"
              />
              <input
                ref={selfieInputRef}
                type="file"
                accept="image/*"
                capture="user"
                onChange={handleSelfieFileChange}
                className="hidden"
              />

              {cameraOpen ? (
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-slate-900">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    autoPlay
                    className="h-full w-full object-cover"
                  />
                  {capturingSelfie && (
                    <span className="absolute top-3 left-3 animate-fade-up rounded-full bg-primary px-3 py-1 text-xs font-bold text-on-brand shadow">
                      Take your selfie
                    </span>
                  )}
                  {!cameraActive && !cameraError && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-white/80">
                      <Loader2 className="h-7 w-7 animate-spin" />
                      <span className="mt-2 text-sm">Opening camera…</span>
                    </div>
                  )}
                  {cameraError && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center p-5 text-center text-sm text-slate-200">
                      <Camera className="mb-2 h-8 w-8 text-slate-400" />
                      <p>{cameraError}</p>
                      <button
                        type="button"
                        onClick={() => {
                          setCameraOpen(false);
                          fileInputRef.current?.click();
                        }}
                        className="mt-3 rounded-full bg-white px-4 py-2 text-sm font-bold text-slate-900"
                      >
                        Choose from Gallery
                      </button>
                    </div>
                  )}
                  {cameraActive && (
                    <div className="absolute inset-x-0 bottom-3 flex items-center justify-center gap-4">
                      <button
                        type="button"
                        onClick={() =>
                          setCameraFacing((f) =>
                            f === "environment" ? "user" : "environment"
                          )
                        }
                        aria-label="Flip camera"
                        className="flex h-11 w-11 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md"
                      >
                        <RefreshCw className="h-5 w-5" />
                      </button>
                      <button
                        type="button"
                        onClick={handleCaptureSnapshot}
                        aria-label="Take photo"
                        className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-white bg-primary text-on-brand shadow-lg transition active:scale-90"
                      >
                        <Camera className="h-7 w-7" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCameraOpen(false);
                          setCapturingSelfie(false);
                        }}
                        aria-label="Cancel camera"
                        className="flex h-11 w-11 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md"
                      >
                        <X className="h-5 w-5" />
                      </button>
                    </div>
                  )}
                </div>
              ) : thumb ? (
                <div className="animate-fade-up space-y-2.5">
                  <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={thumb}
                      alt="Check-in preview"
                      className="h-full w-full object-cover"
                    />
                    {selfie && (
                      <div className="animate-pop absolute top-3 left-3 h-20 w-16 overflow-hidden rounded-xl border-2 border-white shadow-lg">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={selfie}
                          alt="Selfie inset"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    )}
                    <div className="absolute right-2.5 bottom-2.5 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="rounded-full bg-slate-900/80 px-3.5 py-1.5 text-xs font-bold text-white backdrop-blur-md"
                      >
                        Change
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setThumb(null);
                          setFrames([]);
                          setFile(null);
                          setSelfie(null);
                        }}
                        className="rounded-full bg-slate-900/80 p-2 text-white backdrop-blur-md"
                        aria-label="Remove photo"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Gentle optional selfie pill (only shown once photo exists) */}
                  <div className="flex items-center justify-between rounded-2xl bg-slate-50 px-3.5 py-2.5">
                    <span className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                      <UserPlus className="h-4 w-4 text-primary-ink" />
                      {selfie ? "Selfie added!" : "Add a small selfie too? (optional)"}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setCapturingSelfie(true);
                        setCameraFacing("user");
                        setCameraOpen(true);
                      }}
                      className="rounded-full bg-white px-3 py-1 text-xs font-bold text-primary-ink shadow-xs ring-1 ring-slate-200 transition hover:bg-primary-soft active:scale-95"
                    >
                      {selfie ? "Retake" : "Add Selfie"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setCapturingSelfie(false);
                      setCameraFacing("environment");
                      setCameraOpen(true);
                    }}
                    className="flex min-h-[124px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 bg-slate-50 p-4 text-center transition hover:border-primary hover:bg-primary-soft active:scale-95"
                  >
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-on-brand shadow-md shadow-primary/30">
                      <Camera className="h-6 w-6" />
                    </span>
                    <span className="text-sm font-bold text-slate-900">
                      Take Photo
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={extracting}
                    className="flex min-h-[124px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 bg-slate-50 p-4 text-center transition hover:border-primary hover:bg-primary-soft active:scale-95 disabled:opacity-60"
                  >
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-800 text-white shadow-md">
                      {extracting ? (
                        <Loader2 className="h-6 w-6 animate-spin" />
                      ) : (
                        <Upload className="h-6 w-6" />
                      )}
                    </span>
                    <span className="text-sm font-bold text-slate-900">
                      {extracting ? "Loading…" : "Choose Photo"}
                    </span>
                  </button>
                </div>
              )}

              <textarea
                rows={2}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Add a short message (optional)…"
                className="w-full resize-none rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 transition-colors duration-150 focus:border-primary focus:bg-white focus:ring-4 focus:ring-primary/15 focus:outline-none"
              />
            </div>
          )}

          {/* MODE 3: QUICK NOTE (1-TAP SENIOR-FRIENDLY PRESETS) */}
          {mode === "quick" && (
            <div className="animate-fade-up space-y-3">
              <p className="text-sm font-bold text-slate-700">
                Tap a quick update:
              </p>
              <div className="grid grid-cols-2 gap-2">
                {QUICK_PRESETS.map((preset) => {
                  const selected = caption === preset.text;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setCaption(preset.text)}
                      className={`flex min-h-[60px] items-center gap-2.5 rounded-2xl border-2 px-3.5 py-2.5 text-left text-sm font-bold transition-[border-color,background-color,color,transform] duration-200 active:scale-95 ${
                        selected
                          ? "border-primary bg-primary-soft text-primary-ink shadow-xs"
                          : "border-slate-200 bg-white text-slate-800 hover:bg-slate-50"
                      }`}
                    >
                      <span
                        className={`text-xl leading-none transition-transform duration-300 ease-[cubic-bezier(0.34,1.36,0.64,1)] ${
                          selected ? "scale-125" : "scale-100"
                        }`}
                      >
                        {preset.emoji}
                      </span>
                      <span className="leading-tight">{preset.label}</span>
                    </button>
                  );
                })}
              </div>

              <textarea
                id="checkin-caption"
                rows={2}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Or type anything here in Tagalog or English…"
                className="w-full resize-none rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 transition-colors duration-150 focus:border-primary focus:bg-white focus:ring-4 focus:ring-primary/15 focus:outline-none"
              />
            </div>
          )}

          {/* COMPACT COLLAPSIBLE "WHERE & WHO" PILLS (Smart Defaults) */}
          <div className="space-y-2 rounded-2xl border border-slate-100 bg-slate-50/80 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowLocationPicker((o) => !o);
                  setShowAudiencePicker(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-bold text-slate-800 shadow-xs ring-1 ring-slate-200 transition hover:bg-slate-50 active:scale-95"
              >
                <MapPin className="h-3.5 w-3.5 text-primary-ink" />
                <span>{currentPlaceLabel}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
                    showLocationPicker ? "rotate-180" : ""
                  }`}
                />
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowAudiencePicker((o) => !o);
                  setShowLocationPicker(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-bold text-slate-800 shadow-xs ring-1 ring-slate-200 transition hover:bg-slate-50 active:scale-95"
              >
                {audienceMode === "all" ? (
                  <Globe2 className="h-3.5 w-3.5 text-secondary-ink" />
                ) : (
                  <Lock className="h-3.5 w-3.5 text-primary-ink" />
                )}
                <span>{currentAudienceLabel}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
                    showAudiencePicker ? "rotate-180" : ""
                  }`}
                />
              </button>
            </div>

            <div
              className={`collapse-grid ${showLocationPicker ? "is-open" : ""}`}
              inert={!showLocationPicker}
            >
              <div>
              <div className="space-y-2 pt-2">
                <div className="flex flex-wrap gap-1.5">
                  {savedPlaces.map((p) => {
                    const active = !gpsLocation && selectedPlaceName === p.name;
                    return (
                      <button
                        key={p.name}
                        type="button"
                        onClick={() => {
                          setGpsLocation(null);
                          setSelectedPlaceName(p.name);
                          setShowLocationPicker(false);
                        }}
                        className={`rounded-full px-3.5 py-2 text-xs font-bold transition active:scale-95 ${
                          active
                            ? "bg-slate-900 text-white"
                            : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        {p.name}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={handleUseLiveGps}
                    disabled={gpsLoading}
                    className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-3.5 py-2 text-xs font-bold text-primary-ink ring-1 ring-primary-line transition hover:bg-primary/25 active:scale-95 disabled:opacity-60"
                  >
                    {gpsLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Navigation className="h-3.5 w-3.5" />
                    )}
                    Use Current GPS
                  </button>
                </div>
                {gpsError && (
                  <p className="text-xs text-highlight-ink">{gpsError}</p>
                )}
              </div>
              </div>
            </div>

            <div
              className={`collapse-grid ${showAudiencePicker ? "is-open" : ""}`}
              inert={!showAudiencePicker}
            >
              <div>
              <div className="flex flex-wrap gap-1.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setAudienceMode("all");
                    setShowAudiencePicker(false);
                  }}
                  className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition active:scale-95 ${
                    audienceMode === "all"
                      ? "bg-primary text-on-brand"
                      : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <Globe2 className="h-3.5 w-3.5" />
                  Everyone
                </button>
                {otherMembers.map((id) => {
                  const picked =
                    audienceMode === "custom" && selectedAudience.includes(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => toggleAudienceMember(id)}
                      className={`flex items-center gap-1.5 rounded-full py-1.5 pr-3.5 pl-1.5 text-xs font-bold transition active:scale-95 ${
                        picked
                          ? "bg-slate-900 text-white"
                          : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      <Avatar id={id} size={22} />
                      {MEMBERS[id].name}
                      {picked && <Check className="animate-pop h-3.5 w-3.5" />}
                    </button>
                  );
                })}
              </div>
              </div>
            </div>
          </div>

          {statusNote && (
            <div
              key={statusNote}
              className="animate-fade-up flex items-center gap-2 rounded-2xl bg-primary-soft px-3.5 py-2.5 text-xs font-semibold text-on-brand ring-1 ring-primary-line"
            >
              <Sparkles className="h-4 w-4 shrink-0 animate-pulse text-primary-ink" />
              {statusNote}
            </div>
          )}

          {/* Giant Unmistakable Submit Button */}
          <button
            type="submit"
            disabled={!canSubmit}
            className="bg-brand-gradient flex h-14 w-full items-center justify-center gap-2 rounded-2xl text-base font-extrabold shadow-lg shadow-primary/35 transition-[transform,box-shadow,opacity,filter] duration-200 hover:brightness-[1.04] hover:shadow-xl active:scale-[0.98] disabled:opacity-45 disabled:shadow-none"
          >
            {submitting ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                {audioDataUrl ? "Listening & Sharing…" : "Sharing…"}
              </>
            ) : (
              <>
                <Sparkles className="h-5 w-5" />
                {mode === "voice" ? "Send Voice Note" : "Share with Family"}
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
