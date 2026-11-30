"use client";

import React, { useEffect, useRef, useState } from "react";
import { ALL, dayOf, DOW, MEMBERS, MEMBER_IDS, PLACES } from "@/lib/seed";
import { grabMedia } from "@/lib/media";
import {
  createSpring,
  prefersReducedMotion,
  rubber,
  velo,
  type SpringController,
  type SpringState,
} from "@/lib/spring";
import type {
  AppState,
  CheckIn,
  CheckInKind,
  LocalMediaEntry,
  MemberId,
  Mood,
  ReactionKind,
} from "@/lib/types";
import {
  audLabel,
  DAYN,
  dur,
  firstName,
  fmt,
  KIND_LABEL,
  localMood,
  MOOD_WEIGHT,
  REACTIONS,
  safeImg,
  visibleFor,
  when,
} from "@/lib/wellbeing";
import { Avatar } from "./Avatar";
import {
  IconCamera,
  IconCheck,
  IconHeart,
  IconLock,
  IconMic,
  IconPhone,
  IconPlay,
  IconSpark,
  IconX,
} from "./Icons";
import { Thumb } from "./Thumb";

export type SheetSpecInput =
  | { type: "detail"; checkinId: string }
  | { type: "day"; day: number; who: MemberId | null }
  | { type: "call"; memberId: MemberId; video: boolean }
  | { type: "write"; memberId: MemberId }
  | { type: "privacy" }
  | { type: "sos" }
  | { type: "composer"; to: MemberId | null };

export type SheetSpec = SheetSpecInput & { key: string };

export type PostCheckInPayload = {
  place: string;
  kind: CheckInKind;
  dur: number;
  thumb: string | null;
  selfie: string | null;
  audience: "all" | MemberId[];
  mood: Mood;
  why: string;
  gist: string;
  engine: string;
  file: File | null;
  to: MemberId | null;
};

type ModalStackProps = {
  stack: SheetSpec[];
  state: AppState;
  mediaMap: Record<string, LocalMediaEntry>;
  onPop: () => void;
  onOpenDetail: (id: string) => void;
  onToggleReaction: (checkinId: string, kind: ReactionKind) => void;
  onCall: (id: MemberId, video: boolean) => void;
  onVoiceNote: (id: MemberId) => void;
  onReached: (id: MemberId, how: string) => void;
  onTriggerSOS: () => { place: string };
  onPostCheckIn: (payload: PostCheckInPayload) => void;
};

function SheetFrame({
  full,
  bare,
  label,
  isUnder,
  darkBg,
  onClose,
  children,
}: {
  full?: boolean;
  bare?: boolean;
  label: string;
  isUnder: boolean;
  darkBg?: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const layerRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const handleRef = useRef<HTMLDivElement | null>(null);
  const stRef = useRef<SpringState<"y">>({ p: { y: 900 }, v: { y: 0 } });
  const spRef = useRef<SpringController<"y"> | null>(null);
  const closingRef = useRef(false);

  const dismiss = (velocity = 0) => {
    if (closingRef.current) return;
    closingRef.current = true;
    const L = layerRef.current;
    const P = panelRef.current;
    L?.classList.remove("on");
    P?.querySelectorAll("video,audio").forEach((m) => {
      try {
        (m as HTMLMediaElement).pause();
      } catch {
        // ignore
      }
    });
    if (prefersReducedMotion() || !P || !spRef.current) {
      onClose();
      return;
    }
    const H = P.offsetHeight || 600;
    spRef.current.to(
      { y: H + 20 },
      { response: 0.34, velocity: { y: Math.max(0, velocity) } },
      onClose
    );
  };

  useEffect(() => {
    const L = layerRef.current;
    const P = panelRef.current;
    if (!L || !P) return;

    const sp = createSpring(stRef.current, () => {
      P.style.transform = `translateY(${stRef.current.p.y}px)`;
    });
    spRef.current = sp;

    const H = P.offsetHeight || 600;
    stRef.current.p.y = H;
    P.style.transform = `translateY(${H}px)`;
    requestAnimationFrame(() => L.classList.add("on"));
    sp.to({ y: 0 }, { response: 0.42 });

    const hd = handleRef.current;
    let drag: {
      y: number;
      y0: number;
      h: Array<[number, number]>;
      id: number;
    } | null = null;

    const onDown = (e: PointerEvent) => {
      sp.stop();
      drag = {
        y: e.clientY,
        y0: stRef.current.p.y,
        h: [[e.timeStamp, e.clientY]],
        id: e.pointerId,
      };
      hd?.setPointerCapture(e.pointerId);
    };

    const onMove = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const curH = P.offsetHeight || 600;
      let y = drag.y0 + e.clientY - drag.y;
      if (y < 0) y = -rubber(-y, curH);
      stRef.current.p.y = y;
      P.style.transform = `translateY(${y}px)`;
      drag.h.push([e.timeStamp, e.clientY]);
      if (drag.h.length > 6) drag.h.shift();
    };

    const onUp = () => {
      if (!drag) return;
      const curH = P.offsetHeight || 600;
      const v = velo(drag.h);
      const dist = stRef.current.p.y;
      drag = null;
      if (dist > curH * 0.3 || (v > 0 && v / 1000 > 0.11 && dist > 8)) {
        dismiss(v);
      } else {
        sp.to({ y: 0 }, { response: 0.38, damping: 0.86, velocity: { y: v } });
      }
    };

    if (hd) {
      hd.addEventListener("pointerdown", onDown);
      hd.addEventListener("pointermove", onMove);
      hd.addEventListener("pointerup", onUp);
      hd.addEventListener("pointercancel", onUp);
    }

    return () => {
      sp.stop();
      if (hd) {
        hd.removeEventListener("pointerdown", onDown);
        hd.removeEventListener("pointermove", onMove);
        hd.removeEventListener("pointerup", onUp);
        hd.removeEventListener("pointercancel", onUp);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="layer" ref={layerRef}>
      <div className="scrim" onClick={() => dismiss()} />
      <div
        className={`panel${full ? " full" : ""}${isUnder ? " under" : ""}`}
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        style={darkBg ? { background: "#111" } : undefined}
      >
        {!bare && (
          <div className="handle" ref={handleRef}>
            <i className="grab" />
          </div>
        )}
        <div
          className="pbody"
          style={bare ? { padding: 0, height: "100%" } : undefined}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

function DetailSheetContent({
  checkin,
  state,
  media,
  onClose,
  onToggleReaction,
  onCall,
  onVoiceNote,
}: {
  checkin: CheckIn;
  state: AppState;
  media?: LocalMediaEntry;
  onClose: () => void;
  onToggleReaction: (checkinId: string, kind: ReactionKind) => void;
  onCall: (id: MemberId, video: boolean) => void;
  onVoiceNote: (id: MemberId) => void;
}) {
  const [playingFake, setPlayingFake] = useState(false);
  const progRef = useRef<HTMLElement | null>(null);
  const v = state.viewer;

  const mine = (checkin.reactions || [])
    .filter((r) => r.by === v)
    .map((r) => r.k);

  const playFake = () => {
    if (playingFake) return;
    setPlayingFake(true);
    const ms = Math.min(8000, (checkin.dur || 12) * 250);
    if (progRef.current && !prefersReducedMotion()) {
      const anim = progRef.current.animate(
        [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }],
        { duration: ms, easing: "linear", fill: "forwards" }
      );
      anim.onfinish = () => setPlayingFake(false);
    } else {
      window.setTimeout(() => setPlayingFake(false), 400);
    }
  };

  return (
    <>
      <div className="ptitle">
        <Avatar id={checkin.by} size={40} />
        <div>
          <h3>{MEMBERS[checkin.by].name}</h3>
          <p className="sub">
            {checkin.place} · {when(checkin.t)}
          </p>
        </div>
        <button
          type="button"
          className="close press"
          onClick={onClose}
          aria-label="Close"
        >
          <IconX />
        </button>
      </div>

      <div className="media">
        {media && media.type.startsWith("video/") ? (
          <video controls playsInline src={media.url} />
        ) : media && media.type.startsWith("image/") ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={media.url} alt="" />
        ) : (
          <>
            {safeImg(checkin.thumb) ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={checkin.thumb} alt="" />
            ) : (
              <svg viewBox="0 0 120 90" preserveAspectRatio="xMidYMid slice">
                <use href={`#sc-${checkin.scene || "homenight"}`} />
              </svg>
            )}
            {media && media.type.startsWith("audio/") ? (
              <audio controls src={media.url} />
            ) : (
              (checkin.kind === "video" || checkin.kind === "voice") && (
                <>
                  {!playingFake && (
                    <button
                      type="button"
                      className="play"
                      onClick={playFake}
                      aria-label="Play"
                    >
                      <IconPlay />
                    </button>
                  )}
                  <span className="prog">
                    <i ref={progRef} />
                  </span>
                </>
              )
            )}
          </>
        )}
        <span
          className="inset"
          style={{ "--g": MEMBERS[checkin.by].g } as React.CSSProperties}
        >
          {safeImg(checkin.selfie) ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={checkin.selfie} alt="" />
          ) : (
            MEMBERS[checkin.by].init
          )}
        </span>
      </div>

      <div className="sum">
        <h4>
          <IconSpark />
          Summary{checkin.engine ? ` · ${checkin.engine}` : ""}
        </h4>
        <p>{checkin.gist}</p>
      </div>

      <p className="meta">
        {KIND_LABEL[checkin.kind]}
        {checkin.dur ? ` ${dur(checkin.dur)}` : ""} ·{" "}
        <span
          className={`badge ${
            MOOD_WEIGHT[checkin.mood]
              ? "b-red"
              : checkin.mood === "content"
                ? "b-blue"
                : "b-gray"
          }`}
        >
          {checkin.mood}
        </span>{" "}
        ·{" "}
        {checkin.audience === ALL ? (
          "Everyone"
        ) : (
          <>
            <IconLock /> {audLabel(checkin, v)}
          </>
        )}
      </p>

      {checkin.by !== v && (
        <div className="reacts">
          {REACTIONS.map(([k, label, isHeart]) => (
            <button
              key={k}
              type="button"
              className="rx press"
              aria-pressed={mine.includes(k)}
              onClick={() => onToggleReaction(checkin.id, k)}
            >
              {isHeart ? (
                <>
                  <IconHeart />
                  <span className="sr-only">Heart</span>
                </>
              ) : (
                label
              )}
            </button>
          ))}
        </div>
      )}

      {checkin.reactions && checkin.reactions.length > 0 && (
        <div className="rxlist">
          {checkin.reactions.map((r, idx) => {
            const meta = REACTIONS.find((x) => x[0] === r.k);
            return (
              <span key={`${r.by}-${r.k}-${idx}`}>
                <Avatar id={r.by} size={22} />
                {firstName(r.by)} · {meta && meta[1] ? meta[1] : "Heart"}
              </span>
            );
          })}
        </div>
      )}

      {checkin.by !== v && (
        <div className="btns" style={{ marginTop: 16 }}>
          <button
            type="button"
            className="btn p press"
            onClick={() => onCall(checkin.by, false)}
          >
            <IconPhone />
            Call {firstName(checkin.by)}
          </button>
          <button
            type="button"
            className="btn press"
            onClick={() => onVoiceNote(checkin.by)}
          >
            <IconMic />
            Reply
          </button>
        </div>
      )}

      {!media && !checkin.thumb && (
        <p className="note">
          Sample clip. The summary lets family catch up without watching it all.
        </p>
      )}
    </>
  );
}

function CallSheetContent({
  memberId,
  video,
  onEnd,
}: {
  memberId: MemberId;
  video: boolean;
  onEnd: () => void;
}) {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  const status =
    seconds === 0
      ? video
        ? "FaceTime Video…"
        : "Calling…"
      : seconds < 2
        ? "Ringing…"
        : dur(seconds - 2);

  return (
    <div className="callp">
      <Avatar id={memberId} />
      <h3>{MEMBERS[memberId].name}</h3>
      <p>{status}</p>
      <p style={{ marginTop: 22, fontSize: 13 }}>Simulated call in this MVP</p>
      <button
        type="button"
        className="end press"
        onClick={onEnd}
        aria-label="End call"
      >
        <IconPhone />
      </button>
    </div>
  );
}

function WriteSheetContent({
  memberId,
  onClose,
  onSend,
}: {
  memberId: MemberId;
  onClose: () => void;
  onSend: () => void;
}) {
  const [text, setText] = useState(
    "Kumusta ka? Tatawag ako mamayang gabi. Miss ka na namin."
  );

  return (
    <>
      <div className="ptitle">
        <h3>Message {firstName(memberId)}</h3>
        <button
          type="button"
          className="close press"
          onClick={onClose}
          aria-label="Close"
        >
          <IconX />
        </button>
      </div>
      <label className="field">
        <span>Message</span>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          autoFocus
        />
      </label>
      <button
        type="button"
        className="cta press"
        onClick={() => {
          if (!text.trim()) return;
          onSend();
        }}
      >
        Send
      </button>
      <p className="note">Sending is simulated in this MVP.</p>
    </>
  );
}

function SosSheetContent({
  viewer,
  onClose,
  onTrigger,
}: {
  viewer: MemberId;
  onClose: () => void;
  onTrigger: () => { place: string };
}) {
  const [holding, setHolding] = useState(false);
  const [sentPlace, setSentPlace] = useState<string | null>(null);
  const timerRef = useRef<number>(0);
  const others = MEMBER_IDS.filter((i) => i !== viewer);

  useEffect(() => {
    return () => window.clearTimeout(timerRef.current);
  }, []);

  const startHold = () => {
    setHolding(true);
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      const res = onTrigger();
      setSentPlace(res.place);
      setHolding(false);
    }, 2000);
  };

  const stopHold = () => {
    setHolding(false);
    window.clearTimeout(timerRef.current);
  };

  if (sentPlace) {
    return (
      <>
        <div className="ptitle">
          <h3>SOS sent</h3>
          <button
            type="button"
            className="close press"
            onClick={onClose}
            aria-label="Close"
          >
            <IconX />
          </button>
        </div>
        <div className="sosw">
          <div
            className="sosb"
            style={{
              background: "color-mix(in srgb,var(--red) 16%,var(--card))",
            }}
          >
            <span className="core" />
            <b>
              <IconCheck size={54} fill="#fff" />
            </b>
          </div>
        </div>
        <div className="stack">
          {others.map((i) => (
            <Avatar key={i} id={i} />
          ))}
        </div>
        <p className="note">
          Sent to {others.map((i) => firstName(i)).join(", ")} with your
          location near {sentPlace}. Simulated in this MVP.
        </p>
        <button type="button" className="cta gray press" onClick={onClose}>
          Done
        </button>
      </>
    );
  }

  return (
    <>
      <div className="ptitle">
        <h3>SOS</h3>
        <button
          type="button"
          className="close press"
          onClick={onClose}
          aria-label="Close"
        >
          <IconX />
        </button>
      </div>
      <div className="sosw">
        <div
          className={`sosb${holding ? " hold" : ""}`}
          role="button"
          tabIndex={0}
          aria-label="Hold for two seconds to send SOS"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            startHold();
          }}
          onPointerUp={stopHold}
          onPointerCancel={stopHold}
          onKeyDown={(e) => {
            if ((e.key === " " || e.key === "Enter") && !e.repeat) {
              e.preventDefault();
              startHold();
            }
          }}
          onKeyUp={(e) => {
            if (e.key === " " || e.key === "Enter") stopHold();
          }}
        >
          <span className="core">
            <span className="fill" />
          </span>
          <b>
            Hold to send
            <small>2 seconds</small>
          </b>
        </div>
      </div>
      <div className="stack">
        {others.map((i) => (
          <Avatar key={i} id={i} />
        ))}
      </div>
      <p className="note">
        Your SOS and live location go to {others.length} people in Pamilya
        Santos, only for this alert.
      </p>
    </>
  );
}

function ComposerSheetContent({
  state,
  to,
  onClose,
  onPost,
}: {
  state: AppState;
  to: MemberId | null;
  onClose: () => void;
  onPost: (payload: PostCheckInPayload) => void;
}) {
  const v = state.viewer;
  const places = Object.keys(PLACES[v]);
  const others = MEMBER_IDS.filter((i) => i !== v);

  const [place, setPlace] = useState(places[0]);
  const [aud, setAud] = useState<"all" | "some">(to ? "some" : "all");
  const [pick, setPick] = useState<Set<MemberId>>(new Set(to ? [to] : []));
  const [caption, setCaption] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selfie, setSelfie] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleMainFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] || null;
    setFile(f);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(f ? URL.createObjectURL(f) : null);
  };

  const handleSelfieFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const g = await grabMedia(f);
    if (safeImg(g.thumb)) setSelfie(g.thumb);
  };

  const togglePick = (id: MemberId) => {
    setPick((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSubmit = async () => {
    const cap = caption.trim().slice(0, 400);
    if (aud === "some" && pick.size === 0) {
      setErr("Choose at least one person, or pick Everyone.");
      return;
    }
    if (!file && !cap) {
      setErr("Add a clip, a photo or a few words.");
      return;
    }

    setSubmitting(true);
    setErr("");

    const kind: CheckInKind = file
      ? file.type.startsWith("video/")
        ? "video"
        : file.type.startsWith("image/")
          ? "photo"
          : file.type.startsWith("audio/")
            ? "voice"
            : "text"
      : "text";

    const g = file ? await grabMedia(file) : { frames: [], thumb: null, dur: 0 };

    let result: { gist: string; mood: Mood; why: string; engine: string } | null =
      null;

    try {
      const res = await fetch("/api/summarize", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: MEMBERS[v].name,
          role: MEMBERS[v].role,
          place,
          time: fmt(state.now),
          cap,
          kind,
          frames: g.frames,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.gist && data?.mood) {
          result = {
            gist: data.gist,
            mood: data.mood,
            why: data.why || "",
            engine: data.engine || "On-device rules",
          };
        }
      }
    } catch {
      // Fallback offline
    }

    if (!result) {
      const fb = localMood(cap);
      result = {
        gist: `${MEMBERS[v].name} checked in at ${place}${cap ? `: ${cap}` : ""}.`,
        mood: fb.mood,
        why: fb.why,
        engine: "On-device rules",
      };
    }

    onPost({
      place,
      kind,
      dur: Math.round(g.dur) || 0,
      thumb: g.thumb,
      selfie,
      audience: aud === "all" ? ALL : [...pick],
      mood: result.mood,
      why: result.why,
      gist: result.gist,
      engine: result.engine,
      file,
      to,
    });
  };

  return (
    <>
      <div className="ptitle">
        <h3>{to ? `Voice note for ${firstName(to)}` : "Check in"}</h3>
        <button
          type="button"
          className="close press"
          onClick={onClose}
          aria-label="Close"
        >
          <IconX />
        </button>
      </div>

      <div className="drop">
        {file && previewUrl && file.type.startsWith("image/") && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={previewUrl} alt="" />
        )}
        {file && previewUrl && file.type.startsWith("video/") && (
          <video src={previewUrl} muted playsInline autoPlay loop />
        )}
        <input
          type="file"
          accept={to ? "audio/*,video/*" : "image/*,video/*,audio/*"}
          aria-label="Add a photo, video or voice note"
          onChange={handleMainFile}
        />
        {(!file || file.type.startsWith("audio/")) && (
          <span className="cam">
            {file && file.type.startsWith("audio/") ? (
              <>
                <IconMic
                  size={34}
                  style={{
                    fill: "var(--blue)",
                    display: "block",
                    margin: "0 auto 8px",
                  }}
                />
                {file.name.slice(0, 40)}
              </>
            ) : (
              <>
                <IconCamera />
                {to
                  ? "Add a voice note or video"
                  : "Add a photo, video or voice note"}
                <br />
                <span className="sub">Optional</span>
              </>
            )}
          </span>
        )}

        {!to && (
          <label className={`sf${selfie ? " has" : ""}`}>
            {selfie && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={selfie} alt="" />
            )}
            <input
              type="file"
              accept="image/*"
              aria-label="Add a selfie"
              onChange={handleSelfieFile}
            />
            {!selfie && "Selfie"}
          </label>
        )}
      </div>

      <label className="field">
        <span>Say something</span>
        <textarea
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          placeholder={
            to ? "Thinking of you." : "Nasa palengke ako, bumili ng gulay."
          }
        />
      </label>

      <div className="field">
        <span>Where</span>
        <div className="places">
          {places.map((p) => (
            <button
              key={p}
              type="button"
              className="press"
              aria-pressed={p === place}
              onClick={() => setPlace(p)}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <span>Who can see this</span>
        <div className={`seg${aud === "some" ? " r" : ""}`}>
          <i className="thumbk" />
          <button type="button" onClick={() => setAud("all")}>
            Everyone
          </button>
          <button type="button" onClick={() => setAud("some")}>
            Choose
          </button>
        </div>
        {aud === "some" && (
          <div className="pick">
            {others.map((i) => (
              <button
                key={i}
                type="button"
                className="press"
                aria-pressed={pick.has(i)}
                onClick={() => togglePick(i)}
              >
                <Avatar id={i} size={48} />
                {firstName(i)}
              </button>
            ))}
          </div>
        )}
      </div>

      <p className="err">{err}</p>
      <button
        type="button"
        className="cta press"
        disabled={submitting}
        onClick={handleSubmit}
      >
        {submitting ? "Writing summary…" : to ? "Send" : "Share check-in"}
      </button>
      <p className="note">Location is attached to this check-in only.</p>
    </>
  );
}

export function ModalStack({
  stack,
  state,
  mediaMap,
  onPop,
  onOpenDetail,
  onToggleReaction,
  onCall,
  onVoiceNote,
  onReached,
  onTriggerSOS,
  onPostCheckIn,
}: ModalStackProps) {
  return (
    <div id="layers">
      {stack.map((item, idx) => {
        const isUnder = idx < stack.length - 1;

        if (item.type === "detail") {
          const checkin = state.checkins.find((c) => c.id === item.checkinId);
          if (!checkin) return null;
          return (
            <SheetFrame
              key={item.key}
              full
              label="Check-in"
              isUnder={isUnder}
              onClose={onPop}
            >
              <DetailSheetContent
                checkin={checkin}
                state={state}
                media={mediaMap[checkin.id]}
                onClose={onPop}
                onToggleReaction={onToggleReaction}
                onCall={onCall}
                onVoiceNote={onVoiceNote}
              />
            </SheetFrame>
          );
        }

        if (item.type === "day") {
          const cs = visibleFor(state, state.viewer)
            .filter(
              (c) =>
                dayOf(c.t) === item.day && (!item.who || c.by === item.who)
            )
            .sort((a, b) => a.t - b.t);
          return (
            <SheetFrame
              key={item.key}
              label="Day"
              isUnder={isUnder}
              onClose={onPop}
            >
              <div className="ptitle">
                <div>
                  <h3>
                    {DAYN[DOW(item.day)]}, November {item.day}
                  </h3>
                  <p className="sub">
                    {item.who ? `${MEMBERS[item.who].name} · ` : ""}
                    {cs.length} moment{cs.length === 1 ? "" : "s"}
                  </p>
                </div>
                <button
                  type="button"
                  className="close press"
                  onClick={onPop}
                  aria-label="Close"
                >
                  <IconX />
                </button>
              </div>
              {cs.length ? (
                cs.map((c) => {
                  const isPrivate = c.audience !== ALL;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      className="ci press"
                      onClick={() => onOpenDetail(c.id)}
                    >
                      <Thumb checkin={c} />
                      <span style={{ flex: 1 }}>
                        <b>
                          {!item.who ? `${MEMBERS[c.by].name} · ` : ""}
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
                })
              ) : (
                <p className="sub" style={{ padding: "20px 0" }}>
                  No check-ins shared with you this day.
                </p>
              )}
            </SheetFrame>
          );
        }

        if (item.type === "call") {
          return (
            <SheetFrame
              key={item.key}
              full
              bare
              darkBg
              label="Call"
              isUnder={isUnder}
              onClose={onPop}
            >
              <CallSheetContent
                memberId={item.memberId}
                video={item.video}
                onEnd={() => {
                  onPop();
                  onReached(
                    item.memberId,
                    item.video ? "Video called" : "Called"
                  );
                }}
              />
            </SheetFrame>
          );
        }

        if (item.type === "write") {
          return (
            <SheetFrame
              key={item.key}
              label="Message"
              isUnder={isUnder}
              onClose={onPop}
            >
              <WriteSheetContent
                memberId={item.memberId}
                onClose={onPop}
                onSend={() => {
                  onPop();
                  onReached(item.memberId, "Messaged");
                }}
              />
            </SheetFrame>
          );
        }

        if (item.type === "privacy") {
          const items = [
            [
              "Check-ins you post",
              "Pinned where you posted them. Nothing in between.",
            ],
            [
              "You choose the audience",
              "Everyone, or only the people you pick, every time.",
            ],
            [
              "No live location",
              "Your location is shared continuously only during an SOS.",
            ],
            [
              "AI summaries",
              "A short summary is written from your clip so family can catch up without watching the whole video.",
            ],
          ];
          return (
            <SheetFrame
              key={item.key}
              label="Privacy"
              isUnder={isUnder}
              onClose={onPop}
            >
              <div className="ptitle">
                <h3>What your circle sees</h3>
                <button
                  type="button"
                  className="close press"
                  onClick={onPop}
                  aria-label="Close"
                >
                  <IconX />
                </button>
              </div>
              <div className="group">
                {items.map(([title, desc]) => (
                  <div className="row" key={title}>
                    <span style={{ flex: 1 }}>
                      <b style={{ fontSize: 16 }}>{title}</b>
                      <small>{desc}</small>
                    </span>
                  </div>
                ))}
              </div>
            </SheetFrame>
          );
        }

        if (item.type === "sos") {
          return (
            <SheetFrame
              key={item.key}
              label="SOS"
              isUnder={isUnder}
              onClose={onPop}
            >
              <SosSheetContent
                viewer={state.viewer}
                onClose={onPop}
                onTrigger={onTriggerSOS}
              />
            </SheetFrame>
          );
        }

        if (item.type === "composer") {
          return (
            <SheetFrame
              key={item.key}
              full
              label="Check in"
              isUnder={isUnder}
              onClose={onPop}
            >
              <ComposerSheetContent
                state={state}
                to={item.to}
                onClose={onPop}
                onPost={onPostCheckIn}
              />
            </SheetFrame>
          );
        }

        return null;
      })}
    </div>
  );
}
