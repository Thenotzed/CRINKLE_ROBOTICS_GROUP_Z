import type { AppState, CheckIn, Member, MemberId } from "./types";

export const STORAGE_KEY = "anditopa-ios-v1";
export const ALL = "all" as const;

export const D = (day: number, h: number, m: number) =>
  (day - 1) * 1440 + h * 60 + m;

export const NOW0 = D(30, 13, 20);
export const TODAY = 30;
export const dayOf = (t: number) => Math.floor(t / 1440) + 1;
/** Nov 1 2026 is a Sunday: 0 = Sun */
export const DOW = (day: number) => (day - 1) % 7;

export const MEMBERS: Record<MemberId, Member> = {
  cora: {
    id: "cora",
    name: "Lola Cora",
    init: "LC",
    role: "Lives alone · Trece Martires",
    g: "linear-gradient(160deg,#ffb36b,#e0602a)",
  },
  bea: {
    id: "bea",
    name: "Bea",
    init: "B",
    role: "Student · dorm in Sampaloc",
    g: "linear-gradient(160deg,#7cc4ff,#2e74d6)",
  },
  miguel: {
    id: "miguel",
    name: "Miguel",
    init: "M",
    role: "Works in Makati",
    g: "linear-gradient(160deg,#6ed8cb,#138087)",
  },
  joy: {
    id: "joy",
    name: "Tita Joy",
    init: "TJ",
    role: "OFW · Dubai",
    g: "linear-gradient(160deg,#f6d36f,#c58a12)",
    abroad: true,
  },
};

export const MEMBER_IDS: MemberId[] = ["cora", "bea", "miguel", "joy"];

export const PLACES: Record<MemberId, Record<string, [number | null, number | null]>> = {
  cora: {
    Home: [215, 775],
    Palengke: [320, 672],
    Simbahan: [170, 680],
    "Health center": [350, 790],
  },
  bea: {
    Dorm: [420, 215],
    Campus: [450, 190],
    Library: [385, 180],
  },
  miguel: {
    Office: [600, 370],
    Condo: [620, 340],
  },
  joy: {
    Dubai: [null, null],
  },
};

export const PLACE_SCENE: Record<string, string> = {
  Home: "homenight",
  Palengke: "market",
  Simbahan: "church",
  "Health center": "clinic",
  Dorm: "dormnight",
  Campus: "campus",
  Library: "library",
  Office: "office",
  Condo: "condo",
  Dubai: "skyline",
};

export const AREAS: ReadonlyArray<readonly [string, number, number, number?]> = [
  ["Manila Bay", 140, 300, 1],
  ["Manila", 470, 110],
  ["Makati", 665, 415],
  ["Pasay", 385, 385],
  ["Bacoor", 375, 470],
  ["Imus", 390, 560],
  ["Dasmariñas", 480, 710],
  ["Gen. Trias", 120, 630],
  ["Trece Martires", 265, 850],
  ["Laguna de Bay", 720, 590, 1],
];

function generateHistory(): CheckIn[] {
  const out: CheckIn[] = [];
  let n = 0;
  const add = (
    by: MemberId,
    place: string,
    day: number,
    h: number,
    m: number,
    o: Partial<CheckIn> & Pick<CheckIn, "kind" | "mood" | "why" | "gist">
  ) => {
    const p = PLACES[by][place];
    out.push({
      id: "g" + n++,
      by,
      place,
      x: p[0],
      y: p[1],
      t: D(day, h, m),
      audience: ALL,
      reactions: [],
      ...o,
    });
  };

  for (let d = 1; d <= 28; d++) {
    const w = DOW(d);
    if (![12, 24, 25, 27, 28].includes(d)) {
      if (d === 26)
        add("cora", "Home", d, 20, 40, {
          kind: "voice",
          dur: 14,
          scene: "homenight",
          mood: "lonely",
          why: "Said the house feels quiet",
          gist: "Said the house has been very quiet this week and she is not sure what to cook for one.",
        });
      else if (w === 0)
        add("cora", "Simbahan", d, 9, 15, {
          kind: "photo",
          scene: "church",
          mood: "content",
          why: "Time with friends",
          gist: "Went to Sunday mass and stayed for merienda with her friends from the parish.",
        });
      else if (w === 1 || w === 3 || w === 5)
        add("cora", "Palengke", d, 7, 20 + (d % 30), {
          kind: "video",
          dur: 28 + (d % 20),
          scene: "market",
          mood: "content",
          why: "Usual market run",
          gist: "Bought vegetables and fish at the palengke and chatted with the vendors.",
        });
      else if (w === 2 && d % 2 === 0)
        add("cora", "Health center", d, 10, 5, {
          kind: "photo",
          scene: "clinic",
          mood: "neutral",
          why: "Routine check-up",
          gist: "Had her blood pressure checked at the barangay health center. Normal reading.",
        });
      else
        add("cora", "Home", d, 8, 10, {
          kind: "photo",
          scene: "garden",
          mood: "content",
          why: "Quiet, normal morning",
          gist: "Watered her plants and swept the front yard.",
        });
    }

    if (![6, 13, 20].includes(d)) {
      if (d === 25 || d === 27)
        add("bea", "Dorm", d, 23, 5, {
          kind: "video",
          dur: 20,
          scene: "dormnight",
          audience: d === 27 ? ["joy"] : ALL,
          mood: "stressed",
          why: "Thesis pressure, little sleep",
          gist: "Pulling a late night at the dorm for her thesis.",
        });
      else if (w >= 1 && w <= 5)
        add("bea", "Campus", d, 11, 30, {
          kind: "video",
          dur: 18 + (d % 12),
          scene: "campus",
          mood: "content",
          why: "Normal school day",
          gist: "Between classes on campus with her blockmates.",
        });
      else
        add("bea", "Library", d, 15, 0, {
          kind: "photo",
          scene: "library",
          mood: "neutral",
          why: "Weekend study",
          gist: "Studying at the library for the weekend.",
        });
    }

    if (w >= 1 && w <= 5)
      add("miguel", "Office", d, 8, 5, {
        kind: "photo",
        scene: "office",
        mood: "content",
        why: "Normal workday",
        gist: "At the office in Makati.",
      });
    else if (w === 0)
      add("miguel", "Condo", d, 10, 30, {
        kind: "photo",
        scene: "condo",
        mood: "content",
        why: "Rest day",
        gist: "Rest day at home. Called Ma in the afternoon.",
      });

    if (d % 3 === 1)
      add("joy", "Dubai", d, 21, 0, {
        kind: "voice",
        dur: 20,
        scene: "skyline",
        mood: "neutral",
        why: "Tired after her shift",
        gist: "Sent a voice note after her shift and asked how everyone is.",
      });
  }
  return out;
}

const SEED_RECENT: CheckIn[] = [
  {
    id: "c1",
    by: "cora",
    place: "Palengke",
    x: 320,
    y: 672,
    t: D(30, 7, 40),
    kind: "video",
    dur: 42,
    scene: "market",
    audience: ALL,
    mood: "content",
    why: "Busy, chatty morning",
    gist: "Bought vegetables and fish at the palengke and chatted with the vendors. Walked home before 8:30.",
    reactions: [{ by: "joy", k: "ingat" }],
  },
  {
    id: "c2",
    by: "cora",
    place: "Health center",
    x: 350,
    y: 790,
    t: D(30, 10, 30),
    kind: "photo",
    scene: "clinic",
    audience: ALL,
    mood: "content",
    why: "Routine check-up",
    gist: "Had her blood pressure checked at the barangay health center. The reading was normal.",
    reactions: [],
  },
  {
    id: "c3",
    by: "cora",
    place: "Simbahan",
    x: 170,
    y: 680,
    t: D(29, 17, 10),
    kind: "photo",
    scene: "church",
    audience: ALL,
    mood: "neutral",
    why: "Weekly routine",
    gist: "Went to the afternoon mass and lit a candle.",
    reactions: [],
  },
  {
    id: "c4",
    by: "cora",
    place: "Home",
    x: 215,
    y: 775,
    t: D(29, 21, 15),
    kind: "voice",
    dur: 18,
    scene: "homenight",
    audience: ["miguel"],
    mood: "lonely",
    why: "Said she was alone all day and misses Bea",
    gist: "Said the house feels quiet and she has been alone most of the day. Asked when Bea will visit.",
    reactions: [],
  },
  {
    id: "b1",
    by: "bea",
    place: "Campus",
    x: 450,
    y: 190,
    t: D(30, 11, 30),
    kind: "video",
    dur: 25,
    scene: "campus",
    audience: ALL,
    mood: "content",
    why: "Relieved after an exam",
    gist: "Finished her midterm exam and is having lunch with classmates near campus.",
    reactions: [{ by: "cora", k: "proud" }],
  },
  {
    id: "b2",
    by: "bea",
    place: "Dorm",
    x: 420,
    y: 215,
    t: D(29, 22, 50),
    kind: "video",
    dur: 31,
    scene: "dormnight",
    audience: ["joy"],
    mood: "stressed",
    why: "Worried about her thesis, little sleep",
    gist: "Studying late at the dorm. Said she is worried about her thesis deadline and has not slept much.",
    reactions: [],
  },
  {
    id: "m1",
    by: "miguel",
    place: "Office",
    x: 600,
    y: 370,
    t: D(30, 8, 5),
    kind: "photo",
    scene: "office",
    audience: ALL,
    mood: "content",
    why: "Normal workday",
    gist: "At the office in Makati. Sent Ma a good-morning message.",
    reactions: [],
  },
  {
    id: "j1",
    by: "joy",
    place: "Dubai",
    x: null,
    y: null,
    t: D(30, 10, 0),
    kind: "voice",
    dur: 22,
    scene: "skyline",
    audience: ALL,
    mood: "neutral",
    why: "Tired after her shift",
    gist: "Finished her shift in Dubai. Sent love to everyone and reminded Ma to eat well.",
    reactions: [],
  },
];

export function freshState(): AppState {
  return {
    viewer: "miguel",
    now: NOW0,
    checkins: generateHistory().concat(
      SEED_RECENT.map((c) => ({
        ...c,
        audience: Array.isArray(c.audience) ? [...c.audience] : c.audience,
        reactions: c.reactions.map((r) => ({ ...r })),
      }))
    ),
    contact: { cora: 4, bea: 2, miguel: 0, joy: 1 },
    acted: {},
    dayAI: {},
    sos: null,
  };
}
