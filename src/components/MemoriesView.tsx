"use client";

import React from "react";
import { Flame, Users } from "lucide-react";
import { dayOf, DOW, MEMBER_IDS, MEMBERS, TODAY } from "@/lib/seed";
import type { AppState, MemberId } from "@/lib/types";
import {
  daysActive,
  firstName,
  visibleFor,
  weeklyStreak,
} from "@/lib/wellbeingEngine";
import { Avatar } from "./Avatar";
import { Thumb } from "./Thumb";

type MemoriesViewProps = {
  state: AppState;
  who: MemberId | null;
  hidden: boolean;
  onSelectWho: (who: MemberId | null) => void;
  onOpenDay: (day: number, who: MemberId | null) => void;
};

export function MemoriesView({
  state,
  who,
  hidden,
  onSelectWho,
  onOpenDay,
}: MemoriesViewProps) {
  if (hidden) return null;

  const viewer = state.viewer;
  const vis = visibleFor(state, viewer).filter((c) => !who || c.by === who);
  const uniqueDays = new Set(vis.map((c) => dayOf(c.t)));
  const lead = (DOW(1) + 6) % 7; // Monday-first calendar
  const streak = weeklyStreak(state, viewer, who);
  const activeWeekCount = who
    ? daysActive(state, who, viewer, 7)
    : MEMBER_IDS.filter((id) => daysActive(state, id, viewer, 7) >= 5).length;

  return (
    <div className="animate-tab-reveal h-full w-full overflow-y-auto bg-canvas px-4 pt-[76px] pb-28">
      <div className="mb-4">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
          Memories
        </h1>
        <p className="text-xs text-slate-500">
          Shared with {MEMBERS[viewer].name} · Private moments stay hidden
        </p>
      </div>

      {/* Member Filter Pills */}
      <div
        className="no-scrollbar mb-4 flex items-center gap-2 overflow-x-auto pb-1"
        role="group"
        aria-label="Filter memories by family member"
      >
        <button
          type="button"
          aria-pressed={!who}
          onClick={() => onSelectWho(null)}
          className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-all duration-150 active:scale-95 ${
            !who
              ? "bg-slate-900 text-white shadow-sm"
              : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          Everyone
        </button>

        {MEMBER_IDS.map((id) => {
          const selected = who === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={selected}
              onClick={() => onSelectWho(id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-full py-1 pr-3.5 pl-1.5 text-xs font-semibold transition-all duration-150 active:scale-95 ${
                selected
                  ? "bg-primary text-on-brand shadow-sm shadow-primary/30"
                  : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
              }`}
            >
              <Avatar id={id} size={24} />
              {firstName(id)}
            </button>
          );
        })}
      </div>

      {/* Stats + Weekly Streak */}
      <div className="mb-4 grid grid-cols-3 gap-2">
        <div className="animate-fade-up stagger-1 rounded-2xl bg-white p-3 shadow-xs ring-1 ring-slate-200/70">
          <p key={`m-${who ?? "all"}`} className="animate-pop text-lg font-extrabold text-slate-900">
            {who ? `${uniqueDays.size}/${TODAY}` : vis.length}
          </p>
          <p className="text-[11px] text-slate-500">
            {who ? "Days active" : "Moments"}
          </p>
        </div>

        <div className="animate-fade-up stagger-2 rounded-2xl bg-white p-3 shadow-xs ring-1 ring-slate-200/70">
          <p key={`w-${who ?? "all"}`} className="animate-pop text-lg font-extrabold text-slate-900">
            {who ? `${activeWeekCount}/7` : `${activeWeekCount}/4`}
          </p>
          <p className="text-[11px] text-slate-500">
            {who ? "This week" : "Steady week"}
          </p>
        </div>

        <div className="animate-fade-up stagger-3 rounded-2xl bg-gradient-to-br from-highlight-soft to-highlight/60 p-3 shadow-xs ring-1 ring-highlight-line">
          <p key={`s-${who ?? "all"}`} className="animate-pop flex items-center gap-1 text-lg font-extrabold text-on-brand">
            <Flame className="h-4 w-4 fill-orange-400 text-orange-500" />
            {streak}d
          </p>
          <p className="text-[11px] text-highlight-ink">Weekly streak</p>
        </div>
      </div>

      {/* Month Calendar Grid */}
      <div className="animate-fade-up stagger-4 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">November 2026</h2>
          <span className="text-[11px] font-medium text-slate-400">
            Tap any photo day
          </span>
        </div>

        <div className="mb-2 grid grid-cols-7 text-center text-[11px] font-bold text-slate-400">
          <span>M</span>
          <span>T</span>
          <span>W</span>
          <span>T</span>
          <span>F</span>
          <span>S</span>
          <span>S</span>
        </div>

        <div key={who ?? "all"} className="animate-fade-up grid grid-cols-7 gap-1.5">
          {Array.from({ length: lead }, (_, i) => (
            <span key={`lead-${i}`} />
          ))}

          {Array.from({ length: 30 }, (_, idx) => {
            const d = idx + 1;
            const cs = vis.filter((c) => dayOf(c.t) === d);
            const primary = cs.find((x) => x.kind !== "voice") || cs[0];

            if (primary) {
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => onOpenDay(d, who)}
                  aria-label={`November ${d}, ${cs.length} check-ins`}
                  className={`group relative aspect-[4/5] w-full overflow-hidden rounded-xl transition-all duration-200 hover:shadow-md active:scale-95 ${
                    d === TODAY
                      ? "ring-[2.5px] ring-primary ring-offset-1"
                      : "ring-1 ring-slate-200"
                  }`}
                >
                  <div className="h-full w-full transition-transform duration-300 group-hover:scale-105">
                    <Thumb checkin={primary} />
                  </div>
                  <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent px-1 pt-3 pb-1 text-left text-[11px] font-bold text-white">
                    {d}
                  </span>
                  {cs.length > 1 && (
                    <span className="absolute top-1 right-1 rounded-full bg-black/65 px-1.5 py-0.5 text-[9px] font-bold text-white backdrop-blur-xs">
                      {cs.length}
                    </span>
                  )}
                </button>
              );
            }

            return (
              <div
                key={d}
                aria-label={`November ${d}, no check-in`}
                className="flex aspect-[4/5] w-full items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/90 text-xs font-semibold text-slate-400"
              >
                {d}
              </div>
            );
          })}
        </div>
      </div>

      <p className="mt-3 text-center text-[11px] text-slate-500">
        {who
          ? `Empty dashed days show when ${MEMBERS[who].name} had no check-in shared with you.`
          : "Each photo tile represents a check-in shared with you that day."}
      </p>
    </div>
  );
}
