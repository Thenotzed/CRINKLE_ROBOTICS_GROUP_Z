"use client";

import React from "react";
import { dayOf, DOW, MEMBER_IDS, TODAY } from "@/lib/seed";
import type { AppState, MemberId } from "@/lib/types";
import { daysActive, firstName, visibleFor } from "@/lib/wellbeing";
import { Avatar } from "./Avatar";
import { IconPeople } from "./Icons";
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
  const v = state.viewer;
  const vis = visibleFor(state, v).filter((c) => !who || c.by === who);
  const uniqueDays = new Set(vis.map((c) => dayOf(c.t)));
  const lead = (DOW(1) + 6) % 7;

  return (
    <div className="mem" hidden={hidden}>
      <h1 className="big">Memories</h1>
      <div className="people" role="group" aria-label="Filter by person">
        <button
          type="button"
          className="press"
          aria-pressed={!who}
          onClick={() => onSelectWho(null)}
        >
          <span
            className="av all"
            style={{ "--s": "50px" } as React.CSSProperties}
          >
            <IconPeople size={24} />
          </span>
          Everyone
        </button>
        {MEMBER_IDS.map((id) => (
          <button
            key={id}
            type="button"
            className="press"
            aria-pressed={who === id}
            onClick={() => onSelectWho(id)}
          >
            <Avatar id={id} size={50} />
            {firstName(id)}
          </button>
        ))}
      </div>

      <div className="stat">
        <div>
          <b>{who ? `${uniqueDays.size}/${TODAY}` : vis.length}</b>
          <span>{who ? "days checked in" : "moments this month"}</span>
        </div>
        <div>
          <b>
            {who
              ? `${daysActive(state, who, v)}/7`
              : `${MEMBER_IDS.filter((i) => daysActive(state, i, v) >= 5).length}/4`}
          </b>
          <span>{who ? "this week" : "checking in most days"}</span>
        </div>
      </div>

      <div className="month">
        <h3>November 2026</h3>
        <div className="dow">
          <span>M</span>
          <span>T</span>
          <span>W</span>
          <span>T</span>
          <span>F</span>
          <span>S</span>
          <span>S</span>
        </div>
        <div className="cal">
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
                  className={`day press${d === TODAY ? " today" : ""}`}
                  onClick={() => onOpenDay(d, who)}
                  aria-label={`November ${d}, ${cs.length} check-ins`}
                >
                  <Thumb checkin={primary} />
                  <span className="n">{d}</span>
                  {!who && cs.length > 1 && (
                    <span className="c">{cs.length}</span>
                  )}
                </button>
              );
            }
            return (
              <span key={d} className={`day${who ? " miss" : ""}`}>
                {d}
              </span>
            );
          })}
        </div>
      </div>
      <p className="legend">
        {who
          ? "Empty days are days without a check-in shared with you."
          : "Each tile shows a moment from that day."}
      </p>
    </div>
  );
}
