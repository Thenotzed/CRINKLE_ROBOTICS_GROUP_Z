export type MemberId = "cora" | "bea" | "joy" | "miguel";

export type Member = {
  id: MemberId;
  name: string;
  init: string;
  role: string;
  locationLabel: string;
  avatarUrl: string;
  accent: string;
  g: string;
  timeZone: string;
  abroad?: boolean;
};

export type Mood = "content" | "neutral" | "lonely" | "stressed" | "unwell";

export type CheckInKind = "video" | "photo" | "voice" | "text";

export type ReactionKind = "heart" | "miss" | "ingat" | "proud";

export type Reaction = {
  by: MemberId;
  k: ReactionKind;
};

export type SavedPlace = {
  name: string;
  lat: number | null;
  lng: number | null;
  photoUrl: string;
};

export type CheckIn = {
  id: string;
  by: MemberId;
  place: string;
  lat: number | null;
  lng: number | null;
  isLiveGps?: boolean;
  t: number; // minutes since Nov 1 2026 00:00
  kind: CheckInKind;
  dur?: number; // seconds
  photoUrl?: string | null;
  thumb?: string | null;
  selfie?: string | null;
  frames?: string[];
  caption?: string;
  audience: "all" | MemberId[];
  gist: string;
  mood: Mood;
  why: string;
  transcript?: string;
  careCue?: string;
  engine?: string;
  reactions: Reaction[];
};

export type SOS = {
  by: MemberId;
  t: number;
  place: string;
  lat: number | null;
  lng: number | null;
  isLiveGps?: boolean;
} | null;

export type ChatThreadId = "family" | MemberId;

export type ChatMessageKind = "text" | "voice" | "sticker" | "gif";

export type ChatMessage = {
  id: string;
  from: MemberId;
  to: ChatThreadId;
  t: number;
  kind: ChatMessageKind;
  text?: string;
  audioUrl?: string;
  dur?: number;
  stickerId?: string;
  gifUrl?: string;
  gifLabel?: string;
};

export type AppState = {
  viewer: MemberId;
  now: number;
  checkins: CheckIn[];
  messages: ChatMessage[];
  contact: Record<MemberId, number>;
  acted: Record<string, boolean>;
  dayAI: Record<string, string>;
  sos: SOS;
};

export type WellbeingAlert = {
  id: MemberId;
  type: "lonely" | "stressed" | "unwell";
  score: number;
  why: string[];
};

export type LocalMediaEntry = {
  url: string;
  type: string;
};

export type Detent = "peek" | "half" | "full";
