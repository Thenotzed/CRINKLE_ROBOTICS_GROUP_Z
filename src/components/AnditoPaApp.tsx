"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Calendar,
  Camera,
  Check,
  ChevronDown,
  MapPin,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  ALL,
  emptyState,
  MEMBERS,
  MEMBER_IDS,
  NOW0,
  SAVED_PLACES,
  STORAGE_KEY,
} from "@/lib/seed";
import type {
  AppState,
  CheckIn,
  LocalMediaEntry,
  MemberId,
  ReactionKind,
} from "@/lib/types";
import {
  daysActive,
  firstName,
  latestCheckIn,
  visibleFor,
  when,
} from "@/lib/wellbeingEngine";
import {
  fetchActiveRemoteSos,
  fetchRemoteCheckIns,
  fetchRemoteContacts,
  fetchRemoteDaySummaries,
  fetchRemoteDismissals,
  subscribeRemoteChanges,
  syncRemoteSos,
  updateRemoteContact,
  updateRemoteReactions,
  upsertRemoteCheckIn,
  upsertRemoteDaySummary,
  upsertRemoteDismissal,
} from "@/lib/supabaseSync";
import { Avatar } from "./Avatar";
import { BottomSheet, type BottomSheetHandle } from "./BottomSheet";
import { CheckInModal, type PostCheckInPayload } from "./CheckInModal";
import { FamilyMap, type FlyTarget } from "./FamilyMap";
import { MemoriesView } from "./MemoriesView";
import { ModalStack, type ModalSpec } from "./ModalStack";

function loadSavedViewer(): MemberId {
  if (typeof window === "undefined") return "joy";
  try {
    const saved = localStorage.getItem(`${STORAGE_KEY}:viewer`) as MemberId | null;
    if (saved && MEMBERS[saved]) return saved;
  } catch {
    // ignore storage errors
  }
  return "joy";
}

export function AnditoPaApp() {
  const [state, setState] = useState<AppState>(() => emptyState("joy"));
  const [tab, setTab] = useState<"map" | "memories">("map");
  const [focus, setFocusState] = useState<MemberId | null>(null);
  const [flyTarget, setFlyTarget] = useState<FlyTarget>(null);
  const [memWho, setMemWho] = useState<MemberId | null>(null);
  const [viewerMenuOpen, setViewerMenuOpen] = useState(false);

  const [composerOpen, setComposerOpen] = useState(false);
  const [composerDirectedTo, setComposerDirectedTo] =
    useState<MemberId | null>(null);
  const [activeModal, setActiveModal] = useState<ModalSpec | null>(null);
  const [mediaMap, setMediaMap] = useState<Record<string, LocalMediaEntry>>({});

  const [aiLoading, setAiLoading] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [banner, setBanner] = useState<{
    text: string;
    tone: "default" | "sos" | "success";
  } | null>(null);
  const [containerHeight, setContainerHeight] = useState(800);

  const viewerRef = useRef<MemberId>("joy");
  const shellRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<BottomSheetHandle | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const bannerTimerRef = useRef<number>(0);

  const syncFromSupabase = useCallback(async (viewerOverride?: MemberId) => {
    const v = viewerOverride ?? viewerRef.current;
    const [remoteCheckIns, remoteSos, remoteContacts, remoteDismissals, remoteSummaries] =
      await Promise.all([
        fetchRemoteCheckIns(),
        fetchActiveRemoteSos(),
        fetchRemoteContacts(),
        fetchRemoteDismissals(),
        fetchRemoteDaySummaries(),
      ]);

    setState((prev) => {
      const checkins = remoteCheckIns ?? prev.checkins;
      const maxT = checkins.reduce((acc, c) => Math.max(acc, c.t), NOW0);
      return {
        viewer: v,
        now: Math.max(NOW0, maxT),
        checkins,
        contact: remoteContacts ?? prev.contact,
        acted: remoteDismissals ?? prev.acted,
        dayAI: remoteSummaries ?? prev.dayAI,
        sos: remoteSos,
      };
    });
  }, []);

  // Load real data from Supabase on mount and subscribe to Realtime changes
  useEffect(() => {
    const savedViewer = loadSavedViewer();
    viewerRef.current = savedViewer;
    const initTimer = window.setTimeout(() => {
      void syncFromSupabase(savedViewer);
    }, 0);

    let debounce = 0;
    const unsubscribe = subscribeRemoteChanges(() => {
      window.clearTimeout(debounce);
      debounce = window.setTimeout(() => {
        void syncFromSupabase();
      }, 200);
    });

    return () => {
      window.clearTimeout(initTimer);
      window.clearTimeout(debounce);
      unsubscribe();
    };
  }, [syncFromSupabase]);

  // Measure app shell height for 3-detent bottom sheet
  useEffect(() => {
    const el = shellRef.current;
    if (!el) return;
    const update = () => setContainerHeight(el.clientHeight || 800);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Close viewer switcher on outside click or Escape
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (
        viewerMenuOpen &&
        menuRef.current &&
        !menuRef.current.contains(e.target as Node)
      ) {
        setViewerMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setViewerMenuOpen(false);
        setComposerOpen(false);
        setActiveModal(null);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [viewerMenuOpen]);

  const showBanner = useCallback(
    (text: string, tone: "default" | "sos" | "success" = "default") => {
      setBanner({ text, tone });
      window.clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = window.setTimeout(() => {
        setBanner(null);
      }, 3600);
    },
    []
  );

  const setFocus = useCallback((id: MemberId | null) => {
    setFocusState(id);
    sheetRef.current?.scrollTop();
    sheetRef.current?.sheetTo(id ? "half" : "peek");
  }, []);

  const handleSelectViewer = (viewerId: MemberId) => {
    viewerRef.current = viewerId;
    try {
      localStorage.setItem(`${STORAGE_KEY}:viewer`, viewerId);
    } catch {
      // ignore
    }
    setState((prev) => ({ ...prev, viewer: viewerId }));
    setViewerMenuOpen(false);
    setMemWho(null);
    setFocus(null);
    showBanner(`Now viewing as ${MEMBERS[viewerId].name}.`);
  };

  const handleResetDemo = async () => {
    if (resetting) return;
    setResetting(true);
    setActiveModal(null);
    setComposerOpen(false);
    showBanner("Resetting Supabase database…");
    try {
      const res = await fetch("/api/reset", { method: "POST" });
      if (!res.ok) throw new Error("Reset failed");
      viewerRef.current = "joy";
      try {
        localStorage.setItem(`${STORAGE_KEY}:viewer`, "joy");
      } catch {
        // ignore
      }
      setMemWho(null);
      setTab("map");
      setFocus(null);
      setFlyTarget(null);
      await syncFromSupabase("joy");
      showBanner("Supabase database reset to Pamilya Santos defaults.", "success");
    } catch {
      showBanner("Could not reset Supabase database.");
    } finally {
      setResetting(false);
    }
  };

  const handleReached = useCallback(
    (memberId: MemberId, how: string) => {
      const v = viewerRef.current;
      setState((prev) => ({
        ...prev,
        contact: { ...prev.contact, [memberId]: 0 },
        acted: { ...prev.acted, [`${prev.viewer}:${memberId}`]: true },
      }));
      void updateRemoteContact(memberId, 0);
      void upsertRemoteDismissal(v, memberId);
      showBanner(`${how} ${MEMBERS[memberId].name}. Contact logged.`, "success");
    },
    [showBanner]
  );

  const handleLater = useCallback(
    (memberId: MemberId) => {
      const v = viewerRef.current;
      setState((prev) => ({
        ...prev,
        acted: { ...prev.acted, [`${prev.viewer}:${memberId}`]: true },
      }));
      void upsertRemoteDismissal(v, memberId);
      showBanner(
        `Snoozed alert for ${MEMBERS[memberId].name}. We'll check again later.`
      );
    },
    [showBanner]
  );

  const handleToggleReaction = useCallback(
    (checkinId: string, kind: ReactionKind) => {
      setState((prev) => {
        const viewer = prev.viewer;
        const checkins = prev.checkins.map((c) => {
          if (c.id !== checkinId) return c;
          const list = [...c.reactions];
          const idx = list.findIndex((r) => r.by === viewer && r.k === kind);
          if (idx >= 0) {
            list.splice(idx, 1);
          } else {
            list.push({ by: viewer, k: kind });
            try {
              navigator.vibrate?.(10);
            } catch {
              // ignore
            }
          }
          void updateRemoteReactions(checkinId, list);
          return { ...c, reactions: list };
        });
        return { ...prev, checkins };
      });
    },
    []
  );

  // Real 2-second Hold-to-Send SOS with live navigator.geolocation capture
  const handleTriggerSOS = useCallback(() => {
    const v = state.viewer;
    const latest = latestCheckIn(state, v, v);
    const fallbackPlace = SAVED_PLACES[v][0];

    const broadcastSos = (
      lat: number | null,
      lng: number | null,
      place: string,
      isLiveGps: boolean
    ) => {
      const nextSos = {
        by: v,
        t: state.now,
        place,
        lat,
        lng,
        isLiveGps,
      };
      setState((prev) => ({
        ...prev,
        sos: { ...nextSos, t: prev.now },
      }));
      void syncRemoteSos(nextSos);
      try {
        navigator.vibrate?.([40, 30, 60]);
      } catch {
        // ignore
      }
      setTab("map");
      if (lat != null && lng != null) {
        setFlyTarget({ lat, lng, zoom: 16, nonce: Date.now() });
      }
      showBanner(
        `SOS sent from ${place}! Pamilya Santos alerted.`,
        "sos"
      );
    };

    if (typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = Number(pos.coords.latitude.toFixed(5));
          const lng = Number(pos.coords.longitude.toFixed(5));
          broadcastSos(lat, lng, "Live GPS Location", true);
        },
        () => {
          // Graceful fallback to member's last known real Philippine coordinates
          const lat = latest?.lat ?? fallbackPlace.lat ?? 14.38;
          const lng = latest?.lng ?? fallbackPlace.lng ?? 120.95;
          const place = latest?.place || fallbackPlace.name;
          broadcastSos(lat, lng, place, false);
        },
        { enableHighAccuracy: true, timeout: 4500 }
      );
    } else {
      const lat = latest?.lat ?? fallbackPlace.lat ?? 14.38;
      const lng = latest?.lng ?? fallbackPlace.lng ?? 120.95;
      broadcastSos(lat, lng, latest?.place || fallbackPlace.name, false);
    }
  }, [state, showBanner]);

  const handleMarkSafe = useCallback(() => {
    setState((prev) => ({ ...prev, sos: null }));
    void syncRemoteSos(null);
    showBanner("Glad you're safe! SOS alert cleared for Pamilya Santos.", "success");
  }, [showBanner]);

  const handlePostCheckIn = useCallback(
    (payload: PostCheckInPayload) => {
      const id = "u" + Date.now().toString(36);
      const viewer = state.viewer;

      if (payload.file) {
        const url = URL.createObjectURL(payload.file);
        setMediaMap((prev) => ({
          ...prev,
          [id]: { url, type: payload.file!.type },
        }));
      }

      setState((prev) => {
        const nextNow = prev.now + 1;
        const nextCheckIn: CheckIn = {
          id,
          by: prev.viewer,
          place: payload.place,
          lat: payload.lat,
          lng: payload.lng,
          isLiveGps: payload.isLiveGps,
          t: nextNow,
          kind: payload.kind,
          dur: payload.dur,
          photoUrl: payload.thumb,
          thumb: payload.thumb,
          selfie: payload.selfie,
          frames: payload.frames,
          caption: payload.caption,
          audience: payload.audience,
          mood: payload.mood,
          why: payload.why,
          gist: payload.gist,
          transcript: payload.transcript,
          careCue: payload.careCue,
          engine: payload.engine,
          reactions: [],
        };

        void upsertRemoteCheckIn(nextCheckIn);
        if (payload.to) {
          void updateRemoteContact(payload.to, 0);
          void upsertRemoteDismissal(prev.viewer, payload.to);
        }

        return {
          ...prev,
          now: nextNow,
          checkins: [...prev.checkins, nextCheckIn],
          contact: payload.to
            ? { ...prev.contact, [payload.to]: 0 }
            : prev.contact,
          acted: payload.to
            ? { ...prev.acted, [`${prev.viewer}:${payload.to}`]: true }
            : prev.acted,
        };
      });

      setComposerOpen(false);
      setComposerDirectedTo(null);
      setTab("map");

      if (payload.lat != null && payload.lng != null) {
        setFlyTarget({
          lat: payload.lat,
          lng: payload.lng,
          zoom: 16,
          nonce: Date.now(),
        });
      }

      if (!payload.to) {
        setTimeout(() => {
          setFocus(viewer);
        }, 60);
      }

      const audText =
        payload.audience === ALL
          ? "Everyone"
          : payload.audience.map(firstName).join(", ");

      showBanner(
        payload.to
          ? `Voice note sent to ${MEMBERS[payload.to].name}.`
          : `Check-in shared with ${audText} (${payload.engine}).`,
        "success"
      );
    },
    [state.viewer, setFocus, showBanner]
  );

  const handleSummarizeDay = useCallback(
    async (memberId: MemberId) => {
      setAiLoading(true);
      try {
        const cs = visibleFor(state, state.viewer)
          .filter((c) => c.by === memberId && state.now - c.t <= 1440 * 2)
          .sort((a, b) => a.t - b.t);

        const res = await fetch("/api/day-summary", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            memberName: MEMBERS[memberId].name,
            memberRole: MEMBERS[memberId].role,
            viewerName: MEMBERS[state.viewer].name,
            daysActive: daysActive(state, memberId, state.viewer),
            checkins: cs.map((c) => ({
              when: when(c.t),
              place: c.place,
              kind: c.kind,
              mood: c.mood,
              gist: c.gist,
            })),
          }),
        });

        if (res.ok) {
          const data = await res.json();
          if (data?.text) {
            const v = state.viewer;
            setState((prev) => ({
              ...prev,
              dayAI: {
                ...prev.dayAI,
                [`${v}:${memberId}`]: data.text,
              },
            }));
            void upsertRemoteDaySummary(v, memberId, data.text);
            showBanner(`AI Day Summary updated (${data.engine || "Gemini"}).`);
          }
        } else {
          showBanner("AI summary is unavailable right now.");
        }
      } catch {
        showBanner("AI summary is unavailable right now.");
      } finally {
        setAiLoading(false);
      }
    },
    [state, showBanner]
  );

  return (
    <div className="flex min-h-[100dvh] w-full items-center justify-center bg-slate-950 sm:p-4 md:p-6">
      {/* Mobile-First App Shell (Full-bleed on phones, sleek phone frame on desktop) */}
      <div
        ref={shellRef}
        className="relative flex h-[100dvh] w-full max-w-[440px] flex-col overflow-hidden bg-[#f4f5f7] shadow-2xl sm:h-[min(880px,94dvh)] sm:rounded-[38px] sm:ring-8 sm:ring-slate-900"
      >
        {/* TOP FLOATING BAR */}
        <header className="pointer-events-none absolute inset-x-0 top-0 z-[700] flex items-center justify-between gap-2 px-3 pt-3">
          {/* Instant "Viewing as" Switcher */}
          <div ref={menuRef} className="pointer-events-auto relative">
            <button
              type="button"
              onClick={() => setViewerMenuOpen((o) => !o)}
              aria-haspopup="menu"
              aria-expanded={viewerMenuOpen}
              className="flex items-center gap-1.5 rounded-full border border-white/80 bg-white/92 py-1 pr-2.5 pl-1 text-xs font-bold text-slate-900 shadow-lg backdrop-blur-md transition active:scale-95 hover:bg-white"
            >
              <Avatar id={state.viewer} size={28} />
              <span className="max-w-[78px] truncate">
                {MEMBERS[state.viewer].name}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-slate-500 transition-transform duration-200 ${
                  viewerMenuOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {viewerMenuOpen && (
              <div
                role="menu"
                className="animate-popover-in absolute top-12 left-0 w-56 overflow-hidden rounded-2xl border border-slate-200/80 bg-white/96 p-1.5 shadow-2xl backdrop-blur-xl"
              >
                <p className="px-2.5 py-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  Viewing as
                </p>
                {MEMBER_IDS.map((id) => {
                  const active = id === state.viewer;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={active}
                      onClick={() => handleSelectViewer(id)}
                      className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs transition ${
                        active
                          ? "bg-sky-50 font-bold text-[#007AFF]"
                          : "font-medium text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      <Avatar id={id} size={28} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate">{MEMBERS[id].name}</p>
                        <p className="truncate text-[10px] font-normal text-slate-400">
                          {MEMBERS[id].locationLabel}
                        </p>
                      </div>
                      {active && <Check className="h-4 w-4 text-[#007AFF]" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Center Circle Pill */}
          <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-white/80 bg-white/90 px-3 py-1.5 text-xs font-bold text-slate-800 shadow-lg backdrop-blur-md">
            <span className="relative flex h-2 w-2 items-center justify-center">
              <span className="animate-live-pulse absolute inline-flex h-full w-full rounded-full bg-emerald-400" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            <span className="hidden xs:inline sm:inline">Pamilya Santos</span>
            <span className="xs:hidden sm:hidden">Andito Pa</span>
          </div>

          {/* Right Actions: Privacy + Reset Demo Data */}
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveModal({ type: "privacy" })}
              aria-label="Privacy and data visibility"
              title="Privacy & Data Visibility"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/80 bg-white/92 text-slate-700 shadow-lg backdrop-blur-md transition active:scale-95 hover:bg-white"
            >
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
            </button>
            <button
              type="button"
              onClick={handleResetDemo}
              disabled={resetting}
              aria-label="Reset Demo Data"
              title="Reset Demo Data"
              className="flex h-9 items-center gap-1 rounded-full border border-white/80 bg-white/92 px-2.5 text-[11px] font-bold text-slate-700 shadow-lg backdrop-blur-md transition active:scale-95 hover:bg-white disabled:opacity-70"
            >
              <RotateCcw
                className={`h-3.5 w-3.5 text-slate-600 transition-transform ${
                  resetting ? "animate-spin" : ""
                }`}
              />
              <span className="hidden sm:inline">Reset</span>
            </button>
          </div>
        </header>

        {/* TOAST / CONFIRMATION BANNER */}
        {banner && (
          <div
            key={banner.text}
            role="status"
            aria-live="polite"
            className={`animate-toast-in pointer-events-none absolute top-[62px] right-3 left-3 z-[900] flex items-center gap-2 rounded-2xl px-3.5 py-2.5 text-xs font-semibold shadow-xl backdrop-blur-md ${
              banner.tone === "sos"
                ? "bg-red-600 text-white"
                : banner.tone === "success"
                  ? "bg-slate-900/95 text-white"
                  : "bg-white/95 text-slate-800 ring-1 ring-slate-200"
            }`}
          >
            <Sparkles
              className={`h-4 w-4 shrink-0 ${
                banner.tone === "sos" ? "text-white" : "text-[#007AFF]"
              }`}
            />
            <span className="flex-1">{banner.text}</span>
          </div>
        )}

        {/* MAIN CONTENT AREA */}
        <main className="relative flex-1 overflow-hidden">
          {/* Map View stays mounted for smooth Leaflet state */}
          <div
            className={`h-full w-full ${tab === "map" ? "block" : "hidden"}`}
          >
            <FamilyMap
              state={state}
              focus={focus}
              flyTarget={flyTarget}
              onFocus={(id) => {
                setActiveModal(null);
                setFocus(id);
              }}
              onOpenCheckIn={(checkinId) =>
                setActiveModal({ type: "detail", checkinId })
              }
            />
          </div>

          {/* Memories Month Calendar View */}
          <MemoriesView
            state={state}
            who={memWho}
            hidden={tab !== "memories"}
            onSelectWho={setMemWho}
            onOpenDay={(day, who) => setActiveModal({ type: "day", day, who })}
          />

          {/* 3-Detent Draggable Bottom Sheet over Map */}
          <BottomSheet
            ref={sheetRef}
            state={state}
            focus={focus}
            hidden={tab !== "map"}
            aiLoading={aiLoading}
            containerHeight={containerHeight}
            onFocus={(id) => {
              setActiveModal(null);
              if (tab !== "map") setTab("map");
              setFocus(id);
            }}
            onOpenCheckIn={(checkinId) =>
              setActiveModal({ type: "detail", checkinId })
            }
            onOpenDay={(day, who) => setActiveModal({ type: "day", day, who })}
            onCall={(memberId, video = false) =>
              setActiveModal({ type: "call", memberId, video })
            }
            onVoiceNote={(memberId) => {
              setComposerDirectedTo(memberId);
              setComposerOpen(true);
            }}
            onWrite={(memberId) => setActiveModal({ type: "write", memberId })}
            onLater={handleLater}
            onTriggerSOS={handleTriggerSOS}
            onMarkSafe={handleMarkSafe}
            onSummarizeDay={handleSummarizeDay}
          />
        </main>

        {/* BOTTOM TAB BAR WITH RAISED CENTER CAMERA BUTTON */}
        <nav
          role="tablist"
          aria-label="Primary navigation"
          className="relative z-[650] flex h-[72px] shrink-0 items-center justify-around border-t border-slate-200/80 bg-white/95 px-6 pb-2 backdrop-blur-xl"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "map"}
            onClick={() => {
              setActiveModal(null);
              setTab("map");
            }}
            className={`group relative flex flex-col items-center gap-1 px-4 py-1 text-[11px] font-semibold transition-all duration-200 active:scale-90 ${
              tab === "map" ? "text-[#007AFF]" : "text-slate-400 hover:text-slate-600"
            }`}
          >
            <MapPin
              className={`h-5 w-5 transition-transform duration-200 ${
                tab === "map" ? "scale-110" : "group-hover:scale-105"
              }`}
            />
            <span>Map</span>
            <span
              className={`h-1 w-1 rounded-full bg-[#007AFF] transition-all duration-200 ${
                tab === "map" ? "scale-100 opacity-100" : "scale-0 opacity-0"
              }`}
            />
          </button>

          {/* Raised Center Check-In Camera Button */}
          <button
            type="button"
            aria-label="New Check-In"
            onClick={() => {
              setComposerDirectedTo(null);
              setComposerOpen(true);
            }}
            className="group -mt-7 flex flex-col items-center gap-1"
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-full border-4 border-white bg-[#007AFF] text-white shadow-xl shadow-[#007AFF]/35 transition-all duration-200 group-hover:-translate-y-0.5 group-hover:bg-[#0066d6] group-hover:shadow-2xl group-hover:shadow-[#007AFF]/45 group-active:scale-90">
              <Camera className="h-6 w-6 transition-transform duration-200 group-hover:scale-105" />
            </span>
            <span className="text-[11px] font-bold text-slate-800">
              Check in
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === "memories"}
            onClick={() => {
              setActiveModal(null);
              setTab("memories");
            }}
            className={`group relative flex flex-col items-center gap-1 px-4 py-1 text-[11px] font-semibold transition-all duration-200 active:scale-90 ${
              tab === "memories"
                ? "text-[#007AFF]"
                : "text-slate-400 hover:text-slate-600"
            }`}
          >
            <Calendar
              className={`h-5 w-5 transition-transform duration-200 ${
                tab === "memories" ? "scale-110" : "group-hover:scale-105"
              }`}
            />
            <span>Memories</span>
            <span
              className={`h-1 w-1 rounded-full bg-[#007AFF] transition-all duration-200 ${
                tab === "memories" ? "scale-100 opacity-100" : "scale-0 opacity-0"
              }`}
            />
          </button>
        </nav>

        {/* CHECK-IN COMPOSER MODAL */}
        {composerOpen && (
          <CheckInModal
            viewer={state.viewer}
            directedTo={composerDirectedTo}
            onClose={() => {
              setComposerOpen(false);
              setComposerDirectedTo(null);
            }}
            onPost={handlePostCheckIn}
          />
        )}

        {/* DETAIL / DAY / CALL / WRITE / PRIVACY MODAL STACK */}
        <ModalStack
          modal={activeModal}
          state={state}
          mediaMap={mediaMap}
          onClose={() => setActiveModal(null)}
          onOpenDetail={(checkinId) =>
            setActiveModal({ type: "detail", checkinId })
          }
          onToggleReaction={handleToggleReaction}
          onReached={handleReached}
        />
      </div>
    </div>
  );
}
