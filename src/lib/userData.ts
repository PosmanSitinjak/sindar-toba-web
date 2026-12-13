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
  reward?: string;
  commission: number;
  status: string;
  phone?: string;
}

export interface ReferralWithdrawalEntry {
  id: string;
  userKey: string;
  method: string;
  accountNumber: string;
  accountName: string;
  amount: number;
  status: string;
  createdAt: string;
}

const WISHLIST_KEY = "sindar_wishlist";
const ITINERARIES_KEY = "sindar_itineraries";
const REFERRALS_KEY = "sindar_referrals_data";
const REFERRAL_WITHDRAWALS_KEY = "sindar_referral_withdrawals";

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
          reward: row.reward_description || "Pendaftaran Akun Baru",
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
              reward: parsed.reward || "Pendaftaran Akun Baru",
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

export async function recordReferralWithdrawalWithSync(input: {
  method: string;
  accountNumber: string;
  accountName: string;
  amount: number;
}): Promise<ReferralWithdrawalEntry[]> {
  const { email, phone } = getActiveUserIdentifiers();
  const userKey = (await computeUserScopeKey(email, phone)) || "local";

  const entry: ReferralWithdrawalEntry = {
    id: `REFWD-${Date.now().toString().slice(-6)}`,
    userKey,
    method: input.method,
    accountNumber: input.accountNumber,
    accountName: input.accountName,
    amount: input.amount,
    status: "Diproses (1x24 Jam)",
    createdAt: new Date().toISOString(),
  };

  const local = readLocalArray<ReferralWithdrawalEntry>(REFERRAL_WITHDRAWALS_KEY);
  const updated = [entry, ...local];
  writeLocalArray(REFERRAL_WITHDRAWALS_KEY, updated);

  if (isSupabaseConfigured && supabase && userKey !== "local") {
    try {
      await supabase.from("reviews").insert({
        destination_id: null,
        author_name: "Pencairan Komisi Wisatawan",
        rating: 5,
        date: new Date().toISOString().split("T")[0],
        comment: JSON.stringify({
          __referral_withdraw__: true,
          id: entry.id,
          userKey,
          method: entry.method,
          accountNumber: entry.accountNumber,
          accountName: entry.accountName,
          amount: entry.amount,
          status: entry.status,
          createdAt: entry.createdAt,
        }),
      });
    } catch (err) {
      console.error("Supabase referral withdrawal sync error:", err);
    }
  }

  return updated;
}

export async function fetchReferralWithdrawalsWithSync(): Promise<ReferralWithdrawalEntry[]> {
  const local = readLocalArray<ReferralWithdrawalEntry>(REFERRAL_WITHDRAWALS_KEY);
  const { email, phone } = getActiveUserIdentifiers();
  const userKey = await computeUserScopeKey(email, phone);
  if (!userKey || !isSupabaseConfigured || !supabase) return local;

  try {
    const { data, error } = await supabase
      .from("reviews")
      .select("comment, created_at")
      .is("destination_id", null)
      .order("created_at", { ascending: false })
      .limit(150);

    if (error || !Array.isArray(data)) return local;

    const latestStatusById = new Map<string, string>();
    const remote: ReferralWithdrawalEntry[] = [];
    for (const row of data) {
      if (typeof row.comment !== "string" || !row.comment.startsWith("{")) continue;
      try {
        const parsed = JSON.parse(row.comment);
        if (parsed?.__referral_withdraw_status__ && parsed.withdrawId && parsed.status) {
          if (!latestStatusById.has(parsed.withdrawId)) {
            latestStatusById.set(parsed.withdrawId, parsed.status);
          }
        } else if (parsed?.__referral_withdraw__ && parsed.userKey === userKey && parsed.id) {
          remote.push({
            id: String(parsed.id),
            userKey,
            method: parsed.method || "Bank/E-Wallet",
            accountNumber: parsed.accountNumber || "-",
            accountName: parsed.accountName || "-",
            amount: Number(parsed.amount) || 0,
            status: parsed.status || "Diproses (1x24 Jam)",
            createdAt: parsed.createdAt || row.created_at || new Date().toISOString(),
          });
        }
      } catch {
        // Ignore malformed JSON
      }
    }

    const byId = new Map<string, ReferralWithdrawalEntry>();
    [...local, ...remote].forEach((item) => {
      if (!byId.has(item.id)) {
        const override = latestStatusById.get(item.id);
        byId.set(item.id, override ? { ...item, status: override } : item);
      }
    });
    const merged = Array.from(byId.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    writeLocalArray(REFERRAL_WITHDRAWALS_KEY, merged);
    return merged;
  } catch {
    return local;
  }
}

export async function fetchAllReferralWithdrawalsWithSync(): Promise<ReferralWithdrawalEntry[]> {
  const local = readLocalArray<ReferralWithdrawalEntry>(REFERRAL_WITHDRAWALS_KEY);
  if (!isSupabaseConfigured || !supabase) return local;

  try {
    const { data, error } = await supabase
      .from("reviews")
      .select("comment, created_at")
      .is("destination_id", null)
      .order("created_at", { ascending: false })
      .limit(200);

    if (error || !Array.isArray(data)) return local;

    const latestStatusById = new Map<string, string>();
    const remote: ReferralWithdrawalEntry[] = [];
    for (const row of data) {
      if (typeof row.comment !== "string" || !row.comment.startsWith("{")) continue;
      try {
        const parsed = JSON.parse(row.comment);
        if (parsed?.__referral_withdraw_status__ && parsed.withdrawId && parsed.status) {
          if (!latestStatusById.has(parsed.withdrawId)) {
            latestStatusById.set(parsed.withdrawId, parsed.status);
          }
        } else if (parsed?.__referral_withdraw__ && parsed.id) {
          remote.push({
            id: String(parsed.id),
            userKey: parsed.userKey || "-",
            method: parsed.method || "Bank/E-Wallet",
            accountNumber: parsed.accountNumber || "-",
            accountName: parsed.accountName || "-",
            amount: Number(parsed.amount) || 0,
            status: parsed.status || "Diproses (1x24 Jam)",
            createdAt: parsed.createdAt || row.created_at || new Date().toISOString(),
          });
        }
      } catch {
        // Ignore malformed JSON
      }
    }

    const byId = new Map<string, ReferralWithdrawalEntry>();
    [...remote, ...local].forEach((item) => {
      if (!byId.has(item.id)) {
        const override = latestStatusById.get(item.id);
        byId.set(item.id, override ? { ...item, status: override } : item);
      }
    });
    return Array.from(byId.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  } catch {
    return local;
  }
}

export async function updateReferralWithdrawalStatusWithSync(
  withdrawId: string,
  status: "Sudah Ditransfer" | "Ditolak"
): Promise<{ ok: boolean; error?: string }> {
  if (typeof window !== "undefined") {
    try {
      const res = await fetch("/api/admin/operations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          op: "referral_withdrawal_status",
          withdrawId,
          status,
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.ok) {
        const local = readLocalArray<ReferralWithdrawalEntry>(REFERRAL_WITHDRAWALS_KEY);
        writeLocalArray(
          REFERRAL_WITHDRAWALS_KEY,
          local.map((w) => (w.id === withdrawId ? { ...w, status } : w))
        );
        return { ok: true };
      }
      if (res.status === 401 || res.status === 403) {
        return {
          ok: false,
          error: json?.error || "Sesi Admin berakhir. Silakan login ulang.",
        };
      }
      if (res.status < 500) {
        return { ok: false, error: json?.error || "Gagal memperbarui pencairan komisi." };
      }
    } catch {
      // Fallback below
    }
  }

  if (isSupabaseConfigured && supabase) {
    try {
      const { error } = await supabase.from("reviews").insert({
        destination_id: null,
        author_name: "Admin SINDAR TOBA",
        rating: 5,
        date: new Date().toISOString().split("T")[0],
        comment: JSON.stringify({
          __referral_withdraw_status__: true,
          withdrawId,
          status,
          updatedAt: new Date().toISOString(),
        }),
      });
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    } catch (err: any) {
      console.error("Supabase referral withdrawal status update error:", err);
      return { ok: false, error: err?.message || "Gagal menyinkronkan pencairan komisi." };
    }
  }
  return { ok: true };
}

export async function updateTravelerProfileWithSync(input: {
  name: string;
  phone: string;
}): Promise<void> {
  const cleanName = input.name.trim();
  const cleanPhone = input.phone.trim();

  if (typeof window !== "undefined") {
    localStorage.setItem("sindar_user_name", cleanName);
    localStorage.setItem("sindar_user_phone", cleanPhone || "-");

    const email = (localStorage.getItem("sindar_user_email") || "").toLowerCase();
    try {
      const users = JSON.parse(localStorage.getItem("sindar_registered_users") || "[]");
      if (Array.isArray(users) && email) {
        const updatedUsers = users.map((u: any) =>
          u.email?.toLowerCase() === email
            ? { ...u, name: cleanName, phone: cleanPhone || u.phone }
            : u
        );
        localStorage.setItem("sindar_registered_users", JSON.stringify(updatedUsers));
      }
    } catch {
      // Ignore
    }
    window.dispatchEvent(new Event("sindar_mitra_changed"));
  }

  if (isSupabaseConfigured && supabase) {
    try {
      const { data: authData } = await supabase.auth.getUser();
      if (authData?.user) {
        await supabase.auth.updateUser({
          data: {
            full_name: cleanName,
            phone: cleanPhone || "-",
          },
        });
        await supabase
          .from("profiles")
          .update({
            name: cleanName,
            phone: cleanPhone || "-",
            updated_at: new Date().toISOString(),
          })
          .eq("id", authData.user.id);
      }
    } catch (err) {
      console.warn("Supabase traveler profile update error:", err);
    }
  }
}
