"use client";

import React, { useEffect, useMemo } from "react";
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
import { Compass, Plane } from "lucide-react";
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

function RecenterButton({
  onResetFocus,
}: {
  onResetFocus: () => void;
}) {
  const map = useMap();
  return (
    <button
      type="button"
      onClick={() => {
        onResetFocus();
        map.flyTo(MAP_DEFAULT_CENTER, MAP_DEFAULT_ZOOM, { duration: 0.85 });
      }}
      aria-label="Overview map"
      title="Overview Cavite & Metro Manila"
      className="flex h-10 w-10 items-center justify-center rounded-full border border-white/70 bg-white/90 text-slate-700 shadow-lg backdrop-blur-md transition active:scale-95 hover:bg-white"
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
}: FamilyMapProps) {
  const viewer = state.viewer;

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

  // Abroad members shown as live floating pill chips at top of map (Miguel · Dubai · 2h ago)
  const abroadChips = useMemo(() => {
    return MEMBER_IDS.filter((id) => MEMBERS[id].abroad).map((id) => {
      const latest = latestCheckIn(state, id, viewer);
      return {
        id,
        member: MEMBERS[id],
        place: latest?.place || MEMBERS[id].locationLabel,
        timeLabel: latest ? ago(latest.t, state.now) : "No recent check-in",
      };
    });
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
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />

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
                    onOpenCheckIn(pin.checkin.id);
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

        {/* Recenter button inside MapContainer context */}
        <div className="pointer-events-auto absolute top-[128px] right-3 z-[400]">
          <RecenterButton onResetFocus={() => onFocus(null)} />
        </div>
      </MapContainer>

      {/* Live Floating Abroad Pill Chip (e.g. Miguel · Dubai · 2h ago) */}
      <div className="pointer-events-none absolute top-[72px] right-3 left-3 z-[450] flex flex-wrap items-center justify-center gap-2">
        {abroadChips.map((chip) => {
          const isFocused = focus === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              onClick={() => onFocus(chip.id)}
              className={`pointer-events-auto flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold shadow-lg backdrop-blur-md transition active:scale-95 ${
                isFocused
                  ? "border-[#007AFF] bg-[#007AFF] text-white"
                  : "border-white/80 bg-white/92 text-slate-800 hover:bg-white"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={chip.member.avatarUrl}
                alt={chip.member.name}
                className="h-5 w-5 rounded-full object-cover ring-1 ring-amber-400"
              />
              <Plane
                className={`h-3.5 w-3.5 ${isFocused ? "text-white/90" : "text-amber-600"}`}
              />
              <span>
                {chip.member.name} · {chip.place} ·{" "}
                <span className={isFocused ? "text-white/85" : "text-slate-500"}>
                  {chip.timeLabel}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default FamilyMapClient;
