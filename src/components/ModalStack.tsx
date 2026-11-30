"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  Eye,
  Globe2,
  Heart,
  Lock,
  MapPin,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Send,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { ALL, dayOf, DOW, MEMBERS } from "@/lib/seed";
import type {
  AppState,
  CheckIn,
  LocalMediaEntry,
  MemberId,
  ReactionKind,
} from "@/lib/types";
import {
  audLabel,
  DAYN,
  dur,
  firstName,
  fmt,
  getCheckInImage,
  isRenderableImg,
  KIND_LABEL,
  MOOD_META,
  REACTIONS,
  visibleFor,
  when,
} from "@/lib/wellbeingEngine";
import { Avatar } from "./Avatar";
import { Thumb } from "./Thumb";

export type ModalSpec =
  | { type: "detail"; checkinId: string }
  | { type: "day"; day: number; who: MemberId | null }
  | { type: "call"; memberId: MemberId; video: boolean }
  | { type: "write"; memberId: MemberId }
  | { type: "privacy" };

type ModalStackProps = {
  modal: ModalSpec | null;
  state: AppState;
  mediaMap: Record<string, LocalMediaEntry>;
  onClose: () => void;
  onOpenDetail: (checkinId: string) => void;
  onToggleReaction: (checkinId: string, kind: ReactionKind) => void;
  onReached: (memberId: MemberId, how: string) => void;
};

function DetailModal({
  checkin,
  state,
  media,
  onClose,
  onToggleReaction,
}: {
  checkin: CheckIn;
  state: AppState;
  media?: LocalMediaEntry;
  onClose: () => void;
  onToggleReaction: (checkinId: string, kind: ReactionKind) => void;
}) {
  const viewer = state.viewer;
  const poster = MEMBERS[checkin.by];
  const imgUrl = getCheckInImage(checkin);
  const moodMeta = MOOD_META[checkin.mood];
  const [poppedKind, setPoppedKind] = useState<ReactionKind | null>(null);

  const handleReact = (kind: ReactionKind) => {
    setPoppedKind(kind);
    onToggleReaction(checkin.id, kind);
    window.setTimeout(() => {
      setPoppedKind((cur) => (cur === kind ? null : cur));
    }, 340);
  };

  const isPrivate = checkin.audience !== ALL;

  return (
    <div className="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[28px] bg-white shadow-[0_24px_64px_-16px_rgba(15,23,42,0.38)] sm:rounded-[28px]">
      {/* Grabber + Translucent Header */}
      <div className="sticky top-0 z-10 bg-white/90 px-5 pt-2.5 pb-3 backdrop-blur-xl">
        <div
          aria-hidden="true"
          className="mx-auto mb-3 h-1 w-9 rounded-full bg-slate-300/80"
        />
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar id={checkin.by} size={40} ringColor={moodMeta.ringColor} />
            <div className="min-w-0">
              <h2 className="truncate text-[17px] leading-[1.2] font-bold tracking-[-0.02em] text-slate-900">
                {poster.name}
              </h2>
              <p className="mt-0.5 flex items-center gap-1 truncate text-[13px] text-slate-500">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#007AFF]" />
                <span className="truncate">{checkin.place}</span>
                <span aria-hidden="true">·</span>
                <span className="shrink-0">{when(checkin.t)}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close check-in detail"
            className="pressable flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition-colors duration-150 hover:bg-slate-200 hover:text-slate-700"
          >
            <X className="h-4 w-4" strokeWidth={2.2} />
          </button>
        </div>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-5 pt-1 pb-6">
        {/* Hero Media Frame */}
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[22px] bg-slate-900 ring-1 ring-black/6">
          {media && media.type.startsWith("video/") ? (
            <video
              src={media.url}
              controls
              playsInline
              className="h-full w-full object-contain"
            />
          ) : media && media.type.startsWith("audio/") ? (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-white">
              <Avatar id={checkin.by} size={64} />
              <audio src={media.url} controls className="w-full" />
            </div>
          ) : imgUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imgUrl}
              alt={`${poster.name} at ${checkin.place}`}
              className="h-full w-full object-cover"
            />
          ) : (
            <div
              className="flex h-full w-full items-center justify-center text-white"
              style={{ background: poster.g }}
            >
              <span className="text-sm font-semibold">{checkin.place}</span>
            </div>
          )}

          {/* Soft bottom gradient for overlay legibility */}
          {!media?.type.startsWith("video/") &&
            !media?.type.startsWith("audio/") && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/45 via-black/15 to-transparent"
              />
            )}

          {isRenderableImg(checkin.selfie) && (
            <div className="absolute top-3 left-3 h-24 w-18 overflow-hidden rounded-2xl border-2 border-white shadow-xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={checkin.selfie}
                alt={`${poster.name} selfie`}
                className="h-full w-full object-cover"
              />
            </div>
          )}

          {/* Integrated Frosted Media Overlays */}
          <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-[12px] font-semibold text-white backdrop-blur-md">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: moodMeta.ringColor }}
              />
              {moodMeta.label}
            </span>
            <span className="rounded-full bg-black/55 px-2.5 py-1 text-[12px] font-medium text-white/95 backdrop-blur-md">
              {KIND_LABEL[checkin.kind]}
              {checkin.dur ? ` · ${dur(checkin.dur)}` : ""}
            </span>
          </div>
        </div>

        {/* Unified Summary & Quote Surface */}
        <div className="rounded-[20px] bg-[#f4f5f7] p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold tracking-[-0.005em] text-slate-500">
              <Sparkles className="h-3.5 w-3.5 text-[#007AFF]" />
              Summary
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                isPrivate
                  ? "bg-violet-500/12 text-violet-700"
                  : "bg-slate-900/6 text-slate-600"
              }`}
            >
              {isPrivate ? (
                <Lock className="h-3 w-3" />
              ) : (
                <Globe2 className="h-3 w-3" />
              )}
              {audLabel(checkin, viewer)}
            </span>
          </div>

          <p className="text-[15px] leading-[1.48] font-normal text-slate-900">
            {checkin.gist}
          </p>

          {checkin.caption && (
            <p className="mt-3 border-t border-slate-200/80 pt-2.5 text-[14px] leading-[1.42] text-slate-600">
              “{checkin.caption}”
            </p>
          )}

          {checkin.transcript && (
            <div className="mt-3 border-t border-slate-200/80 pt-2.5">
              <span className="mb-1 inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                <Mic className="h-3 w-3 text-[#007AFF]" />
                Voice note
              </span>
              <p className="text-[14px] leading-[1.42] italic text-slate-700">
                “{checkin.transcript}”
              </p>
            </div>
          )}

          {checkin.careCue && (
            <div className="mt-3 rounded-xl bg-amber-500/12 px-3 py-2 text-[13px] font-medium text-amber-900">
              {checkin.careCue}
            </div>
          )}

          {(checkin.why || checkin.engine) && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12px] text-slate-400">
              <span>{checkin.why}</span>
              {checkin.engine && (
                <span className="font-medium text-slate-400/90">
                  {checkin.engine}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Extracted Video Frames Strip (if uploaded video) */}
        {checkin.frames && checkin.frames.length > 1 && (
          <div className="space-y-1.5">
            <p className="px-1 text-[12px] font-medium text-slate-500">
              Analyzed keyframes
            </p>
            <div className="grid grid-cols-3 gap-2">
              {checkin.frames.map((frame, i) => (
                <div
                  key={i}
                  className="aspect-video overflow-hidden rounded-xl bg-slate-900 ring-1 ring-black/5"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={frame}
                    alt={`Keyframe ${i + 1}`}
                    className="h-full w-full object-cover"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Fluid Pill Reactions */}
        <div className="space-y-2.5 pt-0.5">
          <div className="flex flex-wrap gap-2">
            {REACTIONS.map(({ kind, label }) => {
              const matching = checkin.reactions.filter((r) => r.k === kind);
              const mine = matching.some((r) => r.by === viewer);
              return (
                <button
                  key={kind}
                  type="button"
                  onClick={() => handleReact(kind)}
                  aria-pressed={mine}
                  className={`pressable inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition-colors duration-150 ${
                    poppedKind === kind ? "animate-pop" : ""
                  } ${
                    mine
                      ? "bg-[#007AFF] text-white shadow-xs"
                      : "bg-[#f4f5f7] text-slate-700 hover:bg-slate-200/80"
                  }`}
                >
                  {kind === "heart" && (
                    <Heart
                      className={`h-3.5 w-3.5 ${
                        mine ? "fill-white text-white" : "fill-rose-500 text-rose-500"
                      }`}
                    />
                  )}
                  <span>{label}</span>
                  {matching.length > 0 && (
                    <span
                      className={`text-[12px] font-semibold tabular-nums ${
                        mine ? "text-white/85" : "text-slate-400"
                      }`}
                    >
                      {matching.length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {checkin.reactions.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {checkin.reactions.map((r, i) => {
                const label =
                  REACTIONS.find((x) => x.kind === r.k)?.label || r.k;
                return (
                  <span
                    key={`${r.by}-${r.k}-${i}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-slate-100/90 py-1 pr-2.5 pl-1 text-[12px] font-medium text-slate-600"
                  >
                    <Avatar id={r.by} size={18} />
                    <span>
                      {firstName(r.by)} · {label}
                    </span>
                  </span>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function DayModal({
  day,
  who,
  state,
  onClose,
  onOpenDetail,
}: {
  day: number;
  who: MemberId | null;
  state: AppState;
  onClose: () => void;
  onOpenDetail: (id: string) => void;
}) {
  const viewer = state.viewer;
  const checkins = visibleFor(state, viewer)
    .filter((c) => dayOf(c.t) === day && (!who || c.by === who))
    .sort((a, b) => a.t - b.t);

  return (
    <div className="flex max-h-[85dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            {DAYN[DOW(day)]}, November {day}
          </h2>
          <p className="text-xs text-slate-500">
            {who ? MEMBERS[who].name : "Pamilya Santos"} · {checkins.length}{" "}
            {checkins.length === 1 ? "moment" : "moments"}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close day view"
          className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
        {checkins.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => onOpenDetail(c.id)}
            className="flex w-full items-start gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-3 text-left transition hover:bg-slate-100"
          >
            <span className="h-18 w-18 shrink-0 overflow-hidden rounded-xl">
              <Thumb checkin={c} />
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900">
                  {MEMBERS[c.by].name} · {c.place}
                </span>
                <span className="text-[11px] text-slate-500">{fmt(c.t)}</span>
              </div>
              <p className="line-clamp-2 text-xs text-slate-600">{c.gist}</p>
              <div className="flex items-center gap-1.5">
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${MOOD_META[c.mood].badgeClass}`}
                >
                  {MOOD_META[c.mood].label}
                </span>
                {c.audience !== ALL && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-semibold text-violet-800">
                    <Lock className="h-2.5 w-2.5" />
                    {audLabel(c, viewer)}
                  </span>
                )}
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function CallModal({
  memberId,
  video,
  onClose,
  onReached,
}: {
  memberId: MemberId;
  video: boolean;
  onClose: () => void;
  onReached: (id: MemberId, how: string) => void;
}) {
  const member = MEMBERS[memberId];
  const [seconds, setSeconds] = useState(0);
  const [connected, setConnected] = useState(false);
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(true);

  useEffect(() => {
    const connectTimer = window.setTimeout(() => setConnected(true), 1200);
    return () => window.clearTimeout(connectTimer);
  }, []);

  useEffect(() => {
    if (!connected) return;
    const interval = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(interval);
  }, [connected]);

  const handleEnd = () => {
    onReached(memberId, video ? "Video called" : "Called");
    onClose();
  };

  const mins = Math.floor(seconds / 60);
  const secs = String(seconds % 60).padStart(2, "0");

  return (
    <div className="flex w-full max-w-sm flex-col items-center rounded-3xl bg-slate-900 px-6 py-8 text-center text-white shadow-2xl">
      <p className="text-xs font-semibold tracking-wider text-sky-400 uppercase">
        {video ? "Family Video Call" : "Family Voice Call"}
      </p>
      <div className="relative mt-5 flex items-center justify-center">
        {!connected && (
          <>
            <span className="animate-live-pulse pointer-events-none absolute h-24 w-24 rounded-full border-2 border-sky-400/70" />
            <span
              className="animate-live-pulse pointer-events-none absolute h-24 w-24 rounded-full border-2 border-sky-300/50"
              style={{ animationDelay: "0.75s" }}
            />
          </>
        )}
        <Avatar id={memberId} size={88} ringColor={connected ? "#34d399" : "#38bdf8"} />
      </div>
      <h2 className="mt-4 text-xl font-bold">{member.name}</h2>
      <p className="mt-1 text-xs text-slate-400">{member.role}</p>
      <p
        className={`mt-3 rounded-full px-3 py-1 text-xs font-semibold transition-colors duration-300 ${
          connected
            ? "bg-emerald-500/20 text-emerald-300"
            : "bg-white/10 text-sky-300"
        }`}
      >
        {connected ? `Connected · ${mins}:${secs}` : "Ringing…"}
      </p>

      <div className="mt-8 flex items-center justify-center gap-5">
        <button
          type="button"
          onClick={() => setMuted((m) => !m)}
          className={`flex h-12 w-12 items-center justify-center rounded-full transition ${
            muted ? "bg-white text-slate-900" : "bg-white/15 text-white"
          }`}
          aria-label={muted ? "Unmute" : "Mute"}
        >
          {muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
        </button>

        <button
          type="button"
          onClick={handleEnd}
          className="flex h-16 w-16 items-center justify-center rounded-full bg-red-600 text-white shadow-lg shadow-red-600/40 transition active:scale-95"
          aria-label="End call and log contact"
        >
          <PhoneOff className="h-6 w-6" />
        </button>

        <button
          type="button"
          onClick={() => setSpeaker((s) => !s)}
          className={`flex h-12 w-12 items-center justify-center rounded-full transition ${
            speaker ? "bg-white text-slate-900" : "bg-white/15 text-white"
          }`}
          aria-label={speaker ? "Turn off speaker" : "Turn on speaker"}
        >
          {speaker ? (
            <Volume2 className="h-5 w-5" />
          ) : (
            <VolumeX className="h-5 w-5" />
          )}
        </button>
      </div>
      <p className="mt-4 text-[11px] text-slate-400">
        Ending the call logs your family contact &amp; updates wellbeing alerts.
      </p>
    </div>
  );
}

function WriteModal({
  memberId,
  viewer,
  onClose,
  onReached,
}: {
  memberId: MemberId;
  viewer: MemberId;
  onClose: () => void;
  onReached: (id: MemberId, how: string) => void;
}) {
  const member = MEMBERS[memberId];
  const [text, setText] = useState("");
  const quickReplies = [
    `Kumusta ${firstName(memberId)}? Tawag ako mamaya!`,
    "Kumain ka na ba? Ingat palagi.",
    "Miss you! Nandito lang kami kung kailangan mo ng kausap.",
  ];

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    onReached(memberId, "Messaged");
    onClose();
  };

  return (
    <div className="w-full max-w-md overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <Avatar id={memberId} size={36} />
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Write to {member.name}
            </h2>
            <p className="text-xs text-slate-500">
              From {MEMBERS[viewer].name}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close message composer"
          className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSend} className="space-y-3.5 p-5">
        <div className="flex flex-wrap gap-1.5">
          {quickReplies.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setText(q)}
              className="rounded-full bg-slate-100 px-3 py-1.5 text-left text-xs font-medium text-slate-700 transition hover:bg-sky-50 hover:text-[#007AFF]"
            >
              {q}
            </button>
          ))}
        </div>

        <textarea
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={`Write a warm note to ${member.name}…`}
          className="w-full resize-none rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-900 focus:border-[#007AFF] focus:bg-white focus:outline-none"
        />

        <button
          type="submit"
          disabled={!text.trim()}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#007AFF] py-3 text-sm font-bold text-white shadow-md transition active:scale-[0.98] disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          Send Note &amp; Log Check-In
        </button>
      </form>
    </div>
  );
}

function PrivacyModal({
  state,
  onClose,
}: {
  state: AppState;
  onClose: () => void;
}) {
  const viewer = state.viewer;
  const visible = visibleFor(state, viewer);
  const totalCheckins = state.checkins.length;
  const hiddenCount = totalCheckins - visible.length;
  const privateToMe = visible.filter(
    (c) => c.audience !== ALL && c.by !== viewer
  );

  return (
    <div className="flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <ShieldCheck className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Privacy &amp; Data Visibility
            </h2>
            <p className="text-xs text-slate-500">Moments, not tracking</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close privacy screen"
          className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs leading-relaxed text-slate-600">
        {/* Live Viewer Audit */}
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5">
          <div className="flex items-center gap-2 text-emerald-900">
            <Avatar id={viewer} size={28} />
            <p className="text-xs font-bold">
              What {MEMBERS[viewer].name} can see right now
            </p>
          </div>
          <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-white p-2 shadow-2xs">
              <p className="text-base font-extrabold text-slate-900">
                {visible.length}
              </p>
              <p className="text-[10px] text-slate-500">Visible moments</p>
            </div>
            <div className="rounded-xl bg-white p-2 shadow-2xs">
              <p className="text-base font-extrabold text-violet-700">
                {privateToMe.length}
              </p>
              <p className="text-[10px] text-slate-500">Shared privately</p>
            </div>
            <div className="rounded-xl bg-white p-2 shadow-2xs">
              <p className="text-base font-extrabold text-slate-500">
                {hiddenCount}
              </p>
              <p className="text-[10px] text-slate-500">Hidden from you</p>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex gap-3">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sky-100 text-[#007AFF]">
              <MapPin className="h-3.5 w-3.5" />
            </span>
            <div>
              <h3 className="font-bold text-slate-900">
                Zero background GPS tracking
              </h3>
              <p>
                Andito Pa never polls your location in the background. A pin
                only appears on the map when you deliberately post a check-in or
                hold Emergency SOS for 2 seconds.
              </p>
            </div>
          </div>

          <div className="flex gap-3">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-100 text-violet-700">
              <Eye className="h-3.5 w-3.5" />
            </span>
            <div>
              <h3 className="font-bold text-slate-900">
                Strict per-check-in audience enforcement
              </h3>
              <p>
                Every map pin, 48-hour trail, Memories calendar tile, AI day
                summary, and wellbeing score is computed strictly from check-ins
                shared with you. For example, Bea&apos;s late-night dorm check-in
                shared only with Tita Joy never leaks to Lola Cora or Miguel.
              </p>
            </div>
          </div>

          <div className="flex gap-3">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700">
              <Phone className="h-3.5 w-3.5" />
            </span>
            <div>
              <h3 className="font-bold text-slate-900">
                Wellbeing nudges, not surveillance
              </h3>
              <p>
                Alerts trigger when visible signals add up (mood cue +2, 3+ days
                without family contact +1, or 4 or fewer active check-in days in
                the last week +1, excluding OFW/abroad members).
              </p>
            </div>
          </div>

          <div className="flex gap-3">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <Check className="h-3.5 w-3.5" />
            </span>
            <div>
              <h3 className="font-bold text-slate-900">
                Local-first media &amp; SOS control
              </h3>
              <p>
                Uploaded video files stay inside your browser; only 3 compressed
                JPEG keyframes (15%, 50%, 85%) are sent to Gemini for
                summarization. Emergency SOS stops sharing live GPS the moment
                you tap &ldquo;I&apos;m safe&rdquo;.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ModalStack({
  modal,
  state,
  mediaMap,
  onClose,
  onOpenDetail,
  onToggleReaction,
  onReached,
}: ModalStackProps) {
  if (!modal) return null;

  const checkin =
    modal.type === "detail"
      ? state.checkins.find((c) => c.id === modal.checkinId)
      : undefined;

  const modalKey =
    modal.type === "detail"
      ? `detail-${modal.checkinId}`
      : modal.type === "day"
        ? `day-${modal.day}-${modal.who ?? "all"}`
        : modal.type === "call"
          ? `call-${modal.memberId}`
          : modal.type === "write"
            ? `write-${modal.memberId}`
            : "privacy";

  return (
    <div
      className="animate-backdrop-in fixed inset-0 z-[1100] flex items-end justify-center bg-slate-950/55 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        key={modalKey}
        className="animate-sheet-up flex w-full justify-center"
        onClick={(e) => e.stopPropagation()}
      >
        {modal.type === "detail" && checkin && (
          <DetailModal
            checkin={checkin}
            state={state}
            media={mediaMap[checkin.id]}
            onClose={onClose}
            onToggleReaction={onToggleReaction}
          />
        )}

        {modal.type === "day" && (
          <DayModal
            day={modal.day}
            who={modal.who}
            state={state}
            onClose={onClose}
            onOpenDetail={onOpenDetail}
          />
        )}

        {modal.type === "call" && (
          <CallModal
            memberId={modal.memberId}
            video={modal.video}
            onClose={onClose}
            onReached={onReached}
          />
        )}

        {modal.type === "write" && (
          <WriteModal
            memberId={modal.memberId}
            viewer={state.viewer}
            onClose={onClose}
            onReached={onReached}
          />
        )}

        {modal.type === "privacy" && (
          <PrivacyModal state={state} onClose={onClose} />
        )}
      </div>
    </div>
  );
}
