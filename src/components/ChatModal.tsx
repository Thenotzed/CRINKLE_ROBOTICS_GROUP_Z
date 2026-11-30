"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp,
  Image as ImageIcon,
  Mic,
  Pause,
  Phone,
  Play,
  Smile,
  Square,
  Users,
  Video,
  X,
} from "lucide-react";
import {
  CHAT_QUICK_REPLIES,
  FAMILY_GIFS,
  FAMILY_STICKERS,
  getStickerById,
} from "@/lib/chatMedia";
import { MEMBER_IDS, MEMBERS } from "@/lib/seed";
import type { ChatMessage, ChatThreadId, MemberId } from "@/lib/types";
import { fmt, getMemberLocalTime } from "@/lib/wellbeingEngine";
import { Avatar } from "./Avatar";

type ChatModalProps = {
  initialThread: ChatThreadId;
  viewer: MemberId;
  messages: ChatMessage[];
  onClose: () => void;
  onSendMessage: (
    msg: Omit<ChatMessage, "id" | "from" | "t">
  ) => void;
  onCall: (memberId: MemberId, video?: boolean) => void;
};

const MAX_VOICE_SECONDS = 45;

function formatDuration(sec?: number): string {
  const s = Math.max(0, Math.round(sec ?? 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, "0")}`;
}

function VoiceBubble({
  audioUrl,
  dur,
  isMine,
}: {
  audioUrl?: string;
  dur?: number;
  isMine: boolean;
}) {
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
    };
  }, []);

  const togglePlay = () => {
    if (!audioUrl) return;
    if (!audioRef.current) {
      const a = new Audio(audioUrl);
      a.onended = () => setPlaying(false);
      a.onpause = () => setPlaying(false);
      audioRef.current = a;
    }
    if (playing) {
      audioRef.current.pause();
      setPlaying(false);
    } else {
      void audioRef.current.play().then(() => setPlaying(true)).catch(() => {});
    }
  };

  return (
    <button
      type="button"
      onClick={togglePlay}
      aria-label={playing ? "Pause voice message" : "Play voice message"}
      className={`flex min-w-[190px] items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left transition active:scale-[0.98] ${
        isMine
          ? "bg-[#007AFF] text-white shadow-xs"
          : "bg-slate-100 text-slate-900"
      }`}
    >
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
          isMine ? "bg-white/20 text-white" : "bg-[#007AFF] text-white"
        }`}
      >
        {playing ? (
          <Pause className="h-4 w-4 fill-current" />
        ) : (
          <Play className="ml-0.5 h-4 w-4 fill-current" />
        )}
      </span>
      <div className="flex flex-1 items-center gap-1" aria-hidden="true">
        {[35, 65, 90, 50, 80, 95, 60, 45, 75, 55, 40].map((h, i) => (
          <span
            key={i}
            className={`w-1 rounded-full transition-all ${
              playing ? "animate-pulse" : ""
            } ${isMine ? "bg-white/80" : "bg-slate-400"}`}
            style={{ height: `${Math.round((h / 100) * 22)}px` }}
          />
        ))}
      </div>
      <span
        className={`text-xs font-bold tabular-nums ${
          isMine ? "text-white/90" : "text-slate-600"
        }`}
      >
        {formatDuration(dur)}
      </span>
    </button>
  );
}

export function ChatModal({
  initialThread,
  viewer,
  messages,
  onClose,
  onSendMessage,
  onCall,
}: ChatModalProps) {
  const [thread, setThread] = useState<ChatThreadId>(initialThread);
  const [draft, setDraft] = useState("");
  const [tray, setTray] = useState<"none" | "stickers" | "gifs">("none");

  // Voice recording inside chat
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [waveBars, setWaveBars] = useState<number[]>(() =>
    Array.from({ length: 12 }, () => 25)
  );

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const waveRafRef = useRef<number>(0);
  const recordTimerRef = useRef<number>(0);
  const recordStartRef = useRef<number>(0);
  const cancelVoiceOnStopRef = useRef<boolean>(false);

  const otherMembers = useMemo(
    () => MEMBER_IDS.filter((id) => id !== viewer),
    [viewer]
  );

  const threadMessages = useMemo(() => {
    return messages
      .filter((m) => {
        if (thread === "family") return m.to === "family";
        return (
          (m.from === viewer && m.to === thread) ||
          (m.from === thread && m.to === viewer)
        );
      })
      .sort((a, b) => a.t - b.t);
  }, [messages, thread, viewer]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [threadMessages.length, thread, tray]);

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
    setWaveBars(Array.from({ length: 12 }, () => 25));
  }, []);

  useEffect(() => {
    return () => {
      stopVoiceResources();
    };
  }, [stopVoiceResources]);

  const finishRecording = useCallback(
    (discard: boolean) => {
      cancelVoiceOnStopRef.current = discard;
      const rec = mediaRecorderRef.current;
      if (rec && rec.state !== "inactive") {
        rec.stop();
      }
      setRecording(false);
      stopVoiceResources();
    },
    [stopVoiceResources]
  );

  const startRecording = async () => {
    setVoiceError(null);
    setTray("none");
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setVoiceError("Voice recording isn't supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
      cancelVoiceOnStopRef.current = false;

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

      recorder.onstop = () => {
        if (cancelVoiceOnStopRef.current) return;
        const mimeType = recorder.mimeType || preferredMime || "audio/webm";
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        const elapsed = Math.max(
          1,
          Math.round((Date.now() - recordStartRef.current) / 1000)
        );
        if (blob.size > 0) {
          const url = URL.createObjectURL(blob);
          onSendMessage({
            to: thread,
            kind: "voice",
            audioUrl: url,
            dur: elapsed,
          });
        }
      };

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
          const draw = () => {
            analyser.getByteFrequencyData(data);
            setWaveBars(
              Array.from({ length: 12 }, (_, i) =>
                Math.max(20, Math.min(100, Math.round(((data[i + 1] ?? 0) / 255) * 100)))
              )
            );
            waveRafRef.current = requestAnimationFrame(draw);
          };
          waveRafRef.current = requestAnimationFrame(draw);
        }
      } catch {
        // ignore AudioContext restriction
      }

      recordStartRef.current = Date.now();
      setRecordSeconds(0);
      setRecording(true);
      recorder.start(250);

      recordTimerRef.current = window.setInterval(() => {
        const sec = Math.floor((Date.now() - recordStartRef.current) / 1000);
        setRecordSeconds(sec);
        if (sec >= MAX_VOICE_SECONDS) {
          finishRecording(false);
        }
      }, 250);
    } catch {
      stopVoiceResources();
      setVoiceError("Microphone permission was blocked.");
    }
  };

  const handleSendText = (textToSend?: string) => {
    const clean = (textToSend ?? draft).trim();
    if (!clean) return;
    onSendMessage({ to: thread, kind: "text", text: clean });
    if (!textToSend) setDraft("");
    setTray("none");
  };

  const handleSendSticker = (stickerId: string) => {
    onSendMessage({ to: thread, kind: "sticker", stickerId });
    setTray("none");
  };

  const handleSendGif = (url: string, label: string) => {
    onSendMessage({ to: thread, kind: "gif", gifUrl: url, gifLabel: label });
    setTray("none");
  };

  const activeMember = thread !== "family" ? MEMBERS[thread] : null;
  const activeLocalTime = activeMember
    ? getMemberLocalTime(activeMember.timeZone)
    : null;

  return (
    <div className="flex h-[88dvh] max-h-[780px] w-full max-w-md flex-col overflow-hidden rounded-t-[32px] bg-white/98 shadow-2xl backdrop-blur-2xl sm:rounded-[32px]">
      {/* Apple-Esque Frosted Header */}
      <div className="shrink-0 border-b border-slate-200/70 bg-white/85 px-4 pt-3.5 pb-3 backdrop-blur-xl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-3">
            {activeMember ? (
              <Avatar
                id={activeMember.id}
                size={40}
                ringColor={activeMember.accent}
              />
            ) : (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#007AFF] to-sky-400 text-white shadow-xs">
                <Users className="h-5 w-5" />
              </span>
            )}
            <div className="min-w-0">
              <h2 className="truncate text-base font-bold tracking-tight text-slate-900">
                {activeMember ? activeMember.name : "Pamilya Santos"}
              </h2>
              <p className="truncate text-xs font-medium text-slate-500">
                {activeMember
                  ? activeLocalTime?.timeLabel
                    ? `${activeLocalTime.timeLabel} · ${activeLocalTime.statusLabel}`
                    : activeMember.locationLabel
                  : "Family Group Chat · 4 members"}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {activeMember && (
              <>
                <button
                  type="button"
                  onClick={() => onCall(activeMember.id, false)}
                  aria-label={`Voice call ${activeMember.name}`}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-[#007AFF] transition hover:bg-sky-50 active:scale-95"
                >
                  <Phone className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onCall(activeMember.id, true)}
                  aria-label={`Video call ${activeMember.name}`}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-[#007AFF] transition hover:bg-sky-50 active:scale-95"
                >
                  <Video className="h-4 w-4" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => {
                if (recording) finishRecording(true);
                onClose();
              }}
              aria-label="Close chat"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200 active:scale-95"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Thread Switcher Pills (Family Group + 1-on-1s) */}
        <div
          className="no-scrollbar mt-3 flex items-center gap-1.5 overflow-x-auto pb-0.5"
          role="tablist"
          aria-label="Select conversation"
        >
          <button
            type="button"
            role="tab"
            aria-selected={thread === "family"}
            onClick={() => setThread("family")}
            className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition active:scale-95 ${
              thread === "family"
                ? "bg-slate-900 text-white shadow-xs"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Family
          </button>

          {otherMembers.map((id) => {
            const active = thread === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setThread(id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-full py-1 pr-3 pl-1 text-xs font-bold transition active:scale-95 ${
                  active
                    ? "bg-[#007AFF] text-white shadow-xs"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                <Avatar id={id} size={22} />
                {MEMBERS[id].name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Message History */}
      <div className="flex-1 space-y-3 overflow-y-auto bg-[#fbfbfd] px-4 py-4">
        {threadMessages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <p className="text-sm font-semibold text-slate-600">
              Start chatting with {activeMember ? activeMember.name : "Pamilya Santos"}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Send a message, voice note, sticker, or GIF below.
            </p>
          </div>
        ) : (
          threadMessages.map((msg) => {
            const isMine = msg.from === viewer;
            const sender = MEMBERS[msg.from];
            const sticker =
              msg.kind === "sticker" ? getStickerById(msg.stickerId) : undefined;

            return (
              <div
                key={msg.id}
                className={`flex items-end gap-2 ${
                  isMine ? "justify-end" : "justify-start"
                }`}
              >
                {!isMine && (
                  <Avatar id={msg.from} size={28} />
                )}

                <div
                  className={`flex max-w-[78%] flex-col ${
                    isMine ? "items-end" : "items-start"
                  }`}
                >
                  {!isMine && thread === "family" && (
                    <span className="mb-1 ml-1 text-[11px] font-semibold text-slate-500">
                      {sender.name}
                    </span>
                  )}

                  {msg.kind === "text" && (
                    <div
                      className={`rounded-[20px] px-4 py-2.5 text-[15px] leading-snug shadow-2xs ${
                        isMine
                          ? "rounded-br-md bg-[#007AFF] text-white"
                          : "rounded-bl-md bg-slate-100 text-slate-900"
                      }`}
                    >
                      {msg.text}
                    </div>
                  )}

                  {msg.kind === "voice" && (
                    <VoiceBubble
                      audioUrl={msg.audioUrl}
                      dur={msg.dur}
                      isMine={isMine}
                    />
                  )}

                  {msg.kind === "sticker" && sticker && (
                    <div
                      className="flex flex-col items-center rounded-3xl px-5 py-3.5 text-center shadow-sm ring-1 ring-black/5"
                      style={{ background: sticker.bg }}
                    >
                      <span className="text-4xl leading-none">
                        {sticker.emoji}
                      </span>
                      <span
                        className="mt-1.5 text-sm font-extrabold"
                        style={{ color: sticker.text }}
                      >
                        {sticker.label}
                      </span>
                    </div>
                  )}

                  {msg.kind === "gif" && msg.gifUrl && (
                    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 shadow-sm">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={msg.gifUrl}
                        alt={msg.gifLabel || "Family GIF"}
                        className="max-h-44 w-52 object-cover"
                      />
                      {msg.gifLabel && (
                        <div className="bg-slate-900/90 px-2.5 py-1 text-[11px] font-semibold text-white">
                          {msg.gifLabel}
                        </div>
                      )}
                    </div>
                  )}

                  <span className="mt-1 px-1 text-[10px] font-medium text-slate-400">
                    {fmt(msg.t)}
                  </span>
                </div>
              </div>
            );
          })
        )}
        <div ref={listEndRef} />
      </div>

      {/* Collapsible Stickers & GIFs Picker Tray */}
      {tray !== "none" && (
        <div className="shrink-0 border-t border-slate-200/80 bg-white px-4 py-3">
          <div className="mb-2.5 flex items-center justify-between">
            <div className="flex items-center gap-1.5 rounded-full bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setTray("stickers")}
                className={`rounded-full px-3.5 py-1 text-xs font-bold transition ${
                  tray === "stickers"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600"
                }`}
              >
                Stickers
              </button>
              <button
                type="button"
                onClick={() => setTray("gifs")}
                className={`rounded-full px-3.5 py-1 text-xs font-bold transition ${
                  tray === "gifs"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600"
                }`}
              >
                GIFs
              </button>
            </div>
            <button
              type="button"
              onClick={() => setTray("none")}
              aria-label="Close picker"
              className="rounded-full bg-slate-100 p-1.5 text-slate-500 hover:bg-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {tray === "stickers" ? (
            <div className="grid max-h-52 grid-cols-2 gap-2 overflow-y-auto pr-0.5">
              {FAMILY_STICKERS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleSendSticker(s.id)}
                  className="flex items-center gap-2.5 rounded-2xl p-2.5 text-left ring-1 ring-black/5 transition active:scale-95"
                  style={{ background: s.bg }}
                >
                  <span className="text-2xl leading-none">{s.emoji}</span>
                  <div className="min-w-0">
                    <p
                      className="truncate text-xs font-extrabold"
                      style={{ color: s.text }}
                    >
                      {s.label}
                    </p>
                    <p className="truncate text-[10px] font-medium text-slate-600">
                      {s.sublabel}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="grid max-h-52 grid-cols-3 gap-2 overflow-y-auto pr-0.5">
              {FAMILY_GIFS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => handleSendGif(g.url, g.label)}
                  className="group relative aspect-square overflow-hidden rounded-2xl bg-slate-100 ring-1 ring-slate-200 transition active:scale-95"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={g.url}
                    alt={g.label}
                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                  />
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-1.5 pt-3 pb-1 text-center text-[10px] font-bold text-white">
                    {g.label}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Bottom Composer Bar (Senior-Friendly Large Tap Targets) */}
      <div className="shrink-0 border-t border-slate-200/80 bg-white px-3 pt-2 pb-3.5">
        {voiceError && (
          <p className="mb-2 rounded-xl bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800">
            {voiceError}
          </p>
        )}

        {/* 1-Tap Senior Quick Replies */}
        {!recording && tray === "none" && (
          <div className="no-scrollbar mb-2 flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {CHAT_QUICK_REPLIES.map((qr) => (
              <button
                key={qr}
                type="button"
                onClick={() => handleSendText(qr)}
                className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-sky-50 hover:text-[#007AFF] active:scale-95"
              >
                {qr}
              </button>
            ))}
          </div>
        )}

        {recording ? (
          /* Live Recording Bar inside Messenger */
          <div className="flex items-center gap-2 rounded-full bg-red-50 px-3 py-2 ring-1 ring-red-200">
            <button
              type="button"
              onClick={() => finishRecording(true)}
              aria-label="Cancel voice recording"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-slate-600 shadow-xs transition active:scale-95"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex flex-1 items-center justify-center gap-1.5">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-600" />
              <span className="text-sm font-bold text-red-700 tabular-nums">
                {formatDuration(recordSeconds)}
              </span>
              <div className="ml-2 flex h-6 items-center gap-1" aria-hidden="true">
                {waveBars.slice(0, 8).map((h, i) => (
                  <span
                    key={i}
                    className="w-1 rounded-full bg-red-500 transition-all duration-100"
                    style={{ height: `${Math.max(22, h)}%` }}
                  />
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => finishRecording(false)}
              aria-label="Send voice message"
              className="flex h-10 items-center gap-1.5 rounded-full bg-[#007AFF] px-4 text-xs font-bold text-white shadow-sm transition active:scale-95"
            >
              <Square className="h-3 w-3 fill-white" />
              Send
            </button>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendText();
            }}
            className="flex items-center gap-2"
          >
            <button
              type="button"
              onClick={() =>
                setTray((t) => (t === "stickers" ? "none" : "stickers"))
              }
              aria-label="Open stickers"
              title="Stickers"
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition active:scale-90 ${
                tray === "stickers"
                  ? "bg-[#007AFF] text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <Smile className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => setTray((t) => (t === "gifs" ? "none" : "gifs"))}
              aria-label="Open GIFs"
              title="GIFs"
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition active:scale-90 ${
                tray === "gifs"
                  ? "bg-[#007AFF] text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <ImageIcon className="h-5 w-5" />
            </button>

            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={`Message ${activeMember ? activeMember.name : "family"}…`}
              className="h-11 min-w-0 flex-1 rounded-full border border-slate-200 bg-slate-50 px-4 text-[15px] text-slate-900 placeholder:text-slate-400 focus:border-[#007AFF] focus:bg-white focus:outline-none"
            />

            {draft.trim() ? (
              <button
                type="submit"
                aria-label="Send message"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#007AFF] text-white shadow-sm transition hover:bg-[#0066d6] active:scale-90"
              >
                <ArrowUp className="h-5 w-5" strokeWidth={2.5} />
              </button>
            ) : (
              <button
                type="button"
                onClick={startRecording}
                aria-label="Record voice message"
                title="Tap to speak"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#007AFF] text-white shadow-sm transition hover:bg-[#0066d6] active:scale-90"
              >
                <Mic className="h-5 w-5" />
              </button>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
