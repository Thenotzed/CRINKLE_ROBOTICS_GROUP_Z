import { NextResponse } from "next/server";
import { localMood } from "@/lib/wellbeing";
import type { CheckInKind, Mood } from "@/lib/types";

const VALID_MOODS: Mood[] = [
  "content",
  "neutral",
  "lonely",
  "stressed",
  "unwell",
];

type SummarizeBody = {
  name: string;
  role: string;
  place: string;
  time: string;
  cap?: string;
  kind: CheckInKind;
  frames?: string[];
};

function parseDataUrl(dataUrl: string): { mediaType: string; data: string } | null {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
    dataUrl
  );
  if (!match) return null;
  return { mediaType: match[1], data: match[2] };
}

function extractJson(text: string): { gist?: string; mood?: string; why?: string } | null {
  try {
    const cleaned = text.replace(/```json|```/gi, "").trim();
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start === -1 || end === -1) return null;
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as SummarizeBody;
    const name = String(body.name || "Family member").slice(0, 80);
    const role = String(body.role || "").slice(0, 120);
    const place = String(body.place || "Unknown").slice(0, 80);
    const time = String(body.time || "").slice(0, 40);
    const cap = String(body.cap || "").trim().slice(0, 400);
    const kind = body.kind || "text";
    const frames = Array.isArray(body.frames)
      ? body.frames.slice(0, 3).map(parseDataUrl).filter((f): f is { mediaType: string; data: string } => f !== null)
      : [];

    const prompt = `You write the summary for a family check-in app used by people who live alone (older adults, students away from home). Family members read it instead of watching the clip.
Poster: ${name} (${role}). Place: ${place}. Time: ${time}. Media: ${kind}${frames.length ? `, ${frames.length} frame(s) attached` : ", no frames"}.
Caption (may be Tagalog, English or Taglish): """${cap || "(none)"}"""
Return JSON only: {"gist":"1-2 sentences, third person, what they are doing or did, max 35 words, no quotes","mood":"content"|"neutral"|"lonely"|"stressed"|"unwell","why":"reason for the mood, max 10 words"}
lonely = alone, misses people, nobody to talk to. stressed = worried, overwhelmed, no sleep. unwell = sick or hurt. Describe only what the frames and caption show; never invent details.`;

    // 1. Anthropic Claude
    if (process.env.ANTHROPIC_API_KEY) {
      const content: Array<Record<string, unknown>> = frames.map((f) => ({
        type: "image",
        source: { type: "base64", media_type: f.mediaType, data: f.data },
      }));
      content.push({ type: "text", text: prompt });

      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": process.env.ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: process.env.ANTHROPIC_MODEL || "claude-haiku-4-5-20251001",
          max_tokens: 220,
          messages: [{ role: "user", content }],
        }),
      });

      if (res.ok) {
        const json = await res.json();
        const text = json?.content?.[0]?.text || "";
        const parsed = extractJson(text);
        if (
          parsed &&
          typeof parsed.gist === "string" &&
          VALID_MOODS.includes(parsed.mood as Mood)
        ) {
          return NextResponse.json({
            gist: parsed.gist.slice(0, 260),
            mood: parsed.mood as Mood,
            why: String(parsed.why || "").slice(0, 80),
            engine: "Claude",
          });
        }
      }
    }

    // 2. Google Gemini
    if (process.env.GEMINI_API_KEY) {
      const parts: Array<Record<string, unknown>> = frames.map((f) => ({
        inline_data: { mime_type: f.mediaType, data: f.data },
      }));
      parts.push({ text: prompt });

      const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: { responseMimeType: "application/json" },
          }),
        }
      );

      if (res.ok) {
        const json = await res.json();
        const text = json?.candidates?.[0]?.content?.parts?.[0]?.text || "";
        const parsed = extractJson(text);
        if (
          parsed &&
          typeof parsed.gist === "string" &&
          VALID_MOODS.includes(parsed.mood as Mood)
        ) {
          return NextResponse.json({
            gist: parsed.gist.slice(0, 260),
            mood: parsed.mood as Mood,
            why: String(parsed.why || "").slice(0, 80),
            engine: "Gemini",
          });
        }
      }
    }

    // 3. OpenAI
    if (process.env.OPENAI_API_KEY) {
      const content: Array<Record<string, unknown>> = [
        { type: "text", text: prompt },
        ...frames.map((f) => ({
          type: "image_url",
          image_url: { url: `data:${f.mediaType};base64,${f.data}` },
        })),
      ];

      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || "gpt-4o-mini",
          max_tokens: 220,
          response_format: { type: "json_object" },
          messages: [{ role: "user", content }],
        }),
      });

      if (res.ok) {
        const json = await res.json();
        const text = json?.choices?.[0]?.message?.content || "";
        const parsed = extractJson(text);
        if (
          parsed &&
          typeof parsed.gist === "string" &&
          VALID_MOODS.includes(parsed.mood as Mood)
        ) {
          return NextResponse.json({
            gist: parsed.gist.slice(0, 260),
            mood: parsed.mood as Mood,
            why: String(parsed.why || "").slice(0, 80),
            engine: "OpenAI",
          });
        }
      }
    }

    // Fallback: Taglish on-device rules
    const fallback = localMood(cap);
    return NextResponse.json({
      gist: `${name} checked in at ${place}${cap ? `: ${cap}` : ""}.`,
      mood: fallback.mood,
      why: fallback.why,
      engine: "On-device rules",
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to summarize check-in" },
      { status: 400 }
    );
  }
}
