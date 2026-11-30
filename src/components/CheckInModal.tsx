"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
  Film,
  Globe2,
  Loader2,
  Lock,
  MapPin,
  Mic,
  Navigation,
  RefreshCw,
  Sparkles,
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

export function CheckInModal({
  viewer,
  directedTo,
  onClose,
  onPost,
}: CheckInModalProps) {
  const savedPlaces = SAVED_PLACES[viewer];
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

  const [captureMode, setCaptureMode] = useState<"upload" | "camera">("upload");
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<"environment" | "user">(
    "environment"
  );
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [capturingSelfie, setCapturingSelfie] = useState(false);

  const [kind, setKind] = useState<CheckInKind>(
    directedTo ? "voice" : "photo"
  );
  const [file, setFile] = useState<File | null>(null);
  const [frames, setFrames] = useState<string[]>([]);
  const [thumb, setThumb] = useState<string | null>(null);
  const [selfie, setSelfie] = useState<string | null>(null);
  const [durSec, setDurSec] = useState<number>(0);
  const [extracting, setExtracting] = useState(false);

  const [caption, setCaption] = useState<string>("");
  const [audienceMode, setAudienceMode] = useState<"all" | "custom">(
    directedTo ? "custom" : "all"
  );
  const [selectedAudience, setSelectedAudience] = useState<MemberId[]>(
    directedTo ? [directedTo] : MEMBER_IDS.filter((id) => id !== viewer)
  );

  const [submitting, setSubmitting] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const selfieInputRef = useRef<HTMLInputElement | null>(null);

  const stopCameraTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const stopCamera = useCallback(() => {
    stopCameraTracks();
    setCameraActive(false);
  }, [stopCameraTracks]);

  useEffect(() => {
    if (captureMode !== "camera") {
      stopCameraTracks();
      return;
    }

    let cancelled = false;

    const run = async () => {
      stopCameraTracks();
      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        if (!cancelled) {
          setCameraActive(false);
          setCameraError(
            "Camera is not available in this browser. Use Upload Photo / Video instead."
          );
        }
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: cameraFacing } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        if (!cancelled) {
          setCameraError(null);
          setCameraActive(true);
        }
      } catch {
        if (!cancelled) {
          setCameraActive(false);
          setCameraError(
            "Camera permission denied or no camera device found. You can still upload a photo or video below."
          );
        }
      }
    };

    void run();

    return () => {
      cancelled = true;
      stopCameraTracks();
    };
  }, [captureMode, cameraFacing, stopCameraTracks]);

  const handleCaptureSnapshot = () => {
    const vid = videoRef.current;
    if (!vid || !cameraActive) return;
    const fullFrame = snapshotVideoToDataUrl(vid, 720);
    const previewThumb = snapshotVideoToDataUrl(vid, 420);
    if (!fullFrame || !previewThumb) return;

    if (capturingSelfie) {
      setSelfie(previewThumb);
      setCapturingSelfie(false);
      stopCamera();
      setCaptureMode("upload");
    } else {
      setThumb(previewThumb);
      setFrames([fullFrame]);
      setKind("photo");
      setFile(null);
      setDurSec(0);
      stopCamera();
      setCaptureMode("upload");
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    setExtracting(true);
    setStatusNote(
      picked.type.startsWith("video/")
        ? "Extracting 3 frames (15%, 50%, 85%) from video…"
        : "Processing image…"
    );
    try {
      const grabbed = await grabMedia(picked);
      setFile(picked);
      setFrames(grabbed.frames);
      setThumb(grabbed.thumb || grabbed.frames[0] || null);
      setDurSec(Math.round(grabbed.dur));
      if (picked.type.startsWith("video/")) {
        setKind("video");
      } else if (picked.type.startsWith("audio/")) {
        setKind("voice");
      } else {
        setKind("photo");
      }
    } finally {
      setExtracting(false);
      setStatusNote(null);
    }
  };

  const handleSelfieFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    const grabbed = await grabMedia(picked);
    if (grabbed.thumb || grabbed.frames[0]) {
      setSelfie(grabbed.thumb || grabbed.frames[0]);
    }
  };

  const handleUseLiveGps = () => {
    setGpsError(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsError("Geolocation is not supported in this browser.");
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        setGpsLocation({
          lat,
          lng,
          label: `Live GPS (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
        });
        setGpsLoading(false);
      },
      () => {
        setGpsLoading(false);
        setGpsError(
          "Could not access GPS permission. Choose one of your saved places instead."
        );
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const toggleAudienceMember = (id: MemberId) => {
    setAudienceMode("custom");
    setSelectedAudience((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (audienceMode === "custom" && selectedAudience.length === 0) {
      setStatusNote("Pick at least one family member or choose Everyone.");
      return;
    }

    stopCamera();
    setSubmitting(true);
    setStatusNote("Analyzing check-in with Gemini…");

    const saved =
      savedPlaces.find((p) => p.name === selectedPlaceName) || savedPlaces[0];
    const finalPlace = gpsLocation ? gpsLocation.label : saved.name;
    const finalLat = gpsLocation ? gpsLocation.lat : saved.lat;
    const finalLng = gpsLocation ? gpsLocation.lng : saved.lng;
    const finalKind: CheckInKind =
      directedTo && !thumb && !frames.length
        ? "voice"
        : thumb || frames.length
          ? kind
          : "text";

    try {
      const res = await fetch("/api/analyze-checkin", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          posterName: MEMBERS[viewer].name,
          posterRole: MEMBERS[viewer].role,
          place: finalPlace,
          caption,
          kind: finalKind,
          frames,
          image: frames[0] || thumb,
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
        dur: durSec || (finalKind === "voice" ? 15 : 0),
        thumb: thumb || saved.photoUrl,
        selfie,
        frames,
        caption,
        audience,
        mood: data.mood || "content",
        why: data.why || "Shared check-in",
        gist:
          data.gist ||
          `${MEMBERS[viewer].name} checked in from ${finalPlace}.`,
        engine: data.engine || "Gemini",
        file,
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
        dur: durSec,
        thumb: thumb || saved.photoUrl,
        selfie,
        frames,
        caption,
        audience,
        mood: "content",
        why: "Shared check-in",
        gist: caption
          ? `${MEMBERS[viewer].name} checked in from ${finalPlace}: “${caption}”`
          : `${MEMBERS[viewer].name} checked in from ${finalPlace}.`,
        engine: "Taglish Fallback Rules",
        file,
        to: directedTo,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const otherMembers = MEMBER_IDS.filter((id) => id !== viewer);

  return (
    <div
      className="animate-backdrop-in fixed inset-0 z-[1200] flex items-end justify-center bg-slate-950/55 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="New Check-In"
    >
      <div className="animate-sheet-up flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Avatar id={viewer} size={34} />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {directedTo
                  ? `Voice Note to ${MEMBERS[directedTo].name}`
                  : "Share a Moment"}
              </h2>
              <p className="text-xs text-slate-500">
                Posting as {MEMBERS[viewer].name}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="Close check-in composer"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 space-y-4 overflow-y-auto px-5 py-4"
        >
          {/* Capture Mode Switcher */}
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setCapturingSelfie(false);
                setCaptureMode("camera");
              }}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
                captureMode === "camera"
                  ? "bg-white text-[#007AFF] shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Camera className="h-4 w-4" />
              Live Camera
            </button>
            <button
              type="button"
              onClick={() => setCaptureMode("upload")}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
                captureMode === "upload"
                  ? "bg-white text-[#007AFF] shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Upload className="h-4 w-4" />
              Photo / Video File
            </button>
          </div>

          {/* Live Camera Viewfinder */}
          {captureMode === "camera" && (
            <div className="space-y-2">
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-slate-900">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  autoPlay
                  className="h-full w-full object-cover"
                />
                {capturingSelfie && (
                  <span className="absolute top-3 left-3 rounded-full bg-[#007AFF] px-2.5 py-1 text-[11px] font-semibold text-white shadow">
                    Capturing selfie inset…
                  </span>
                )}
                {!cameraActive && !cameraError && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-white/80">
                    <Loader2 className="h-6 w-6 animate-spin" />
                    <span className="mt-2 text-xs">Starting camera…</span>
                  </div>
                )}
                {cameraError && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-5 text-center text-xs text-slate-200">
                    <Camera className="mb-2 h-7 w-7 text-slate-400" />
                    <p>{cameraError}</p>
                    <button
                      type="button"
                      onClick={() => setCaptureMode("upload")}
                      className="mt-3 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-900"
                    >
                      Switch to File Upload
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
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md"
                    >
                      <RefreshCw className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleCaptureSnapshot}
                      aria-label="Take snapshot"
                      className="flex h-14 w-14 items-center justify-center rounded-full border-4 border-white bg-[#007AFF] text-white shadow-lg transition active:scale-90"
                    >
                      <Camera className="h-6 w-6" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Upload / Preview Surface */}
          {captureMode === "upload" && (
            <div className="space-y-2.5">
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

              {thumb ? (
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
                      className="rounded-full bg-slate-900/75 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-md"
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
                      className="rounded-full bg-slate-900/75 p-1.5 text-white backdrop-blur-md"
                      aria-label="Remove media"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 px-4 py-7 text-center transition hover:border-[#007AFF]/50 hover:bg-sky-50/40"
                >
                  {extracting ? (
                    <Loader2 className="h-7 w-7 animate-spin text-[#007AFF]" />
                  ) : directedTo ? (
                    <Mic className="h-7 w-7 text-[#007AFF]" />
                  ) : (
                    <Upload className="h-7 w-7 text-[#007AFF]" />
                  )}
                  <span className="mt-2 text-sm font-semibold text-slate-800">
                    {extracting
                      ? "Extracting video frames…"
                      : "Upload a photo or short video"}
                  </span>
                  <span className="mt-0.5 text-xs text-slate-500">
                    Videos automatically extract 3 frames (15%, 50%, 85%) for
                    Gemini AI
                  </span>
                </button>
              )}

              {/* Video 3-frame strip indicator */}
              {frames.length > 1 && (
                <div className="rounded-xl border border-sky-100 bg-sky-50/70 p-2.5">
                  <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-sky-900">
                    <span className="flex items-center gap-1">
                      <Film className="h-3.5 w-3.5 text-[#007AFF]" />
                      Extracted {frames.length} video frames for Gemini
                    </span>
                    {durSec > 0 && <span>{durSec}s clip</span>}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {frames.map((f, idx) => (
                      <div
                        key={idx}
                        className="relative aspect-video overflow-hidden rounded-lg bg-slate-900"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={f}
                          alt={`Frame ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute right-1 bottom-1 rounded bg-black/65 px-1 py-0.5 text-[9px] font-bold text-white">
                          {idx === 0 ? "15%" : idx === 1 ? "50%" : "85%"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Optional secondary selfie inset */}
              <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2">
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <UserPlus className="h-4 w-4 text-[#007AFF]" />
                  <span>
                    {selfie ? "Selfie inset attached" : "Optional selfie inset"}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setCapturingSelfie(true);
                      setCameraFacing("user");
                      setCaptureMode("camera");
                    }}
                    className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-xs ring-1 ring-slate-200 hover:bg-slate-100"
                  >
                    Camera
                  </button>
                  <button
                    type="button"
                    onClick={() => selfieInputRef.current?.click()}
                    className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-xs ring-1 ring-slate-200 hover:bg-slate-100"
                  >
                    Upload
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Location Picker (Saved Place or Real Browser GPS) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <MapPin className="h-3.5 w-3.5 text-[#007AFF]" />
                Pin Location
              </label>
              <button
                type="button"
                onClick={handleUseLiveGps}
                disabled={gpsLoading}
                className="flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-[#007AFF] transition hover:bg-sky-100 disabled:opacity-60"
              >
                {gpsLoading ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Navigation className="h-3 w-3" />
                )}
                Use Current GPS
              </button>
            </div>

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
                    }}
                    className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? "bg-slate-900 text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    {p.name}
                  </button>
                );
              })}
              {gpsLocation && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white">
                  <Navigation className="h-3 w-3" />
                  {gpsLocation.label}
                </span>
              )}
            </div>
            {gpsError && (
              <p className="text-[11px] text-amber-700">{gpsError}</p>
            )}
          </div>

          {/* Caption (Tagalog / English / Taglish) */}
          <div className="space-y-1.5">
            <label
              htmlFor="checkin-caption"
              className="text-xs font-semibold text-slate-700"
            >
              Caption (Tagalog, English, or Taglish)
            </label>
            <textarea
              id="checkin-caption"
              rows={3}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="e.g. Namalengke ng gulay, kumain na ba kayo? / Puyat sa thesis..."
              className="w-full resize-none rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#007AFF] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Audience Selector */}
          <div className="space-y-2">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Lock className="h-3.5 w-3.5 text-[#007AFF]" />
              Who can see this check-in?
            </label>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setAudienceMode("all")}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  audienceMode === "all"
                    ? "bg-[#007AFF] text-white shadow-xs"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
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
                    className={`flex items-center gap-1.5 rounded-full py-1 pr-3 pl-1 text-xs font-semibold transition ${
                      picked
                        ? "bg-slate-900 text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    <Avatar id={id} size={22} />
                    {MEMBERS[id].name}
                    {picked && <Check className="h-3 w-3" />}
                  </button>
                );
              })}
            </div>
          </div>

          {statusNote && (
            <div className="flex items-center gap-2 rounded-xl bg-sky-50 px-3 py-2 text-xs font-medium text-sky-800">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#007AFF]" />
              {statusNote}
            </div>
          )}

          {/* Submit */}
          <button
            type="submit"
            disabled={submitting || extracting}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#007AFF] py-3.5 text-sm font-bold text-white shadow-lg shadow-[#007AFF]/25 transition active:scale-[0.98] disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Analyzing &amp; Sharing…
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Post Check-In
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
