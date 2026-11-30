import { NextResponse } from "next/server";
import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export async function POST() {
  try {
    if (!process.env.DATABASE_URL) {
      return NextResponse.json(
        { error: "DATABASE_URL is not configured" },
        { status: 500 }
      );
    }

    const scriptPath = path.join(process.cwd(), "scripts", "seed-supabase.mjs");
    const { stdout } = await execFileAsync(process.execPath, [scriptPath], {
      env: process.env,
      timeout: 30000,
    });

    return NextResponse.json({ ok: true, output: stdout.trim() });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to reset Supabase database";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
