import React from "react";
import { MEMBERS } from "@/lib/seed";
import { safeImg } from "@/lib/wellbeing";
import type { CheckIn } from "@/lib/types";
import { IconMic, IconPlay } from "./Icons";

export function Thumb({
  checkin,
  inset = false,
  style,
}: {
  checkin: CheckIn;
  inset?: boolean;
  style?: React.CSSProperties;
}) {
  const m = MEMBERS[checkin.by];
  return (
    <span className="th" style={style}>
      {safeImg(checkin.thumb) ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={checkin.thumb} alt="" />
      ) : (
        <svg
          viewBox="0 0 120 90"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <use href={`#sc-${checkin.scene || "homenight"}`} />
        </svg>
      )}
      {inset && (
        <span
          className="inset"
          style={{ "--g": m.g } as React.CSSProperties}
        >
          {safeImg(checkin.selfie) ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={checkin.selfie} alt="" />
          ) : (
            m.init
          )}
        </span>
      )}
      {checkin.kind === "video" && (
        <i className="kb">
          <IconPlay />
        </i>
      )}
      {checkin.kind === "voice" && (
        <i className="kb">
          <IconMic />
        </i>
      )}
    </span>
  );
}
