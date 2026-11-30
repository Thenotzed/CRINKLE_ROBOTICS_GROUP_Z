import type { AppState, ChatMessage, Member, MemberId, SavedPlace } from "./types";

export const STORAGE_KEY = "anditopa-v2-leaflet";
export const ALL = "all" as const;

export const D = (day: number, h: number, m: number) =>
  (day - 1) * 1440 + h * 60 + m;

export const NOW0 = D(30, 13, 20); // Nov 30, 2026 1:20 PM
export const TODAY = 30;
export const dayOf = (t: number) => Math.floor(t / 1440) + 1;
/** Nov 1 2026 is a Sunday: 0 = Sun */
export const DOW = (day: number) => (day - 1) % 7;

export const MAP_DEFAULT_CENTER: [number, number] = [14.38, 120.95];
export const MAP_DEFAULT_ZOOM = 10;

export const SCENE_PHOTOS = {
  home: "https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=800&q=80",
  garden: "https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=800&q=80",
  market: "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=800&q=80",
  clinic: "https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&w=800&q=80",
  church: "https://images.unsplash.com/photo-1438232992991-995b7058bbb3?auto=format&fit=crop&w=800&q=80",
  dorm: "https://images.unsplash.com/photo-1434030216411-0b793f4b4173?auto=format&fit=crop&w=800&q=80",
  library: "https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=800&q=80",
  carinderia: "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=80",
  salcedo: "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=800&q=80",
  dubai: "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=800&q=80",
} as const;

export const MEMBERS: Record<MemberId, Member> = {
  cora: {
    id: "cora",
    name: "Lola Cora",
    init: "LC",
    role: "Lives alone · Trece Martires, Cavite",
    locationLabel: "Trece Martires, Cavite",
    avatarUrl:
      "https://images.unsplash.com/photo-1581579438747-1dc8d17bbce4?auto=format&fit=crop&w=256&h=256&q=80",
    accent: "#ea580c",
    g: "linear-gradient(160deg,#fb923c,#ea580c)",
    timeZone: "Asia/Manila",
  },
  bea: {
    id: "bea",
    name: "Bea",
    init: "B",
    role: "Student · Sampaloc, Manila",
    locationLabel: "Sampaloc, Manila",
    avatarUrl:
      "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=256&h=256&q=80",
    accent: "#2563eb",
    g: "linear-gradient(160deg,#60a5fa,#2563eb)",
    timeZone: "Asia/Manila",
  },
  joy: {
    id: "joy",
    name: "Tita Joy",
    init: "TJ",
    role: "Works in Makati · Salcedo Village",
    locationLabel: "Makati City",
    avatarUrl:
      "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=256&h=256&q=80",
    accent: "#0d9488",
    g: "linear-gradient(160deg,#2dd4bf,#0d9488)",
    timeZone: "Asia/Manila",
  },
  miguel: {
    id: "miguel",
    name: "Miguel",
    init: "M",
    role: "OFW · Dubai, UAE",
    locationLabel: "Dubai",
    avatarUrl:
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=256&h=256&q=80",
    accent: "#d97706",
    g: "linear-gradient(160deg,#fbbf24,#d97706)",
    timeZone: "Asia/Dubai",
    abroad: true,
  },
};

export const MEMBER_IDS: MemberId[] = ["cora", "bea", "joy", "miguel"];

export const SAVED_PLACES: Record<MemberId, SavedPlace[]> = {
  cora: [
    { name: "Home", lat: 14.2815, lng: 120.8672, photoUrl: SCENE_PHOTOS.home },
    {
      name: "Trece Martires Public Market",
      lat: 14.2839,
      lng: 120.8698,
      photoUrl: SCENE_PHOTOS.market,
    },
    {
      name: "Barangay Health Center",
      lat: 14.2798,
      lng: 120.8651,
      photoUrl: SCENE_PHOTOS.clinic,
    },
    {
      name: "St. Jude Parish",
      lat: 14.2826,
      lng: 120.8685,
      photoUrl: SCENE_PHOTOS.church,
    },
  ],
  bea: [
    { name: "Dorm", lat: 14.6042, lng: 120.9918, photoUrl: SCENE_PHOTOS.dorm },
    {
      name: "UST Library",
      lat: 14.6098,
      lng: 120.9896,
      photoUrl: SCENE_PHOTOS.library,
    },
    {
      name: "Dapitan Carinderia",
      lat: 14.6115,
      lng: 120.9882,
      photoUrl: SCENE_PHOTOS.carinderia,
    },
  ],
  joy: [
    {
      name: "Salcedo Village",
      lat: 14.5608,
      lng: 121.0247,
      photoUrl: SCENE_PHOTOS.salcedo,
    },
  ],
  miguel: [
    { name: "Dubai", lat: null, lng: null, photoUrl: SCENE_PHOTOS.dubai },
  ],
};

export function findSavedPlace(
  memberId: MemberId,
  placeName: string
): SavedPlace | undefined {
  return SAVED_PLACES[memberId].find((p) => p.name === placeName);
}

export const SEED_MESSAGES: ChatMessage[] = [
  {
    id: "m1",
    from: "cora",
    to: "family",
    t: D(30, 7, 45),
    kind: "text",
    text: "Good morning mga anak! Nagdilig na ako ng halaman sa labas. Kumain na ba kayo?",
  },
  {
    id: "m2",
    from: "joy",
    to: "family",
    t: D(30, 8, 10),
    kind: "sticker",
    stickerId: "ingat",
  },
  {
    id: "m3",
    from: "miguel",
    to: "family",
    t: D(30, 9, 25),
    kind: "text",
    text: "Good morning po! Kakatapos lang ng shift dito sa Dubai. Miss ko na luto ni Lola!",
  },
  {
    id: "m4",
    from: "bea",
    to: "family",
    t: D(30, 11, 5),
    kind: "text",
    text: "Nasa library po ako ngayon, thesis grind 😅",
  },
  {
    id: "m5",
    from: "miguel",
    to: "cora",
    t: D(30, 10, 15),
    kind: "text",
    text: "La, nainom nyo na po ba maintenance medicine nyo today?",
  },
  {
    id: "m6",
    from: "cora",
    to: "miguel",
    t: D(30, 10, 32),
    kind: "text",
    text: "Oo apo, katatapos lang ng almusal. Ingat ka dyan sa Dubai ha!",
  },
  {
    id: "m7",
    from: "joy",
    to: "bea",
    t: D(30, 12, 10),
    kind: "text",
    text: "Bea wag kalimutan mag-lunch ha. Padalhan kita food later if busy ka!",
  },
];

export function emptyState(viewer: MemberId = "joy"): AppState {
  return {
    viewer,
    now: NOW0,
    checkins: [],
    messages: SEED_MESSAGES,
    contact: { cora: 0, bea: 0, joy: 0, miguel: 0 },
    acted: {},
    dayAI: {},
    sos: null,
  };
}
