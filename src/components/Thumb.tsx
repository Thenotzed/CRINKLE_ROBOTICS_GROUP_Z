"use client";

import React from "react";
import { Mic, Play } from "lucide-react";
import { MEMBERS } from "@/lib/seed";
import type { CheckIn } from "@/lib/types";
import { getCheckInImage, isRenderableImg } from "@/lib/wellbeingEngine";

type ThumbProps = {
  checkin: CheckIn;
  inset?: boolean;
  className?: string;
};

export function Thumb({
  checkin,
  inset = false,
  className = "",
}: ThumbProps) {
  const m = MEMBERS[checkin.by];
  const imgUrl = getCheckInImage(checkin);

  return (
    <span
      className={`relative block h-full w-full overflow-hidden bg-slate-200 ${className}`}
    >
      {imgUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imgUrl}
          alt={`${m.name} at ${checkin.place}`}
          className="h-full w-full object-cover"
          loading="lazy"
        />
      ) : (
        <span
          className="flex h-full w-full items-center justify-center text-xs font-semibold text-white"
          style={{ background: m.g }}
        >
          {checkin.place}
        </span>
      )}

      {inset && isRenderableImg(checkin.selfie) && (
        <span className="absolute top-2.5 left-2.5 h-16 w-12 overflow-hidden rounded-xl border-2 border-white shadow-lg">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={checkin.selfie}
            alt={`${m.name} selfie`}
            className="h-full w-full object-cover"
          />
        </span>
      )}

      {checkin.kind === "video" && (
        <span className="absolute right-1.5 bottom-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-slate-950/70 text-white backdrop-blur-sm">
          <Play className="h-2.5 w-2.5 fill-current" />
        </span>
      )}

      {checkin.kind === "voice" && (
        <span className="absolute right-1.5 bottom-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-slate-950/70 text-white backdrop-blur-sm">
          <Mic className="h-2.5 w-2.5" />
        </span>
      )}
    </span>
  );
}
