import { getSupabaseClient } from "./supabase";
import type { CheckIn, MemberId, Reaction, SOS } from "./types";

type CheckInRow = {
  id: string;
  by_member: MemberId;
  place: string;
  lat: number | null;
  lng: number | null;
  is_live_gps: boolean | null;
  t: number;
  kind: CheckIn["kind"];
  dur: number | null;
  photo_url: string | null;
  thumb: string | null;
  selfie: string | null;
  caption: string | null;
  audience: "all" | MemberId[];
  gist: string;
  mood: CheckIn["mood"];
  why: string;
  engine: string | null;
  reactions: Reaction[] | null;
};

type SosRow = {
  id: string;
  by_member: MemberId;
  t: number;
  place: string;
  lat: number | null;
  lng: number | null;
  is_live_gps: boolean | null;
  active: boolean;
};

function rowToCheckIn(row: CheckInRow): CheckIn {
  return {
    id: row.id,
    by: row.by_member,
    place: row.place,
    lat: row.lat,
    lng: row.lng,
    isLiveGps: Boolean(row.is_live_gps),
    t: row.t,
    kind: row.kind,
    dur: row.dur ?? undefined,
    photoUrl: row.photo_url,
    thumb: row.thumb,
    selfie: row.selfie,
    caption: row.caption ?? undefined,
    audience: row.audience,
    gist: row.gist,
    mood: row.mood,
    why: row.why,
    engine: row.engine ?? undefined,
    reactions: Array.isArray(row.reactions) ? row.reactions : [],
  };
}

export async function fetchRemoteCheckIns(): Promise<CheckIn[] | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  try {
    const { data, error } = await sb
      .from("checkins")
      .select("*")
      .order("t", { ascending: true });
    if (error || !data) return null;
    return (data as CheckInRow[]).map(rowToCheckIn);
  } catch {
    return null;
  }
}

export async function upsertRemoteCheckIn(c: CheckIn): Promise<boolean> {
  const sb = getSupabaseClient();
  if (!sb) return false;
  try {
    const { error } = await sb.from("checkins").upsert({
      id: c.id,
      by_member: c.by,
      place: c.place,
      lat: c.lat,
      lng: c.lng,
      is_live_gps: Boolean(c.isLiveGps),
      t: c.t,
      kind: c.kind,
      dur: c.dur ?? null,
      photo_url: c.photoUrl ?? null,
      thumb: c.thumb ?? null,
      selfie: c.selfie ?? null,
      caption: c.caption ?? null,
      audience: c.audience,
      gist: c.gist,
      mood: c.mood,
      why: c.why,
      engine: c.engine ?? null,
      reactions: c.reactions,
    });
    return !error;
  } catch {
    return false;
  }
}

export async function updateRemoteReactions(
  checkinId: string,
  reactions: Reaction[]
): Promise<boolean> {
  const sb = getSupabaseClient();
  if (!sb) return false;
  try {
    const { error } = await sb
      .from("checkins")
      .update({ reactions })
      .eq("id", checkinId);
    return !error;
  } catch {
    return false;
  }
}

export async function syncRemoteSos(sos: SOS): Promise<boolean> {
  const sb = getSupabaseClient();
  if (!sb) return false;
  try {
    if (!sos) {
      const { error } = await sb
        .from("sos_alerts")
        .update({ active: false })
        .eq("active", true);
      return !error;
    }
    const { error } = await sb.from("sos_alerts").upsert({
      id: "active-sos",
      by_member: sos.by,
      t: sos.t,
      place: sos.place,
      lat: sos.lat,
      lng: sos.lng,
      is_live_gps: Boolean(sos.isLiveGps),
      active: true,
    });
    return !error;
  } catch {
    return false;
  }
}

export async function fetchActiveRemoteSos(): Promise<SOS> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  try {
    const { data, error } = await sb
      .from("sos_alerts")
      .select("*")
      .eq("active", true)
      .limit(1)
      .maybeSingle();
    if (error || !data) return null;
    const row = data as SosRow;
    return {
      by: row.by_member,
      t: row.t,
      place: row.place,
      lat: row.lat,
      lng: row.lng,
      isLiveGps: Boolean(row.is_live_gps),
    };
  } catch {
    return null;
  }
}
