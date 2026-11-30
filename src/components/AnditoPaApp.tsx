"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Calendar,
  Camera,
  Check,
  ChevronDown,
  Mail,
  MapPin,
  MessageCircle,
  RotateCcw,
  Settings,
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
  SEED_MESSAGES,
  STORAGE_KEY,
} from "@/lib/seed";
import type {
  AppState,
  ChatMessage,
  CheckIn,
  LocalMediaEntry,
  MemberId,
  ReactionKind,
} from "@/lib/types";
import {
  alertsFor,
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
  fetchRemoteMessages,
  subscribeRemoteChanges,
  syncRemoteSos,
  updateRemoteContact,
  updateRemoteReactions,
  upsertRemoteCheckIn,
  upsertRemoteDaySummary,
  upsertRemoteDismissal,
  upsertRemoteMessage,
} from "@/lib/supabaseSync";
import { usePresence } from "@/lib/usePresence";
import { Avatar } from "./Avatar";
import { BottomSheet, type BottomSheetHandle } from "./BottomSheet";
import { CheckInModal, type PostCheckInPayload } from "./CheckInModal";
import { FamilyMap, type FlyTarget } from "./FamilyMap";
import { MemoriesView } from "./MemoriesView";
import { ModalStack, type ModalSpec } from "./ModalStack";
import { SplashScreen } from "./SplashScreen";
import { StoryViewerModal } from "./StoryViewerModal";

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

function loadSavedMessages(): ChatMessage[] {
  if (typeof window === "undefined") return SEED_MESSAGES;
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY}:messages`);
    if (raw) {
      const parsed = JSON.parse(raw) as ChatMessage[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return SEED_MESSAGES;
}

function TabButton({
  label,
  active,
  icon: Icon,
  onSelect,
}: {
  label: string;
  active: boolean;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onSelect}
      className={`pressable group relative flex flex-col items-center gap-0.5 px-2 py-1 text-[11px] font-semibold transition-colors duration-200 ${
        active ? "text-primary-ink" : "text-slate-400 hover:text-slate-600"
      }`}
    >
      <span className="relative flex h-8 w-14 items-center justify-center">
        {/* Soft capsule that grows in behind the active icon */}
        <span
          aria-hidden="true"
          className={`absolute inset-0 rounded-full bg-primary/20 transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.34,1.36,0.64,1)] ${
            active ? "scale-100 opacity-100" : "scale-50 opacity-0"
          }`}
        />
        <Icon
          className={`relative h-5 w-5 transition-transform duration-300 ease-[cubic-bezier(0.34,1.36,0.64,1)] ${
            active ? "scale-110" : "scale-100"
          }`}
          strokeWidth={active ? 2.25 : 1.9}
        />
      </span>
      <span>{label}</span>
    </button>
  );
}

export function AnditoPaApp() {
  const [state, setState] = useState<AppState>(() => emptyState("joy"));
  const [initialLoaded, setInitialLoaded] = useState(false);
  const [tab, setTab] = useState<"map" | "memories">("map");
  const [focus, setFocusState] = useState<MemberId | null>(null);
  const [flyTarget, setFlyTarget] = useState<FlyTarget>(null);
  const [memWho, setMemWho] = useState<MemberId | null>(null);
  const [viewerMenuOpen, setViewerMenuOpen] = useState(false);
  const [settingsMenuOpen, setSettingsMenuOpen] = useState(false);
  const [topBarFaded, setTopBarFaded] = useState(false);

  const [composerOpen, setComposerOpen] = useState(false);
  const [composerDirectedTo, setComposerDirectedTo] =
    useState<MemberId | null>(null);
  const [activeModal, setActiveModal] = useState<ModalSpec | null>(null);
  const [storyQueue, setStoryQueue] = useState<{
    ids: string[];
    initialIndex: number;
  } | null>(null);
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
  const settingsMenuRef = useRef<HTMLDivElement | null>(null);
  const bannerTimerRef = useRef<number>(0);
  const topBarFadeTimerRef = useRef<number>(0);
  const mapDragOriginRef = useRef<{ x: number; y: number } | null>(null);

  const syncFromSupabase = useCallback(async (viewerOverride?: MemberId) => {
    const v = viewerOverride ?? viewerRef.current;
    const [
      remoteCheckIns,
      remoteSos,
      remoteContacts,
      remoteDismissals,
      remoteSummaries,
      remoteMessages,
    ] = await Promise.all([
      fetchRemoteCheckIns(),
      fetchActiveRemoteSos(),
      fetchRemoteContacts(),
      fetchRemoteDismissals(),
      fetchRemoteDaySummaries(),
      fetchRemoteMessages(),
    ]);

    setState((prev) => {
      const checkins = remoteCheckIns ?? prev.checkins;
      const messages =
        remoteMessages && remoteMessages.length > 0
          ? remoteMessages
          : prev.messages.length > 0
            ? prev.messages
            : loadSavedMessages();
      const maxT = checkins.reduce((acc, c) => Math.max(acc, c.t), NOW0);
      return {
        viewer: v,
        now: Math.max(NOW0, maxT),
        checkins,
        messages,
        contact: remoteContacts ?? prev.contact,
        acted: remoteDismissals ?? prev.acted,
        dayAI: remoteSummaries ?? prev.dayAI,
        sos: remoteSos,
      };
    });
    setInitialLoaded(true);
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

  // Close top popovers on outside click or Escape
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (
        viewerMenuOpen &&
        menuRef.current &&
        !menuRef.current.contains(e.target as Node)
      ) {
        setViewerMenuOpen(false);
      }
      if (
        settingsMenuOpen &&
        settingsMenuRef.current &&
        !settingsMenuRef.current.contains(e.target as Node)
      ) {
        setSettingsMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setViewerMenuOpen(false);
        setSettingsMenuOpen(false);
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
  }, [viewerMenuOpen, settingsMenuOpen]);

  useEffect(() => {
    return () => {
      window.clearTimeout(topBarFadeTimerRef.current);
    };
  }, []);

  const fadeTopBar = useCallback(() => {
    if (viewerMenuOpen || settingsMenuOpen) return;
    window.clearTimeout(topBarFadeTimerRef.current);
    setTopBarFaded(true);
  }, [viewerMenuOpen, settingsMenuOpen]);

  const scheduleRestoreTopBar = useCallback(() => {
    window.clearTimeout(topBarFadeTimerRef.current);
    topBarFadeTimerRef.current = window.setTimeout(() => {
      setTopBarFaded(false);
    }, 850);
  }, []);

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

  const handleSendMessage = useCallback(
    (draft: Omit<ChatMessage, "id" | "from" | "t">) => {
      const v = viewerRef.current;
      const msg: ChatMessage = {
        ...draft,
        id: "m" + Date.now().toString(36),
        from: v,
        t: state.now + 1,
      };
      setState((prev) => {
        const nextMessages = [...prev.messages, msg];
        try {
          localStorage.setItem(
            `${STORAGE_KEY}:messages`,
            JSON.stringify(nextMessages)
          );
        } catch {
          // ignore
        }
        const targetMember = draft.to !== "family" ? draft.to : null;
        return {
          ...prev,
          now: prev.now + 1,
          messages: nextMessages,
          contact: targetMember
            ? { ...prev.contact, [targetMember]: 0 }
            : prev.contact,
          acted: targetMember
            ? { ...prev.acted, [`${prev.viewer}:${targetMember}`]: true }
            : prev.acted,
        };
      });
      void upsertRemoteMessage(msg);
      if (draft.to !== "family") {
        void updateRemoteContact(draft.to, 0);
        void upsertRemoteDismissal(v, draft.to);
      }
    },
    [state.now]
  );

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

  const composerSpec = useMemo(
    () => (composerOpen ? { directedTo: composerDirectedTo } : null),
    [composerOpen, composerDirectedTo]
  );

  const alertCount = alertsFor(state, state.viewer).length;
  const quickMessageTarget: MemberId =
    focus && focus !== state.viewer
      ? focus
      : MEMBER_IDS.find((id) => id !== state.viewer) ?? "cora";
  const isTopBarHidden = topBarFaded && !viewerMenuOpen && !settingsMenuOpen;
  const isModalPresented = Boolean(composerOpen || activeModal);

  // Keep overlays mounted briefly after close so they can animate out
  const settingsMenu = usePresence(settingsMenuOpen, 140);
  const viewerMenu = usePresence(viewerMenuOpen, 140);
  const composer = usePresence(composerSpec, 200);
  const story = usePresence(storyQueue, 200);
  const shownBanner = usePresence(banner, 300).item;

  return (
    <div className="flex min-h-[100dvh] w-full items-center justify-center bg-slate-950 sm:p-4 md:p-6">
      {/* Mobile-First App Shell (Full-bleed on phones, sleek phone frame on desktop) */}
      <div
        ref={shellRef}
        className="relative flex h-[100dvh] w-full max-w-[440px] flex-col overflow-hidden bg-canvas shadow-2xl sm:h-[min(880px,94dvh)] sm:rounded-[38px] sm:ring-8 sm:ring-slate-900"
      >
        <SplashScreen ready={initialLoaded} />

        <div
          className={`app-stage relative flex flex-1 flex-col overflow-hidden ${
            isModalPresented ? "is-receded" : ""
          }`}
        >
        {/* TOP FLOATING BAR (Fades smoothly when touch input is detected) */}
        <header
          className={`pointer-events-none absolute inset-x-0 top-0 z-[700] flex items-start justify-between gap-2.5 px-3 pt-3 transition-[transform,opacity] duration-250 ease-[cubic-bezier(0.23,1,0.32,1)] ${
            isTopBarHidden
              ? "-translate-y-2 opacity-0"
              : "translate-y-0 opacity-100"
          }`}
        >
          {/* Left Settings Squircle with Notification Badge */}
          <div
            ref={settingsMenuRef}
            className={`relative shrink-0 ${
              isTopBarHidden ? "pointer-events-none" : "pointer-events-auto"
            }`}
          >
            <button
              type="button"
              onClick={() => {
                setViewerMenuOpen(false);
                setSettingsMenuOpen((o) => !o);
              }}
              aria-haspopup="menu"
              aria-expanded={settingsMenuOpen}
              aria-label="Settings and privacy"
              className="relative flex h-11 w-11 items-center justify-center rounded-[18px] bg-white/95 text-slate-800 shadow-[0_6px_20px_rgba(15,23,42,0.14)] ring-1 ring-black/5 backdrop-blur-md transition active:scale-95 hover:bg-white"
            >
              <Settings className="h-[22px] w-[22px]" strokeWidth={1.75} />
              {alertCount > 0 && (
                <span
                  key={alertCount}
                  className="animate-badge absolute -top-1 -right-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-highlight px-1 text-[11px] font-bold text-on-brand shadow-sm ring-2 ring-white"
                >
                  {alertCount}
                </span>
              )}
            </button>

            {settingsMenu.item && (
              <div
                role="menu"
                className={`animate-popover-in absolute top-13 left-0 w-56 overflow-hidden rounded-2xl border border-slate-200/80 bg-white/96 p-1.5 shadow-2xl backdrop-blur-xl ${
                  settingsMenu.exiting ? "is-exiting" : ""
                }`}
              >
                <div className="flex items-center gap-2.5 px-2.5 py-2">
                  <Avatar id={state.viewer} size={28} />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-900">
                      {MEMBERS[state.viewer].name}
                    </p>
                    <p className="truncate text-[10px] text-slate-400">
                      Active viewer
                    </p>
                  </div>
                </div>
                <div className="my-1 border-t border-slate-100" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setSettingsMenuOpen(false);
                    setActiveModal({ type: "privacy" });
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-100"
                >
                  <ShieldCheck className="h-4 w-4 text-secondary-ink" />
                  <span>Privacy &amp; Visibility</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  disabled={resetting}
                  onClick={() => {
                    setSettingsMenuOpen(false);
                    void handleResetDemo();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-60"
                >
                  <RotateCcw
                    className={`h-4 w-4 text-slate-500 ${
                      resetting ? "animate-spin" : ""
                    }`}
                  />
                  <span>Reset Demo Data</span>
                </button>
              </div>
            )}
          </div>

          {/* Center Family Capsule Pill (Opens Viewer Switcher) */}
          <div
            ref={menuRef}
            className={`relative min-w-0 flex-1 ${
              isTopBarHidden ? "pointer-events-none" : "pointer-events-auto"
            }`}
          >
            <button
              type="button"
              onClick={() => {
                setSettingsMenuOpen(false);
                setViewerMenuOpen((o) => !o);
              }}
              aria-haspopup="menu"
              aria-expanded={viewerMenuOpen}
              className="flex h-11 w-full items-center justify-between gap-2 rounded-full bg-white/95 px-4 text-left shadow-[0_6px_20px_rgba(15,23,42,0.14)] ring-1 ring-black/5 backdrop-blur-md transition active:scale-[0.98] hover:bg-white"
            >
              <span className="truncate text-[15px] font-semibold tracking-tight text-slate-800">
                Pamilya Santos
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-slate-700 transition-transform duration-200 ${
                  viewerMenuOpen ? "rotate-180" : ""
                }`}
                strokeWidth={2}
              />
            </button>

            {viewerMenu.item && (
              <div
                role="menu"
                style={{ transformOrigin: "top center" }}
                className={`animate-popover-in absolute top-13 right-0 left-0 mx-auto w-60 overflow-hidden rounded-2xl border border-slate-200/80 bg-white/96 p-1.5 shadow-2xl backdrop-blur-xl ${
                  viewerMenu.exiting ? "is-exiting" : ""
                }`}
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
                          ? "bg-primary-soft font-bold text-primary-ink"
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
                      {active && <Check className="animate-pop h-4 w-4 text-primary-ink" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Stacked Squircle Action Buttons */}
          <div
            className={`flex shrink-0 flex-col gap-2 ${
              isTopBarHidden ? "pointer-events-none" : "pointer-events-auto"
            }`}
          >
            <button
              type="button"
              onClick={() => setActiveModal({ type: "privacy" })}
              aria-label="Privacy and visibility inbox"
              title="Privacy & Visibility"
              className="flex h-11 w-11 items-center justify-center rounded-[18px] bg-white/95 text-slate-800 shadow-[0_6px_20px_rgba(15,23,42,0.14)] ring-1 ring-black/5 backdrop-blur-md transition active:scale-95 hover:bg-white"
            >
              <Mail className="h-[20px] w-[20px]" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={() =>
                setActiveModal({
                  type: "chat",
                  thread: focus && focus !== state.viewer ? focus : "family",
                })
              }
              aria-label="Open family Messenger chat"
              title="Family Messenger"
              className="flex h-11 w-11 items-center justify-center rounded-[18px] bg-white/95 text-slate-800 shadow-[0_6px_20px_rgba(15,23,42,0.14)] ring-1 ring-black/5 backdrop-blur-md transition active:scale-95 hover:bg-white"
            >
              <MessageCircle className="h-[20px] w-[20px]" strokeWidth={1.75} />
            </button>
          </div>
        </header>

        {/* TOAST / CONFIRMATION BANNER (CSS transition so rapid updates retarget smoothly) */}
        <div
          role="status"
          aria-live="polite"
          className={`toast-banner pointer-events-none absolute top-[62px] right-3 left-3 z-[900] flex items-center gap-2 rounded-2xl px-3.5 py-2.5 text-xs font-semibold shadow-xl backdrop-blur-md ${
            banner
              ? "translate-y-0 scale-100 opacity-100"
              : "-translate-y-3 scale-[0.97] opacity-0"
          } ${
            shownBanner?.tone === "sos"
              ? "bg-red-600 text-white"
              : shownBanner?.tone === "success"
                ? "bg-slate-900/95 text-white"
                : "bg-white/95 text-slate-800 ring-1 ring-slate-200"
          }`}
        >
          {shownBanner?.tone === "success" ? (
            <Check
              key={shownBanner.text}
              className="animate-pop h-4 w-4 shrink-0 text-secondary"
              strokeWidth={2.75}
            />
          ) : (
            <Sparkles
              className={`h-4 w-4 shrink-0 ${
                shownBanner?.tone === "sos" ? "text-white" : "text-primary-ink"
              }`}
            />
          )}
          <span className="flex-1">{shownBanner?.text ?? ""}</span>
        </div>

        {/* MAIN CONTENT AREA (Touch/drag input fades ONLY the top bar) */}
        <main
          className="relative flex-1 overflow-hidden"
          onTouchStart={() => fadeTopBar()}
          onTouchEnd={() => scheduleRestoreTopBar()}
          onTouchCancel={() => scheduleRestoreTopBar()}
          onPointerDown={(e) => {
            if (e.pointerType === "touch") {
              fadeTopBar();
            } else {
              mapDragOriginRef.current = { x: e.clientX, y: e.clientY };
            }
          }}
          onPointerMove={(e) => {
            const origin = mapDragOriginRef.current;
            if (!origin) return;
            if (
              Math.hypot(e.clientX - origin.x, e.clientY - origin.y) > 4
            ) {
              fadeTopBar();
            }
          }}
          onPointerUp={() => {
            mapDragOriginRef.current = null;
            scheduleRestoreTopBar();
          }}
          onPointerCancel={() => {
            mapDragOriginRef.current = null;
            scheduleRestoreTopBar();
          }}
        >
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
              onOpenMemberStories={(memberId) => {
                const ids = visibleFor(state, state.viewer)
                  .filter((c) => c.by === memberId)
                  .slice(0, 10)
                  .map((c) => c.id);
                if (ids.length > 0) setStoryQueue({ ids, initialIndex: 0 });
              }}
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
            onOpenStories={(ids, initialIndex) => {
              if (ids.length > 0) setStoryQueue({ ids, initialIndex });
            }}
            onOpenDay={(day, who) => setActiveModal({ type: "day", day, who })}
            onCall={(memberId, video = false) =>
              setActiveModal({ type: "call", memberId, video })
            }
            onMessage={(memberId) =>
              setActiveModal({ type: "chat", thread: memberId })
            }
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
          <TabButton
            label="Map"
            active={tab === "map"}
            icon={MapPin}
            onSelect={() => {
              setActiveModal(null);
              setTab("map");
            }}
          />

          {/* Raised Center Check-In Camera Button */}
          <button
            type="button"
            aria-label="New Check-In"
            onClick={() => {
              setComposerDirectedTo(null);
              setComposerOpen(true);
            }}
            className="pressable group -mt-7 flex flex-col items-center gap-1"
          >
            <span className="bg-brand-gradient animate-cta-glow flex h-14 w-14 items-center justify-center rounded-full border-4 border-white transition-transform duration-200 ease-[cubic-bezier(0.34,1.36,0.64,1)] group-hover:-translate-y-0.5 group-active:scale-90">
              <Camera className="h-6 w-6" strokeWidth={2.25} />
            </span>
            <span className="text-[11px] font-bold text-slate-800">
              Check in
            </span>
          </button>

          <TabButton
            label="Memories"
            active={tab === "memories"}
            icon={Calendar}
            onSelect={() => {
              setActiveModal(null);
              setTab("memories");
            }}
          />
        </nav>
        </div>

        {/* CHECK-IN COMPOSER MODAL (stays mounted briefly to animate out) */}
        {composer.item && (
          <div className={`contents ${composer.exiting ? "is-exiting" : ""}`}>
            <CheckInModal
              viewer={state.viewer}
              directedTo={composer.item.directedTo}
              onClose={() => {
                setComposerOpen(false);
                setComposerDirectedTo(null);
              }}
              onPost={handlePostCheckIn}
            />
          </div>
        )}

        {/* DETAIL / DAY / CALL / CHAT / PRIVACY MODAL STACK */}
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
          onSendMessage={handleSendMessage}
          onCall={(memberId, video = false) =>
            setActiveModal({ type: "call", memberId, video })
          }
        />

        {/* TAP-THROUGH FULL-SCREEN STORY VIEWER */}
        {story.item && (
          <div className={`contents ${story.exiting ? "is-exiting" : ""}`}>
            <StoryViewerModal
              stories={story.item.ids
                .map((id) => state.checkins.find((c) => c.id === id))
                .filter((c): c is CheckIn => Boolean(c))}
              initialIndex={story.item.initialIndex}
              viewer={state.viewer}
              now={state.now}
              mediaMap={mediaMap}
              onClose={() => setStoryQueue(null)}
              onToggleReaction={handleToggleReaction}
              onOpenDetail={(checkinId) =>
                setActiveModal({ type: "detail", checkinId })
              }
              onFocusMember={(memberId) => {
                setTab("map");
                setFocus(memberId);
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
