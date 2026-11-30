export type MemberId = "cora" | "bea" | "miguel" | "joy";

export type Member = {
  id: MemberId;
  name: string;
  init: string;
  role: string;
  g: string;
  abroad?: boolean;
};

export type Mood = "content" | "neutral" | "lonely" | "stressed" | "unwell";

export type CheckInKind = "video" | "photo" | "voice" | "text";

export type ReactionKind = "heart" | "miss" | "ingat" | "proud";

export type Reaction = {
  by: MemberId;
  k: ReactionKind;
};

export type CheckIn = {
  id: string;
  by: MemberId;
  place: string;
  x: number | null;
  y: number | null;
  t: number; // minutes since Nov 1 2026 00:00
  kind: CheckInKind;
  dur?: number; // seconds
  scene?: string;
  thumb?: string | null;
  selfie?: string | null;
  audience: "all" | MemberId[];
  gist: string;
  mood: Mood;
  why: string;
  engine?: string;
  reactions: Reaction[];
};

export type SOS = {
  by: MemberId;
  t: number;
  place: string;
  x: number | null;
  y: number | null;
} | null;

export type AppState = {
  viewer: MemberId;
  now: number;
  checkins: CheckIn[];
  contact: Record<MemberId, number>;
  acted: Record<string, boolean>;
  dayAI: Record<string, string>;
  sos: SOS;
};

export type WellbeingAlert = {
  id: MemberId;
  type: "lonely" | "stressed" | "unwell";
  why: string[];
};

export type LocalMediaEntry = {
  url: string;
  type: string;
};

export type Detent = "peek" | "half" | "full";
