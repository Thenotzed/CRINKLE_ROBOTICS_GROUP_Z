"use client";

import dynamic from "next/dynamic";
import React from "react";
import type { FamilyMapProps, FlyTarget } from "./FamilyMapClient";

export type { FamilyMapProps, FlyTarget };

const DynamicFamilyMapClient = dynamic(() => import("./FamilyMapClient"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full flex-col items-center justify-center bg-[#e5ecf4] text-slate-600">
      <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#007AFF] border-t-transparent" />
      <p className="mt-3 text-xs font-medium text-slate-500">
        Loading Cavite &amp; Metro Manila map…
      </p>
    </div>
  ),
});

export function FamilyMap(props: FamilyMapProps) {
  return <DynamicFamilyMapClient {...props} />;
}
