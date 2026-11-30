import { getSupabaseClient } from "./supabase";
import type { ChatMessage, CheckIn, MemberId, Reaction, SOS } from "./types";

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

export async function fetchRemoteContacts(): Promise<Record<MemberId, number> | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  try {
    const { data, error } = await sb
      .from("member_status")
      .select("id, last_contact_days");
    if (error || !data) return null;
    const out: Record<MemberId, number> = {
      cora: 4,
      bea: 2,
      joy: 0,
      miguel: 1,
    };
    for (const row of data) {
      out[row.id as MemberId] = row.last_contact_days ?? 0;
    }
    return out;
  } catch {
    return null;
  }
}

export async function updateRemoteContact(
  memberId: MemberId,
  days: number
): Promise<boolean> {
  const sb = getSupabaseClient();
  if (!sb) return false;
  try {
    const { error } = await sb.from("member_status").upsert({
      id: memberId,
      last_contact_days: days,
      updated_at: new Date().toISOString(),
    });
    return !error;
  } catch {
    return false;
  }
}

export async function fetchRemoteDismissals(): Promise<Record<string, boolean> | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  try {
    const { data, error } = await sb
      .from("alert_dismissals")
      .select("viewer_id, target_member_id");
    if (error || !data) return null;
    const out: Record<string, boolean> = {};
    for (const row of data) {
      out[`${row.viewer_id}:${row.target_member_id}`] = true;
    }
    return out;
  } catch {
    return null;
  }
}

export async function upsertRemoteDismissal(
  viewerId: MemberId,
  targetMemberId: MemberId
): Promise<boolean> {
  const sb = getSupabaseClient();
  if (!sb) return false;
  try {
    const { error } = await sb.from("alert_dismissals").upsert({
      viewer_id: viewerId,
      target_member_id: targetMemberId,
    });
    return !error;
  } catch {
    return false;
  }
}

export async function fetchRemoteDaySummaries(): Promise<Record<string, string> | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  try {
    const { data, error } = await sb
      .from("day_summaries")
      .select("viewer_id, member_id, summary");
    if (error || !data) return null;
    const out: Record<string, string> = {};
    for (const row of data) {
      out[`${row.viewer_id}:${row.member_id}`] = row.summary;
    }
    return out;
  } catch {
    return null;
  }
}

export async function upsertRemoteDaySummary(
  viewerId: MemberId,
  memberId: MemberId,
  summary: string
): Promise<boolean> {
  const sb = getSupabaseClient();
  if (!sb) return false;
  try {
    const { error } = await sb.from("day_summaries").upsert({
      viewer_id: viewerId,
      member_id: memberId,
      summary,
      updated_at: new Date().toISOString(),
    });
    return !error;
  } catch {
    return false;
  }
}

export function subscribeRemoteChanges(onChange: () => void): () => void {
  const sb = getSupabaseClient();
  if (!sb) return () => {};

  const channel = sb
    .channel("pamilya-santos-sync")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "checkins" },
      onChange
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "sos_alerts" },
      onChange
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "member_status" },
      onChange
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "alert_dismissals" },
      onChange
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "day_summaries" },
      onChange
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "messages" },
      onChange
    )
    .subscribe();

  return () => {
    void sb.removeChannel(channel);
  };
}

type MessageRow = {
  id: string;
  from_member: MemberId;
  to_thread: ChatMessage["to"];
  t: number;
  kind: ChatMessage["kind"];
  text: string | null;
  audio_url: string | null;
  dur: number | null;
  sticker_id: string | null;
  gif_url: string | null;
  gif_label: string | null;
};

export async function fetchRemoteMessages(): Promise<ChatMessage[] | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  try {
    const { data, error } = await sb
      .from("messages")
      .select("*")
      .order("t", { ascending: true });
    if (error || !data) return null;
    return (data as MessageRow[]).map((r) => ({
      id: r.id,
      from: r.from_member,
      to: r.to_thread,
      t: r.t,
      kind: r.kind,
      text: r.text ?? undefined,
      audioUrl: r.audio_url ?? undefined,
      dur: r.dur ?? undefined,
      stickerId: r.sticker_id ?? undefined,
      gifUrl: r.gif_url ?? undefined,
      gifLabel: r.gif_label ?? undefined,
    }));
  } catch {
    return null;
  }
}

export async function upsertRemoteMessage(m: ChatMessage): Promise<boolean> {
  const sb = getSupabaseClient();
  if (!sb) return false;
  try {
    const { error } = await sb.from("messages").upsert({
      id: m.id,
      from_member: m.from,
      to_thread: m.to,
      t: m.t,
      kind: m.kind,
      text: m.text ?? null,
      audio_url: m.audioUrl ?? null,
      dur: m.dur ?? null,
      sticker_id: m.stickerId ?? null,
      gif_url: m.gifUrl ?? null,
      gif_label: m.gifLabel ?? null,
    });
    return !error;
  } catch {
    return false;
  }
}
