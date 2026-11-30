"use client";

import React, { useEffect, useImperativeHandle, useRef } from "react";
import { ALL, dayOf, DOW, MEMBERS, MEMBER_IDS, TODAY } from "@/lib/seed";
import {
  createSpring,
  project,
  rubber,
  velo,
  type SpringController,
  type SpringState,
} from "@/lib/spring";
import type {
  AppState,
  CheckIn,
  Detent,
  MemberId,
  WellbeingAlert,
} from "@/lib/types";
import {
  ago,
  ALERT_TITLE,
  alertsFor,
  dayGist,
  DAYN,
  daysActive,
  dur,
  KIND_LABEL,
  latestCheckIn,
  visibleFor,
  when,
} from "@/lib/wellbeing";
import { Avatar } from "./Avatar";
import {
  IconCheck,
  IconChev,
  IconLock,
  IconMic,
  IconMsg,
  IconPhone,
  IconSpark,
  IconVideo,
  IconWarn,
  IconX,
} from "./Icons";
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
  getViewportHeight: () => number;
  onFocus: (id: MemberId | null) => void;
  onOpenCheckIn: (id: string) => void;
  onOpenDay: (day: number, who: MemberId) => void;
  onCall: (id: MemberId, video?: boolean) => void;
  onVoiceNote: (id: MemberId) => void;
  onWrite: (id: MemberId) => void;
  onLater: (id: MemberId) => void;
  onOpenSOS: () => void;
  onMarkSafe: () => void;
  onSummarizeDay: (id: MemberId) => void;
};

export const BottomSheet = React.forwardRef<BottomSheetHandle, BottomSheetProps>(
  function BottomSheet(
    {
      state,
      focus,
      hidden,
      aiLoading,
      getViewportHeight,
      onFocus,
      onOpenCheckIn,
      onOpenDay,
      onCall,
      onVoiceNote,
      onWrite,
      onLater,
      onOpenSOS,
      onMarkSafe,
      onSummarizeDay,
    },
    ref
  ) {
    const sheetRef = useRef<HTMLElement | null>(null);
    const flRef = useRef<HTMLDivElement | null>(null);
    const handleRef = useRef<HTMLDivElement | null>(null);
    const bodyRef = useRef<HTMLDivElement | null>(null);

    const shRef = useRef<SpringState<"T">>({ p: { T: 526 }, v: { T: 0 } });
    const springRef = useRef<SpringController<"T"> | null>(null);

    const getDetents = () => {
      const H = getViewportHeight() || 844;
      return { full: 62, half: Math.round(H * 0.5), peek: H - 318 };
    };

    const applySheet = () => {
      const sheetEl = sheetRef.current;
      const flEl = flRef.current;
      if (!sheetEl || !flEl) return;
      const H = getViewportHeight() || 844;
      const T = shRef.current.p.T;
      sheetEl.style.height = `${H - getDetents().full}px`;
      sheetEl.style.transform = `translateY(${T}px)`;
      flEl.style.transform = `translateY(${T - 52}px)`;
      flEl.style.opacity = T < 220 ? "0" : "1";
      flEl.style.pointerEvents = T < 220 ? "none" : "";
    };

    const sheetTo = (name: Detent, velocity?: number) => {
      const d = getDetents();
      springRef.current?.to(
        { T: d[name] },
        {
          response: 0.38,
          damping: velocity ? 0.86 : 1,
          velocity: velocity ? { T: velocity } : null,
        }
      );
    };

    useImperativeHandle(ref, () => ({
      sheetTo,
      scrollTop: () => {
        if (bodyRef.current) bodyRef.current.scrollTop = 0;
      },
    }));

    useEffect(() => {
      const hd = handleRef.current;
      if (!hd) return;

      const sp = createSpring(shRef.current, applySheet);
      springRef.current = sp;

      shRef.current.p.T = getDetents().peek;
      applySheet();

      const onResize = () => applySheet();
      window.addEventListener("resize", onResize);

      let drag: {
        y: number;
        T: number;
        h: Array<[number, number]>;
        moved: boolean;
        id: number;
      } | null = null;

      const onPointerDown = (e: PointerEvent) => {
        if ((e.target as HTMLElement)?.closest("button")) return;
        sp.stop();
        drag = {
          y: e.clientY,
          T: shRef.current.p.T,
          h: [[e.timeStamp, e.clientY]],
          moved: false,
          id: e.pointerId,
        };
        hd.setPointerCapture(e.pointerId);
      };

      const onPointerMove = (e: PointerEvent) => {
        if (!drag || e.pointerId !== drag.id) return;
        const dy = e.clientY - drag.y;
        if (Math.abs(dy) > 6) drag.moved = true;
        const d = getDetents();
        const H = getViewportHeight() || 844;
        let T = drag.T + dy;
        if (T < d.full) T = d.full - rubber(d.full - T, H);
        if (T > d.peek) T = d.peek + rubber(T - d.peek, H);
        shRef.current.p.T = T;
        drag.h.push([e.timeStamp, e.clientY]);
        if (drag.h.length > 6) drag.h.shift();
        applySheet();
      };

      const onPointerEnd = () => {
        if (!drag) return;
        const d = getDetents();
        const v = velo(drag.h);
        if (!drag.moved) {
          const cur = (Object.entries(d) as Array<[Detent, number]>).sort(
            (a, b) =>
              Math.abs(a[1] - shRef.current.p.T) -
              Math.abs(b[1] - shRef.current.p.T)
          )[0][0];
          sheetTo(cur === "peek" ? "half" : cur === "half" ? "full" : "half");
        } else {
          const proj = shRef.current.p.T + project(v);
          const tgt = (Object.entries(d) as Array<[Detent, number]>).sort(
            (a, b) => Math.abs(a[1] - proj) - Math.abs(b[1] - proj)
          )[0][0];
          sheetTo(tgt, v);
        }
        drag = null;
      };

      hd.addEventListener("pointerdown", onPointerDown);
      hd.addEventListener("pointermove", onPointerMove);
      hd.addEventListener("pointerup", onPointerEnd);
      hd.addEventListener("pointercancel", onPointerEnd);

      return () => {
        sp.stop();
        window.removeEventListener("resize", onResize);
        hd.removeEventListener("pointerdown", onPointerDown);
        hd.removeEventListener("pointermove", onPointerMove);
        hd.removeEventListener("pointerup", onPointerEnd);
        hd.removeEventListener("pointercancel", onPointerEnd);
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const v = state.viewer;
    const alerts = alertsFor(state, v);

    const renderAlertCard = (al: WellbeingAlert) => (
      <div className="alert" key={al.id}>
        <b>
          <IconWarn />
          {MEMBERS[al.id].name} {ALERT_TITLE[al.type]}
        </b>
        <p>{al.why.join(" · ")}</p>
        <div className="btns">
          <button
            type="button"
            className="btn p press"
            onClick={() => onCall(al.id, false)}
          >
            <IconPhone />
            Call
          </button>
          <button
            type="button"
            className="btn press"
            onClick={() => onVoiceNote(al.id)}
          >
            <IconMic />
            Voice note
          </button>
          <button
            type="button"
            className="btn press"
            onClick={() => onWrite(al.id)}
          >
            <IconMsg />
            Write
          </button>
          <button
            type="button"
            className="btn press"
            onClick={() => onLater(al.id)}
          >
            Later
          </button>
        </div>
      </div>
    );

    const renderCheckInRow = (c: CheckIn, showName: boolean) => {
      const isPrivate = c.audience !== ALL;
      return (
        <button
          key={c.id}
          type="button"
          className="ci press"
          onClick={() => onOpenCheckIn(c.id)}
        >
          <Thumb checkin={c} />
          <span style={{ flex: 1 }}>
            <b>
              {showName ? `${MEMBERS[c.by].name} · ` : ""}
              {c.place}
            </b>
            <small>
              {KIND_LABEL[c.kind]}
              {c.dur ? ` ${dur(c.dur)}` : ""} · {when(c.t)}{" "}
              {isPrivate && <IconLock />}
            </small>
            <span className="g">{c.gist}</span>
          </span>
        </button>
      );
    };

    const focusedCheckins = focus
      ? visibleFor(state, v).filter((c) => c.by === focus)
      : [];
    const focusedLast = focusedCheckins[0];
    const focusedAlert = focus ? alerts.find((a) => a.id === focus) : undefined;
    const focusedAI = focus ? state.dayAI[`${v}:${focus}`] : undefined;
    const recent24h = visibleFor(state, v).filter((c) => state.now - c.t <= 1440);

    return (
      <>
        <div className="fl" ref={flRef} hidden={hidden}>
          <button
            type="button"
            className="fbtn glass press sos"
            onClick={onOpenSOS}
          >
            SOS
          </button>
        </div>

        <section
          className="sheet"
          ref={sheetRef}
          aria-label="Circle"
          hidden={hidden}
        >
          <div className="handle" ref={handleRef}>
            <i className="grab" />
            <div>
              {focus ? (
                <div className="who">
                  <Avatar id={focus} />
                  <div>
                    <h2 className="h2">
                      {MEMBERS[focus].name}
                      {focus === v ? " (you)" : ""}
                    </h2>
                    <p className="sub">{MEMBERS[focus].role}</p>
                    <p className="sub">
                      {focusedLast
                        ? `Checked in ${ago(focusedLast.t, state.now).toLowerCase()} · ${focusedLast.place}`
                        : "Nothing shared with you yet"}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="close press"
                    onClick={() => onFocus(null)}
                    aria-label="Back to circle"
                  >
                    <IconX />
                  </button>
                </div>
              ) : (
                <>
                  <h2 className="h2">Pamilya Santos</h2>
                  <p className="sub">Sharing check-ins only · no live location</p>
                </>
              )}
            </div>
          </div>

          <div className="sbody" ref={bodyRef}>
            {focus ? (
              <>
                {focus !== v && (
                  <div className="acts">
                    <button
                      type="button"
                      className="act press"
                      onClick={() => onCall(focus, false)}
                    >
                      <IconPhone />
                      call
                    </button>
                    <button
                      type="button"
                      className="act press"
                      onClick={() => onCall(focus, true)}
                    >
                      <IconVideo />
                      video
                    </button>
                    <button
                      type="button"
                      className="act press"
                      onClick={() => onVoiceNote(focus)}
                    >
                      <IconMic />
                      voice note
                    </button>
                    <button
                      type="button"
                      className="act press"
                      onClick={() => onWrite(focus)}
                    >
                      <IconMsg />
                      message
                    </button>
                  </div>
                )}

                {focusedAlert && renderAlertCard(focusedAlert)}

                <div className="sum">
                  <h4>
                    <IconSpark />
                    {focusedAI ? "Today · summarized by AI" : "Today"}
                  </h4>
                  <p>{focusedAI || dayGist(state, focus)}</p>
                  <div className="btns">
                    <button
                      type="button"
                      className="btn press"
                      disabled={aiLoading}
                      onClick={() => onSummarizeDay(focus)}
                    >
                      <IconSpark />
                      {aiLoading
                        ? "Writing…"
                        : focusedAI
                          ? "Summarize again"
                          : "Summarize with AI"}
                    </button>
                  </div>
                </div>

                <p className="sec">
                  This week · {daysActive(state, focus, v)} of 7 days
                </p>
                <div className="week">
                  {Array.from({ length: 7 }, (_, i) => TODAY - 6 + i).map(
                    (d) => {
                      const c = visibleFor(state, v).find(
                        (x) => x.by === focus && dayOf(x.t) === d
                      );
                      return (
                        <button
                          key={d}
                          type="button"
                          className="press"
                          onClick={() => onOpenDay(d, focus)}
                        >
                          {c ? (
                            <Thumb checkin={c} />
                          ) : (
                            <span className="none" />
                          )}
                          {DAYN[DOW(d)][0]}
                        </button>
                      );
                    }
                  )}
                </div>

                <p className="sec">Check-ins shared with you</p>
                {focusedCheckins.length ? (
                  focusedCheckins
                    .slice(0, 8)
                    .map((c) => renderCheckInRow(c, false))
                ) : (
                  <p className="sub" style={{ padding: "10px 4px" }}>
                    Nothing shared with you.
                  </p>
                )}
              </>
            ) : (
              <>
                {state.sos && (
                  <div className="alert">
                    {state.sos.by === v ? (
                      <>
                        <b>
                          <IconWarn />
                          Your SOS is active
                        </b>
                        <p>
                          Sent {ago(state.sos.t, state.now).toLowerCase()} to
                          your circle with your location at {state.sos.place}.
                        </p>
                        <div className="btns">
                          <button
                            type="button"
                            className="btn p press"
                            onClick={onMarkSafe}
                          >
                            <IconCheck />
                            I&apos;m safe
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <b>
                          <IconWarn />
                          {MEMBERS[state.sos.by].name} sent an SOS
                        </b>
                        <p>
                          {ago(state.sos.t, state.now)} · near{" "}
                          {state.sos.place}. Location shared for this alert
                          only.
                        </p>
                        <div className="btns">
                          <button
                            type="button"
                            className="btn p press"
                            onClick={() => onCall(state.sos!.by, false)}
                          >
                            <IconPhone />
                            Call now
                          </button>
                          <button
                            type="button"
                            className="btn press"
                            onClick={() => onFocus(state.sos!.by)}
                          >
                            Show on map
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {alerts.map(renderAlertCard)}

                <div className="group">
                  {MEMBER_IDS.map((id) => {
                    const c = latestCheckIn(state, id, v);
                    const a = alerts.find((x) => x.id === id);
                    const isSos = Boolean(state.sos && state.sos.by === id);
                    return (
                      <button
                        key={id}
                        type="button"
                        className="row press"
                        onClick={() => onFocus(id)}
                      >
                        <Avatar id={id} />
                        <span style={{ flex: 1 }}>
                          <b>
                            {MEMBERS[id].name}
                            {id === v && (
                              <>
                                {" "}
                                <span className="sub">(you)</span>
                              </>
                            )}
                          </b>
                          <small>
                            {isSos ? (
                              <span style={{ color: "var(--red)" }}>
                                SOS active
                              </span>
                            ) : c ? (
                              `${c.place} · ${ago(c.t, state.now)}`
                            ) : (
                              "Nothing shared with you"
                            )}
                          </small>
                        </span>
                        {a && (
                          <span className="badge b-red">
                            {a.type === "lonely"
                              ? "May be lonely"
                              : a.type === "stressed"
                                ? "Stressed"
                                : "Unwell"}
                          </span>
                        )}
                        <IconChev />
                      </button>
                    );
                  })}
                </div>

                <p className="sec">Last 24 hours</p>
                {recent24h.slice(0, 6).map((c) => renderCheckInRow(c, true))}
              </>
            )}
          </div>
        </section>
      </>
    );
  }
);
