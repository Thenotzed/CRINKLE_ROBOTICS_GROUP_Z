import { NextResponse } from "next/server";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import { localMood } from "@/lib/wellbeingEngine";
import type { CheckInKind, Mood } from "@/lib/types";

const VALID_MOODS: Mood[] = [
  "content",
  "neutral",
  "lonely",
  "stressed",
  "unwell",
];

type AnalyzeCheckInBody = {
  posterName?: string;
  posterRole?: string;
  place?: string;
  caption?: string;
  kind?: CheckInKind;
  image?: string | null;
  frames?: string[];
  audio?: string | null;
};

function parseDataUrl(
  dataUrl: string
): { mimeType: string; data: string } | null {
  const match =
    /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
      dataUrl
    );
  if (!match) return null;
  const mimeType = match[1] === "image/jpg" ? "image/jpeg" : match[1];
  return { mimeType, data: match[2] };
}

function parseAudioDataUrl(
  dataUrl: string
): { mimeType: string; data: string } | null {
  const match =
    /^data:(audio\/(?:webm|mp4|mpeg|mp3|ogg|wav|x-m4a|m4a))(?:;codecs=[^;]+)?;base64,([A-Za-z0-9+/=]+)$/i.exec(
      dataUrl
    );
  if (!match) return null;
  const rawMime = match[1].toLowerCase();
  const mimeType =
    rawMime === "audio/mp3"
      ? "audio/mpeg"
      : rawMime === "audio/m4a" || rawMime === "audio/x-m4a"
        ? "audio/mp4"
        : rawMime;
  return { mimeType, data: match[2] };
}

function parseJsonResponse(text: string): {
  gist?: string;
  mood?: string;
  why?: string;
  transcript?: string;
  careCue?: string;
} | null {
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
  let posterName = "Family member";
  let place = "Home";
  let caption = "";

  try {
    const body = (await req.json()) as AnalyzeCheckInBody;
    posterName = String(body.posterName || "Family member").slice(0, 80);
    const posterRole = String(body.posterRole || "").slice(0, 120);
    place = String(body.place || "Nearby").slice(0, 80);
    caption = String(body.caption || "").trim().slice(0, 500);
    const kind = body.kind || "photo";

    const rawImages: string[] = [];
    if (Array.isArray(body.frames) && body.frames.length > 0) {
      rawImages.push(...body.frames.slice(0, 3));
    } else if (typeof body.image === "string" && body.image) {
      rawImages.push(body.image);
    }

    const parsedImages = rawImages
      .map(parseDataUrl)
      .filter((x): x is { mimeType: string; data: string } => x !== null);

    const parsedAudio =
      typeof body.audio === "string" && body.audio
        ? parseAudioDataUrl(body.audio)
        : null;

    const apiKey = process.env.GEMINI_API_KEY;

    if (apiKey) {
      try {
        const ai = new GoogleGenAI({ apiKey });
        const model = process.env.GEMINI_MODEL || "gemini-4-hydrogen";

        const mediaSummary = parsedAudio
          ? "voice recording attached (listen carefully to both spoken words and vocal tone)"
          : parsedImages.length
            ? `${parsedImages.length} frame(s) attached`
            : "no media attached";

        const prompt = [
          `You analyze a check-in for "Andito Pa", a Filipino family check-in app for people who live alone (elders, students away from home, OFWs).`,
          `Poster: ${posterName}${posterRole ? ` (${posterRole})` : ""}.`,
          `Place: ${place}. Media type: ${kind} (${mediaSummary}).`,
          `Caption (may be Tagalog, English, or Taglish): """${caption || "(none)"}"""`,
          `Write a warm, grounded third-person gist (1-2 sentences, max 35 words) describing only what the audio, image/frames, and caption show—never invent details.`,
          `Classify mood as one of: "content", "neutral", "lonely", "stressed", "unwell".`,
          `- lonely: alone, quiet house, missing family, nobody to talk to (watch for polite Filipino understatement like "okay lang ako, wag kayo mag-alala" if tone sounds tired or lonely)`,
          `- stressed: worried, overwhelmed, thesis/work deadline, puyat/no sleep`,
          `- unwell: sick, fever, dizzy, body pain, masama pakiramdam, running low on medicine`,
          `Provide a concise "why" (max 10 words) explaining the mood.`,
          parsedAudio
            ? `If audio is attached, provide "transcript": a clean verbatim Taglish/English transcript of what was spoken (max 60 words).`
            : `Omit "transcript" when no audio is attached.`,
          `Optionally provide "careCue" (max 14 words) ONLY if they mention a practical need or gentle follow-up for family (e.g. running low on medicine, feeling dizzy, lonely evening). Otherwise return an empty string.`,
        ].join("\n");

        const parts: Array<
          | { text: string }
          | { inlineData: { mimeType: string; data: string } }
        > = parsedImages.map((img) => ({
          inlineData: {
            mimeType: img.mimeType,
            data: img.data,
          },
        }));
        if (parsedAudio) {
          parts.push({
            inlineData: {
              mimeType: parsedAudio.mimeType,
              data: parsedAudio.data,
            },
          });
        }
        parts.push({ text: prompt });

        const response = await ai.models.generateContent({
          model,
          contents: [{ role: "user", parts }],
          config: {
            thinkingConfig: {
              thinkingLevel: ThinkingLevel.LOW,
            },
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                gist: {
                  type: Type.STRING,
                  description:
                    "1-2 sentence third-person summary of what they are doing, max 35 words",
                },
                mood: {
                  type: Type.STRING,
                  enum: VALID_MOODS,
                  description: "Detected emotional or wellbeing state",
                },
                why: {
                  type: Type.STRING,
                  description: "Short reason for the mood classification, max 10 words",
                },
                transcript: {
                  type: Type.STRING,
                  description:
                    "Clean verbatim transcript if voice audio was attached, otherwise empty string",
                },
                careCue: {
                  type: Type.STRING,
                  description:
                    "Optional practical care follow-up for family if a need was mentioned, otherwise empty string",
                },
              },
              required: ["gist", "mood", "why"],
            },
          },
        });

        const text = response.text || "";
        const parsed = parseJsonResponse(text);
        if (
          parsed &&
          typeof parsed.gist === "string" &&
          VALID_MOODS.includes(parsed.mood as Mood)
        ) {
          const transcript =
            typeof parsed.transcript === "string" && parsed.transcript.trim()
              ? parsed.transcript.trim().slice(0, 320)
              : undefined;
          const careCue =
            typeof parsed.careCue === "string" && parsed.careCue.trim()
              ? parsed.careCue.trim().slice(0, 120)
              : undefined;
          return NextResponse.json({
            gist: parsed.gist.trim().slice(0, 260),
            mood: parsed.mood as Mood,
            why: String(parsed.why || "Based on check-in").trim().slice(0, 90),
            ...(transcript ? { transcript } : {}),
            ...(careCue ? { careCue } : {}),
            engine: `Gemini (${model})`,
          });
        }
      } catch (err) {
        console.warn("[analyze-checkin] Gemini call failed, using fallback:", err);
      }
    }

    // Deterministic Taglish keyword fallback when GEMINI_API_KEY is absent or network fails
    const fallback = localMood(caption);
    const frameNote = parsedAudio
      ? " with a voice note"
      : parsedImages.length > 1
        ? ` with a ${parsedImages.length}-frame video clip`
        : parsedImages.length === 1
          ? " with a photo"
          : "";

    return NextResponse.json({
      gist: caption
        ? `${posterName} checked in from ${place}${frameNote}: “${caption.slice(0, 140)}”`
        : `${posterName} shared a ${kind} check-in from ${place}${frameNote}.`,
      mood: fallback.mood,
      why: fallback.why,
      engine: "Taglish Fallback Rules",
    });
  } catch {
    const fallback = localMood(caption);
    return NextResponse.json({
      gist: `${posterName} checked in from ${place}.`,
      mood: fallback.mood,
      why: fallback.why,
      engine: "Taglish Fallback Rules",
    });
  }
}
