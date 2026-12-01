# agap.ai

> **Moments, not tracking.**
> A family check-in PWA for people who live alone. Your family sees the moments you choose to share, pinned where they happened. AI summarizes them and tells the family when someone needs a call.

Built with **Next.js (App Router)**, **TypeScript**, **Leaflet**, **Supabase**, and **PWA** support (Web App Manifest, Service Worker offline caching, and installable mobile standalone UI).

## Features

- **Interactive Family Map** — Leaflet map with Auto/Street/Satellite views, avatar pins at each member's latest visible check-in, 48-hour dotted trail view, and OFW abroad chips with local time.
- **Draggable 3-Detent Bottom Sheet** — Circle view (SOS alert, wellbeing alerts, member roster, 24h feed) and Person view (quick actions, AI Today summary, 7-day strip, shared check-ins).
- **BeReal-Style Check-In Composer** — Live camera or gallery photo, video, or voice note with optional selfie inset, Taglish caption, place selector, and per-check-in audience (`Everyone` or `Choose`).
- **Family Stories & Chat** — Full-screen Story Viewer and Messenger-style family chat with voice notes, stickers, and GIFs.
- **Memories Calendar** — Month calendar with portrait tiles, person filter, weekly/monthly stats, and visible empty days.
- **Wellbeing Scoring & AI Summaries** — Privacy-filtered wellbeing score, Taglish negation-aware mood fallback, browser frame extraction (15%, 50%, 85%), and Next.js API routes (`/api/analyze-checkin`, `/api/day-summary`) supporting Google Gemini, Anthropic Claude, or OpenAI with on-device fallback.
- **Hold-to-Send SOS** — 2-second hold prevents accidental triggers; shares location for that alert only.
- **Viewing-As Demo Switch** — Switch between Tita Joy, Lola Cora, Bea, and Miguel to demonstrate per-check-in privacy filtering.

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Environment Variables

Copy `.env.example` to `.env.local` to configure Supabase (optional live sync & seeding via `npm run seed`) and/or live AI summaries:

```env
GEMINI_API_KEY=...
# or
ANTHROPIC_API_KEY=...
# or
OPENAI_API_KEY=...
```

Without an API key, **agap.ai** automatically uses on-device Taglish mood detection and deterministic summaries.

### Production & PWA Testing

```bash
npm run build
npm run start
```
