import { NextResponse } from "next/server";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { buildFallbackDaySummary } from "@/lib/wellbeingEngine";
import type { Mood } from "@/lib/types";

type DaySummaryBody = {
  memberName?: string;
  memberRole?: string;
  viewerName?: string;
  daysActive?: number;
  checkins?: Array<{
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
    const checkins = Array.isArray(body.checkins)
      ? body.checkins.slice(0, 12)
      : [];

    const lines =
      checkins
        .map(
          (c) =>
            `- ${c.when} at ${c.place} (${c.kind}, mood: ${c.mood}): ${c.gist}`
        )
        .join("\n") || "(no check-ins shared in the last 48 hours)";

    const prompt = `Summarize ${memberName}'s last 48 hours for ${viewerName} in 2-3 warm, plain sentences (max 65 words).
Context: ${memberName} (${memberRole}). Active ${daysCount} of the last 7 days.
Mention where they checked in and how they seem. If mood suggests loneliness, stress, or feeling unwell, say so gently and suggest one simple way to reach out. Use ONLY these visible check-ins:
${lines}`;

    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey) {
      try {
        const ai = new GoogleGenAI({ apiKey });
        const model = process.env.GEMINI_MODEL || "gemini-4-hydrogen";
        const response = await ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            thinkingConfig: {
              thinkingLevel: ThinkingLevel.LOW,
            },
          },
        });
        const text = String(response.text || "").trim().slice(0, 500);
        if (text) {
          return NextResponse.json({ text, engine: `Gemini (${model})` });
        }
      } catch (err) {
        console.warn("[day-summary] Gemini call failed, using fallback:", err);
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
