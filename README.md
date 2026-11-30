# Andito Pa

> **Moments, not tracking.**
> A family check-in PWA for people who live alone. Your family sees the moments you choose to share, pinned where they happened. AI summarizes them and tells the family when someone needs a call.

Built with **Next.js (App Router)**, **TypeScript**, and **PWA** support (Web App Manifest, Service Worker offline caching, and installable mobile standalone UI).

## Features

- **Illustrated Family Map** — Avatar pins at each member's latest visible check-in, 48-hour dotted trail view, spring-physics pan & zoom, and abroad member chips.
- **Draggable 3-Detent Bottom Sheet** — Circle view (SOS alert, wellbeing alerts, member roster, 24h feed) and Person view (quick actions, AI Today summary, 7-day strip, shared check-ins).
- **BeReal-Style Check-In Composer** — Upload photo, video, or voice note with optional selfie inset, Taglish caption, place selector, and per-check-in audience (`Everyone` or `Choose`).
- **Memories Calendar** — Month calendar with portrait tiles, person filter, weekly/monthly stats, and visible empty days.
- **Wellbeing Scoring & AI Summaries** — Privacy-filtered wellbeing score, Taglish negation-aware mood fallback, browser frame extraction (15%, 50%, 85%), and Next.js API routes (`/api/summarize`, `/api/day-summary`) supporting Anthropic Claude, Google Gemini, or OpenAI with on-device fallback.
- **Hold-to-Send SOS** — 2-second hold prevents accidental triggers; shares location for that alert only.
- **Viewing-As Demo Switch** — Switch between Miguel, Lola Cora, Bea, and Tita Joy to demonstrate per-check-in privacy filtering.

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Optional: Live AI Summaries

Add any one of the following to `.env.local`:

```env
ANTHROPIC_API_KEY=...
# or
GEMINI_API_KEY=...
# or
OPENAI_API_KEY=...
```

Without an API key, the app automatically uses on-device Taglish mood detection and deterministic summaries.

### Production & PWA Testing

```bash
npm run build
npm run start
```
