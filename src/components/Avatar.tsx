import React from "react";
import { MEMBERS } from "@/lib/seed";
import type { MemberId } from "@/lib/types";

export function Avatar({ id, size }: { id: MemberId; size?: number }) {
  const m = MEMBERS[id];
  const style = {
    "--g": m.g,
    ...(size ? { "--s": `${size}px` } : {}),
  } as React.CSSProperties;

  return (
    <span className="av" style={style} aria-hidden="true">
      {m.init}
    </span>
  );
}
