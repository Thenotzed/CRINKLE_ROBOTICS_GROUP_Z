"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ALL,
  freshState,
  MEMBERS,
  MEMBER_IDS,
  PLACE_SCENE,
  PLACES,
  STORAGE_KEY,
} from "@/lib/seed";
import type {
  AppState,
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
} from "@/lib/wellbeing";
import { Avatar } from "./Avatar";
import { BottomSheet, type BottomSheetHandle } from "./BottomSheet";
import {
  IconCalendar,
  IconCamera,
  IconCheck,
  IconPin,
  IconShield,
  SceneSprites,
} from "./Icons";
import { MapView, type MapViewHandle } from "./MapView";
import { MemoriesView } from "./MemoriesView";
import {
  ModalStack,
  type PostCheckInPayload,
  type SheetSpec,
  type SheetSpecInput,
} from "./ModalStack";
import { usePwaInstall } from "./PwaRegister";

function loadInitialState(): AppState {
  if (typeof window === "undefined") return freshState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (
        parsed &&
        Array.isArray(parsed.checkins) &&
        parsed.viewer &&
        MEMBERS[parsed.viewer]
      ) {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  return freshState();
}

export function AnditoPaApp() {
  const [state, setState] = useState<AppState>(() => freshState());
  const [hydrated, setHydrated] = useState(false);
  const [tab, setTab] = useState<"map" | "mem">("map");
  const [focus, setFocusState] = useState<MemberId | null>(null);
  const [memWho, setMemWho] = useState<MemberId | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [stack, setStack] = useState<SheetSpec[]>([]);
  const [bannerText, setBannerText] = useState("");
  const [bannerOn, setBannerOn] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [theme, setTheme] = useState<"system" | "light" | "dark">("system");
  const [mediaMap, setMediaMap] = useState<Record<string, LocalMediaEntry>>({});

  const mapRef = useRef<MapViewHandle | null>(null);
  const sheetRef = useRef<BottomSheetHandle | null>(null);
  const bannerTimerRef = useRef<number>(0);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const vbtnRef = useRef<HTMLButtonElement | null>(null);

  const { canInstall, isStandalone, isIOS, install } = usePwaInstall();

  // Hydrate persisted state on client
  useEffect(() => {
    const id = window.setTimeout(() => {
      setState(loadInitialState());
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  // Persist state changes
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [state, hydrated]);

  // Apply theme override
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "system") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", theme);
  }, [theme]);

  const showBanner = useCallback((msg: string) => {
    setBannerText(msg);
    setBannerOn(true);
    window.clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = window.setTimeout(() => setBannerOn(false), 3000);
  }, []);

  const pushSheet = useCallback((spec: SheetSpecInput) => {
    const key = `${spec.type}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setStack((prev) => [...prev, { ...spec, key }]);
  }, []);

  const popSheet = useCallback(() => {
    setStack((prev) => prev.slice(0, -1));
  }, []);

  const closeAll = useCallback(() => {
    setStack([]);
  }, []);

  // Outside click for Viewing-as menu + Escape key
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (!menuOpen) return;
      const target = e.target as Node;
      if (
        menuRef.current &&
        !menuRef.current.contains(target) &&
        vbtnRef.current &&
        !vbtnRef.current.contains(target)
      ) {
        setMenuOpen(false);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (menuOpen) setMenuOpen(false);
        else if (stack.length > 0) popSheet();
      }
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen, stack.length, popSheet]);

  const setFocus = useCallback((id: MemberId | null) => {
    setFocusState(id);
    sheetRef.current?.scrollTop();
    const det = id ? "half" : "peek";
    sheetRef.current?.sheetTo(det);
    mapRef.current?.refit(det, id);
  }, []);

  const handleSelectViewer = (viewerId: MemberId) => {
    setState((prev) => ({ ...prev, viewer: viewerId }));
    setMenuOpen(false);
    setMemWho(null);
    setFocus(null);
    showBanner(`Viewing as ${MEMBERS[viewerId].name}.`);
  };

  const handleReached = useCallback(
    (id: MemberId, how: string) => {
      setState((prev) => ({
        ...prev,
        contact: { ...prev.contact, [id]: 0 },
        acted: { ...prev.acted, [`${prev.viewer}:${id}`]: true },
      }));
      showBanner(`${how} ${MEMBERS[id].name}.`);
    },
    [showBanner]
  );

  const handleLater = useCallback(
    (id: MemberId) => {
      setState((prev) => ({
        ...prev,
        acted: { ...prev.acted, [`${prev.viewer}:${id}`]: true },
      }));
      showBanner("Okay. We will remind you if it continues.");
    },
    [showBanner]
  );

  const handleToggleReaction = useCallback(
    (checkinId: string, kind: ReactionKind) => {
      setState((prev) => {
        const viewer = prev.viewer;
        const checkins = prev.checkins.map((c) => {
          if (c.id !== checkinId) return c;
          const list = [...(c.reactions || [])];
          const idx = list.findIndex((r) => r.by === viewer && r.k === kind);
          if (idx >= 0) {
            list.splice(idx, 1);
          } else {
            list.push({ by: viewer, k: kind });
            try {
              navigator.vibrate?.(8);
            } catch {
              // ignore
            }
          }
          return { ...c, reactions: list };
        });
        return { ...prev, checkins };
      });
    },
    []
  );

  const handleTriggerSOS = useCallback(() => {
    const v = state.viewer;
    const latest = latestCheckIn(state, v, v);
    const defaultPlace = Object.keys(PLACES[v])[0];
    const place = latest?.place || defaultPlace;
    const coords =
      latest && latest.x != null && latest.y != null
        ? [latest.x, latest.y]
        : PLACES[v][defaultPlace];

    setState((prev) => ({
      ...prev,
      sos: { by: v, t: prev.now, place, x: coords[0], y: coords[1] },
    }));

    try {
      navigator.vibrate?.(30);
    } catch {
      // ignore
    }

    return { place };
  }, [state]);

  const handleMarkSafe = useCallback(() => {
    setState((prev) => ({ ...prev, sos: null }));
    showBanner("Glad you are safe. Your circle was told.");
  }, [showBanner]);

  const handlePostCheckIn = useCallback(
    (payload: PostCheckInPayload) => {
      const id = "u" + Date.now().toString(36);
      const v = state.viewer;
      const xy = PLACES[v][payload.place] || [null, null];
      const scene = PLACE_SCENE[payload.place] || "homenight";

      if (payload.file) {
        const url = URL.createObjectURL(payload.file);
        setMediaMap((prev) => ({
          ...prev,
          [id]: { url, type: payload.file!.type },
        }));
      }

      setState((prev) => {
        const nextNow = prev.now + 1;
        const nextCheckin = {
          id,
          by: prev.viewer,
          place: payload.place,
          x: xy[0],
          y: xy[1],
          t: nextNow,
          kind: payload.kind,
          dur: payload.dur,
          scene,
          thumb: payload.thumb,
          selfie: payload.selfie,
          audience: payload.audience,
          mood: payload.mood,
          why: payload.why,
          gist: payload.gist,
          engine: payload.engine,
          reactions: [],
        };
        return {
          ...prev,
          now: nextNow,
          checkins: [...prev.checkins, nextCheckin],
          contact: payload.to
            ? { ...prev.contact, [payload.to]: 0 }
            : prev.contact,
          acted: payload.to
            ? { ...prev.acted, [`${prev.viewer}:${payload.to}`]: true }
            : prev.acted,
        };
      });

      popSheet();
      showBanner(
        payload.to
          ? `Voice note sent to ${MEMBERS[payload.to].name}.`
          : `Shared with ${
              payload.audience === ALL
                ? "everyone"
                : payload.audience.map(firstName).join(", ")
            }.`
      );

      if (!payload.to && tab === "map" && !MEMBERS[v].abroad) {
        setTimeout(() => {
          setFocus(v);
        }, 50);
      }
    },
    [state.viewer, popSheet, showBanner, tab, setFocus]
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
            setState((prev) => ({
              ...prev,
              dayAI: {
                ...prev.dayAI,
                [`${prev.viewer}:${memberId}`]: data.text,
              },
            }));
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

  const handleReset = () => {
    closeAll();
    const next = freshState();
    setState(next);
    setMemWho(null);
    setTab("map");
    setFocus(null);
    showBanner("Demo reset.");
  };

  return (
    <>
      <SceneSprites />

      <div className={`page${isStandalone ? " standalone" : ""}`}>
        <div className="device">
          <div className="screen" id="screen">
            <div className={`app${stack.length > 0 ? " back" : ""}`} id="app">
              <MapView
                ref={mapRef}
                state={state}
                focus={focus}
                active={tab === "map"}
                onFocus={(id) => {
                  closeAll();
                  if (tab !== "map") setTab("map");
                  setFocus(id);
                }}
                onOpenCheckIn={(id) =>
                  pushSheet({ type: "detail", checkinId: id })
                }
              />

              <MemoriesView
                state={state}
                who={memWho}
                hidden={tab !== "mem"}
                onSelectWho={setMemWho}
                onOpenDay={(day, who) =>
                  pushSheet({ type: "day", day, who })
                }
              />

              <div className="sbar" aria-hidden="true">
                <span>1:20</span>
                <svg viewBox="0 0 68 12">
                  <g fill="currentColor">
                    <rect x="0" y="8" width="3" height="4" rx="1" />
                    <rect x="5" y="6" width="3" height="6" rx="1" />
                    <rect x="10" y="3" width="3" height="9" rx="1" />
                    <rect x="15" y="0" width="3" height="12" rx="1" />
                    <path d="M30 3.2a9 9 0 0 1 12 0l-1.4 1.5a7 7 0 0 0-9.2 0zM32.6 6a5.3 5.3 0 0 1 6.8 0L36 9.6z" />
                    <rect
                      x="45"
                      y=".5"
                      width="21"
                      height="11"
                      rx="3.5"
                      fill="none"
                      stroke="currentColor"
                      strokeOpacity=".45"
                    />
                    <rect x="47" y="2.5" width="15" height="7" rx="2" />
                    <rect
                      x="66.5"
                      y="4"
                      width="1.5"
                      height="4"
                      rx=".75"
                      opacity=".45"
                    />
                  </g>
                </svg>
              </div>

              <div className="top">
                <button
                  ref={vbtnRef}
                  type="button"
                  className="round glass press"
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  aria-label={`Viewing as ${MEMBERS[state.viewer].name}`}
                  onClick={() => setMenuOpen((o) => !o)}
                >
                  <Avatar id={state.viewer} size={34} />
                </button>
                <button
                  type="button"
                  className="pill glass press"
                  onClick={() =>
                    showBanner("One circle in this demo: Pamilya Santos.")
                  }
                >
                  Pamilya Santos <small>4</small>
                </button>
                <button
                  type="button"
                  className="round glass press"
                  aria-label="What your circle can see"
                  onClick={() => pushSheet({ type: "privacy" })}
                >
                  <IconShield />
                </button>
              </div>

              <BottomSheet
                ref={sheetRef}
                state={state}
                focus={focus}
                hidden={tab !== "map"}
                aiLoading={aiLoading}
                getViewportHeight={() => mapRef.current?.getHeight() || 844}
                onFocus={(id) => {
                  closeAll();
                  if (tab !== "map") setTab("map");
                  setFocus(id);
                }}
                onOpenCheckIn={(id) =>
                  pushSheet({ type: "detail", checkinId: id })
                }
                onOpenDay={(day, who) => pushSheet({ type: "day", day, who })}
                onCall={(id, video = false) => {
                  closeAll();
                  pushSheet({ type: "call", memberId: id, video });
                }}
                onVoiceNote={(id) => {
                  closeAll();
                  pushSheet({ type: "composer", to: id });
                }}
                onWrite={(id) => {
                  closeAll();
                  pushSheet({ type: "write", memberId: id });
                }}
                onLater={handleLater}
                onOpenSOS={() => pushSheet({ type: "sos" })}
                onMarkSafe={handleMarkSafe}
                onSummarizeDay={handleSummarizeDay}
              />

              <nav className="tabbar glass" role="tablist" aria-label="Tabs">
                <button
                  type="button"
                  role="tab"
                  className="tab"
                  aria-selected={tab === "map"}
                  onClick={() => {
                    closeAll();
                    setTab("map");
                  }}
                >
                  <IconPin />
                  Map
                </button>
                <button
                  type="button"
                  className="tabc press"
                  aria-label="Check in"
                  onClick={() => pushSheet({ type: "composer", to: null })}
                >
                  <span className="ring">
                    <IconCamera />
                  </span>
                  Check in
                </button>
                <button
                  type="button"
                  role="tab"
                  className="tab"
                  aria-selected={tab === "mem"}
                  onClick={() => {
                    closeAll();
                    setTab("mem");
                  }}
                >
                  <IconCalendar />
                  Memories
                </button>
              </nav>
            </div>

            <ModalStack
              stack={stack}
              state={state}
              mediaMap={mediaMap}
              onPop={popSheet}
              onOpenDetail={(id) =>
                pushSheet({ type: "detail", checkinId: id })
              }
              onToggleReaction={handleToggleReaction}
              onCall={(id, video) => {
                closeAll();
                pushSheet({ type: "call", memberId: id, video });
              }}
              onVoiceNote={(id) => {
                closeAll();
                pushSheet({ type: "composer", to: id });
              }}
              onReached={handleReached}
              onTriggerSOS={handleTriggerSOS}
              onPostCheckIn={handlePostCheckIn}
            />

            <div
              ref={menuRef}
              className={`menu glass${menuOpen ? "" : " off"}`}
              role="menu"
            >
              <p>Viewing as</p>
              {MEMBER_IDS.map((id) => (
                <button
                  key={id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={id === state.viewer}
                  onClick={() => handleSelectViewer(id)}
                >
                  <Avatar id={id} size={30} />
                  {MEMBERS[id].name}
                  {id === state.viewer && <IconCheck />}
                </button>
              ))}
            </div>

            <div
              className={`banner glass${bannerOn ? " on" : ""}`}
              role="status"
              aria-live="polite"
            >
              <span className="ic">
                <IconPin />
              </span>
              <div>
                <b>Andito Pa</b>
                <span>{bannerText}</span>
              </div>
            </div>

            <i className="home" aria-hidden="true" />
          </div>
        </div>

        <section className="side">
          <h1>Andito Pa.</h1>
          <p className="lede">
            Moments, not tracking. Your family sees the check-ins you choose to
            share, pinned where they happened, and AI tells them when someone
            needs a call.
          </p>

          <h2>Try it</h2>
          <ol>
            <li>
              You&apos;re <b>Miguel</b>. Read the alert in the sheet: Lola Cora
              may be lonely. Tap <b>Call</b>.
            </li>
            <li>
              Drag the sheet up and down, or drag the map. Tap Lola Cora&apos;s
              pin to see her trail and today&apos;s summary.
            </li>
            <li>
              Open <b>Memories</b>. Her calendar shows the days she checked in,
              and the quiet week that triggered the alert.
            </li>
            <li>
              Tap the avatar at top left and switch to <b>Tita Joy</b>.
              Bea&apos;s late-night check-in appears, because Bea shared it only
              with Joy.
            </li>
            <li>
              Tap the blue <b>Check in</b> button in the bottom bar, add a photo
              or short video plus an optional selfie, pick who sees it, and
              post. AI writes the summary.
            </li>
            <li>
              Hold <b>SOS</b> for two seconds. Your location is shared only for
              that alert.
            </li>
          </ol>

          <div className="cols">
            <div>
              <h2>Real in this PWA</h2>
              <ul>
                <li>
                  AI clip summary via Next.js API (reads video frames + Taglish
                  caption, with on-device fallback)
                </li>
                <li>AI day summary per person</li>
                <li>
                  Wellbeing signals: mood, missed calls, fewer check-in days
                </li>
                <li>Per-check-in audience, reactions, and offline PWA cache</li>
              </ul>
            </div>
            <div>
              <h2>Simulated</h2>
              <ul>
                <li>The map (illustrated, no GPS)</li>
                <li>Calls, messages, SOS delivery</li>
                <li>Other members&apos; clips (illustrations)</li>
              </ul>
            </div>
          </div>

          <div className="side-actions">
            <button
              type="button"
              className="reset press"
              onClick={handleReset}
            >
              Reset demo
            </button>

            <button
              type="button"
              className="reset press"
              onClick={() =>
                setTheme((t) =>
                  t === "system" ? "dark" : t === "dark" ? "light" : "system"
                )
              }
            >
              Theme: {theme === "system" ? "Auto" : theme === "dark" ? "Dark" : "Light"}
            </button>

            {canInstall && (
              <button
                type="button"
                className="reset primary press"
                onClick={install}
              >
                Install App (PWA)
              </button>
            )}
          </div>

          {isIOS && !isStandalone && (
            <p className="fine">
              To install on iPhone/iPad: tap Share in Safari, then choose{" "}
              <b>Add to Home Screen</b>.
            </p>
          )}

          <p className="fine">
            Sample family, places and clips are made up. Uploads stay in this
            browser.
          </p>
        </section>
      </div>
    </>
  );
}
