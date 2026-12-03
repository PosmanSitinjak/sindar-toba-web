import { supabase, isSupabaseConfigured } from "@/lib/supabase";

export interface WishlistEntry {
  id: string;
  name: string;
  region: string;
  price: string;
  image: string;
}

export interface ItineraryEntry {
  id: string;
  duration: string;
  title: string;
  route: string;
  estimatedCost: string;
}

export interface ReferralEntry {
  id: string;
  name: string;
  date: string;
  commission: number;
  status: string;
  phone?: string;
}

const WISHLIST_KEY = "sindar_wishlist";
const ITINERARIES_KEY = "sindar_itineraries";
const REFERRALS_KEY = "sindar_referrals_data";

/**
 * Computes an anonymous deterministic scope key from an email or phone number
 * so synced user state never exposes raw PII in public metadata rows.
 */
export async function computeUserScopeKey(
  email?: string | null,
  phone?: string | null
): Promise<string | null> {
  const cleanEmail = (email || "").trim().toLowerCase();
  const cleanPhone = (phone || "").replace(/\D/g, "");
  const raw =
    cleanEmail && cleanEmail !== "wisatawan@gmail.com"
      ? `email:${cleanEmail}`
      : cleanPhone.length >= 8
      ? `phone:${cleanPhone.startsWith("62") ? "0" + cleanPhone.slice(2) : cleanPhone}`
      : "";

  if (!raw) return null;

  if (typeof window !== "undefined" && window.crypto?.subtle) {
    const data = new TextEncoder().encode(`sindar-scope:${raw}`);
    const digest = await window.crypto.subtle.digest("SHA-256", data);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    return `usr_${hex.slice(0, 20)}`;
  }

  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    hash = (hash << 5) - hash + raw.charCodeAt(i);
    hash |= 0;
  }
  return `usr_${Math.abs(hash).toString(16)}`;
}

export function getActiveUserIdentifiers(): { email: string; phone: string } {
  if (typeof window === "undefined") return { email: "", phone: "" };
  return {
    email: localStorage.getItem("sindar_user_email") || "",
    phone: localStorage.getItem("sindar_user_phone") || "",
  };
}

function readLocalArray<T>(key: string): T[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalArray<T>(key: string, items: T[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch (err) {
    console.error(`Failed saving ${key}:`, err);
  }
}

async function fetchLatestTaggedList<T>(tag: string, userKey: string): Promise<T[] | null> {
  if (!isSupabaseConfigured || !supabase || !userKey) return null;
  try {
    const { data, error } = await supabase
      .from("reviews")
      .select("comment, created_at")
      .is("destination_id", null)
      .order("created_at", { ascending: false })
      .limit(150);

    if (error || !Array.isArray(data)) return null;

    for (const row of data) {
      if (typeof row.comment !== "string" || !row.comment.startsWith("{")) continue;
      try {
        const parsed = JSON.parse(row.comment);
        if (parsed && parsed[tag] === true && parsed.userKey === userKey && Array.isArray(parsed.items)) {
          return parsed.items as T[];
        }
      } catch {
        // Skip non-JSON rows
      }
    }
    return null;
  } catch {
    return null;
  }
}

async function pushTaggedList<T>(tag: string, userKey: string, items: T[]): Promise<void> {
  if (!isSupabaseConfigured || !supabase || !userKey) return;
  try {
    await supabase.from("reviews").insert({
      destination_id: null,
      author_name: "Sync SINDAR TOBA",
      rating: 5,
      date: new Date().toISOString().split("T")[0],
      comment: JSON.stringify({
        [tag]: true,
        userKey,
        items,
        updatedAt: new Date().toISOString(),
      }),
    });
  } catch (err) {
    console.error(`Supabase sync error (${tag}):`, err);
  }
}

export async function fetchWishlistWithSync(): Promise<WishlistEntry[]> {
  const local = readLocalArray<WishlistEntry>(WISHLIST_KEY);
  const { email, phone } = getActiveUserIdentifiers();
  const userKey = await computeUserScopeKey(email, phone);
  if (!userKey) return local;

  const remote = await fetchLatestTaggedList<WishlistEntry>("__wishlist_state__", userKey);
  if (remote !== null) {
    writeLocalArray(WISHLIST_KEY, remote);
    return remote;
  }
  if (local.length > 0) {
    await pushTaggedList("__wishlist_state__", userKey, local);
  }
  return local;
}

export async function saveWishlistWithSync(items: WishlistEntry[]): Promise<void> {
  writeLocalArray(WISHLIST_KEY, items);
  const { email, phone } = getActiveUserIdentifiers();
  const userKey = await computeUserScopeKey(email, phone);
  if (userKey) {
    await pushTaggedList("__wishlist_state__", userKey, items);
  }
}

export async function fetchItinerariesWithSync(): Promise<ItineraryEntry[]> {
  const local = readLocalArray<ItineraryEntry>(ITINERARIES_KEY);
  const { email, phone } = getActiveUserIdentifiers();
  const userKey = await computeUserScopeKey(email, phone);
  if (!userKey) return local;

  const remote = await fetchLatestTaggedList<ItineraryEntry>("__itinerary_state__", userKey);
  if (remote !== null) {
    writeLocalArray(ITINERARIES_KEY, remote);
    return remote;
  }
  if (local.length > 0) {
    await pushTaggedList("__itinerary_state__", userKey, local);
  }
  return local;
}

export async function saveItinerariesWithSync(items: ItineraryEntry[]): Promise<void> {
  writeLocalArray(ITINERARIES_KEY, items);
  const { email, phone } = getActiveUserIdentifiers();
  const userKey = await computeUserScopeKey(email, phone);
  if (userKey) {
    await pushTaggedList("__itinerary_state__", userKey, items);
  }
}

export async function recordReferralWithSync(input: {
  referrerCode: string;
  refereeName: string;
  refereePhone?: string;
}): Promise<void> {
  const cleanCode = input.referrerCode.trim().toUpperCase();
  if (!cleanCode || !isSupabaseConfigured || !supabase) return;

  const dateLabel = new Date().toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  let insertedDirect = false;
  try {
    const { error } = await supabase.from("referrals").insert({
      referrer_code: cleanCode,
      referee_name: input.refereeName,
      referee_phone: input.refereePhone || "-",
      commission_amount: 25000,
      reward_description: "Pendaftaran Akun Baru",
      status: "Komisi Masuk",
    });
    if (!error) insertedDirect = true;
  } catch {
    insertedDirect = false;
  }

  if (!insertedDirect) {
    try {
      await supabase.from("reviews").insert({
        destination_id: null,
        author_name: input.refereeName || "Wisatawan Baru",
        rating: 5,
        date: dateLabel,
        comment: JSON.stringify({
          __referral_event__: true,
          id: `REF-${Date.now().toString().slice(-5)}`,
          referrerCode: cleanCode,
          name: input.refereeName,
          date: dateLabel,
          commission: 25000,
          status: "Komisi Masuk",
        }),
      });
    } catch (err) {
      console.error("Supabase referral fallback sync error:", err);
    }
  }
}

export async function fetchReferralsWithSync(referrerCode: string): Promise<ReferralEntry[]> {
  const cleanCode = referrerCode.trim().toUpperCase();
  const local = readLocalArray<ReferralEntry>(REFERRALS_KEY);
  if (!cleanCode || !isSupabaseConfigured || !supabase) return local;

  const remote: ReferralEntry[] = [];

  try {
    const { data, error } = await supabase
      .from("referrals")
      .select("*")
      .eq("referrer_code", cleanCode)
      .order("created_at", { ascending: false });

    if (!error && Array.isArray(data)) {
      data.forEach((row: any) => {
        remote.push({
          id: String(row.id),
          name: row.referee_name || "Wisatawan",
          date: row.created_at
            ? new Date(row.created_at).toLocaleDateString("id-ID", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })
            : "-",
          commission: Number(row.commission_amount) || 25000,
          status: row.status || "Komisi Masuk",
          phone: row.referee_phone || undefined,
        });
      });
    }
  } catch {
    // Continue to fallback check
  }

  try {
    const { data: revData } = await supabase
      .from("reviews")
      .select("id, comment")
      .is("destination_id", null)
      .order("created_at", { ascending: false })
      .limit(150);

    if (Array.isArray(revData)) {
      for (const row of revData) {
        if (typeof row.comment !== "string" || !row.comment.startsWith("{")) continue;
        try {
          const parsed = JSON.parse(row.comment);
          if (parsed?.__referral_event__ && parsed.referrerCode === cleanCode) {
            remote.push({
              id: parsed.id || String(row.id),
              name: parsed.name || "Wisatawan",
              date: parsed.date || "-",
              commission: Number(parsed.commission) || 25000,
              status: parsed.status || "Komisi Masuk",
            });
          }
        } catch {
          // Ignore malformed JSON
        }
      }
    }
  } catch {
    // Ignore
  }

  const seen = new Set<string>();
  const merged: ReferralEntry[] = [];
  for (const item of [...remote, ...local]) {
    const dedupKey = `${item.name.toLowerCase()}|${item.date}|${item.commission}`;
    if (!seen.has(dedupKey)) {
      seen.add(dedupKey);
      merged.push(item);
    }
  }
  return merged;
}
