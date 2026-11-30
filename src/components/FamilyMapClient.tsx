"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  MapContainer,
  Marker,
  Polyline,
  TileLayer,
  Tooltip,
  useMap,
} from "react-leaflet";
import { Check, Compass, Globe, Layers, Map as MapIcon, SunMoon } from "lucide-react";
import {
  MAP_DEFAULT_CENTER,
  MAP_DEFAULT_ZOOM,
  MEMBERS,
  MEMBER_IDS,
} from "@/lib/seed";
import type { AppState, MemberId } from "@/lib/types";
import {
  ago,
  firstName,
  fmt,
  latestCheckIn,
  MOOD_META,
  trailCheckIns48h,
} from "@/lib/wellbeingEngine";

export type FlyTarget = {
  lat: number;
  lng: number;
  zoom?: number;
  nonce: number;
} | null;

export type FamilyMapProps = {
  state: AppState;
  focus: MemberId | null;
  flyTarget: FlyTarget;
  onFocus: (id: MemberId | null) => void;
  onOpenCheckIn: (checkinId: string) => void;
  onOpenMemberStories?: (memberId: MemberId) => void;
};

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function createMemberIcon(
  memberId: MemberId,
  timeLabel: string,
  ringColor: string,
  focused: boolean
): L.DivIcon {
  const m = MEMBERS[memberId];
  const safeName = escapeHtml(firstName(memberId));
  const safeTime = escapeHtml(timeLabel);
  const safeAvatar = escapeHtml(m.avatarUrl);

  const html = `
    <div class="andito-pin ${focused ? "is-focused" : ""}" style="--ring-color:${ringColor};">
      <div class="andito-pin-ring">
        <img src="${safeAvatar}" alt="${safeName}" />
        <span class="andito-pin-dot"></span>
      </div>
      <div class="andito-pin-chip">
        <span>${safeName}</span>
        <span class="pin-time">· ${safeTime}</span>
      </div>
    </div>
  `;

  return L.divIcon({
    html,
    className: "andito-div-icon",
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function createTrailDotIcon(): L.DivIcon {
  return L.divIcon({
    html: `<div class="andito-trail-dot"></div>`,
    className: "andito-div-icon",
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function createSosIcon(): L.DivIcon {
  return L.divIcon({
    html: `
      <div class="andito-sos-pin">
        <span class="andito-sos-pulse"></span>
        <span class="andito-sos-pulse delay"></span>
        <span class="andito-sos-core">SOS</span>
      </div>
    `,
    className: "andito-div-icon",
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function MapController({
  state,
  focus,
  flyTarget,
}: {
  state: AppState;
  focus: MemberId | null;
  flyTarget: FlyTarget;
}) {
  const map = useMap();

  // Fly to explicit target (e.g. newly posted check-in or SOS)
  useEffect(() => {
    if (!flyTarget) return;
    const zoom = flyTarget.zoom ?? 15;
    // Slight southern offset so the pin sits nicely in the upper visible map area above the bottom sheet
    map.flyTo([flyTarget.lat - 0.004, flyTarget.lng], zoom, {
      duration: 0.95,
      easeLinearity: 0.25,
    });
  }, [flyTarget, map]);

  // Smoothly flyTo focused member's latest visible check-in
  useEffect(() => {
    if (!focus) return;
    if (MEMBERS[focus].abroad) return;

    const latest = latestCheckIn(state, focus, state.viewer);
    if (latest && latest.lat != null && latest.lng != null) {
      map.flyTo([latest.lat - 0.0045, latest.lng], 15, {
        duration: 0.9,
        easeLinearity: 0.25,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, state.viewer, map]);

  // Ensure Leaflet measures container cleanly on mount/resize
  useEffect(() => {
    const t = window.setTimeout(() => {
      map.invalidateSize();
    }, 150);
    return () => window.clearTimeout(t);
  }, [map]);

  return null;
}

type MapStyle = "auto" | "street" | "satellite";

const MAP_STYLE_OPTIONS: ReadonlyArray<{
  id: MapStyle;
  label: string;
  desc: string;
  swatch: string;
}> = [
  {
    id: "auto",
    label: "Auto",
    desc: "Day / Night",
    swatch: "linear-gradient(135deg, #bae6fd 50%, #1e293b 50%)",
  },
  {
    id: "street",
    label: "Street",
    desc: "Detailed roads",
    swatch: "linear-gradient(135deg, #e2e8f0 0%, #bfdbfe 100%)",
  },
  {
    id: "satellite",
    label: "Satellite",
    desc: "Aerial view",
    swatch: "linear-gradient(135deg, #14532d 0%, #1e3a5f 100%)",
  },
];

function RecenterButton({
  onResetFocus,
}: {
  onResetFocus: () => void;
}) {
  const map = useMap();
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onResetFocus();
        map.flyTo(MAP_DEFAULT_CENTER, MAP_DEFAULT_ZOOM, { duration: 0.85 });
      }}
      aria-label="Center map"
      title="Center on Cavite & Metro Manila"
      className="flex h-11 w-11 items-center justify-center rounded-[18px] bg-white/95 text-slate-700 shadow-[0_6px_20px_rgba(15,23,42,0.14)] ring-1 ring-black/5 backdrop-blur-md transition active:scale-95 hover:bg-white"
    >
      <Compass className="h-5 w-5 text-[#007AFF]" />
    </button>
  );
}

export function FamilyMapClient({
  state,
  focus,
  flyTarget,
  onFocus,
  onOpenCheckIn,
  onOpenMemberStories,
}: FamilyMapProps) {
  const viewer = state.viewer;
  const [mapStyle, setMapStyle] = useState<MapStyle>("auto");
  const [styleMenuOpen, setStyleMenuOpen] = useState(false);
  const styleMenuRef = useRef<HTMLDivElement | null>(null);

  const isNight = useMemo(() => {
    const hour = new Date().getHours();
    return hour < 6 || hour >= 18;
  }, []);

  useEffect(() => {
    if (!styleMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (
        styleMenuRef.current &&
        !styleMenuRef.current.contains(e.target as Node)
      ) {
        setStyleMenuOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [styleMenuOpen]);

  // Latest visible pin per non-abroad member
  const memberPins = useMemo(() => {
    return MEMBER_IDS.filter((id) => !MEMBERS[id].abroad)
      .map((id) => {
        const latest = latestCheckIn(state, id, viewer);
        if (!latest || latest.lat == null || latest.lng == null) return null;
        const moodColor = MOOD_META[latest.mood].ringColor;
        const isSosMember = state.sos?.by === id;
        return {
          id,
          checkin: latest,
          lat: latest.lat,
          lng: latest.lng,
          timeLabel: ago(latest.t, state.now),
          ringColor: isSosMember ? "#dc2626" : moodColor,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [state, viewer]);

  // 48h visible check-in trail for the currently focused member (chronological)
  const trailCheckIns = useMemo(() => {
    if (!focus || MEMBERS[focus].abroad) return [];
    return trailCheckIns48h(state, focus, viewer);
  }, [focus, state, viewer]);

  const trailPositions = useMemo<[number, number][]>(() => {
    return trailCheckIns
      .filter((c) => c.lat != null && c.lng != null)
      .map((c) => [c.lat as number, c.lng as number]);
  }, [trailCheckIns]);

  const sosIcon = useMemo(() => createSosIcon(), []);
  const trailDotIcon = useMemo(() => createTrailDotIcon(), []);

  return (
    <div className="relative h-full w-full overflow-hidden">
      <MapContainer
        center={MAP_DEFAULT_CENTER}
        zoom={MAP_DEFAULT_ZOOM}
        zoomControl={false}
        scrollWheelZoom={true}
        className="h-full w-full"
      >
        {mapStyle === "satellite" ? (
          <>
            <TileLayer
              key="satellite-base"
              attribution="Tiles &copy; Esri"
              url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
              maxZoom={19}
            />
            <TileLayer
              key="satellite-labels"
              attribution=""
              url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
              maxZoom={19}
            />
          </>
        ) : mapStyle === "street" ? (
          <TileLayer
            key="street-osm"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            maxZoom={19}
          />
        ) : (
          <TileLayer
            key={isNight ? "auto-dark" : "auto-voyager"}
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; CARTO'
            url={
              isNight
                ? "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
                : "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
            }
            maxZoom={19}
          />
        )}

        <MapController state={state} focus={focus} flyTarget={flyTarget} />

        {/* Dashed #007AFF 48-hour chronological trail when a member is focused */}
        {trailPositions.length >= 2 && (
          <Polyline
            positions={trailPositions}
            pathOptions={{
              color: "#007AFF",
              weight: 3.5,
              opacity: 0.9,
              dashArray: "8 8",
              lineCap: "round",
              lineJoin: "round",
            }}
          />
        )}

        {/* Clickable earlier stop dots along the 48h trail */}
        {trailCheckIns.slice(0, -1).map((c) => {
          if (c.lat == null || c.lng == null) return null;
          return (
            <Marker
              key={`trail-${c.id}`}
              position={[c.lat, c.lng]}
              icon={trailDotIcon}
              zIndexOffset={200}
              eventHandlers={{
                click: () => onOpenCheckIn(c.id),
              }}
            >
              <Tooltip direction="top" offset={[0, -8]} opacity={0.95}>
                <span className="text-xs font-semibold">
                  {c.place} · {fmt(c.t)}
                </span>
              </Tooltip>
            </Marker>
          );
        })}

        {/* Custom HTML L.divIcon member avatar markers */}
        {memberPins.map((pin) => {
          const isFocused = focus === pin.id;
          return (
            <Marker
              key={`member-${pin.id}-${pin.checkin.id}-${isFocused ? "f" : "n"}`}
              position={[pin.lat, pin.lng]}
              icon={createMemberIcon(
                pin.id,
                pin.timeLabel,
                pin.ringColor,
                isFocused
              )}
              zIndexOffset={isFocused ? 800 : 500}
              eventHandlers={{
                click: () => {
                  if (isFocused) {
                    if (onOpenMemberStories) {
                      onOpenMemberStories(pin.id);
                    } else {
                      onOpenCheckIn(pin.checkin.id);
                    }
                  } else {
                    onFocus(pin.id);
                  }
                },
              }}
            />
          );
        })}

        {/* Active pulsing red SOS marker */}
        {state.sos && state.sos.lat != null && state.sos.lng != null && (
          <Marker
            position={[state.sos.lat, state.sos.lng]}
            icon={sosIcon}
            zIndexOffset={1000}
            eventHandlers={{
              click: () => onFocus(state.sos!.by),
            }}
          >
            <Tooltip direction="top" offset={[0, -24]} permanent>
              <span className="text-xs font-bold text-red-600">
                SOS · {MEMBERS[state.sos.by].name} ({state.sos.place})
              </span>
            </Tooltip>
          </Marker>
        )}

        {/* Floating Map Controls (Map Type Picker + Center Compass) slightly above the drawer */}
        <div
          ref={styleMenuRef}
          onPointerDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          className="pointer-events-auto absolute right-3 bottom-[246px] z-[400] flex flex-col items-end gap-2"
        >
          {styleMenuOpen && (
            <div
              role="menu"
              aria-label="Select map type"
              className="animate-popover-in mb-1 w-48 overflow-hidden rounded-2xl border border-slate-200/80 bg-white/96 p-1.5 shadow-2xl backdrop-blur-xl"
              style={{ transformOrigin: "bottom right" }}
            >
              <p className="px-2.5 py-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                Map Type
              </p>
              {MAP_STYLE_OPTIONS.map((opt) => {
                const active = mapStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={active}
                    onClick={(e) => {
                      e.stopPropagation();
                      setMapStyle(opt.id);
                      setStyleMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs transition ${
                      active
                        ? "bg-sky-50 font-bold text-[#007AFF]"
                        : "font-medium text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-black/10 text-white shadow-xs"
                      style={{ background: opt.swatch }}
                    >
                      {opt.id === "auto" ? (
                        <SunMoon className="h-3.5 w-3.5 text-slate-900 drop-shadow-xs" />
                      ) : opt.id === "street" ? (
                        <MapIcon className="h-3.5 w-3.5 text-slate-800" />
                      ) : (
                        <Globe className="h-3.5 w-3.5 text-white" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate">{opt.label}</p>
                      <p className="truncate text-[10px] font-normal text-slate-400">
                        {opt.desc}
                      </p>
                    </div>
                    {active && <Check className="h-4 w-4 shrink-0 text-[#007AFF]" />}
                  </button>
                );
              })}
            </div>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setStyleMenuOpen((o) => !o);
            }}
            aria-haspopup="menu"
            aria-expanded={styleMenuOpen}
            aria-label="Choose map type"
            title={`Map Type: ${mapStyle}`}
            className={`flex h-11 w-11 items-center justify-center rounded-[18px] shadow-[0_6px_20px_rgba(15,23,42,0.14)] ring-1 ring-black/5 backdrop-blur-md transition active:scale-95 ${
              styleMenuOpen
                ? "bg-[#007AFF] text-white"
                : "bg-white/95 text-slate-800 hover:bg-white"
            }`}
          >
            <Layers className="h-5 w-5" strokeWidth={1.85} />
          </button>

          <RecenterButton onResetFocus={() => onFocus(null)} />
        </div>
      </MapContainer>
    </div>
  );
}

export default FamilyMapClient;
