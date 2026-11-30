import type { AppState, CheckIn, Member, MemberId, SavedPlace } from "./types";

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

function generateHistory(): CheckIn[] {
  const out: CheckIn[] = [];
  let n = 0;

  const add = (
    by: MemberId,
    placeName: string,
    day: number,
    h: number,
    m: number,
    o: Partial<CheckIn> & Pick<CheckIn, "kind" | "mood" | "why" | "gist">
  ) => {
    const p = findSavedPlace(by, placeName) || SAVED_PLACES[by][0];
    out.push({
      id: "h" + n++,
      by,
      place: placeName,
      lat: p.lat,
      lng: p.lng,
      t: D(day, h, m),
      photoUrl: o.photoUrl || p.photoUrl,
      audience: ALL,
      reactions: [],
      ...o,
    });
  };

  for (let d = 1; d <= 28; d++) {
    const w = DOW(d);

    // Lola Cora: active most of the month, then quiet week (misses days 24, 25, 27, 28 -> 3/7 active in last week)
    if (![12, 24, 25, 27, 28].includes(d)) {
      if (d === 26) {
        add("cora", "Home", d, 20, 40, {
          kind: "voice",
          dur: 16,
          photoUrl: SCENE_PHOTOS.home,
          mood: "lonely",
          why: "Said the house feels very quiet",
          gist: "Shared that the house has been unusually quiet this week and she wasn't sure what to cook for one.",
        });
      } else if (w === 0) {
        add("cora", "St. Jude Parish", d, 9, 15, {
          kind: "photo",
          photoUrl: SCENE_PHOTOS.church,
          mood: "content",
          why: "Sunday mass with friends",
          gist: "Attended Sunday mass at St. Jude Parish and stayed for merienda with parish friends.",
        });
      } else if (w === 1 || w === 3 || w === 5) {
        add("cora", "Trece Martires Public Market", d, 7, 25 + (d % 25), {
          kind: "video",
          dur: 26 + (d % 18),
          photoUrl: SCENE_PHOTOS.market,
          mood: "content",
          why: "Usual morning market run",
          gist: "Picked up fresh vegetables and bangus at Trece Martires Public Market and caught up with her suki.",
        });
      } else if (w === 2 && d % 2 === 0) {
        add("cora", "Barangay Health Center", d, 10, 5, {
          kind: "photo",
          photoUrl: SCENE_PHOTOS.clinic,
          mood: "neutral",
          why: "Routine BP check-up",
          gist: "Had her blood pressure checked at the Barangay Health Center. Reading came back normal.",
        });
      } else {
        add("cora", "Home", d, 8, 10, {
          kind: "photo",
          photoUrl: SCENE_PHOTOS.garden,
          mood: "content",
          why: "Peaceful morning routine",
          gist: "Watered her bougainvillea and swept the front porch before having coffee.",
        });
      }
    }

    // Bea: regular check-ins around Sampaloc / UST
    if (![6, 13, 20].includes(d)) {
      if (d === 25 || d === 27) {
        add("bea", "Dorm", d, 23, 5, {
          kind: "photo",
          photoUrl: SCENE_PHOTOS.dorm,
          audience: d === 27 ? ["joy"] : ALL,
          mood: "stressed",
          why: "Late-night thesis revisions",
          gist: "Stayed up late at her Sampaloc dorm polishing her thesis draft.",
        });
      } else if (w >= 1 && w <= 5) {
        add("bea", "Dapitan Carinderia", d, 12, 15, {
          kind: "photo",
          photoUrl: SCENE_PHOTOS.carinderia,
          mood: "content",
          why: "Lunch with blockmates",
          gist: "Grabbed sinigang and rice with blockmates at Dapitan Carinderia between classes.",
        });
      } else {
        add("bea", "UST Library", d, 15, 0, {
          kind: "photo",
          photoUrl: SCENE_PHOTOS.library,
          mood: "neutral",
          why: "Weekend library review",
          gist: "Spent the afternoon reviewing notes at the UST Library.",
        });
      }
    }

    // Tita Joy: Makati weekdays + weekend coffee
    if (w >= 1 && w <= 5) {
      add("joy", "Salcedo Village", d, 8, 45, {
        kind: "photo",
        photoUrl: SCENE_PHOTOS.salcedo,
        mood: "content",
        why: "Morning coffee in Makati",
        gist: "Checked in from Salcedo Village before heading into morning meetings.",
      });
    } else if (w === 6) {
      add("joy", "Salcedo Village", d, 9, 30, {
        kind: "photo",
        photoUrl: SCENE_PHOTOS.market,
        mood: "content",
        why: "Salcedo Saturday Market",
        gist: "Walked around the Salcedo weekend market and picked up pastries.",
      });
    }

    // Miguel: OFW in Dubai checking in every few days
    if (d % 3 === 1) {
      add("miguel", "Dubai", d, 21, 0, {
        kind: "voice",
        dur: 22,
        photoUrl: SCENE_PHOTOS.dubai,
        mood: "neutral",
        why: "Checking in after Dubai shift",
        gist: "Sent a voice note from Dubai after his evening shift to check how everyone back home is doing.",
      });
    }
  }

  return out;
}

const SEED_RECENT: CheckIn[] = [
  {
    id: "c3",
    by: "cora",
    place: "St. Jude Parish",
    lat: 14.2826,
    lng: 120.8685,
    t: D(29, 17, 10),
    kind: "photo",
    photoUrl: SCENE_PHOTOS.church,
    caption: "Nagsindi ng kandila para sa inyong lahat.",
    audience: ALL,
    mood: "neutral",
    why: "Afternoon parish visit",
    gist: "Attended afternoon mass at St. Jude Parish and lit a candle for the family.",
    engine: "Gemini 4 Hydrogen",
    reactions: [{ by: "joy", k: "heart" }],
  },
  {
    id: "c4",
    by: "cora",
    place: "Home",
    lat: 14.2815,
    lng: 120.8672,
    t: D(29, 21, 15),
    kind: "voice",
    dur: 18,
    photoUrl: SCENE_PHOTOS.home,
    caption: "Tahimik dito sa bahay, mag-isa lang ako buong araw. Miss ko na kayo.",
    audience: ["joy", "miguel"],
    mood: "lonely",
    why: "Said she was alone all day and misses family",
    gist: "Shared that the house feels very quiet and she has been alone most of the day. Asked when everyone can visit.",
    engine: "Gemini 4 Hydrogen",
    reactions: [],
  },
  {
    id: "c1",
    by: "cora",
    place: "Trece Martires Public Market",
    lat: 14.2839,
    lng: 120.8698,
    t: D(30, 7, 40),
    kind: "video",
    dur: 38,
    photoUrl: SCENE_PHOTOS.market,
    caption: "Namalengke ng gulay at isda habang presko pa!",
    audience: ALL,
    mood: "content",
    why: "Lively morning market run",
    gist: "Bought fresh vegetables and fish at Trece Martires Public Market and chatted with the vendors before walking home.",
    engine: "Gemini 4 Hydrogen",
    reactions: [{ by: "miguel", k: "ingat" }],
  },
  {
    id: "c2",
    by: "cora",
    place: "Barangay Health Center",
    lat: 14.2798,
    lng: 120.8651,
    t: D(30, 10, 20), // 3h ago from 13:20
    kind: "photo",
    photoUrl: SCENE_PHOTOS.clinic,
    caption: "Nagpa-BP check dito sa barangay, normal naman daw.",
    audience: ALL,
    mood: "content",
    why: "Normal blood pressure reading",
    gist: "Had her routine blood pressure check at the Barangay Health Center. Reading was normal and she feels fine.",
    engine: "Gemini 4 Hydrogen",
    reactions: [{ by: "joy", k: "heart" }],
  },
  {
    id: "b3",
    by: "bea",
    place: "UST Library",
    lat: 14.6098,
    lng: 120.9896,
    t: D(29, 15, 30),
    kind: "photo",
    photoUrl: SCENE_PHOTOS.library,
    caption: "Camped out at the library finishing chapter 3 references.",
    audience: ALL,
    mood: "neutral",
    why: "Focused afternoon study",
    gist: "Spent the afternoon studying and organizing thesis references at the UST Library.",
    engine: "Gemini 4 Hydrogen",
    reactions: [],
  },
  {
    id: "b2",
    by: "bea",
    place: "Dorm",
    lat: 14.6042,
    lng: 120.9918,
    t: D(29, 23, 10),
    kind: "video",
    dur: 31,
    photoUrl: SCENE_PHOTOS.dorm,
    caption:
      "Tita Joy, puyat at super stressed na ako sa thesis deadline bukas. Huwag na muna sabihin kay Lola.",
    audience: ["joy"],
    mood: "stressed",
    why: "Thesis deadline pressure and little sleep",
    gist: "Up late at her Sampaloc dorm feeling overwhelmed by her thesis deadline and lack of sleep. Shared privately with Tita Joy.",
    engine: "Gemini 4 Hydrogen",
    reactions: [],
  },
  {
    id: "b1",
    by: "bea",
    place: "Dapitan Carinderia",
    lat: 14.6115,
    lng: 120.9882,
    t: D(30, 12, 15), // ~1h ago
    kind: "photo",
    photoUrl: SCENE_PHOTOS.carinderia,
    caption: "Kain muna sa Dapitan after morning quiz! Busog.",
    audience: ALL,
    mood: "content",
    why: "Relieved after quiz, enjoying lunch",
    gist: "Grabbing a hot lunch with classmates at Dapitan Carinderia after finishing her morning quiz.",
    engine: "Gemini 4 Hydrogen",
    reactions: [{ by: "cora", k: "proud" }],
  },
  {
    id: "j1",
    by: "joy",
    place: "Salcedo Village",
    lat: 14.5608,
    lng: 121.0247,
    t: D(30, 9, 15), // ~4h ago
    kind: "photo",
    photoUrl: SCENE_PHOTOS.salcedo,
    caption: "Morning coffee run in Salcedo before client calls. Ingat everyone!",
    audience: ALL,
    mood: "content",
    why: "Upbeat morning start",
    gist: "Grabbed morning coffee in Salcedo Village, Makati before starting her workday.",
    engine: "Gemini 4 Hydrogen",
    reactions: [{ by: "bea", k: "heart" }],
  },
  {
    id: "m1",
    by: "miguel",
    place: "Dubai",
    lat: null,
    lng: null,
    t: D(30, 11, 20), // 2h ago -> "Miguel · Dubai · 2h ago"
    kind: "photo",
    photoUrl: SCENE_PHOTOS.dubai,
    caption: "Just wrapped up my morning shift here in Dubai. Kumusta si Ma?",
    audience: ALL,
    mood: "content",
    why: "Steady shift abroad",
    gist: "Finished his shift in Dubai, shared the skyline view, and asked how Lola Cora is doing.",
    engine: "Gemini 4 Hydrogen",
    reactions: [{ by: "cora", k: "miss" }],
  },
];

export function freshState(): AppState {
  return {
    viewer: "joy",
    now: NOW0,
    checkins: generateHistory().concat(
      SEED_RECENT.map((c) => ({
        ...c,
        audience: Array.isArray(c.audience) ? [...c.audience] : c.audience,
        reactions: c.reactions.map((r) => ({ ...r })),
      }))
    ),
    contact: { cora: 4, bea: 2, joy: 0, miguel: 1 },
    acted: {},
    dayAI: {},
    sos: null,
  };
}
