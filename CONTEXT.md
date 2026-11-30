# Andito Pa — Comprehensive Project Context

> **Last updated:** 2026-11-30  
> **Repository:** `git@github.com:Thenotzed/CRINKLE_ROBOTICS_GROUP_Z.git` (`main`)  
> **Event:** Zero to Hero: Launchpad 3D — *AI for Humanity* (Challenge #2: *"Still Kicking"*)  
> **Tagline:** **Moments, not tracking.** *Andito pa ako — I'm still here.*

---

## 1. Product Vision & Problem Statement

**How Might We (HMW):**  
*How might we help people who live alone make sure someone they trust knows when to check on them, while preserving their privacy and independence?*

### The Gap
Families currently have only two extremes:
- **Watch everything** (Life360 continuous GPS surveillance — seniors and students feel policed).
- **Know nothing** (daily *"kumusta ka?"* calls feel like supervision, group chats bury signals in noise).

### The Solution
**Andito Pa** combines **Life360's family map + BeReal's moments + AI that reads them so family doesn't have to**:
1. **Not live tracking:** Location is attached **only** to a check-in the person chooses to post. The sole exception is an active **SOS** alert.
2. **Per-check-in privacy:** Every check-in goes either to **Everyone** (`"all"`) or only to **specific chosen family members** (`MemberId[]`).
3. **AI-first summaries:** Vision + language AI reads uploaded photos or 3 extracted video frames + Tagalog/English/Taglish captions and writes a 1–2 sentence summary, mood, and reason.
4. **Wellbeing scoring (our own logic):** Combines visible mood signals, days since last family call, and 7-day check-in frequency to surface actionable alerts (*Call*, *Voice note*, *Message*, *Later*).

### Demo Circle: **Pamilya Santos**
| Member ID | Name | Role | Location | Default Contact Days |
|---|---|---|---|---|
| `cora` | **Lola Cora** | Lives alone · Trece Martires, Cavite | Trece Martires (`14.2815, 120.8672`) | `4` days (triggers contact signal) |
| `bea` | **Bea** | Student · Sampaloc, Manila | Sampaloc / UST (`14.6042, 120.9918`) | `2` days |
| `joy` | **Tita Joy** | Works in Makati · Salcedo Village | Makati (`14.5608, 121.0247`) | `0` days (default viewer) |
| `miguel` | **Miguel** | OFW · Dubai, UAE (`abroad: true`) | Dubai (`lat: null, lng: null`) | `1` day |

---

## 2. Tech Stack & Dependencies

Defined in `package.json`:

| Layer | Package / Tool | Version | Purpose |
|---|---|---|---|
| Framework | `next` (App Router, Turbopack) | `16.4.6` | Full-stack React framework & API routes |
| UI Runtime | `react` / `react-dom` | `19.3.0` | Component rendering |
| Styling | `tailwindcss` / `@tailwindcss/postcss` | `4.3.5` | Utility styling + custom iOS/Leaflet CSS |
| Icons | `lucide-react` | `^1.84.0` | Crisp icon set |
| Interactive Map | `leaflet` + `react-leaflet` | `1.9.4` / `5.0.0` | Real interactive map with Philippines coordinates, custom pins, 48h trails & SOS pulse |
| Database & Realtime | `@supabase/supabase-js` | `^2.119.2` | Live Postgres reads/writes & Realtime subscriptions |
| DB Migration/Seed | `pg` (`@types/pg`) | `^8.23.1` | Direct Postgres connection for schema apply & seeding |
| AI SDK | `@google/genai` | `^3.6.1` | Multimodal Gemini (`gemini-4-hydrogen`) structured JSON analysis & day summaries |
| Language / Lint | `typescript` / `eslint` / `eslint-config-next` | `5` / `9` / `16.4.6` | Strict type-checking & React 19 lint rules |

### NPM Scripts
- `npm run dev` — Starts Next.js dev server on `localhost:3000`
- `npm run build` — Production build + TypeScript check
- `npm run start` — Starts production server
- `npm run lint` — Runs ESLint
- `npm run seed` — Runs `node scripts/seed-supabase.mjs` to recreate schema and seed Pamilya Santos into Supabase

---

## 3. Repository Structure & File Map

```text
anditopa_zerotohero/
├── public/
│   ├── sw.js                        # PWA Service Worker (precache, network-first nav, push handlers)
│   └── icons/
│       ├── icon-192.png             # PWA icon 192x192
│       ├── icon-512.png             # PWA icon 512x512 (any + maskable)
│       ├── apple-touch-icon.png     # iOS Home Screen icon 180x180
│       └── icon.svg                 # Scalable vector app icon
├── scripts/
│   └── seed-supabase.mjs            # Drops legacy tables, applies supabase/schema.sql, seeds 91 check-ins + 4 member statuses
├── supabase/
│   └── schema.sql                   # Postgres DDL, RLS policies, and supabase_realtime publication
├── src/
│   ├── app/
│   │   ├── layout.tsx               # Root layout, Inter font, PWA & Apple Web App metadata, viewportFit: cover
│   │   ├── manifest.ts              # Next.js MetadataRoute.Manifest (/manifest.webmanifest)
│   │   ├── globals.css              # Tailwind v4 + custom Leaflet pin/trail/SOS styles & iOS transitions
│   │   ├── page.tsx                 # Server entry rendering <AnditoPaApp />
│   │   └── api/
│   │       ├── analyze-checkin/
│   │       │   └── route.ts         # POST: Gemini multimodal clip/photo analysis + Taglish fallback
│   │       ├── day-summary/
│   │       │   └── route.ts         # POST: Gemini 48h warm day summary + deterministic fallback
│   │       └── reset/
│   │           └── route.ts         # POST: Executes scripts/seed-supabase.mjs to reset live Supabase DB
│   ├── components/
│   │   ├── AnditoPaApp.tsx          # Main stateful client orchestrator (Supabase live sync + Realtime + UI)
│   │   ├── Avatar.tsx               # Member avatar with photo fallback to gradient initials
│   │   ├── BottomSheet.tsx          # 3-detent draggable bottom sheet (peek/half/full) + Circle & Person views
│   │   ├── CheckInModal.tsx         # BeReal-style composer (live camera/upload, selfie inset, GPS, audience)
│   │   ├── FamilyMap.tsx            # Dynamic SSR-disabled wrapper for FamilyMapClient
│   │   ├── FamilyMapClient.tsx      # Leaflet map: member pins, mood rings, 48h dotted trail, abroad chip, SOS pulse
│   │   ├── MemoriesView.tsx         # BeReal-style November 2026 calendar with person filter & weekly/monthly stats
│   │   ├── ModalStack.tsx           # Detail view, Day view, Call/Video simulation, Message, Privacy, 2s Hold SOS
│   │   ├── PwaRegister.tsx          # Service Worker registration + beforeinstallprompt / iOS install hook
│   │   └── Thumb.tsx                # Dual portrait thumbnail (photo/uploaded thumb + optional selfie inset + media badge)
│   └── lib/
│       ├── types.ts                 # All TypeScript domain types
│       ├── seed.ts                  # Static constants (MEMBERS, SAVED_PLACES, SCENE_PHOTOS, MAP_DEFAULT_CENTER, emptyState)
│       ├── supabase.ts              # Singleton browser Supabase client (getSupabaseClient)
│       ├── supabaseSync.ts          # Live Supabase CRUD & Realtime channel subscription
│       ├── wellbeingEngine.ts       # Privacy filter, wellbeing scoring, Taglish negation lexicon, formatters
│       ├── media.ts                 # In-browser canvas frame extraction (15%/50%/85% video frames, thumbs, duration)
│       └── spring.ts                # Critically damped, velocity-aware, interruptible spring physics engine
├── next.config.ts                   # Remote image domains (Unsplash, Pexels, *.supabase.co) + PWA security headers
├── .env.example                     # Safe environment variable template
├── .env.local                       # Local secrets (gitignored)
└── README.md                        # Quick-start documentation
```

---

## 4. Data Model (`src/lib/types.ts`)

```ts
export type MemberId = "cora" | "bea" | "joy" | "miguel";

export type Mood = "content" | "neutral" | "lonely" | "stressed" | "unwell";
export type CheckInKind = "video" | "photo" | "voice" | "text";
export type ReactionKind = "heart" | "miss" | "ingat" | "proud";

export type CheckIn = {
  id: string;
  by: MemberId;
  place: string;
  lat: number | null;
  lng: number | null;
  isLiveGps?: boolean;
  t: number;                 // Demo timeline minutes since Nov 1 2026 00:00 (NOW0 = Nov 30, 1:20 PM)
  kind: CheckInKind;
  dur?: number;              // seconds
  photoUrl?: string | null;
  thumb?: string | null;     // base64 JPEG data URL for uploaded/captured media
  selfie?: string | null;    // optional BeReal-style corner inset
  frames?: string[];         // extracted frames sent to AI
  caption?: string;
  audience: "all" | MemberId[];
  gist: string;              // AI-generated third-person summary
  mood: Mood;
  why: string;               // concise mood reason
  engine?: string;           // e.g. "Gemini (gemini-4-hydrogen)" or "Taglish Fallback Rules"
  reactions: { by: MemberId; k: ReactionKind }[];
};

export type SOS = {
  by: MemberId;
  t: number;
  place: string;
  lat: number | null;
  lng: number | null;
  isLiveGps?: boolean;
} | null;

export type AppState = {
  viewer: MemberId;
  now: number;
  checkins: CheckIn[];
  contact: Record<MemberId, number>;
  acted: Record<string, boolean>;     // `${viewer}:${memberId}`
  dayAI: Record<string, string>;      // `${viewer}:${memberId}`
  sos: SOS;
};
```

---

## 5. Supabase Database & Realtime Sync

### Connection Details (stored in `.env.local`, gitignored)
- **Project URL:** `https://ftdzfpoawahepbgntutp.supabase.co`
- **Publishable Key:** `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_...`)
- **Direct Postgres:** `DATABASE_URL` (`postgresql://postgres:***@db.ftdzfpoawahepbgntutp.supabase.co:5432/postgres` — resolves over IPv6 and connects directly on port `5432`)

### Tables (`supabase/schema.sql`)
1. `public.checkins` — Stores all family check-ins (`id`, `by_member`, `place`, `lat`, `lng`, `is_live_gps`, `t`, `kind`, `dur`, `photo_url`, `thumb`, `selfie`, `caption`, `audience jsonb`, `gist`, `mood`, `why`, `engine`, `reactions jsonb`, `created_at`).
2. `public.sos_alerts` — Tracks active/resolved SOS alerts (`id`, `by_member`, `t`, `place`, `lat`, `lng`, `is_live_gps`, `active`, `updated_at`).
3. `public.member_status` — Stores `last_contact_days` per member (`cora: 4`, `bea: 2`, `joy: 0`, `miguel: 1`).
4. `public.alert_dismissals` — Tracks `${viewer_id}:${target_member_id}` alerts handled/snoozed.
5. `public.day_summaries` — Caches AI day summaries per `(viewer_id, member_id)`.

### RLS & Realtime
- Row Level Security is enabled on all 5 tables with demo-circle policies allowing the publishable key to read/write so the instant **"Viewing as"** switcher works seamlessly without requiring separate user logins during the demo.
- All 5 tables are added to the `supabase_realtime` publication.
- `subscribeRemoteChanges()` in `src/lib/supabaseSync.ts` listens to `postgres_changes` (`*`) across all 5 tables and triggers a debounced re-sync (`syncFromSupabase`) so multiple phones/tabs update live.

### No Client-Side Mock Data
- `src/lib/seed.ts` no longer contains `generateHistory`, `SEED_RECENT`, or `freshState`.
- `AnditoPaApp.tsx` initializes with `emptyState("joy")` and loads all check-ins, SOS alerts, contact days, dismissals, and day summaries directly from Supabase on mount.
- Only the selected `viewer` ID is remembered in `localStorage` (`anditopa-v2-leaflet:viewer`).
- **Reset demo** calls `POST /api/reset`, which executes `scripts/seed-supabase.mjs` to wipe & re-seed the real Supabase database (91 check-ins + 4 member statuses) and refreshes the client.

---

## 6. AI Pipeline & API Routes

### `POST /api/analyze-checkin` (`src/app/api/analyze-checkin/route.ts`)
- **Input:** `{ posterName, posterRole, place, caption, kind, image, frames }`
- **Media Preprocessing (`src/lib/media.ts`):**
  - Photos: resized via `<canvas>` to max 512px JPEG (for AI) and 300px JPEG (thumbnail).
  - Videos: seeks to **15%, 50%, 85%** of duration in the browser and extracts up to 3 JPEG frames (max 512px) + middle frame thumbnail + duration. Raw video never leaves the browser.
- **Primary AI:** Uses `@google/genai` with `GEMINI_MODEL || "gemini-4-hydrogen"`, `ThinkingLevel.LOW`, and strict `responseSchema` returning `{ gist, mood, why }`.
- **Fallback:** If `GEMINI_API_KEY` is missing or the network call fails, falls back to `localMood(caption)` in `wellbeingEngine.ts` (`engine: "Taglish Fallback Rules"`).

### `POST /api/day-summary` (`src/app/api/day-summary/route.ts`)
- **Input:** `{ memberName, memberRole, viewerName, daysActive, checkins }` (only check-ins visible to the viewer from the last 48h).
- **Primary AI:** Calls Gemini (`gemini-4-hydrogen`, `ThinkingLevel.LOW`) to write 2–3 warm, plain sentences (max 65 words) summarizing where they went, how they seem, and a gentle reach-out suggestion if needed.
- **Fallback:** Calls `buildFallbackDaySummary(...)` (`engine: "On-device summary"`).
- **Persistence:** Saved to Supabase `day_summaries` via `upsertRemoteDaySummary`.

### `POST /api/reset` (`src/app/api/reset/route.ts`)
- Executes `node scripts/seed-supabase.mjs` on the server using `DATABASE_URL` to cleanly re-seed Supabase.

---

## 7. Wellbeing Scoring & Privacy Engine (`src/lib/wellbeingEngine.ts`)

### Privacy Filter (`isVisible`)
A check-in is visible to `viewer` **only if**:
- `c.by === viewer`, OR
- `c.audience === "all"`, OR
- `Array.isArray(c.audience) && c.audience.includes(viewer)`.

All map pins, 48h trails, Memories calendar tiles, AI day summaries, and wellbeing alerts are computed **strictly from `visibleFor(state, viewer)`**.

### Wellbeing Score (`alertsFor`)
For each member `id !== viewer` (unless dismissed/acted in `state.acted["viewer:id"]`):
| Signal | Points |
|---|---|
| `lonely`, `stressed`, or `unwell` mood in a visible check-in within the last 24h | `+2` |
| No family calls in `>= 3` days (`state.contact[id] >= 3`) | `+1` |
| Active on `<= 4` of the last 7 days (skipped for `abroad` members like Miguel in Dubai) | `+1` |
| **Alert Threshold** | **Score `>= 2`** |

### Taglish Negation-Aware Lexicon (`localMood`)
Detects Filipino/Taglish/English distress cues:
- **Unwell:** `sakit`, `masakit`, `lagnat`, `nahihilo`, `hilo`, `sick`, `ubo`, `sipon`, `masama pakiramdam`, etc.
- **Lonely:** `mag-isa`, `nag-iisa`, `malungkot`, `nalulungkot`, `namimiss`, `miss ko`, `miss na`, `lonely`, `alone`, `walang kausap`, `tahimik`, etc.
- **Stressed:** `stress`, `stressed`, `kinakabahan`, `kabado`, `thesis`, `deadline`, `pagod`, `puyat`, `overwhelmed`, `anxious`, `worried`, `takot`, etc.
- **Negation check:** Skips matches preceded within 7 chars by `hindi`, `di`, `not`, or `no`.

### Key Demo Privacy Proof (Seeded Data)
- **Viewing as Tita Joy (`joy`):**
  - Sees **Lola Cora's** private evening voice note (`c4`, audience `["joy", "miguel"]`, mood `lonely`) + 4 days no call + 3/7 active days → **Lola Cora alert (score 4)**.
  - Sees **Bea's** private late-night dorm video (`b2`, audience `["joy"]`, mood `stressed`) → **Bea alert (score 2)**.
- **Switching to Miguel (`miguel`):**
  - Sees **Lola Cora's** private note (`c4`), so gets Lola Cora's alert.
  - Does **not** see Bea's private dorm video (`b2`) and gets **no stress alert** for Bea.

---

## 8. Frontend UX, Map & PWA Details

- **Interactive Map (`FamilyMapClient.tsx`):**
  - Uses Leaflet + OpenStreetMap/Carto tiles centered on Metro Manila–Cavite (`[14.38, 120.95]`, zoom `10`).
  - Custom `L.divIcon` avatar pins with mood-colored rings and `"Name · 3h ago"` chips.
  - Clicking a member focuses them, opens the 48h dotted polyline trail (`trailCheckIns48h`) with clickable check-in dots, and flies smoothly to their bounds.
  - Abroad member (**Miguel · Dubai**) appears as a floating chip at top.
  - Active **SOS** renders a pulsing red beacon pin and flies to zoom `16`.
- **3-Detent Bottom Sheet (`BottomSheet.tsx` + `spring.ts`):**
  - Draggable handle with 1:1 tracking, velocity projection (`project`), rubber-band bounds (`rubber`), and critically damped spring snaps (`peek`, `half`, `full`).
  - Circle view: active SOS card, wellbeing alert cards, Pamilya Santos roster, last 24h feed.
  - Person view: Call / Video / Voice note / Message buttons, alert card, AI Today summary card, 7-day thumbnail strip, check-ins list.
- **Check-In Composer (`CheckInModal.tsx`):**
  - Supports **Live Camera** (`getUserMedia`, front/back camera flip, BeReal selfie capture) and **File Upload** (photo/video/audio).
  - Supports **Saved Places** or **Live GPS** (`navigator.geolocation`) attached **only** to that check-in.
  - Per-check-in audience selector (`Everyone` vs `Choose` specific members).
- **2-Second Hold-to-Send SOS (`ModalStack.tsx`):**
  - Linear 2-second fill while held; instant snap-back if released early.
  - Captures live GPS (with graceful fallback to last known PH coordinates), broadcasts to Supabase `sos_alerts`, and shows **"I'm safe"** to resolve.
- **PWA Setup (`manifest.ts`, `public/sw.js`, `layout.tsx`, `next.config.ts`):**
  - Standalone portrait manifest (`/manifest.webmanifest`) with 192px, 512px, maskable, and Apple Touch icons.
  - Service worker precaches shell & icons, uses network-first for navigation, bypasses `/api/`, and supports `push` & `notificationclick` events.
  - Security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, and strict CSP/no-cache on `/sw.js`).

---

## 9. Environment Variables & Running Locally

### `.env.local` (required for live DB & AI)
```env
NEXT_PUBLIC_SUPABASE_URL=https://ftdzfpoawahepbgntutp.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_...
SUPABASE_DB_PASSWORD=...
DATABASE_URL=postgresql://postgres:...@db.ftdzfpoawahepbgntutp.supabase.co:5432/postgres

# Optional — enables live Gemini AI summaries (otherwise Taglish fallback runs)
GEMINI_API_KEY=...
GEMINI_MODEL=gemini-4-hydrogen
```

### Running & Accessing on Other Devices
- **Localhost:** `npm run dev` → `http://localhost:3000`
- **Same LAN (PowerShell):** `npx next dev -H 0.0.0.0` → `http://<your-ipv4>:3000` (requires Windows Firewall port `3000` open & non-isolated Wi-Fi)
- **Phone Testing with HTTPS (Camera, GPS & PWA Install):**
  ```powershell
  npx cloudflared tunnel --url http://localhost:3000
  ```
  Generates a public `https://*.trycloudflare.com` URL that bypasses Wi-Fi client isolation and enables secure-context browser APIs on mobile devices.

---

## 10. Recent Git History & Current Workspace State

### Recent Commits (`main`)
| Commit | Summary |
|---|---|
| `b9da544` | `yuh` (committed Supabase schema, seed script, Realtime sync, and live data switch) |
| `fbfb795` | `chore: allow Supabase image domains in next.config.ts` |
| `f600778` | `Add Supabase configuration, sync helpers, and SQL schema` |
| `85e98ac` | `Remove peek, half, and full buttons from bottom sheet` |
| `dbe1d11` | `Build Andito Pa with Leaflet map, Gemini AI, camera/video capture, and wellbeing engine` |
| `7c79fed` | `Merge remote main` |
| `77592e3` | `Implement Andito Pa Next.js PWA` |

### Uncommitted Local Changes (ready to commit when desired)
- `supabase/schema.sql` — Added `member_status`, `alert_dismissals`, `day_summaries`, RLS policies, and `supabase_realtime` publication.
- `scripts/seed-supabase.mjs` & `package.json` (`npm run seed`) — Automated Postgres schema apply + 91 check-ins seed script.
- `src/app/api/reset/route.ts` — Server route to reset & re-seed Supabase.
- `src/lib/seed.ts` — Removed client-side mock data generator; exports `emptyState()`.
- `src/lib/supabaseSync.ts` — Added full CRUD for contacts, dismissals, day summaries, and Realtime subscription.
- `src/components/AnditoPaApp.tsx` — Switched from localStorage mock state to 100% live Supabase + Realtime sync.
- `.env.example` — Added safe env var template (`.env.local` remains gitignored).

### Verification Status
- `npm run seed` — Verified (`4` member statuses, `91` check-ins seeded).
- Live `@supabase/supabase-js` read test — Verified (`0` errors).
- `npm run lint` — Passed (`0` errors, `0` warnings).
- `npm run build` — Passed cleanly (`/` static, `/manifest.webmanifest` static, `/api/analyze-checkin`, `/api/day-summary`, `/api/reset` dynamic).
