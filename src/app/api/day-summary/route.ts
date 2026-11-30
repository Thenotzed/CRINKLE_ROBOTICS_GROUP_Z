import { NextResponse } from "next/server";
import { buildFallbackDaySummary } from "@/lib/wellbeing";
import type { Mood } from "@/lib/types";

type DaySummaryBody = {
  memberName: string;
  memberRole: string;
  viewerName: string;
  daysActive: number;
  checkins: Array<{
    when: string;
    place: string;
    kind: string;
    mood: Mood;
    gist: string;
  }>;
};

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as DaySummaryBody;
    const memberName = String(body.memberName || "Family member").slice(0, 80);
    const memberRole = String(body.memberRole || "").slice(0, 120);
    const viewerName = String(body.viewerName || "Family").slice(0, 80);
    const daysCount = Number(body.daysActive) || 0;
    const checkins = Array.isArray(body.checkins) ? body.checkins.slice(0, 12) : [];

    const lines =
      checkins
        .map(
          (c) =>
            `${c.when} at ${c.place} (${c.kind}, mood ${c.mood}): ${c.gist}`
        )
        .join("\n") || "(no check-ins)";

    const prompt = `Summarize ${memberName}'s last day for ${viewerName}, a family member, in 2-3 warm, plain sentences (max 60 words). ${memberName}: ${memberRole}. Checked in ${daysCount} of the last 7 days. Mention where they went and how they seem. If something suggests loneliness or stress, say so gently and suggest one small way to reach out. Use only these check-ins:\n${lines}`;

    if (process.env.ANTHROPIC_API_KEY) {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": process.env.ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: process.env.ANTHROPIC_MODEL || "claude-haiku-4-5-20251001",
          max_tokens: 180,
          messages: [{ role: "user", content: prompt }],
        }),
      });
      if (res.ok) {
        const json = await res.json();
        const text = String(json?.content?.[0]?.text || "").trim().slice(0, 500);
        if (text) return NextResponse.json({ text, engine: "Claude" });
      }
    }

    if (process.env.GEMINI_API_KEY) {
      const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
          }),
        }
      );
      if (res.ok) {
        const json = await res.json();
        const text = String(
          json?.candidates?.[0]?.content?.parts?.[0]?.text || ""
        )
          .trim()
          .slice(0, 500);
        if (text) return NextResponse.json({ text, engine: "Gemini" });
      }
    }

    if (process.env.OPENAI_API_KEY) {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || "gpt-4o-mini",
          max_tokens: 180,
          messages: [{ role: "user", content: prompt }],
        }),
      });
      if (res.ok) {
        const json = await res.json();
        const text = String(json?.choices?.[0]?.message?.content || "")
          .trim()
          .slice(0, 500);
        if (text) return NextResponse.json({ text, engine: "OpenAI" });
      }
    }

    return NextResponse.json({
      text: buildFallbackDaySummary(memberName, daysCount, checkins),
      engine: "On-device summary",
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to generate day summary" },
      { status: 400 }
    );
  }
}
