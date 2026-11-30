import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    if (!line || line.startsWith("#") || !line.includes("=")) continue;
    const idx = line.indexOf("=");
    const k = line.slice(0, idx).trim();
    const v = line.slice(idx + 1).trim();
    if (!process.env[k]) process.env[k] = v;
  }
}

loadEnvLocal();

const D = (day, h, m) => (day - 1) * 1440 + h * 60 + m;
const DOW = (day) => (day - 1) % 7;

const SCENE_PHOTOS = {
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
};

const SAVED_PLACES = {
  cora: [
    { name: "Home", lat: 14.2815, lng: 120.8672, photoUrl: SCENE_PHOTOS.home },
    { name: "Trece Martires Public Market", lat: 14.2839, lng: 120.8698, photoUrl: SCENE_PHOTOS.market },
    { name: "Barangay Health Center", lat: 14.2798, lng: 120.8651, photoUrl: SCENE_PHOTOS.clinic },
    { name: "St. Jude Parish", lat: 14.2826, lng: 120.8685, photoUrl: SCENE_PHOTOS.church },
  ],
  bea: [
    { name: "Dorm", lat: 14.6042, lng: 120.9918, photoUrl: SCENE_PHOTOS.dorm },
    { name: "UST Library", lat: 14.6098, lng: 120.9896, photoUrl: SCENE_PHOTOS.library },
    { name: "Dapitan Carinderia", lat: 14.6115, lng: 120.9882, photoUrl: SCENE_PHOTOS.carinderia },
  ],
  joy: [
    { name: "Salcedo Village", lat: 14.5608, lng: 121.0247, photoUrl: SCENE_PHOTOS.salcedo },
  ],
  miguel: [
    { name: "Dubai", lat: null, lng: null, photoUrl: SCENE_PHOTOS.dubai },
  ],
};

function findSavedPlace(by, placeName) {
  return SAVED_PLACES[by].find((p) => p.name === placeName) || SAVED_PLACES[by][0];
}

function buildSeedCheckins() {
  const out = [];
  let n = 0;
  const add = (by, placeName, day, h, m, o) => {
    const p = findSavedPlace(by, placeName);
    out.push({
      id: "h" + n++,
      by,
      place: placeName,
      lat: p.lat,
      lng: p.lng,
      isLiveGps: false,
      t: D(day, h, m),
      photoUrl: o.photoUrl || p.photoUrl,
      audience: "all",
      reactions: [],
      ...o,
    });
  };

  for (let d = 1; d <= 28; d++) {
    const w = DOW(d);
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

    if (![6, 13, 20].includes(d)) {
      if (d === 25 || d === 27) {
        add("bea", "Dorm", d, 23, 5, {
          kind: "photo",
          photoUrl: SCENE_PHOTOS.dorm,
          audience: d === 27 ? ["joy"] : "all",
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

  const recent = [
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
      audience: "all",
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
      audience: "all",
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
      t: D(30, 10, 20),
      kind: "photo",
      photoUrl: SCENE_PHOTOS.clinic,
      caption: "Nagpa-BP check dito sa barangay, normal naman daw.",
      audience: "all",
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
      audience: "all",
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
      caption: "Tita Joy, puyat at super stressed na ako sa thesis deadline bukas. Huwag na muna sabihin kay Lola.",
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
      t: D(30, 12, 15),
      kind: "photo",
      photoUrl: SCENE_PHOTOS.carinderia,
      caption: "Kain muna sa Dapitan after morning quiz! Busog.",
      audience: "all",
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
      t: D(30, 9, 15),
      kind: "photo",
      photoUrl: SCENE_PHOTOS.salcedo,
      caption: "Morning coffee run in Salcedo before client calls. Ingat everyone!",
      audience: "all",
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
      t: D(30, 11, 20),
      kind: "photo",
      photoUrl: SCENE_PHOTOS.dubai,
      caption: "Just wrapped up my morning shift here in Dubai. Kumusta si Ma?",
      audience: "all",
      mood: "content",
      why: "Steady shift abroad",
      gist: "Finished his shift in Dubai, shared the skyline view, and asked how Lola Cora is doing.",
      engine: "Gemini 4 Hydrogen",
      reactions: [{ by: "cora", k: "miss" }],
    },
  ];

  return out.concat(recent);
}

const DEFAULT_CONTACTS = [
  { id: "cora", last_contact_days: 4 },
  { id: "bea", last_contact_days: 2 },
  { id: "joy", last_contact_days: 0 },
  { id: "miguel", last_contact_days: 1 },
];

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set in .env.local");
  }

  const client = new Client({
    connectionString,
    ssl: { rejectUnauthorized: false },
  });

  await client.connect();
  console.log("Connected to Supabase Postgres.");

  // Clean up any legacy tables from earlier schema iterations so public.checkins matches schema.sql
  await client.query(`
    drop table if exists
      public.sos_events,
      public.reactions,
      public.checkin_audience,
      public.checkins,
      public.members,
      public.circles,
      public.sos_alerts,
      public.member_status,
      public.alert_dismissals,
      public.day_summaries
    cascade
  `);

  const schemaSql = fs.readFileSync(
    path.join(process.cwd(), "supabase", "schema.sql"),
    "utf8"
  );
  await client.query(schemaSql);
  console.log("Applied supabase/schema.sql.");

  await client.query("begin");
  try {
    for (const m of DEFAULT_CONTACTS) {
      await client.query(
        `insert into public.member_status (id, last_contact_days) values ($1, $2)`,
        [m.id, m.last_contact_days]
      );
    }

    const checkins = buildSeedCheckins();
    for (const c of checkins) {
      await client.query(
        `insert into public.checkins
          (id, by_member, place, lat, lng, is_live_gps, t, kind, dur, photo_url, thumb, selfie, caption, audience, gist, mood, why, engine, reactions)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14::jsonb,$15,$16,$17,$18,$19::jsonb)`,
        [
          c.id,
          c.by,
          c.place,
          c.lat ?? null,
          c.lng ?? null,
          Boolean(c.isLiveGps),
          c.t,
          c.kind,
          c.dur ?? null,
          c.photoUrl ?? null,
          c.thumb ?? null,
          c.selfie ?? null,
          c.caption ?? null,
          JSON.stringify(c.audience),
          c.gist,
          c.mood,
          c.why || "",
          c.engine ?? null,
          JSON.stringify(c.reactions || []),
        ]
      );
    }

    await client.query("commit");
    console.log(
      `Seeded Pamilya Santos into Supabase: ${DEFAULT_CONTACTS.length} member statuses, ${checkins.length} check-ins.`
    );
  } catch (err) {
    await client.query("rollback");
    throw err;
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
