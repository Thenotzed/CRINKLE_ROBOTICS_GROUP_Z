"use client";

import React, { useEffect, useImperativeHandle, useRef } from "react";
import { AREAS, dayOf, MEMBERS, MEMBER_IDS, TODAY } from "@/lib/seed";
import {
  createSpring,
  project,
  velo,
  type SpringController,
  type SpringState,
} from "@/lib/spring";
import type { AppState, Detent, MemberId } from "@/lib/types";
import { ago, fmt, KIND_LABEL, latestCheckIn, visibleFor } from "@/lib/wellbeing";
import { Avatar } from "./Avatar";
import { Thumb } from "./Thumb";

export type MapViewHandle = {
  refit: (detent: Detent, nextFocus?: MemberId | null) => void;
  getHeight: () => number;
};

type MapViewProps = {
  state: AppState;
  focus: MemberId | null;
  active: boolean;
  onFocus: (id: MemberId) => void;
  onOpenCheckIn: (id: string) => void;
};

export const MapView = React.forwardRef<MapViewHandle, MapViewProps>(
  function MapView({ state, focus, active, onFocus, onOpenCheckIn }, ref) {
    const mapRef = useRef<HTMLDivElement | null>(null);
    const svgRef = useRef<SVGSVGElement | null>(null);
    const ovRef = useRef<HTMLDivElement | null>(null);
    const trailRef = useRef<SVGPolylineElement | null>(null);

    const camRef = useRef<SpringState<"cx" | "cy" | "s">>({
      p: { cx: 400, cy: 470, s: 0.5 },
      v: { cx: 0, cy: 0, s: 0 },
    });
    const springRef = useRef<SpringController<"cx" | "cy" | "s"> | null>(null);
    const activeRef = useRef(active);
    activeRef.current = active;

    const stateRef = useRef(state);
    stateRef.current = state;
    const focusRef = useRef(focus);
    focusRef.current = focus;

    const applyCam = () => {
      const mapEl = mapRef.current;
      const svgEl = svgRef.current;
      const ovEl = ovRef.current;
      if (!mapEl || !svgEl || !ovEl) return;

      const W = mapEl.clientWidth || 390;
      const H = mapEl.clientHeight || 844;
      const { cx, cy, s } = camRef.current.p;
      svgEl.setAttribute(
        "viewBox",
        `${cx - W / 2 / s} ${cy - H / 2 / s} ${W / s} ${H / s}`
      );

      for (const node of Array.from(ovEl.children)) {
        const el = node as HTMLElement;
        if (el.dataset.x == null || el.dataset.y == null) continue;
        const x = Number(el.dataset.x);
        const y = Number(el.dataset.y);
        const px = (x - cx) * s + W / 2;
        const py = (y - cy) * s + H / 2;
        el.style.transform = `translate(${px}px,${py}px)`;
        if (el.classList.contains("mk")) {
          el.classList.toggle("flip", px > W - 140);
        }
      }
    };

    const getDetents = () => {
      const H = mapRef.current?.clientHeight || 844;
      return { full: 62, half: Math.round(H * 0.5), peek: H - 318 };
    };

    const fitCam = (box: [number, number, number, number], T: number) => {
      const mapEl = mapRef.current;
      const W = mapEl?.clientWidth || 390;
      const H = mapEl?.clientHeight || 844;
      const top = 108;
      const bot = Math.min(T, H - 90) - 64;
      const vh = Math.max(120, bot - top);
      const s = Math.min(1.7, W / (box[2] - box[0]), vh / (box[3] - box[1]));
      const yc = (top + bot) / 2;
      return {
        cx: (box[0] + box[2]) / 2,
        cy: (box[1] + box[3]) / 2 - (yc - H / 2) / s,
        s,
      };
    };

    const refit = (detent: Detent, nextFocus?: MemberId | null) => {
      const targetFocus = nextFocus !== undefined ? nextFocus : focusRef.current;
      const T = getDetents()[detent];
      let box: [number, number, number, number] = [20, 90, 760, 880];
      if (targetFocus && !MEMBERS[targetFocus].abroad) {
        const cur = stateRef.current;
        const cs = visibleFor(cur, cur.viewer).filter(
          (c) =>
            c.by === targetFocus && c.x != null && cur.now - c.t <= 1440 * 2
        );
        if (cs.length) {
          const xs = cs.map((c) => c.x as number);
          const ys = cs.map((c) => c.y as number);
          const pad = 90;
          box = [
            Math.min(...xs) - pad,
            Math.min(...ys) - pad,
            Math.max(...xs) + pad,
            Math.max(...ys) + pad,
          ];
        }
      }
      springRef.current?.to(fitCam(box, T), { response: 0.5 });
    };

    useImperativeHandle(ref, () => ({
      refit,
      getHeight: () => mapRef.current?.clientHeight || 844,
    }));

    // Initialize spring, ResizeObserver, and pan handlers
    useEffect(() => {
      const mapEl = mapRef.current;
      if (!mapEl) return;

      const sp = createSpring(camRef.current, applyCam);
      springRef.current = sp;

      // Initial camera fit
      const initT = getDetents().peek;
      Object.assign(camRef.current.p, fitCam([20, 90, 760, 880], initT));
      applyCam();

      const ro = new ResizeObserver(() => applyCam());
      ro.observe(mapEl);

      let pan: {
        x: number;
        y: number;
        cx: number;
        cy: number;
        h: Array<[number, number, number]>;
        id: number;
        moved: boolean;
      } | null = null;

      const onPointerDown = (e: PointerEvent) => {
        if ((e.target as HTMLElement)?.closest("button") || !activeRef.current)
          return;
        sp.stop();
        pan = {
          x: e.clientX,
          y: e.clientY,
          cx: camRef.current.p.cx,
          cy: camRef.current.p.cy,
          h: [[e.timeStamp, e.clientX, e.clientY]],
          id: e.pointerId,
          moved: false,
        };
        mapEl.setPointerCapture(e.pointerId);
      };

      const onPointerMove = (e: PointerEvent) => {
        if (!pan || e.pointerId !== pan.id) return;
        const dx = e.clientX - pan.x;
        const dy = e.clientY - pan.y;
        if (!pan.moved && Math.hypot(dx, dy) < 5) return;
        pan.moved = true;
        mapEl.classList.add("drag");
        camRef.current.p.cx = pan.cx - dx / camRef.current.p.s;
        camRef.current.p.cy = pan.cy - dy / camRef.current.p.s;
        pan.h.push([e.timeStamp, e.clientX, e.clientY]);
        if (pan.h.length > 6) pan.h.shift();
        applyCam();
      };

      const onPointerEnd = () => {
        if (!pan) return;
        mapEl.classList.remove("drag");
        if (pan.moved) {
          const h = pan.h;
          const vx = velo(h.map((a) => [a[0], a[1]]));
          const vy = velo(h.map((a) => [a[0], a[2]]));
          const s = camRef.current.p.s;
          const tx = Math.max(
            -50,
            Math.min(830, camRef.current.p.cx - project(vx, 0.995) / s)
          );
          const ty = Math.max(
            -50,
            Math.min(940, camRef.current.p.cy - project(vy, 0.995) / s)
          );
          sp.to(
            { cx: tx, cy: ty, s },
            { response: 0.55, velocity: { cx: -vx / s, cy: -vy / s } }
          );
        }
        pan = null;
      };

      mapEl.addEventListener("pointerdown", onPointerDown);
      mapEl.addEventListener("pointermove", onPointerMove);
      mapEl.addEventListener("pointerup", onPointerEnd);
      mapEl.addEventListener("pointercancel", onPointerEnd);

      return () => {
        sp.stop();
        ro.disconnect();
        mapEl.removeEventListener("pointerdown", onPointerDown);
        mapEl.removeEventListener("pointermove", onPointerMove);
        mapEl.removeEventListener("pointerup", onPointerEnd);
        mapEl.removeEventListener("pointercancel", onPointerEnd);
      };
    }, []);

    const v = state.viewer;
    const trailCheckins =
      focus && !MEMBERS[focus].abroad
        ? visibleFor(state, v)
            .filter(
              (c) => c.by === focus && c.x != null && state.now - c.t <= 1440 * 2
            )
            .sort((a, b) => a.t - b.t)
        : [];

    const trailPoints = trailCheckins.map((c) => `${c.x},${c.y}`).join(" ");
    const joyLatest = latestCheckIn(state, "joy", v);

    // Re-apply overlay pin positions whenever React re-renders pins
    useEffect(() => {
      applyCam();
    });

    return (
      <div className="map" ref={mapRef}>
        <svg
          ref={svgRef}
          viewBox="0 0 780 1690"
          preserveAspectRatio="none"
          aria-label="Illustrated map from Manila to Cavite"
        >
          <rect
            x="-2000"
            y="-2000"
            width="5000"
            height="5000"
            style={{ fill: "var(--land)" }}
          />
          <path
            d="M-2000 -2000H330C320 80 345 150 330 230C318 300 300 360 300 420C298 460 250 480 180 500C110 520 50 520-2000 530Z"
            style={{ fill: "var(--water)" }}
          />
          <path
            d="M700 500C650 520 640 600 690 650C720 680 800 700 3000 700V470C800 470 730 485 700 500Z"
            style={{ fill: "var(--water)" }}
          />
          <path
            d="M330 250C400 262 450 290 520 285C590 280 640 330 700 500"
            fill="none"
            style={{ stroke: "var(--water)" }}
            strokeWidth="5"
            vectorEffect="non-scaling-stroke"
          />
          <g style={{ fill: "var(--park)" }}>
            <circle cx="480" cy="520" r="30" />
            <circle cx="190" cy="600" r="26" />
            <circle cx="330" cy="830" r="22" />
            <circle cx="470" cy="245" r="14" />
            <circle cx="560" cy="760" r="34" />
          </g>
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <g style={{ stroke: "var(--casing)" }} strokeWidth="8">
              <path
                vectorEffect="non-scaling-stroke"
                d="M335 120C420 140 520 200 600 260C620 330 560 400 420 420C390 424 360 420 320 410"
              />
              <path
                vectorEffect="non-scaling-stroke"
                d="M560 300C580 420 600 560 640 1400"
              />
              <path
                vectorEffect="non-scaling-stroke"
                d="M310 430C330 520 330 600 300 700C285 760 270 820 260 1400"
              />
              <path
                vectorEffect="non-scaling-stroke"
                d="M-200 640C250 650 420 640 900 660"
              />
              <path
                vectorEffect="non-scaling-stroke"
                d="M335 -200C335 0 330 200 305 420"
              />
            </g>
            <g style={{ stroke: "var(--road)" }} strokeWidth="5.5">
              <path
                vectorEffect="non-scaling-stroke"
                d="M335 120C420 140 520 200 600 260C620 330 560 400 420 420C390 424 360 420 320 410"
              />
              <path
                vectorEffect="non-scaling-stroke"
                d="M560 300C580 420 600 560 640 1400"
              />
              <path
                vectorEffect="non-scaling-stroke"
                d="M310 430C330 520 330 600 300 700C285 760 270 820 260 1400"
              />
              <path
                vectorEffect="non-scaling-stroke"
                d="M-200 640C250 650 420 640 900 660"
              />
              <path
                vectorEffect="non-scaling-stroke"
                d="M335 -200C335 0 330 200 305 420"
              />
            </g>
            <g style={{ stroke: "var(--road)" }} strokeWidth="3">
              <path
                vectorEffect="non-scaling-stroke"
                d="M170 680C220 668 280 666 320 672C335 710 345 750 350 790M215 775C245 740 285 700 320 672M60 700C150 690 160 684 170 680M215 775C260 790 310 795 350 790M350 790C380 800 420 820 470 840"
              />
              <path
                vectorEffect="non-scaling-stroke"
                d="M385 180C405 190 420 200 420 215C432 205 444 195 450 190M420 215C400 235 380 245 360 255M450 190C470 170 500 160 540 165"
              />
              <path
                vectorEffect="non-scaling-stroke"
                d="M600 370C610 358 616 348 620 340M560 380C575 376 590 372 600 370M620 340C660 330 700 330 760 340"
              />
            </g>
          </g>
          <polyline
            ref={trailRef}
            fill="none"
            strokeWidth="3"
            strokeDasharray="1 7"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            style={{ stroke: "var(--label2)" }}
            points={trailPoints}
          />
        </svg>

        <div className="ov" ref={ovRef}>
          {!focus || MEMBERS[focus].abroad ? (
            <>
              {AREAS.map(([name, x, y, water]) => (
                <span
                  key={name}
                  className={`alab${water ? " w" : ""}`}
                  data-x={x}
                  data-y={y}
                >
                  {name}
                </span>
              ))}
              {MEMBER_IDS.map((id) => {
                const c = latestCheckIn(state, id, v);
                if (!c || MEMBERS[id].abroad) return null;
                const isSos = Boolean(state.sos && state.sos.by === id);
                const x = isSos ? state.sos!.x : c.x;
                const y = isSos ? state.sos!.y : c.y;
                if (x == null || y == null) return null;
                return (
                  <button
                    key={id}
                    type="button"
                    className={`mk press${isSos ? " sos" : ""}`}
                    data-x={x}
                    data-y={y}
                    onClick={() => onFocus(id)}
                    aria-label={`${MEMBERS[id].name}, ${isSos ? "SOS" : `${c.place}, ${ago(c.t, state.now)}`}`}
                  >
                    <span className="pin">
                      <Avatar id={id} />
                    </span>
                    <span className="chip glass">
                      <Thumb checkin={c} />
                      {isSos ? (
                        <span style={{ color: "var(--red)" }}>SOS</span>
                      ) : (
                        ago(c.t, state.now)
                      )}
                    </span>
                  </button>
                );
              })}
            </>
          ) : (
            trailCheckins.map((c, i) => {
              const old = dayOf(c.t) < TODAY;
              return (
                <button
                  key={c.id}
                  type="button"
                  className={`spot press${old ? " old" : ""}`}
                  data-x={c.x ?? undefined}
                  data-y={c.y ?? undefined}
                  onClick={() => onOpenCheckIn(c.id)}
                  aria-label={`${KIND_LABEL[c.kind]} at ${c.place}, ${old ? "Yesterday" : fmt(c.t)}`}
                >
                  <Thumb
                    checkin={c}
                    style={{ rotate: `${i % 2 ? 3 : -3}deg` }}
                  />
                  <em className="glass">
                    {c.place} · {old ? "Yest." : fmt(c.t)}
                  </em>
                </button>
              );
            })
          )}

          {joyLatest && (!focus || focus === "joy") && (
            <button
              type="button"
              className="abroad glass press"
              onClick={() => onFocus("joy")}
              style={{ transform: "translate(14px, 108px)" }}
            >
              <Avatar id="joy" />
              <span>
                Tita Joy · Dubai
                <small>Checked in {ago(joyLatest.t, state.now)}</small>
              </span>
            </button>
          )}
        </div>
      </div>
    );
  }
);
