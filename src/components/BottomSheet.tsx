"use client";

import React, { useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Heart,
  Lock,
  MapPin,
  MessageSquare,
  Mic,
  Moon,
  Phone,
  Play,
  ShieldAlert,
  Sparkles,
  Sun,
  Video,
} from "lucide-react";
import { ALL, dayOf, DOW, MEMBERS, MEMBER_IDS, TODAY } from "@/lib/seed";
import {
  createSpring,
  project,
  rubber,
  velo,
  type SpringController,
  type SpringState,
} from "@/lib/spring";
import type { AppState, Detent, MemberId } from "@/lib/types";
import {
  ago,
  ALERT_TITLE,
  alertsFor,
  audLabel,
  DAYN,
  daysActive,
  getMemberLocalTime,
  KIND_LABEL,
  latestCheckIn,
  MOOD_META,
  visibleFor,
  when,
} from "@/lib/wellbeingEngine";
import { Avatar } from "./Avatar";
import { Thumb } from "./Thumb";

export type BottomSheetHandle = {
  sheetTo: (detent: Detent, velocity?: number) => void;
  scrollTop: () => void;
};

type BottomSheetProps = {
  state: AppState;
  focus: MemberId | null;
  hidden: boolean;
  aiLoading: boolean;
  containerHeight: number;
  onFocus: (id: MemberId | null) => void;
  onOpenCheckIn: (id: string) => void;
  onOpenStories: (storyIds: string[], startIndex: number) => void;
  onOpenDay: (day: number, who: MemberId) => void;
  onCall: (id: MemberId, video?: boolean) => void;
  onVoiceNote: (id: MemberId) => void;
  onWrite: (id: MemberId) => void;
  onLater: (id: MemberId) => void;
  onTriggerSOS: () => void;
  onMarkSafe: () => void;
  onSummarizeDay: (id: MemberId) => void;
};

function HoldSosButton({
  activeSos,
  onTrigger,
  onMarkSafe,
}: {
  activeSos: boolean;
  onTrigger: () => void;
  onMarkSafe: () => void;
}) {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const rafRef = useRef<number>(0);
  const startRef = useRef<number>(0);
  const firedRef = useRef<boolean>(false);

  const cancelHold = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    setHolding(false);
    setProgress(0);
  }, []);

  const startHold = () => {
    if (activeSos) return;
    firedRef.current = false;
    setHolding(true);
    startRef.current = performance.now();

    const tick = (now: number) => {
      const pct = Math.min(1, (now - startRef.current) / 2000);
      setProgress(pct);
      if (pct >= 1) {
        if (!firedRef.current) {
          firedRef.current = true;
          setHolding(false);
          setProgress(0);
          onTrigger();
        }
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  if (activeSos) {
    return (
      <button
        type="button"
        onClick={onMarkSafe}
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-md transition active:scale-[0.98]"
      >
        <CheckCircle2 className="h-4 w-4" />
        I&apos;m safe — Clear SOS Alert
      </button>
    );
  }

  return (
    <button
      type="button"
      onPointerDown={startHold}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      className={`relative w-full overflow-hidden rounded-2xl border bg-red-50 px-4 py-3 text-left transition-all duration-150 select-none ${
        holding
          ? "scale-[0.985] border-red-400 shadow-md shadow-red-200/70"
          : "border-red-200 hover:border-red-300 hover:bg-red-50/90 active:scale-[0.99]"
      }`}
    >
      <div
        className="pointer-events-none absolute inset-y-0 left-0 bg-gradient-to-r from-red-600/25 via-red-500/25 to-red-600/35 transition-none"
        style={{ width: `${Math.round(progress * 100)}%` }}
      />
      <div className="relative z-10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-600 text-white shadow-sm">
            {holding && (
              <span className="animate-live-pulse absolute inset-0 rounded-full bg-red-500" />
            )}
            <ShieldAlert className="relative z-10 h-4 w-4" />
          </span>
          <div>
            <p className="text-xs font-bold text-red-700">
              {holding
                ? `Hold to send SOS (${((1 - progress) * 2).toFixed(1)}s)…`
                : "Hold 2s for Emergency SOS"}
            </p>
            <p className="text-[11px] text-red-600/80">
              Shares your live GPS with Pamilya Santos only during SOS
            </p>
          </div>
        </div>
        <span
          className={`rounded-full bg-red-600 px-2.5 py-1 text-[10px] font-extrabold tracking-wide text-white transition-transform duration-150 ${
            holding ? "scale-105" : ""
          }`}
        >
          {holding ? `${Math.round(progress * 100)}%` : "HOLD"}
        </span>
      </div>
    </button>
  );
}

export const BottomSheet = React.forwardRef<BottomSheetHandle, BottomSheetProps>(
  function BottomSheet(
    {
      state,
      focus,
      hidden,
      aiLoading,
      containerHeight,
      onFocus,
      onOpenCheckIn,
      onOpenStories,
      onOpenDay,
      onCall,
      onVoiceNote,
      onWrite,
      onLater,
      onTriggerSOS,
      onMarkSafe,
      onSummarizeDay,
    },
    ref
  ) {
    const sheetRef = useRef<HTMLElement | null>(null);
    const handleRef = useRef<HTMLDivElement | null>(null);
    const bodyRef = useRef<HTMLDivElement | null>(null);

    const [detent, setDetent] = useState<Detent>("peek");
    const [clockNow, setClockNow] = useState<Date | null>(null);
    const shRef = useRef<SpringState<"T">>({ p: { T: 500 }, v: { T: 0 } });

    useEffect(() => {
      const updateClock = () => setClockNow(new Date());
      updateClock();
      const timer = window.setInterval(updateClock, 60_000);
      return () => window.clearInterval(timer);
    }, []);
    const springRef = useRef<SpringController<"T"> | null>(null);
    const heightRef = useRef(containerHeight);

    const getDetents = useCallback(() => {
      const H = Math.max(540, heightRef.current || 780);
      return {
        full: 76,
        half: Math.round(H * 0.44),
        peek: Math.round(H - 305),
      };
    }, []);

    const applySheet = useCallback(() => {
      const el = sheetRef.current;
      if (!el) return;
      const H = Math.max(540, heightRef.current || 780);
      const det = getDetents();
      const T = shRef.current.p.T;
      el.style.height = `${H - det.full}px`;
      el.style.transform = `translateY(${T}px)`;
    }, [getDetents]);

    const sheetTo = useCallback(
      (name: Detent, velocity?: number) => {
        setDetent(name);
        const d = getDetents();
        springRef.current?.to(
          { T: d[name] },
          {
            response: 0.36,
            damping: velocity ? 0.88 : 1,
            velocity: velocity ? { T: velocity } : null,
          }
        );
      },
      [getDetents]
    );

    useImperativeHandle(
      ref,
      () => ({
        sheetTo,
        scrollTop: () => {
          if (bodyRef.current) bodyRef.current.scrollTop = 0;
        },
      }),
      [sheetTo]
    );

    useEffect(() => {
      const hd = handleRef.current;
      if (!hd) return;

      const sp = createSpring(shRef.current, applySheet);
      springRef.current = sp;

      shRef.current.p.T = getDetents().peek;
      applySheet();

      let drag: {
        y: number;
        T0: number;
        h: Array<[number, number]>;
        id: number;
        moved: boolean;
      } | null = null;

      const onDown = (e: PointerEvent) => {
        sp.stop();
        drag = {
          y: e.clientY,
          T0: shRef.current.p.T,
          h: [[e.timeStamp, e.clientY]],
          id: e.pointerId,
          moved: false,
        };
        hd.setPointerCapture(e.pointerId);
      };

      const onMove = (e: PointerEvent) => {
        if (!drag || e.pointerId !== drag.id) return;
        const dy = e.clientY - drag.y;
        if (Math.abs(dy) > 4) drag.moved = true;
        const d = getDetents();
        let T = drag.T0 + dy;
        if (T < d.full) T = d.full - rubber(d.full - T, 140);
        if (T > d.peek) T = d.peek + rubber(T - d.peek, 140);
        shRef.current.p.T = T;
        applySheet();
        drag.h.push([e.timeStamp, e.clientY]);
        if (drag.h.length > 6) drag.h.shift();
      };

      const onUp = () => {
        if (!drag) return;
        const moved = drag.moved;
        const v = velo(drag.h);
        drag = null;

        const d = getDetents();
        if (!moved) {
          // Tap handle cycles peek -> half -> full -> peek
          const curT = shRef.current.p.T;
          const next: Detent =
            curT > (d.half + d.peek) / 2
              ? "half"
              : curT > (d.full + d.half) / 2
                ? "full"
                : "peek";
          sheetTo(next);
          return;
        }

        const projected = shRef.current.p.T + project(v);
        const candidates: Array<[Detent, number]> = [
          ["full", d.full],
          ["half", d.half],
          ["peek", d.peek],
        ];
        candidates.sort(
          (a, b) => Math.abs(a[1] - projected) - Math.abs(b[1] - projected)
        );
        sheetTo(candidates[0][0], v);
      };

      hd.addEventListener("pointerdown", onDown);
      hd.addEventListener("pointermove", onMove);
      hd.addEventListener("pointerup", onUp);
      hd.addEventListener("pointercancel", onUp);

      return () => {
        sp.stop();
        hd.removeEventListener("pointerdown", onDown);
        hd.removeEventListener("pointermove", onMove);
        hd.removeEventListener("pointerup", onUp);
        hd.removeEventListener("pointercancel", onUp);
      };
    }, [applySheet, getDetents, sheetTo]);

    useEffect(() => {
      heightRef.current = containerHeight;
      shRef.current.p.T = getDetents()[detent];
      applySheet();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [containerHeight]);

    const viewer = state.viewer;
    const alerts = alertsFor(state, viewer);
    const alertMemberIds = new Set(alerts.map((a) => a.id));
    const vis = visibleFor(state, viewer);
    const recentStories = vis.slice(0, 12);

    const focusedMember = focus ? MEMBERS[focus] : null;
    const focusedMemberStories = focus
      ? vis.filter((c) => c.by === focus).slice(0, 10)
      : [];
    const focusedLocalTime =
      focusedMember && clockNow
        ? getMemberLocalTime(focusedMember.timeZone, clockNow)
        : null;
    const focusedCheckIns48h = focus
      ? vis.filter((c) => c.by === focus && state.now - c.t <= 1440 * 2)
      : [];
    const focusedDayAi = focus ? state.dayAI[`${viewer}:${focus}`] : undefined;

    return (
      <section
        ref={sheetRef}
        hidden={hidden}
        aria-label="Family check-ins sheet"
        className="pointer-events-auto absolute inset-x-0 top-0 z-[500] flex flex-col rounded-t-[28px] border-t border-white/80 bg-white/95 shadow-[0_-10px_36px_rgba(15,23,42,0.16)] backdrop-blur-xl will-change-transform"
      >
        {/* Drag Handle */}
        <div
          ref={handleRef}
          className="flex shrink-0 cursor-grab items-center justify-center py-3 active:cursor-grabbing touch-none"
        >
          <span className="h-1.5 w-11 rounded-full bg-slate-300" />
        </div>

        {/* Scrollable Sheet Content */}
        <div
          ref={bodyRef}
          className="flex-1 space-y-4 overflow-y-auto px-4 pb-28"
        >
          {/* Active SOS Banner */}
          {state.sos && (
            <div className="animate-fade-up rounded-2xl border border-red-300 bg-red-600 p-3.5 text-white shadow-lg">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Avatar id={state.sos.by} size={36} ringColor="#ffffff" />
                  <div>
                    <p className="flex items-center gap-1.5 text-xs font-extrabold tracking-wide uppercase">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Active SOS Alert
                    </p>
                    <p className="text-sm font-bold">
                      {MEMBERS[state.sos.by].name} needs help
                    </p>
                    <p className="text-[11px] text-red-100">
                      {state.sos.place}
                      {state.sos.lat != null && state.sos.lng != null
                        ? ` · ${state.sos.lat.toFixed(4)}, ${state.sos.lng.toFixed(4)}`
                        : ""}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onMarkSafe}
                  className="shrink-0 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-emerald-700 shadow transition active:scale-95"
                >
                  I&apos;m safe
                </button>
              </div>
            </div>
          )}

          {/* PERSON VIEW */}
          {focus && focusedMember ? (
            <div key={focus} className="animate-fade-up space-y-4">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onFocus(null)}
                  className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-200 active:scale-95"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Circle
                </button>
                <span className="text-xs font-medium text-slate-500">
                  {daysActive(state, focus, viewer)}/7 days active this week
                </span>
              </div>

              {/* Member Identity, Live Local Time & Story Launch */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-3">
                  {focusedMemberStories.length > 0 ? (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenStories(
                          focusedMemberStories.map((s) => s.id),
                          0
                        )
                      }
                      aria-label={`View ${focusedMember.name}'s stories`}
                      title={`Tap to view ${focusedMember.name}'s stories`}
                      className="group relative shrink-0 rounded-full transition-transform duration-150 hover:scale-105 active:scale-95"
                    >
                      <Avatar
                        id={focus}
                        size={54}
                        ringColor={focusedMember.accent}
                      />
                      <span className="absolute -right-0.5 -bottom-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-[#007AFF] text-white shadow-xs transition-transform group-hover:scale-110">
                        <Play className="h-2.5 w-2.5 fill-white" />
                      </span>
                    </button>
                  ) : (
                    <Avatar
                      id={focus}
                      size={54}
                      ringColor={focusedMember.accent}
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-lg font-bold text-slate-900">
                      {focusedMember.name}
                    </h2>
                    <p className="text-xs text-slate-500">{focusedMember.role}</p>
                  </div>
                  {focusedMemberStories.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenStories(
                          focusedMemberStories.map((s) => s.id),
                          0
                        )
                      }
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-slate-800 active:scale-95"
                    >
                      <Play className="h-3 w-3 fill-white" />
                      Stories
                    </button>
                  )}
                </div>

                {/* Live Local Time & Good Time to Call Indicator */}
                {focusedLocalTime && focusedLocalTime.timeLabel && (
                  <div
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                      focusedLocalTime.isGoodTimeToCall
                        ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200/80"
                        : "bg-indigo-50 text-indigo-800 ring-1 ring-indigo-200/80"
                    }`}
                  >
                    {focusedLocalTime.isGoodTimeToCall ? (
                      <Sun className="h-3.5 w-3.5 text-amber-500" />
                    ) : (
                      <Moon className="h-3.5 w-3.5 text-indigo-500" />
                    )}
                    <span>
                      {focusedLocalTime.timeLabel} in {focusedMember.locationLabel}
                    </span>
                    <span className="opacity-50">·</span>
                    <span>{focusedLocalTime.statusLabel}</span>
                  </div>
                )}
              </div>

              {focus !== viewer && (
                <div className="grid grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => onCall(focus, false)}
                    className="flex flex-col items-center gap-1 rounded-2xl bg-[#007AFF] py-2.5 text-[11px] font-semibold text-white shadow-xs transition active:scale-95"
                  >
                    <Phone className="h-4 w-4" />
                    Call
                  </button>
                  <button
                    type="button"
                    onClick={() => onCall(focus, true)}
                    className="flex flex-col items-center gap-1 rounded-2xl bg-slate-100 py-2.5 text-[11px] font-semibold text-slate-800 transition hover:bg-slate-200 active:scale-95"
                  >
                    <Video className="h-4 w-4 text-[#007AFF]" />
                    Video
                  </button>
                  <button
                    type="button"
                    onClick={() => onVoiceNote(focus)}
                    className="flex flex-col items-center gap-1 rounded-2xl bg-slate-100 py-2.5 text-[11px] font-semibold text-slate-800 transition hover:bg-slate-200 active:scale-95"
                  >
                    <Mic className="h-4 w-4 text-[#007AFF]" />
                    Voice
                  </button>
                  <button
                    type="button"
                    onClick={() => onWrite(focus)}
                    className="flex flex-col items-center gap-1 rounded-2xl bg-slate-100 py-2.5 text-[11px] font-semibold text-slate-800 transition hover:bg-slate-200 active:scale-95"
                  >
                    <MessageSquare className="h-4 w-4 text-[#007AFF]" />
                    Write
                  </button>
                </div>
              )}

              {/* AI Day Summary Card */}
              <div className="rounded-2xl border border-sky-100 bg-gradient-to-br from-sky-50/90 to-indigo-50/60 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-sky-900">
                    <Sparkles className="h-3.5 w-3.5 text-[#007AFF]" />
                    AI Day Summary
                  </span>
                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={() => onSummarizeDay(focus)}
                    className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#007AFF] shadow-xs ring-1 ring-sky-200 transition hover:bg-sky-50 disabled:opacity-60"
                  >
                    {aiLoading
                      ? "Summarizing…"
                      : focusedDayAi
                        ? "Refresh"
                        : "Summarize"}
                  </button>
                </div>
                {aiLoading ? (
                  <div className="mt-2.5 space-y-1.5" aria-label="Generating summary">
                    <div className="animate-shimmer h-3 w-full rounded-full" />
                    <div className="animate-shimmer h-3 w-4/5 rounded-full" />
                  </div>
                ) : (
                  <p className="mt-2 text-xs leading-relaxed text-slate-700">
                    {focusedDayAi ||
                      `Tap “Summarize” for a warm Gemini overview of ${focusedMember.name}'s last 48 hours based strictly on check-ins shared with you.`}
                  </p>
                )}
              </div>

              {/* 7-Day Check-In Strip */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold tracking-wide text-slate-500 uppercase">
                  Last 7 Days
                </h3>
                <div className="grid grid-cols-7 gap-1.5">
                  {Array.from({ length: 7 }, (_, i) => {
                    const day = TODAY - 6 + i;
                    const dayCs = vis.filter(
                      (c) => c.by === focus && dayOf(c.t) === day
                    );
                    const primary = dayCs[0];
                    const dowLetter = DAYN[DOW(day)].slice(0, 1);
                    return primary ? (
                      <button
                        key={day}
                        type="button"
                        onClick={() => onOpenDay(day, focus)}
                        className="group flex flex-col items-center gap-1"
                      >
                        <span className="text-[10px] font-semibold text-slate-500">
                          {dowLetter}
                        </span>
                        <span
                          className={`relative h-12 w-full overflow-hidden rounded-xl ring-2 transition group-active:scale-95 ${
                            day === TODAY
                              ? "ring-[#007AFF]"
                              : "ring-transparent"
                          }`}
                        >
                          <Thumb checkin={primary} />
                          <span className="absolute right-1 bottom-0.5 text-[10px] font-bold text-white drop-shadow">
                            {day}
                          </span>
                        </span>
                      </button>
                    ) : (
                      <div
                        key={day}
                        className="flex flex-col items-center gap-1"
                      >
                        <span className="text-[10px] font-semibold text-slate-400">
                          {dowLetter}
                        </span>
                        <span className="flex h-12 w-full items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-400">
                          {day}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 48h Trail Check-Ins List */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold tracking-wide text-slate-500 uppercase">
                  Last 48 Hours ({focusedCheckIns48h.length})
                </h3>
                {focusedCheckIns48h.length === 0 ? (
                  <p className="rounded-2xl bg-slate-50 p-4 text-center text-xs text-slate-500">
                    No check-ins shared with you in the last 48 hours.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {focusedCheckIns48h.map((c, idx) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => onOpenCheckIn(c.id)}
                        className={`animate-fade-up stagger-${Math.min(idx + 1, 8)} group flex w-full items-start gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-2.5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:bg-white hover:shadow-md active:scale-[0.985]`}
                      >
                        <span className="h-16 w-16 shrink-0 overflow-hidden rounded-xl transition-transform duration-300 group-hover:scale-[1.03]">
                          <Thumb checkin={c} />
                        </span>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-xs font-bold text-slate-900">
                              {c.place}
                            </span>
                            <span className="shrink-0 text-[11px] text-slate-500">
                              {when(c.t)}
                            </span>
                          </div>
                          <p className="line-clamp-2 text-xs leading-snug text-slate-600">
                            {c.gist}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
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
                )}
              </div>
            </div>
          ) : (
            /* CIRCLE VIEW */
            <div key="circle" className="animate-fade-up space-y-4">
              {/* Messenger-Style Horizontal Family Avatar Strip */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-bold tracking-wide text-slate-500 uppercase">
                    Pamilya Santos
                  </h2>
                  <span className="text-[11px] text-slate-400">
                    Tap to view 48h trail
                  </span>
                </div>

                <div
                  className="no-scrollbar -mx-4 flex items-start gap-3 overflow-x-auto px-4 pt-1 pb-1"
                  role="list"
                  aria-label="Family members"
                >
                  {MEMBER_IDS.map((id, idx) => {
                    const m = MEMBERS[id];
                    const latest = latestCheckIn(state, id, viewer);
                    const hasAlert = alertMemberIds.has(id);
                    const ring = hasAlert
                      ? "#f59e0b"
                      : latest
                        ? MOOD_META[latest.mood].ringColor
                        : "#cbd5e1";

                    return (
                      <button
                        key={id}
                        type="button"
                        role="listitem"
                        onClick={() => onFocus(id)}
                        className={`animate-fade-up stagger-${Math.min(idx + 1, 8)} group flex w-[72px] shrink-0 flex-col items-center gap-1.5 text-center transition-transform duration-150 active:scale-95`}
                      >
                        <div className="relative">
                          {hasAlert && (
                            <span className="animate-live-pulse pointer-events-none absolute -inset-1 rounded-full border-2 border-amber-400/80" />
                          )}
                          <div className="transition-transform duration-200 group-hover:scale-105">
                            <Avatar id={id} size={56} ringColor={ring} />
                          </div>
                          {id === viewer ? (
                            <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full border-2 border-white bg-slate-800 px-1.5 py-0.2 text-[9px] font-bold text-white shadow-xs">
                              You
                            </span>
                          ) : m.abroad ? (
                            <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full border-2 border-white bg-amber-500 px-1.5 py-0.2 text-[9px] font-bold text-white shadow-xs">
                              OFW
                            </span>
                          ) : (
                            <span
                              className="absolute right-0.5 bottom-0.5 h-3.5 w-3.5 rounded-full border-2 border-white shadow-xs"
                              style={{ backgroundColor: ring }}
                            />
                          )}
                        </div>
                        <div className="w-full">
                          <p className="truncate text-xs font-bold text-slate-900">
                            {m.name}
                          </p>
                          <p className="truncate text-[10px] font-medium text-slate-400">
                            {latest ? ago(latest.t, state.now) : "No check-in"}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Wellbeing Alert Cards */}
              {alerts.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-bold tracking-wide text-amber-800 uppercase">
                      Wellbeing Check-In Needed ({alerts.length})
                    </h2>
                    <span className="text-[11px] text-slate-400">
                      Visible to {MEMBERS[viewer].name}
                    </span>
                  </div>
                  {alerts.map((alert, idx) => (
                    <div
                      key={alert.id}
                      className={`animate-fade-up stagger-${Math.min(idx + 1, 8)} rounded-2xl border border-amber-200/90 bg-amber-50/85 p-3.5 shadow-xs transition-shadow duration-200 hover:shadow-md`}
                    >
                      <div className="flex items-start gap-2.5">
                        <button
                          type="button"
                          onClick={() => onFocus(alert.id)}
                          className="shrink-0"
                        >
                          <Avatar
                            id={alert.id}
                            size={42}
                            ringColor="#f59e0b"
                          />
                        </button>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-bold text-slate-900">
                              {MEMBERS[alert.id].name}{" "}
                              <span className="font-semibold text-amber-800">
                                {ALERT_TITLE[alert.type]}
                              </span>
                            </p>
                            <span className="shrink-0 rounded-full bg-amber-200/80 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                              Score {alert.score}
                            </span>
                          </div>
                          <ul className="mt-1.5 space-y-0.5 text-xs text-slate-700">
                            {alert.why.map((reason, rIdx) => (
                              <li key={rIdx} className="flex items-start gap-1.5">
                                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                                <span>{reason}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="mt-3 grid grid-cols-4 gap-1.5">
                        <button
                          type="button"
                          onClick={() => onCall(alert.id, false)}
                          className="flex items-center justify-center gap-1 rounded-xl bg-[#007AFF] py-2 text-xs font-bold text-white shadow-xs transition active:scale-95"
                        >
                          <Phone className="h-3.5 w-3.5" />
                          Call
                        </button>
                        <button
                          type="button"
                          onClick={() => onVoiceNote(alert.id)}
                          className="flex items-center justify-center gap-1 rounded-xl bg-white py-2 text-xs font-semibold text-slate-800 ring-1 ring-amber-200 transition hover:bg-amber-100/50 active:scale-95"
                        >
                          <Mic className="h-3.5 w-3.5 text-[#007AFF]" />
                          Voice
                        </button>
                        <button
                          type="button"
                          onClick={() => onWrite(alert.id)}
                          className="flex items-center justify-center gap-1 rounded-xl bg-white py-2 text-xs font-semibold text-slate-800 ring-1 ring-amber-200 transition hover:bg-amber-100/50 active:scale-95"
                        >
                          <MessageSquare className="h-3.5 w-3.5 text-[#007AFF]" />
                          Write
                        </button>
                        <button
                          type="button"
                          onClick={() => onLater(alert.id)}
                          className="flex items-center justify-center gap-1 rounded-xl bg-white/70 py-2 text-xs font-semibold text-slate-500 ring-1 ring-slate-200 transition hover:bg-slate-100 active:scale-95"
                        >
                          <Clock className="h-3.5 w-3.5" />
                          Later
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Family Stories Feed */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-bold tracking-wide text-slate-500 uppercase">
                    Family Stories ({recentStories.length})
                  </h2>
                  {recentStories.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenStories(
                          recentStories.map((s) => s.id),
                          0
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-1 text-[11px] font-bold text-[#007AFF] ring-1 ring-sky-200/80 transition hover:bg-sky-100 active:scale-95"
                    >
                      <Play className="h-2.5 w-2.5 fill-[#007AFF]" />
                      Play Stories
                    </button>
                  )}
                </div>

                {recentStories.length === 0 ? (
                  <p className="rounded-2xl bg-slate-50 p-5 text-center text-xs text-slate-500">
                    No family stories shared with you yet. Tap Check in to share the first moment!
                  </p>
                ) : (
                  <div className="space-y-3">
                    {recentStories.map((story, idx) => {
                      const poster = MEMBERS[story.by];
                      const moodMeta = MOOD_META[story.mood];

                      return (
                        <article
                          key={story.id}
                          className={`animate-fade-up stagger-${Math.min(idx + 1, 8)} group overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md`}
                        >
                          {/* Story Header (tap poster to focus on map) */}
                          <div className="flex items-center justify-between gap-2 px-3 pt-3 pb-2">
                            <button
                              type="button"
                              onClick={() => onFocus(story.by)}
                              className="flex min-w-0 items-center gap-2 text-left transition hover:opacity-85"
                            >
                              <Avatar
                                id={story.by}
                                size={32}
                                ringColor={moodMeta.ringColor}
                              />
                              <div className="min-w-0">
                                <p className="truncate text-xs font-bold text-slate-900">
                                  {poster.name}
                                </p>
                                <p className="flex items-center gap-1 truncate text-[11px] text-slate-500">
                                  <MapPin className="h-3 w-3 shrink-0 text-[#007AFF]" />
                                  <span className="truncate">{story.place}</span>
                                  <span>·</span>
                                  <span className="shrink-0">
                                    {ago(story.t, state.now)}
                                  </span>
                                </p>
                              </div>
                            </button>

                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${moodMeta.badgeClass}`}
                            >
                              {moodMeta.label}
                            </span>
                          </div>

                          {/* Story Visual + Summary Body (tap to open full-screen Story Viewer) */}
                          <button
                            type="button"
                            onClick={() =>
                              onOpenStories(
                                recentStories.map((s) => s.id),
                                idx
                              )
                            }
                            className="block w-full text-left active:opacity-95"
                          >
                            <div className="relative mx-3 aspect-[16/10] overflow-hidden rounded-xl bg-slate-100">
                              <div className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]">
                                <Thumb checkin={story} />
                              </div>
                              <span className="absolute right-2 bottom-2 rounded-full bg-black/65 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-xs">
                                {KIND_LABEL[story.kind]}
                              </span>
                            </div>

                            <div className="space-y-1.5 px-3 pt-2.5 pb-3">
                              <p className="line-clamp-2 text-xs leading-relaxed text-slate-700">
                                {story.transcript
                                  ? `“${story.transcript}”`
                                  : story.gist}
                              </p>

                              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {story.audience !== ALL && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-semibold text-violet-800">
                                      <Lock className="h-2.5 w-2.5" />
                                      {audLabel(story, viewer)}
                                    </span>
                                  )}
                                  {story.careCue && (
                                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                                      {story.careCue}
                                    </span>
                                  )}
                                </div>

                                {story.reactions.length > 0 && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-600">
                                    <Heart className="h-2.5 w-2.5 fill-rose-500 text-rose-500" />
                                    {story.reactions.length}
                                  </span>
                                )}
                              </div>
                            </div>
                          </button>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Real 2-Second Hold-to-Send SOS */}
              <HoldSosButton
                activeSos={Boolean(state.sos)}
                onTrigger={onTriggerSOS}
                onMarkSafe={onMarkSafe}
              />
            </div>
          )}
        </div>
      </section>
    );
  }
);
