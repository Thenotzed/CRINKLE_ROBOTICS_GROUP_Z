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

export const REACTIONS: ReadonlyArray<
  readonly [ReactionKind, string, boolean?]
> = [
  ["heart", "", true],
  ["miss", "Miss you"],
  ["ingat", "Ingat!"],
  ["proud", "Proud"],
];

export const MOOD_WEIGHT: Partial<Record<Mood, number>> = {
  lonely: 2,
  stressed: 2,
  unwell: 2,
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
  const d = now - t;
  return d < 1
    ? "Now"
    : d < 60
      ? `${d}m ago`
      : d < 1440
        ? `${Math.round(d / 60)}h ago`
        : dayOf(t) === TODAY - 1
          ? "Yesterday"
          : `${Math.round(d / 1440)}d ago`;
}

export function dur(s?: number): string {
  if (!s) return "";
  return `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
}

export function firstName(id: MemberId): string {
  return MEMBERS[id].name.split(" ").pop() || MEMBERS[id].name;
}

export function safeImg(u?: string | null): u is string {
  return (
    typeof u === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(u)
  );
}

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

export function alertsFor(
  state: AppState,
  viewer: MemberId
): WellbeingAlert[] {
  const out: WellbeingAlert[] = [];
  for (const id of MEMBER_IDS) {
    if (id === viewer || state.acted[`${viewer}:${id}`]) continue;
    const cs = visibleFor(state, viewer).filter(
      (c) => c.by === id && state.now - c.t <= 1440
    );
    let score = 0;
    const why: string[] = [];
    let type: "lonely" | "stressed" | "unwell" = "lonely";

    const bad = cs.find((c) => MOOD_WEIGHT[c.mood]);
    if (bad && (bad.mood === "lonely" || bad.mood === "stressed" || bad.mood === "unwell")) {
      score += MOOD_WEIGHT[bad.mood] || 0;
      type = bad.mood;
      why.push(`${bad.why} (${when(bad.t).toLowerCase()})`);
    }
    if ((state.contact[id] || 0) >= 3) {
      score += 1;
      why.push(`no calls from the family in ${state.contact[id]} days`);
    }
    const da = daysActive(state, id, viewer);
    if (id !== "joy" && da <= 4) {
      score += 1;
      why.push(`checked in only ${da} of the last 7 days`);
    }
    if (score >= 2) {
      out.push({ id, type, why });
    }
  }
  return out;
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
        return { mood: k, why: `Mentioned “${w}”` };
      }
    }
  }
  return {
    mood: text.trim() ? "content" : "neutral",
    why: text.trim() ? "Nothing worrying in the caption" : "No caption",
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
          ? "They seemed a little stressed lately—a quick encouraging message could really help."
          : "They mentioned not feeling well—check in with a quick call when you have a moment.";
    return `${memberName} checked in from ${placeText} (${daysCount}/7 days this week). ${nudge}`;
  }
  return `${memberName} shared check-ins from ${placeText} and has been active ${daysCount} of the last 7 days. Everything looks steady and upbeat.`;
}
