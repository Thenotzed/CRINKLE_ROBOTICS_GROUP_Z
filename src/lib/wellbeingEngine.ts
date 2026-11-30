import { ALL, dayOf, MEMBERS, MEMBER_IDS, TODAY } from "./seed";
import type {
  AppState,
  CheckIn,
  CheckInKind,
  MemberId,
  Mood,
  ReactionKind,
  WellbeingAlert,
} from "./types";

export const DAYN = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export const KIND_LABEL: Record<CheckInKind, string> = {
  video: "Video",
  photo: "Photo",
  voice: "Voice note",
  text: "Note",
};

export const REACTIONS: ReadonlyArray<{
  kind: ReactionKind;
  label: string;
}> = [
  { kind: "heart", label: "Heart" },
  { kind: "miss", label: "Miss you" },
  { kind: "ingat", label: "Ingat!" },
  { kind: "proud", label: "Proud" },
];

export const MOOD_WEIGHT: Partial<Record<Mood, number>> = {
  lonely: 2,
  stressed: 2,
  unwell: 2,
};

export const MOOD_META: Record<
  Mood,
  { label: string; badgeClass: string; ringColor: string }
> = {
  content: {
    label: "Doing well",
    badgeClass: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
    ringColor: "#10b981",
  },
  neutral: {
    label: "Steady",
    badgeClass: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
    ringColor: "#007AFF",
  },
  lonely: {
    label: "Feeling lonely",
    badgeClass: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
    ringColor: "#f59e0b",
  },
  stressed: {
    label: "Stressed",
    badgeClass: "bg-orange-500/15 text-orange-800 dark:text-orange-300",
    ringColor: "#f97316",
  },
  unwell: {
    label: "Unwell",
    badgeClass: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
    ringColor: "#ef4444",
  },
};

export const ALERT_TITLE: Record<"lonely" | "stressed" | "unwell", string> = {
  lonely: "may be feeling lonely",
  stressed: "seems stressed",
  unwell: "isn't feeling well",
};

export function fmt(m: number): string {
  const mins = ((Math.round(m) % 1440) + 1440) % 1440;
  let h = Math.floor(mins / 60);
  const mm = mins % 60;
  const ap = h < 12 ? "AM" : "PM";
  h = h % 12 || 12;
  return `${h}:${String(mm).padStart(2, "0")}\u00A0${ap}`;
}

export function when(t: number): string {
  const d = dayOf(t);
  return d === TODAY
    ? fmt(t)
    : d === TODAY - 1
      ? `Yesterday, ${fmt(t)}`
      : `Nov ${d}, ${fmt(t)}`;
}

export function ago(t: number, now: number): string {
  const d = Math.max(0, now - t);
  if (d < 1) return "Just now";
  if (d < 60) return `${Math.round(d)}m ago`;
  if (d < 1440) return `${Math.round(d / 60)}h ago`;
  if (dayOf(t) === TODAY - 1) return "Yesterday";
  return `${Math.round(d / 1440)}d ago`;
}

export function dur(s?: number): string {
  if (!s) return "";
  return `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
}

export function firstName(id: MemberId): string {
  return MEMBERS[id].name.split(" ").pop() || MEMBERS[id].name;
}

export function getMemberLocalTime(
  timeZone: string,
  now: Date = new Date()
): {
  timeLabel: string;
  isGoodTimeToCall: boolean;
  statusLabel: string;
} {
  try {
    const timeLabel = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(now);

    const hourStr = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour: "numeric",
      hour12: false,
    }).format(now);
    const hour = Number(hourStr) % 24;
    const isGoodTimeToCall = hour >= 7 && hour < 22;

    return {
      timeLabel,
      isGoodTimeToCall,
      statusLabel: isGoodTimeToCall ? "Good time to call" : "Late night there",
    };
  } catch {
    return {
      timeLabel: "",
      isGoodTimeToCall: true,
      statusLabel: "Good time to call",
    };
  }
}

export function isRenderableImg(u?: string | null): u is string {
  if (typeof u !== "string" || !u) return false;
  return (
    /^data:image\/(jpeg|jpg|png|webp);base64,/.test(u) ||
    /^https:\/\/images\.(unsplash|pexels)\.com\//.test(u) ||
    u.startsWith("blob:")
  );
}

export function getCheckInImage(c: CheckIn): string | null {
  if (isRenderableImg(c.thumb)) return c.thumb;
  if (isRenderableImg(c.photoUrl)) return c.photoUrl;
  return null;
}

/**
 * STRICT PER-CHECK-IN AUDIENCE FILTERING.
 * Every map pin, trail, calendar tile, day summary, and wellbeing alert
 * MUST derive exclusively from check-ins passing this gate.
 */
export function isVisible(c: CheckIn, viewer: MemberId): boolean {
  return (
    c.by === viewer ||
    c.audience === ALL ||
    (Array.isArray(c.audience) && c.audience.includes(viewer))
  );
}

export function visibleFor(state: AppState, viewer: MemberId): CheckIn[] {
  return state.checkins
    .filter((c) => isVisible(c, viewer))
    .sort((a, b) => b.t - a.t);
}

export function latestCheckIn(
  state: AppState,
  memberId: MemberId,
  viewer: MemberId
): CheckIn | undefined {
  return visibleFor(state, viewer).find((c) => c.by === memberId);
}

export function trailCheckIns48h(
  state: AppState,
  memberId: MemberId,
  viewer: MemberId
): CheckIn[] {
  return visibleFor(state, viewer)
    .filter(
      (c) =>
        c.by === memberId &&
        c.lat != null &&
        c.lng != null &&
        state.now - c.t <= 1440 * 2
    )
    .sort((a, b) => a.t - b.t); // chronological order for Leaflet Polyline
}

export function audLabel(c: CheckIn, viewer: MemberId): string {
  if (c.audience === ALL) return "Everyone";
  const a = c.audience;
  if (c.by === viewer) {
    return "Only " + a.map((i) => MEMBERS[i].name).join(", ");
  }
  return a.length === 1 && a[0] === viewer
    ? "Only you"
    : `You + ${a.length - 1}`;
}

export function daysActive(
  state: AppState,
  memberId: MemberId,
  viewer: MemberId,
  n = 7
): number {
  const set = new Set(
    visibleFor(state, viewer)
      .filter((c) => c.by === memberId && dayOf(c.t) > TODAY - n)
      .map((c) => dayOf(c.t))
  );
  return set.size;
}

export function weeklyStreak(
  state: AppState,
  viewer: MemberId,
  who: MemberId | null
): number {
  const vis = visibleFor(state, viewer).filter((c) => !who || c.by === who);
  const days = new Set(vis.map((c) => dayOf(c.t)));
  let streak = 0;
  for (let d = TODAY; d >= 1; d--) {
    if (days.has(d)) streak++;
    else break;
  }
  return streak;
}

/**
 * Deterministic Wellbeing Engine:
 * - +2 for lonely / stressed / unwell mood in the last 24h (visible check-ins only)
 * - +1 for >= 3 days without family call/contact
 * - +1 for <= 4 check-in days in the last 7 days (excluding abroad members)
 * Triggers actionable alert when score >= 2.
 */
export function alertsFor(
  state: AppState,
  viewer: MemberId
): WellbeingAlert[] {
  const out: WellbeingAlert[] = [];

  for (const id of MEMBER_IDS) {
    if (id === viewer || state.acted[`${viewer}:${id}`]) continue;

    const recentVisible = visibleFor(state, viewer).filter(
      (c) => c.by === id && state.now - c.t <= 1440
    );

    let score = 0;
    const why: string[] = [];
    let type: "lonely" | "stressed" | "unwell" = "lonely";

    const flagged = recentVisible.find((c) => MOOD_WEIGHT[c.mood]);
    if (
      flagged &&
      (flagged.mood === "lonely" ||
        flagged.mood === "stressed" ||
        flagged.mood === "unwell")
    ) {
      score += MOOD_WEIGHT[flagged.mood] || 2;
      type = flagged.mood;
      why.push(`${flagged.why} (${when(flagged.t).toLowerCase()})`);
    }

    const daysSinceContact = state.contact[id] || 0;
    if (daysSinceContact >= 3) {
      score += 1;
      why.push(`No family call or contact in ${daysSinceContact} days`);
    }

    const activeDays = daysActive(state, id, viewer, 7);
    if (!MEMBERS[id].abroad && activeDays <= 4) {
      score += 1;
      why.push(`Checked in only ${activeDays} of the last 7 days`);
    }

    if (score >= 2) {
      out.push({ id, type, score, why });
    }
  }

  return out.sort((a, b) => b.score - a.score);
}

export function dayGist(state: AppState, memberId: MemberId): string {
  const cs = visibleFor(state, state.viewer)
    .filter((c) => c.by === memberId && dayOf(c.t) === TODAY)
    .sort((a, b) => a.t - b.t);
  return cs.length
    ? cs.map((c) => `${fmt(c.t)}: ${c.gist}`).join(" ")
    : "No check-ins shared with you today.";
}

const LEX: Record<"lonely" | "stressed" | "unwell", string[]> = {
  lonely: [
    "mag-isa",
    "nag-iisa",
    "malungkot",
    "nalulungkot",
    "lungkot",
    "namimiss",
    "miss ko",
    "miss na",
    "lonely",
    "alone",
    "walang kausap",
    "bored",
    "tahimik",
  ],
  stressed: [
    "stress",
    "stressed",
    "kinakabahan",
    "kabado",
    "thesis",
    "deadline",
    "pagod",
    "puyat",
    "overwhelmed",
    "anxious",
    "worried",
    "takot",
  ],
  unwell: [
    "sakit",
    "masakit",
    "lagnat",
    "nahihilo",
    "hilo",
    "sick",
    "ubo",
    "sipon",
    "masama ang pakiramdam",
    "masama pakiramdam",
    "fever",
    "headache",
  ],
};

export function localMood(text: string): { mood: Mood; why: string } {
  const t = ` ${text.toLowerCase()} `;
  for (const k of ["unwell", "lonely", "stressed"] as const) {
    for (const w of LEX[k]) {
      const i = t.indexOf(w);
      if (
        i >= 0 &&
        !/(hindi|di|not|no)\s+$/.test(t.slice(Math.max(0, i - 7), i))
      ) {
        return { mood: k, why: `Mentioned “${w}” in check-in` };
      }
    }
  }
  return {
    mood: text.trim() ? "content" : "neutral",
    why: text.trim() ? "Warm everyday check-in" : "Quick visual check-in",
  };
}

export function buildFallbackDaySummary(
  memberName: string,
  daysCount: number,
  checkins: Array<{ place: string; mood: Mood; gist: string }>
): string {
  if (!checkins.length) {
    return `${memberName} hasn't shared any check-ins in the last 48 hours (${daysCount} of the last 7 days active). A quick call or voice note would be a warm way to say hi.`;
  }
  const places = [...new Set(checkins.map((c) => c.place))];
  const placeText =
    places.length === 1
      ? places[0]
      : `${places.slice(0, -1).join(", ")} and ${places[places.length - 1]}`;
  const flagged = checkins.find(
    (c) => c.mood === "lonely" || c.mood === "stressed" || c.mood === "unwell"
  );
  if (flagged) {
    const nudge =
      flagged.mood === "lonely"
        ? "They sounded a bit lonely—try giving them a short call or sending a voice note today."
        : flagged.mood === "stressed"
          ? "They seemed stressed lately—a quick encouraging message could really help."
          : "They mentioned not feeling well—check in with a quick call when you have a moment.";
    return `${memberName} checked in from ${placeText} (${daysCount}/7 days this week). ${nudge}`;
  }
  return `${memberName} shared check-ins from ${placeText} and has been active ${daysCount} of the last 7 days. Everything looks steady and upbeat.`;
}
