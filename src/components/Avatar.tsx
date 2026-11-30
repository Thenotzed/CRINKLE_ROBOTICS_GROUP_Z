"use client";

import React, { useState } from "react";
import { MEMBERS } from "@/lib/seed";
import type { MemberId } from "@/lib/types";

type AvatarProps = {
  id: MemberId;
  size?: number;
  ringColor?: string;
  className?: string;
};

export function Avatar({
  id,
  size = 40,
  ringColor,
  className = "",
}: AvatarProps) {
  const m = MEMBERS[id];
  const [imgError, setImgError] = useState(false);

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold transition-shadow duration-300 text-white select-none ${className}`}
      style={{
        width: size,
        height: size,
        background: m.g,
        boxShadow: ringColor
          ? `0 0 0 2px #ffffff, 0 0 0 4px ${ringColor}`
          : undefined,
        fontSize: Math.max(11, Math.round(size * 0.36)),
      }}
      aria-hidden="true"
    >
      {!imgError && m.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={m.avatarUrl}
          alt={m.name}
          className="h-full w-full object-cover"
          loading="lazy"
          onError={() => setImgError(true)}
        />
      ) : (
        <span>{m.init}</span>
      )}
    </span>
  );
}
