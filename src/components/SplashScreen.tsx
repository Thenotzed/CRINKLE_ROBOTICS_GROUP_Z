"use client";

import React, { useEffect, useState } from "react";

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
      className={`splash-screen absolute inset-0 z-[1200] flex flex-col items-center justify-center bg-[#f5f5f7] px-8 select-none ${
        exiting ? "is-exiting pointer-events-none" : ""
      }`}
      aria-label="Loading Andito Pa"
      role="status"
    >
      <div className="flex flex-col items-center text-center">
        {/* Logo slot — drop final brand mark here when ready */}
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
