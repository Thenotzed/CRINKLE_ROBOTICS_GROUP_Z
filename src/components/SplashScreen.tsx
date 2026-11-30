"use client";

import React, { useEffect, useState } from "react";
import { MapPin } from "lucide-react";

type SplashScreenProps = {
  ready: boolean;
};

export function SplashScreen({ ready }: SplashScreenProps) {
  const [minElapsed, setMinElapsed] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setMinElapsed(true), 650);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!ready || !minElapsed || exiting) return;
    const startExit = window.setTimeout(() => setExiting(true), 0);
    const finishExit = window.setTimeout(() => setGone(true), 360);
    return () => {
      window.clearTimeout(startExit);
      window.clearTimeout(finishExit);
    };
  }, [ready, minElapsed, exiting]);

  if (gone) return null;

  return (
    <div
      className={`splash-screen absolute inset-0 z-[1200] flex flex-col items-center justify-center bg-canvas px-8 select-none ${
        exiting ? "is-exiting pointer-events-none" : ""
      }`}
      aria-label="Loading Andito Pa"
      role="status"
    >
      <div className="flex flex-col items-center text-center">
        {/* Brand mark: a "still here" pin with a soft heartbeat ring */}
        <div className="relative mb-5 flex h-[72px] w-[72px] items-center justify-center">
          <span
            aria-hidden="true"
            className="splash-ring absolute inset-0 rounded-[24px] bg-primary/40"
          />
          <span className="splash-icon bg-brand-gradient relative flex h-[72px] w-[72px] items-center justify-center rounded-[24px] shadow-[0_14px_32px_-10px_rgba(98,191,245,0.75)]">
            <MapPin className="h-8 w-8" strokeWidth={2.25} />
            <span className="absolute top-3 right-3 h-2.5 w-2.5 rounded-full bg-highlight ring-2 ring-white" />
          </span>
        </div>
        <h1 className="splash-title text-[34px] leading-[1.06] font-bold tracking-[-0.035em] text-slate-900">
          Andito Pa
        </h1>
        <p className="splash-tagline mt-2 text-[15px] leading-[1.4] font-normal tracking-[-0.005em] text-slate-500">
          Moments, not tracking.
        </p>
      </div>
    </div>
  );
}
