"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Heart,
  Info,
  Lock,
  MapPin,
  Mic,
  Pause,
  Play,
  X,
} from "lucide-react";
import { ALL, MEMBERS } from "@/lib/seed";
import type {
  CheckIn,
  LocalMediaEntry,
  MemberId,
  ReactionKind,
} from "@/lib/types";
import {
  ago,
  audLabel,
  getCheckInImage,
  isRenderableImg,
  MOOD_META,
  REACTIONS,
} from "@/lib/wellbeingEngine";
import { Avatar } from "./Avatar";

type StoryViewerModalProps = {
  stories: CheckIn[];
  initialIndex: number;
  viewer: MemberId;
  now: number;
  mediaMap: Record<string, LocalMediaEntry>;
  onClose: () => void;
  onToggleReaction: (checkinId: string, kind: ReactionKind) => void;
  onOpenDetail: (checkinId: string) => void;
  onFocusMember: (memberId: MemberId) => void;
};

const STORY_DURATION_MS = 6000;

export function StoryViewerModal({
  stories,
  initialIndex,
  viewer,
  now,
  mediaMap,
  onClose,
  onToggleReaction,
  onOpenDetail,
  onFocusMember,
}: StoryViewerModalProps) {
  const [index, setIndex] = useState(() =>
    Math.max(0, Math.min(initialIndex, stories.length - 1))
  );
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [poppedKind, setPoppedKind] = useState<ReactionKind | null>(null);

  const elapsedRef = useRef(0);
  const lastTickRef = useRef(0);

  const story = stories[index];
  const media = story ? mediaMap[story.id] : undefined;
  const isPlayableMedia = Boolean(
    media && (media.type.startsWith("audio/") || media.type.startsWith("video/"))
  );

  const goNext = useCallback(() => {
    if (index < stories.length - 1) {
      elapsedRef.current = 0;
      setProgress(0);
      setIndex((i) => i + 1);
    } else {
      onClose();
    }
  }, [index, stories.length, onClose]);

  const goPrev = useCallback(() => {
    elapsedRef.current = 0;
    setProgress(0);
    setIndex((i) => Math.max(0, i - 1));
  }, []);

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") goNext();
      else if (e.key === "ArrowLeft") goPrev();
      else if (e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, goNext, goPrev]);

  // Smooth auto-advance progress timer
  useEffect(() => {
    if (!story || paused || isPlayableMedia) return;

    let raf = 0;
    lastTickRef.current = performance.now();

    const tick = (t: number) => {
      const dt = Math.min(100, t - lastTickRef.current);
      lastTickRef.current = t;
      elapsedRef.current += dt;
      const pct = Math.min(1, elapsedRef.current / STORY_DURATION_MS);
      setProgress(pct);
      if (pct >= 1) {
        goNext();
        return;
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [story, index, paused, isPlayableMedia, goNext]);

  if (!story) return null;

  const poster = MEMBERS[story.by];
  const moodMeta = MOOD_META[story.mood];
  const imgUrl = getCheckInImage(story);

  const handleReact = (kind: ReactionKind) => {
    setPoppedKind(kind);
    onToggleReaction(story.id, kind);
    window.setTimeout(() => {
      setPoppedKind((cur) => (cur === kind ? null : cur));
    }, 340);
  };

  return (
    <div
      className="animate-backdrop-in fixed inset-0 z-[1250] flex items-center justify-center bg-slate-950/90 backdrop-blur-md sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${poster.name}'s story`}
      onClick={onClose}
    >
      <div
        className="animate-sheet-up relative flex h-full w-full max-w-[430px] flex-col overflow-hidden bg-slate-950 text-white shadow-2xl sm:h-[min(820px,92dvh)] sm:rounded-[32px] sm:ring-1 sm:ring-white/15"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Background Media Layer */}
        <div className="absolute inset-0">
          {media && media.type.startsWith("video/") ? (
            <video
              key={story.id}
              src={media.url}
              controls
              autoPlay
              playsInline
              onEnded={goNext}
              className="h-full w-full object-contain bg-black"
            />
          ) : media && media.type.startsWith("audio/") ? (
            <div
              className="flex h-full w-full flex-col items-center justify-center gap-5 px-8 text-center"
              style={{ background: poster.g }}
            >
              <div className="relative flex items-center justify-center">
                <span className="animate-live-pulse absolute h-28 w-28 rounded-full bg-white/25" />
                <Avatar id={story.by} size={96} ringColor="#ffffff" />
              </div>
              <div className="space-y-1">
                <p className="inline-flex items-center gap-1.5 rounded-full bg-black/25 px-3 py-1 text-xs font-bold backdrop-blur-sm">
                  <Mic className="h-3.5 w-3.5" />
                  Voice Story
                </p>
                <p className="text-lg font-extrabold">{poster.name}</p>
              </div>
              <audio
                key={story.id}
                src={media.url}
                controls
                autoPlay
                onEnded={goNext}
                className="relative z-30 w-full max-w-[290px]"
              />
            </div>
          ) : imgUrl ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                key={story.id}
                src={imgUrl}
                alt={`${poster.name} at ${story.place}`}
                className="animate-[fadeOnly_260ms_cubic-bezier(0.23,1,0.32,1)_both] h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/65 via-transparent to-black/85" />
            </>
          ) : (
            <div
              className="flex h-full w-full flex-col items-center justify-center p-8 text-center"
              style={{ background: poster.g }}
            >
              <Avatar id={story.by} size={84} ringColor="#ffffff" />
              <p className="mt-4 text-lg font-bold">{story.place}</p>
            </div>
          )}
        </div>

        {/* Left / Right Invisible Tap Zones (only for non-control areas) */}
        {!isPlayableMedia && (
          <div className="absolute inset-x-0 top-20 bottom-44 z-10 flex">
            <button
              type="button"
              aria-label="Previous story"
              onClick={goPrev}
              onPointerDown={() => setPaused(true)}
              onPointerUp={() => setPaused(false)}
              onPointerCancel={() => setPaused(false)}
              className="h-full w-1/3 cursor-pointer bg-transparent focus:outline-none"
            />
            <button
              type="button"
              aria-label="Next story"
              onClick={goNext}
              onPointerDown={() => setPaused(true)}
              onPointerUp={() => setPaused(false)}
              onPointerCancel={() => setPaused(false)}
              className="h-full w-2/3 cursor-pointer bg-transparent focus:outline-none"
            />
          </div>
        )}

        {/* Top Progress Bars + Header */}
        <div className="relative z-20 space-y-2.5 px-3.5 pt-3.5">
          {/* Segmented Progress Track */}
          <div className="flex gap-1">
            {stories.map((s, i) => {
              const fillPct =
                i < index
                  ? 100
                  : i === index
                    ? isPlayableMedia
                      ? 100
                      : progress * 100
                    : 0;
              return (
                <div
                  key={s.id}
                  className="h-1 flex-1 overflow-hidden rounded-full bg-white/30"
                >
                  <div
                    className="h-full w-full origin-left rounded-full bg-white will-change-transform"
                    style={{ transform: `scaleX(${fillPct / 100})` }}
                  />
                </div>
              );
            })}
          </div>

          {/* Story Header */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onFocusMember(story.by);
              }}
              className="flex min-w-0 items-center gap-2.5 text-left transition hover:opacity-90"
            >
              <Avatar id={story.by} size={36} ringColor={moodMeta.ringColor} />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-sm font-bold text-white drop-shadow-xs">
                    {poster.name}
                  </p>
                  <span className="shrink-0 text-xs font-medium text-white/75">
                    {ago(story.t, now)}
                  </span>
                </div>
                <p className="flex items-center gap-1 truncate text-[11px] text-white/80">
                  <MapPin className="h-3 w-3 shrink-0 text-primary" />
                  <span className="truncate">{story.place}</span>
                </p>
              </div>
            </button>

            <div className="flex shrink-0 items-center gap-1.5">
              {!isPlayableMedia && (
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  aria-label={paused ? "Resume story" : "Pause story"}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-md transition hover:bg-black/55 active:scale-95"
                >
                  {paused ? (
                    <Play className="h-4 w-4 fill-white" />
                  ) : (
                    <Pause className="h-4 w-4" />
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenDetail(story.id);
                }}
                aria-label="Open full check-in details"
                title="Full details"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-md transition hover:bg-black/55 active:scale-95"
              >
                <Info className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close stories"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-md transition hover:bg-black/55 active:scale-95"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Optional BeReal Selfie Inset */}
          {isRenderableImg(story.selfie) && (
            <div className="animate-pop mt-1 h-24 w-18 overflow-hidden rounded-2xl border-2 border-white shadow-xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={story.selfie}
                alt={`${poster.name} selfie`}
                className="h-full w-full object-cover"
              />
            </div>
          )}
        </div>

        <div className="flex-1" />

        {/* Bottom Caption + 1-Tap Reactions Bar */}
        <div className="relative z-20 space-y-3 px-4 pb-5">
          <div
            key={story.id}
            className="animate-fade-up space-y-1.5 rounded-2xl bg-black/45 p-3.5 backdrop-blur-md ring-1 ring-white/10"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold text-white">
                {moodMeta.label}
              </span>
              {story.audience !== ALL && (
                <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/35 px-2.5 py-0.5 text-[11px] font-semibold text-violet-100">
                  <Lock className="h-2.5 w-2.5" />
                  {audLabel(story, viewer)}
                </span>
              )}
            </div>

            <p className="text-sm leading-relaxed text-white/95">
              {story.transcript ? `“${story.transcript}”` : story.gist}
            </p>

            {story.careCue && (
              <p className="rounded-xl bg-highlight/20 px-2.5 py-1 text-xs font-semibold text-highlight">
                Care note: {story.careCue}
              </p>
            )}
          </div>

          {/* 1-Tap Story Reactions */}
          <div className="grid grid-cols-4 gap-1.5">
            {REACTIONS.map(({ kind, label }) => {
              const matching = story.reactions.filter((r) => r.k === kind);
              const mine = matching.some((r) => r.by === viewer);
              return (
                <button
                  key={kind}
                  type="button"
                  onClick={() => handleReact(kind)}
                  aria-pressed={mine}
                  className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl py-2.5 text-xs font-bold backdrop-blur-md transition-all duration-150 active:scale-90 ${
                    poppedKind === kind ? "animate-pop" : ""
                  } ${
                    mine
                      ? "bg-primary text-on-brand shadow-md shadow-primary/30"
                      : "bg-white/15 text-white hover:bg-white/25"
                  }`}
                >
                  <span className="flex items-center gap-1">
                    {kind === "heart" && (
                      <Heart
                        className={`h-3.5 w-3.5 ${
                          mine
                            ? "fill-rose-500 text-rose-500"
                            : "fill-rose-400 text-rose-400"
                        }`}
                      />
                    )}
                    <span>{label}</span>
                  </span>
                  {matching.length > 0 && (
                    <span
                      className={`text-[10px] font-bold ${
                        mine ? "text-on-brand/70" : "text-white/85"
                      }`}
                    >
                      {matching.length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
