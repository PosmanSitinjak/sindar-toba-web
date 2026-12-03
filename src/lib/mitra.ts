import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { hashPassword, normalizePhone } from "@/lib/auth";

export interface MitraProfile {
  name: string;
  owner: string;
  regency: string;
  code: string;
  category: string;
  verifiedDate: string;
  bank: string;
  accountNumber: string;
  accountHolder: string;
  email: string;
  balance: number;
}

export interface MitraWithdrawalRecord {
  id: string;
  mitraCode: string;
  mitraName: string;
  amount: number;
  bank: string;
  accountNumber: string;
  accountHolder: string;
  status: string;
  createdAt: string;
}

export interface MitraProfileOverrides {
  owner?: string;
  regency?: string;
  gallery?: string[];
  qrisImage?: string | null;
}

export interface RegisteredMitraRecord {
  id: string;
  code: string;
  businessName: string;
  owner: string;
  regency: string;
  category: string;
  dateApplied: string;
  status: string;
  nib: string;
  phone?: string;
  email?: string;
  bank?: string;
  accountNumber?: string;
  accountHolder?: string;
  passwordDigest?: string;
}

const PARTNERS_STORAGE_KEY = "sindar_registered_partners";

export const DEFAULT_ADMIN_PARTNERS: RegisteredMitraRecord[] = [];

export const PRESET_MITRA_LIST: MitraProfile[] = [];

export function getStoredPartners(): RegisteredMitraRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(PARTNERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function registerMitraWithSync(
  input: Omit<RegisteredMitraRecord, "id" | "dateApplied" | "status">
): Promise<RegisteredMitraRecord> {
  const entry: RegisteredMitraRecord = {
    ...input,
    id: `MTR-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`,
    dateApplied: new Date().toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
    status: "Menunggu Verifikasi",
  };

  if (typeof window !== "undefined") {
    try {
      const current = getStoredPartners();
      const updated = [entry, ...current.filter((p) => p.code !== entry.code)];
      localStorage.setItem(PARTNERS_STORAGE_KEY, JSON.stringify(updated));
    } catch (err) {
      console.error("Failed to save local partner:", err);
    }
  }

  if (isSupabaseConfigured && supabase) {
    try {
      await supabase.from("reviews").insert({
        destination_id: null,
        author_name: entry.businessName,
        rating: 5,
        date: entry.dateApplied,
        comment: JSON.stringify({
          __mitra_partner__: true,
          ...entry,
        }),
      });
    } catch (err) {
      console.error("Supabase mitra register sync error:", err);
    }
  }

  return entry;
}

export async function updateMitraStatusWithSync(
  partnerId: string,
  status: string
): Promise<RegisteredMitraRecord[]> {
  let updated = getStoredPartners().map((p) =>
    p.id === partnerId ? { ...p, status } : p
  );

  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(PARTNERS_STORAGE_KEY, JSON.stringify(updated));
    } catch (err) {
      console.error("Failed to update local partner status:", err);
    }
  }

  if (isSupabaseConfigured && supabase) {
    try {
      await supabase.from("reviews").insert({
        destination_id: null,
        author_name: "Admin SINDAR TOBA",
        rating: 5,
        date: new Date().toLocaleDateString("id-ID", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }),
        comment: JSON.stringify({
          __mitra_status__: true,
          partnerId,
          status,
        }),
      });
    } catch (err) {
      console.error("Supabase mitra status sync error:", err);
    }
  }

  return updated;
}

export async function fetchAllPartnersWithSync(): Promise<RegisteredMitraRecord[]> {
  const localList = getStoredPartners();
  if (!isSupabaseConfigured || !supabase) {
    return localList;
  }

  try {
    const { data, error } = await supabase
      .from("reviews")
      .select("*")
      .order("created_at", { ascending: false });

    if (error || !Array.isArray(data)) {
      return localList;
    }

    const remotePartners: RegisteredMitraRecord[] = [];
    const latestStatusById = new Map<string, string>();
    const deletedIds = new Set<string>();
    const deletedCodes = new Set<string>();
    let sawDeleteAll = false;

    // Rows are sorted newest first -> anything before __mitra_delete_all__ happened after the wipe
    for (const row of data) {
      if (typeof row.comment !== "string" || !row.comment.startsWith("{")) continue;
      try {
        const parsed = JSON.parse(row.comment);
        if (parsed?.__mitra_delete_all__) {
          sawDeleteAll = true;
          break;
        }
        if (parsed?.__mitra_delete__) {
          if (parsed.partnerId) deletedIds.add(String(parsed.partnerId));
          if (parsed.partnerCode) deletedCodes.add(String(parsed.partnerCode).toUpperCase());
        } else if (parsed?.__mitra_status__ && parsed.partnerId && parsed.status) {
          if (!latestStatusById.has(parsed.partnerId)) {
            latestStatusById.set(parsed.partnerId, parsed.status);
          }
        } else if (parsed?.__mitra_partner__ && parsed.id) {
          remotePartners.push(parsed as RegisteredMitraRecord);
        }
      } catch {
        // Ignore malformed JSON
      }
    }

    const byId = new Map<string, RegisteredMitraRecord>();
    const candidates = sawDeleteAll ? remotePartners : [...remotePartners, ...localList];

    candidates.forEach((p) => {
      if (deletedIds.has(p.id)) return;
      if (p.code && deletedCodes.has(p.code.toUpperCase())) return;
      if (!byId.has(p.id)) {
        const overrideStatus = latestStatusById.get(p.id);
        byId.set(p.id, overrideStatus ? { ...p, status: overrideStatus } : p);
      }
    });

    const merged = Array.from(byId.values());
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(PARTNERS_STORAGE_KEY, JSON.stringify(merged));
      } catch {
        // Ignore storage error
      }
    }

    return merged;
  } catch {
    return localList;
  }
}

export async function deleteMitraWithSync(
  partnerId: string,
  partnerCode?: string
): Promise<RegisteredMitraRecord[]> {
  const updated = getStoredPartners().filter(
    (p) => p.id !== partnerId && (!partnerCode || p.code !== partnerCode)
  );

  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(PARTNERS_STORAGE_KEY, JSON.stringify(updated));
      const rawCurrent = localStorage.getItem("sindar_current_mitra");
      if (rawCurrent && partnerCode) {
        const current = JSON.parse(rawCurrent);
        if (current?.code === partnerCode) {
          logoutMitraSession();
        }
      }
    } catch {
      // Ignore storage error
    }
  }

  if (isSupabaseConfigured && supabase) {
    try {
      await supabase
        .from("reviews")
        .delete()
        .like("comment", "%__mitra_partner__%")
        .like("comment", `%${partnerId}%`);

      await supabase.from("reviews").insert({
        destination_id: null,
        author_name: "Admin SINDAR TOBA",
        rating: 5,
        date: new Date().toLocaleDateString("id-ID", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }),
        comment: JSON.stringify({
          __mitra_delete__: true,
          partnerId,
          partnerCode: partnerCode || "",
        }),
      });

      if (partnerCode) {
        await supabase
          .from("destinations")
          .delete()
          .contains("tags", [`mitra:${partnerCode}`]);
      }
    } catch (err) {
      console.error("Supabase delete mitra sync error:", err);
    }
  }

  return updated;
}

export async function deleteAllMitrasWithSync(
  currentPartners: RegisteredMitraRecord[] = []
): Promise<RegisteredMitraRecord[]> {
  const codes = Array.from(
    new Set(
      [...getStoredPartners(), ...currentPartners]
        .map((p) => p.code)
        .filter(Boolean)
    )
  );

  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(PARTNERS_STORAGE_KEY, JSON.stringify([]));
      logoutMitraSession();
    } catch {
      // Ignore storage error
    }
  }

  if (isSupabaseConfigured && supabase) {
    try {
      await supabase.from("reviews").delete().like("comment", "%__mitra_partner__%");
      await supabase.from("reviews").delete().like("comment", "%__mitra_status__%");
      await supabase.from("reviews").delete().like("comment", "%__mitra_profile__%");

      await supabase.from("reviews").insert({
        destination_id: null,
        author_name: "Admin SINDAR TOBA",
        rating: 5,
        date: new Date().toLocaleDateString("id-ID", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }),
        comment: JSON.stringify({
          __mitra_delete_all__: true,
          deletedAt: new Date().toISOString(),
        }),
      });

      await supabase
        .from("destinations")
        .delete()
        .contains("tags", ["Mitra Resmi"]);

      for (const code of codes) {
        await supabase
          .from("destinations")
          .delete()
          .contains("tags", [`mitra:${code}`]);
      }
    } catch (err) {
      console.error("Supabase delete all mitras sync error:", err);
    }
  }

  return [];
}

export function logoutMitraSession(): void {
  if (typeof window === "undefined") return;
  if (localStorage.getItem("sindar_role") === "mitra") {
    localStorage.removeItem("sindar_role");
  }
  localStorage.removeItem("sindar_current_mitra");
  localStorage.removeItem("sindar_mitra_name");
  window.dispatchEvent(new Event("sindar_mitra_changed"));
}

export async function verifyMitraLogin(input: {
  identifier: string;
  password: string;
  partnerCode?: string;
}): Promise<{ ok: boolean; error?: string; mitra?: MitraProfile }> {
  const cleanId = input.identifier.trim().toLowerCase();
  const normPhone = normalizePhone(input.identifier);
  const cleanCode = (input.partnerCode || "").trim().toUpperCase();

  if (!cleanId && !cleanCode) {
    return { ok: false, error: "Masukkan email usaha, nomor WhatsApp, atau kode mitra Anda." };
  }
  if (!input.password) {
    return { ok: false, error: "Masukkan kata sandi akun mitra Anda." };
  }

  const allPartners = await fetchAllPartnersWithSync();

  const matchedRegistered = allPartners.find((p) => {
    const emailMatch = p.email && p.email.trim().toLowerCase() === cleanId;
    const phoneMatch = normPhone.length >= 8 && p.phone && normalizePhone(p.phone) === normPhone;
    const codeById = p.code.toUpperCase() === cleanId.toUpperCase();
    const codeByField = cleanCode && p.code.toUpperCase() === cleanCode;
    return Boolean(emailMatch || phoneMatch || codeById || codeByField);
  });

  const matchedPreset = PRESET_MITRA_LIST.find((m) => {
    const emailMatch = m.email.toLowerCase() === cleanId;
    const codeById = m.code.toUpperCase() === cleanId.toUpperCase();
    const codeByField = cleanCode && m.code.toUpperCase() === cleanCode;
    return Boolean(emailMatch || codeById || codeByField);
  });

  if (!matchedRegistered && !matchedPreset) {
    return {
      ok: false,
      error: "Akun mitra tidak terdaftar. Silakan periksa email/kode mitra atau daftar terlebih dahulu.",
    };
  }

  const resolvedStatus = matchedRegistered?.status || "Disetujui";
  const lowerStatus = resolvedStatus.toLowerCase();

  if (lowerStatus.includes("tolak") || lowerStatus.includes("revisi")) {
    return {
      ok: false,
      error: "Pendaftaran kemitraan Anda berstatus Ditolak / Perlu Revisi. Hubungi tim SINDAR TOBA via WhatsApp 0813-7351-7459.",
    };
  }

  if (!lowerStatus.includes("setuju")) {
    return {
      ok: false,
      error: `Akun mitra "${matchedRegistered?.businessName || cleanCode}" masih berstatus "${resolvedStatus}". Mohon tunggu persetujuan Admin SINDAR TOBA sebelum masuk.`,
    };
  }

  const inputDigest = await hashPassword(input.password);
  if (matchedRegistered?.passwordDigest) {
    if (inputDigest !== matchedRegistered.passwordDigest) {
      return {
        ok: false,
        error: "Kata sandi mitra tidak sesuai. Silakan periksa kembali.",
      };
    }
  } else {
    // Built-in verified preset accounts (without custom registered passwordDigest)
    if (input.password !== "sindartoba2026") {
      return {
        ok: false,
        error: "Kata sandi salah. Silakan masukkan kata sandi akun mitra yang benar.",
      };
    }
  }

  const profile: MitraProfile = matchedPreset
    ? {
        ...matchedPreset,
        name: matchedRegistered?.businessName || matchedPreset.name,
        owner: matchedRegistered?.owner || matchedPreset.owner,
        email: matchedRegistered?.email || matchedPreset.email,
      }
    : {
        name: matchedRegistered!.businessName,
        owner: matchedRegistered!.owner,
        regency: matchedRegistered!.regency.startsWith("Kabupaten")
          ? matchedRegistered!.regency
          : `Kabupaten ${matchedRegistered!.regency}`,
        code: matchedRegistered!.code,
        category: matchedRegistered!.category,
        verifiedDate: matchedRegistered!.dateApplied || "Terverifikasi",
        bank: matchedRegistered!.bank || "Bank Sumut",
        accountNumber: matchedRegistered!.accountNumber || "-",
        accountHolder: matchedRegistered!.accountHolder || matchedRegistered!.owner,
        email: matchedRegistered!.email || cleanId,
        balance: 0,
      };

  return { ok: true, mitra: profile };
}

export async function recordMitraWithdrawalWithSync(input: {
  mitraCode: string;
  mitraName: string;
  amount: number;
  bank: string;
  accountNumber: string;
  accountHolder: string;
}): Promise<MitraWithdrawalRecord[]> {
  const storageKey = `sindar_mitra_withdrawals_${input.mitraCode}`;
  const entry: MitraWithdrawalRecord = {
    id: `WD-${Date.now().toString().slice(-6)}`,
    mitraCode: input.mitraCode,
    mitraName: input.mitraName,
    amount: input.amount,
    bank: input.bank,
    accountNumber: input.accountNumber,
    accountHolder: input.accountHolder,
    status: "Menunggu Proses Transfer",
    createdAt: new Date().toISOString(),
  };

  let updated: MitraWithdrawalRecord[] = [entry];
  if (typeof window !== "undefined") {
    try {
      const existing = JSON.parse(localStorage.getItem(storageKey) || "[]");
      updated = [entry, ...(Array.isArray(existing) ? existing : [])];
      localStorage.setItem(storageKey, JSON.stringify(updated));
    } catch {
      updated = [entry];
    }
  }

  if (isSupabaseConfigured && supabase) {
    try {
      await supabase.from("reviews").insert({
        destination_id: null,
        author_name: input.mitraName,
        rating: 5,
        date: new Date().toISOString().split("T")[0],
        comment: JSON.stringify({
          __mitra_withdraw__: true,
          ...entry,
        }),
      });
    } catch (err) {
      console.error("Supabase mitra withdrawal sync error:", err);
    }
  }

  return updated;
}

export function isTicketOwnedByMitra(params: {
  mitraCode: string;
  mitraName: string;
  mitraOwner?: string;
  destId?: string;
  destName?: string;
  organizerName?: string;
  ownedListingIds?: Set<string>;
}): boolean {
  const {
    mitraCode,
    mitraName,
    mitraOwner,
    destId,
    destName,
    organizerName,
    ownedListingIds,
  } = params;

  if (destId && ownedListingIds?.has(destId)) return true;

  const cleanBizName = (mitraName || "").trim().toLowerCase();
  const cleanOwner = (mitraOwner || "").trim().toLowerCase();
  const org = (organizerName || "").trim().toLowerCase();

  if (org && cleanBizName && (org.includes(cleanBizName) || cleanBizName.includes(org))) {
    return true;
  }
  if (org && cleanOwner.length >= 4 && org.includes(cleanOwner)) {
    return true;
  }
  if (
    mitraCode === "MIT-ST-0104" &&
    ((destId || "").toLowerCase().includes("holbung") || org.includes("pokdarwis"))
  ) {
    return true;
  }
  if (
    mitraCode === "MIT-ST-0482" &&
    ((destName || "").toLowerCase().includes("rura") || org.includes("rura"))
  ) {
    return true;
  }
  return false;
}

export async function fetchMitraWithdrawalsWithSync(
  mitraCode: string
): Promise<MitraWithdrawalRecord[]> {
  const storageKey = `sindar_mitra_withdrawals_${mitraCode}`;
  let localList: MitraWithdrawalRecord[] = [];
  if (typeof window !== "undefined") {
    try {
      const parsed = JSON.parse(localStorage.getItem(storageKey) || "[]");
      if (Array.isArray(parsed)) localList = parsed;
    } catch {
      localList = [];
    }
  }

  if (!isSupabaseConfigured || !supabase || !mitraCode) return localList;

  try {
    const { data, error } = await supabase
      .from("reviews")
      .select("comment, created_at")
      .is("destination_id", null)
      .order("created_at", { ascending: false })
      .limit(200);

    if (error || !Array.isArray(data)) return localList;

    const latestStatusById = new Map<string, string>();
    const remoteList: MitraWithdrawalRecord[] = [];

    for (const row of data) {
      if (typeof row.comment !== "string" || !row.comment.startsWith("{")) continue;
      try {
        const parsed = JSON.parse(row.comment);
        if (parsed?.__mitra_withdraw_status__ && parsed.withdrawId && parsed.status) {
          if (!latestStatusById.has(parsed.withdrawId)) {
            latestStatusById.set(parsed.withdrawId, parsed.status);
          }
        } else if (parsed?.__mitra_withdraw__ && parsed.mitraCode === mitraCode && parsed.id) {
          remoteList.push({
            id: parsed.id,
            mitraCode: parsed.mitraCode,
            mitraName: parsed.mitraName || "Mitra SINDAR TOBA",
            amount: Number(parsed.amount) || 0,
            bank: parsed.bank || "Bank Sumut",
            accountNumber: parsed.accountNumber || "-",
            accountHolder: parsed.accountHolder || "-",
            status: parsed.status || "Menunggu Proses Transfer",
            createdAt: parsed.createdAt || row.created_at || new Date().toISOString(),
          });
        }
      } catch {
        // Ignore malformed JSON
      }
    }

    const byId = new Map<string, MitraWithdrawalRecord>();
    [...remoteList, ...localList].forEach((item) => {
      if (!byId.has(item.id)) {
        const override = latestStatusById.get(item.id);
        byId.set(item.id, override ? { ...item, status: override } : item);
      }
    });

    const merged = Array.from(byId.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(storageKey, JSON.stringify(merged));
      } catch {
        // Ignore
      }
    }
    return merged;
  } catch {
    return localList;
  }
}

export async function fetchAllWithdrawalsWithSync(): Promise<MitraWithdrawalRecord[]> {
  const localAll: MitraWithdrawalRecord[] = [];
  if (typeof window !== "undefined") {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith("sindar_mitra_withdrawals_")) {
          const parsed = JSON.parse(localStorage.getItem(k) || "[]");
          if (Array.isArray(parsed)) localAll.push(...parsed);
        }
      }
    } catch {
      // Ignore storage read errors
    }
  }

  if (!isSupabaseConfigured || !supabase) {
    return localAll.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  try {
    const { data, error } = await supabase
      .from("reviews")
      .select("comment, created_at")
      .is("destination_id", null)
      .order("created_at", { ascending: false })
      .limit(200);

    if (error || !Array.isArray(data)) return localAll;

    const latestStatusById = new Map<string, string>();
    const remoteList: MitraWithdrawalRecord[] = [];

    for (const row of data) {
      if (typeof row.comment !== "string" || !row.comment.startsWith("{")) continue;
      try {
        const parsed = JSON.parse(row.comment);
        if (parsed?.__mitra_withdraw_status__ && parsed.withdrawId && parsed.status) {
          if (!latestStatusById.has(parsed.withdrawId)) {
            latestStatusById.set(parsed.withdrawId, parsed.status);
          }
        } else if (parsed?.__mitra_withdraw__ && parsed.id) {
          remoteList.push({
            id: parsed.id,
            mitraCode: parsed.mitraCode || "-",
            mitraName: parsed.mitraName || "Mitra SINDAR TOBA",
            amount: Number(parsed.amount) || 0,
            bank: parsed.bank || "Bank Sumut",
            accountNumber: parsed.accountNumber || "-",
            accountHolder: parsed.accountHolder || "-",
            status: parsed.status || "Menunggu Proses Transfer",
            createdAt: parsed.createdAt || row.created_at || new Date().toISOString(),
          });
        }
      } catch {
        // Ignore malformed JSON
      }
    }

    const byId = new Map<string, MitraWithdrawalRecord>();
    [...remoteList, ...localAll].forEach((item) => {
      if (!byId.has(item.id)) {
        const override = latestStatusById.get(item.id);
        byId.set(item.id, override ? { ...item, status: override } : item);
      }
    });

    return Array.from(byId.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  } catch {
    return localAll;
  }
}

export async function updateMitraWithdrawalStatusWithSync(
  withdrawId: string,
  mitraCode: string,
  status: "Sudah Ditransfer" | "Ditolak"
): Promise<void> {
  if (typeof window !== "undefined" && mitraCode) {
    const storageKey = `sindar_mitra_withdrawals_${mitraCode}`;
    try {
      const existing = JSON.parse(localStorage.getItem(storageKey) || "[]");
      if (Array.isArray(existing)) {
        const updated = existing.map((w: any) =>
          w.id === withdrawId ? { ...w, status } : w
        );
        localStorage.setItem(storageKey, JSON.stringify(updated));
      }
    } catch {
      // Ignore
    }
  }

  if (isSupabaseConfigured && supabase) {
    try {
      await supabase.from("reviews").insert({
        destination_id: null,
        author_name: "Admin SINDAR TOBA",
        rating: 5,
        date: new Date().toISOString().split("T")[0],
        comment: JSON.stringify({
          __mitra_withdraw_status__: true,
          withdrawId,
          mitraCode,
          status,
          updatedAt: new Date().toISOString(),
        }),
      });
    } catch (err) {
      console.error("Supabase withdraw status sync error:", err);
    }
  }
}

export async function updateMitraProfileWithSync(
  mitraCode: string,
  mitraName: string,
  updates: MitraProfileOverrides
): Promise<void> {
  if (typeof window !== "undefined") {
    try {
      const currentRaw = localStorage.getItem("sindar_current_mitra");
      if (currentRaw) {
        const currentObj = JSON.parse(currentRaw);
        if (currentObj && currentObj.code === mitraCode) {
          const nextObj = {
            ...currentObj,
            ...(updates.owner !== undefined ? { owner: updates.owner } : {}),
            ...(updates.regency !== undefined ? { regency: updates.regency } : {}),
          };
          localStorage.setItem("sindar_current_mitra", JSON.stringify(nextObj));
        }
      }
      if (updates.gallery !== undefined) {
        localStorage.setItem(`sindar_mitra_gallery_${mitraCode}`, JSON.stringify(updates.gallery));
      }
      if (updates.qrisImage !== undefined) {
        if (updates.qrisImage) {
          localStorage.setItem(`sindar_mitra_qris_${mitraCode}`, updates.qrisImage);
          localStorage.setItem("sindar_mitra_qris_default", updates.qrisImage);
          localStorage.setItem("sindar_mitra_qris", updates.qrisImage);
        } else {
          localStorage.removeItem(`sindar_mitra_qris_${mitraCode}`);
          localStorage.removeItem("sindar_mitra_qris_default");
          localStorage.removeItem("sindar_mitra_qris");
        }
      }
    } catch (err) {
      console.error("Local mitra profile update error:", err);
    }
  }

  if (isSupabaseConfigured && supabase) {
    try {
      await supabase.from("reviews").insert({
        destination_id: null,
        author_name: mitraName || "Mitra SINDAR TOBA",
        rating: 5,
        date: new Date().toISOString().split("T")[0],
        comment: JSON.stringify({
          __mitra_profile_update__: true,
          mitraCode,
          ...updates,
          updatedAt: new Date().toISOString(),
        }),
      });
    } catch (err) {
      console.error("Supabase mitra profile update error:", err);
    }
  }
}

export async function fetchMitraProfileOverridesWithSync(
  mitraCode: string
): Promise<MitraProfileOverrides> {
  if (!isSupabaseConfigured || !supabase || !mitraCode) return {};
  try {
    const { data, error } = await supabase
      .from("reviews")
      .select("comment")
      .is("destination_id", null)
      .order("created_at", { ascending: false })
      .limit(150);

    if (error || !Array.isArray(data)) return {};

    const merged: MitraProfileOverrides = {};
    // Oldest-to-newest merge or newest-wins for each field
    for (const row of data) {
      if (typeof row.comment !== "string" || !row.comment.startsWith("{")) continue;
      try {
        const parsed = JSON.parse(row.comment);
        if (parsed?.__mitra_profile_update__ && parsed.mitraCode === mitraCode) {
          if (merged.owner === undefined && parsed.owner !== undefined) merged.owner = parsed.owner;
          if (merged.regency === undefined && parsed.regency !== undefined) merged.regency = parsed.regency;
          if (merged.gallery === undefined && Array.isArray(parsed.gallery)) merged.gallery = parsed.gallery;
          if (merged.qrisImage === undefined && parsed.qrisImage !== undefined) merged.qrisImage = parsed.qrisImage;
        }
      } catch {
        // Ignore malformed JSON
      }
    }
    return merged;
  } catch {
    return {};
  }
}
