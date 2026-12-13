import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { hashPassword, normalizePhone } from "@/lib/auth";
import { CURATED_PARTNERS_SEED } from "@/lib/curatedCatalog";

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

export const DEFAULT_ADMIN_PARTNERS: RegisteredMitraRecord[] = CURATED_PARTNERS_SEED.map(
  (p) => ({
    id: p.id,
    code: p.code,
    businessName: p.businessName,
    owner: p.owner,
    regency: p.regency,
    category: p.category,
    dateApplied: p.dateApplied,
    status: p.status,
    nib: p.nib,
    email: p.email,
    phone: p.phone,
  })
);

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
      localStorage.removeItem("sindar_partners_cleared");
      const current = getStoredPartners();
      const updated = [entry, ...current.filter((p) => p.code !== entry.code)];
      localStorage.setItem(PARTNERS_STORAGE_KEY, JSON.stringify(updated));
    } catch (err) {
      console.error("Failed to save local partner:", err);
    }
  }

  if (isSupabaseConfigured && supabase) {
    try {
      const { error } = await supabase.from("partners").insert({
        id: entry.id,
        code: entry.code,
        business_name: entry.businessName,
        owner: entry.owner,
        regency: entry.regency,
        category: entry.category,
        date_applied: entry.dateApplied,
        status: entry.status,
        nib: entry.nib || null,
        email: entry.email || null,
        phone: entry.phone || null,
        bank: entry.bank || null,
        account_number: entry.accountNumber || null,
        account_holder: entry.accountHolder || null,
        password_digest: entry.passwordDigest || null,
      });

      if (error) {
        // Fallback ke reviews bila tabel partners belum dimigrasi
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
      }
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
  const localPartners = getStoredPartners();
  const basePartners =
    localPartners.length > 0 ? localPartners : DEFAULT_ADMIN_PARTNERS;
  const updated = basePartners.map((p) =>
    p.id === partnerId ? { ...p, status } : p
  );

  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(PARTNERS_STORAGE_KEY, JSON.stringify(updated));
    } catch (err) {
      console.error("Failed to update local partner status:", err);
    }

    try {
      const res = await fetch("/api/admin/partners", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ partnerId, status }),
      });
      if (res.ok) return updated;
    } catch {
      // Fallback below if called outside authenticated session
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
  const clearedByAdmin =
    typeof window !== "undefined" &&
    localStorage.getItem("sindar_partners_cleared") === "1";
  const effectiveFallback =
    localList.length > 0 ? localList : clearedByAdmin ? [] : DEFAULT_ADMIN_PARTNERS;
  if (!isSupabaseConfigured || !supabase) {
    return effectiveFallback;
  }

  try {
    // 1. Utamakan tabel PostgreSQL resmi public.partners bila sudah dimigrasi
    const { data: partnersData, error: partnersErr } = await supabase
      .from("partners")
      .select("*")
      .order("created_at", { ascending: false });

    if (!partnersErr && Array.isArray(partnersData)) {
      if (partnersData.length === 0) {
        return effectiveFallback;
      }
      const curatedByCode = new Map(
        DEFAULT_ADMIN_PARTNERS.map((p) => [p.code.toUpperCase(), p])
      );
      const mapped: RegisteredMitraRecord[] = partnersData.map((r: any) => {
        const codeUpper = String(r.code || "").toUpperCase();
        const curated = curatedByCode.get(codeUpper);
        return {
          id: String(r.id),
          code: String(r.code),
          businessName: r.business_name || curated?.businessName || "-",
          owner: r.owner || curated?.owner || "-",
          regency: r.regency || curated?.regency || "Samosir",
          category: r.category || curated?.category || "Wisata",
          dateApplied: r.date_applied || curated?.dateApplied || "-",
          status: r.status || curated?.status || "Menunggu Verifikasi",
          nib: r.nib || curated?.nib || "",
          email: r.email || curated?.email || undefined,
          phone: r.phone || curated?.phone || undefined,
          bank: r.bank || undefined,
          accountNumber: r.account_number || undefined,
          accountHolder: r.account_holder || undefined,
          passwordDigest: r.password_digest || undefined,
        };
      });

      const seenCodes = new Set(mapped.map((m) => m.code.toUpperCase()));
      const merged = clearedByAdmin
        ? mapped
        : [
            ...mapped,
            ...DEFAULT_ADMIN_PARTNERS.filter(
              (p) => !seenCodes.has(p.code.toUpperCase())
            ),
          ];

      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(PARTNERS_STORAGE_KEY, JSON.stringify(merged));
        } catch {
          // Ignore storage error
        }
      }
      return merged;
    }

    // 2. Fallback transisi membaca reviews JSON sebelum SQL migration dijalankan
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

    return merged.length > 0 ? merged : effectiveFallback;
  } catch {
    return effectiveFallback;
  }
}

export async function deleteMitraWithSync(
  partnerId: string,
  partnerCode?: string
): Promise<RegisteredMitraRecord[]> {
  const localPartners = getStoredPartners();
  const basePartners =
    localPartners.length > 0 ? localPartners : DEFAULT_ADMIN_PARTNERS;
  const updated = basePartners.filter(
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

    try {
      const res = await fetch("/api/admin/partners", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ partnerId, partnerCode }),
      });
      if (res.ok) return updated;
    } catch {
      // Fallback if network error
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
      localStorage.setItem("sindar_partners_cleared", "1");
      logoutMitraSession();
    } catch {
      // Ignore storage error
    }

    try {
      await fetch("/api/admin/partners", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true, codes }),
      });
    } catch {
      // Ignore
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
    const phoneMatch =
      normPhone.length >= 8 &&
      Boolean(p.phone) &&
      String(p.phone)
        .split(/[\/,]/)
        .some((part) => normalizePhone(part) === normPhone);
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

export async function resetMitraPassword(input: {
  identifier: string;
  newPassword: string;
}): Promise<{ ok: boolean; error?: string }> {
  const cleanId = input.identifier.trim().toLowerCase();
  const normPhone = normalizePhone(input.identifier);
  if (input.newPassword.length < 8) {
    return { ok: false, error: "Kata sandi baru minimal 8 karakter." };
  }

  const digest = await hashPassword(input.newPassword);
  const stored = getStoredPartners();
  const baseList = stored.length > 0 ? stored : DEFAULT_ADMIN_PARTNERS;

  let matchedAny = false;
  const updated = baseList.map((p) => {
    const emailMatch = p.email && p.email.trim().toLowerCase() === cleanId;
    const phoneMatch =
      normPhone.length >= 8 &&
      Boolean(p.phone) &&
      String(p.phone)
        .split(/[\/,]/)
        .some((part) => normalizePhone(part) === normPhone);
    const codeMatch = p.code.toUpperCase() === cleanId.toUpperCase();
    if (emailMatch || phoneMatch || codeMatch) {
      matchedAny = true;
      return { ...p, passwordDigest: digest };
    }
    return p;
  });

  if (!matchedAny) {
    return {
      ok: false,
      error: "Akun mitra tidak ditemukan pada direktori. Periksa email, WhatsApp, atau kode mitra Anda.",
    };
  }

  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(PARTNERS_STORAGE_KEY, JSON.stringify(updated));
      window.dispatchEvent(new Event("sindar_mitra_changed"));
    } catch (err) {
      console.error("Failed updating local mitra password:", err);
    }
  }

  return { ok: true };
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
      const { error } = await supabase.from("withdrawals").insert({
        id: entry.id,
        mitra_code: entry.mitraCode,
        mitra_name: entry.mitraName,
        amount: entry.amount,
        bank: entry.bank,
        account_number: entry.accountNumber,
        account_holder: entry.accountHolder,
        status: entry.status,
        created_at: entry.createdAt,
      });

      if (error) {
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
      }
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
    // 1. Utamakan tabel PostgreSQL resmi public.withdrawals bila sudah dimigrasi
    const { data: wdRows, error: wdErr } = await supabase
      .from("withdrawals")
      .select("*")
      .eq("mitra_code", mitraCode)
      .order("created_at", { ascending: false })
      .limit(200);

    if (!wdErr && Array.isArray(wdRows)) {
      const mapped: MitraWithdrawalRecord[] = wdRows.map((r: any) => ({
        id: String(r.id),
        mitraCode: String(r.mitra_code),
        mitraName: r.mitra_name || "Mitra SINDAR TOBA",
        amount: Number(r.amount) || 0,
        bank: r.bank || "Bank Sumut",
        accountNumber: r.account_number || "-",
        accountHolder: r.account_holder || "-",
        status: r.status || "Menunggu Proses Transfer",
        createdAt: r.created_at || new Date().toISOString(),
      }));
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(storageKey, JSON.stringify(mapped));
        } catch {
          // Ignore
        }
      }
      return mapped;
    }

    // 2. Fallback transisi membaca reviews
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
    // 1. Utamakan tabel PostgreSQL resmi public.withdrawals bila sudah dimigrasi
    const { data: wdRows, error: wdErr } = await supabase
      .from("withdrawals")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);

    if (!wdErr && Array.isArray(wdRows)) {
      return wdRows.map((r: any) => ({
        id: String(r.id),
        mitraCode: String(r.mitra_code || "-"),
        mitraName: r.mitra_name || "Mitra SINDAR TOBA",
        amount: Number(r.amount) || 0,
        bank: r.bank || "Bank Sumut",
        accountNumber: r.account_number || "-",
        accountHolder: r.account_holder || "-",
        status: r.status || "Menunggu Proses Transfer",
        createdAt: r.created_at || new Date().toISOString(),
      }));
    }

    // 2. Fallback transisi membaca reviews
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
): Promise<{ ok: boolean; error?: string }> {
  if (typeof window !== "undefined") {
    try {
      const res = await fetch("/api/admin/operations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          op: "withdrawal_status",
          withdrawId,
          mitraCode,
          status,
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.ok) {
        if (mitraCode) {
          const storageKey = `sindar_mitra_withdrawals_${mitraCode}`;
          try {
            const existing = JSON.parse(localStorage.getItem(storageKey) || "[]");
            if (Array.isArray(existing)) {
              localStorage.setItem(
                storageKey,
                JSON.stringify(
                  existing.map((w: any) =>
                    w.id === withdrawId ? { ...w, status } : w
                  )
                )
              );
            }
          } catch {
            // Ignore
          }
        }
        return { ok: true };
      }
      if (res.status === 401 || res.status === 403) {
        return {
          ok: false,
          error: json?.error || "Sesi Admin berakhir. Silakan login ulang.",
        };
      }
      if (res.status < 500) {
        return { ok: false, error: json?.error || "Gagal memperbarui status pencairan." };
      }
    } catch {
      // Fallback below only if server route unreachable locally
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
          __mitra_withdraw_status__: true,
          withdrawId,
          mitraCode,
          status,
          updatedAt: new Date().toISOString(),
        }),
      });
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    } catch (err: any) {
      console.error("Supabase withdraw status sync error:", err);
      return { ok: false, error: err?.message || "Gagal menyinkronkan status pencairan." };
    }
  }
  return { ok: true };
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

    try {
      const res = await fetch("/api/mitra/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      if (res.ok) return;
    } catch {
      // Fallback below
    }
  }

  if (isSupabaseConfigured && supabase) {
    try {
      const partnerPatch: Record<string, any> = {
        updated_at: new Date().toISOString(),
      };
      if (updates.owner !== undefined) partnerPatch.owner = updates.owner;
      if (updates.regency !== undefined) partnerPatch.regency = updates.regency;
      if (updates.gallery !== undefined) partnerPatch.gallery = updates.gallery;
      if (updates.qrisImage !== undefined) partnerPatch.qris_image = updates.qrisImage;

      const { error } = await supabase
        .from("partners")
        .update(partnerPatch)
        .eq("code", mitraCode);

      if (error) {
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
      }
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
    // 1. Utamakan kolom tabel PostgreSQL public.partners bila sudah dimigrasi
    const { data: partnerRow, error: partnerErr } = await supabase
      .from("partners")
      .select("owner, regency, gallery, qris_image")
      .eq("code", mitraCode)
      .maybeSingle();

    if (!partnerErr && partnerRow) {
      const res: MitraProfileOverrides = {};
      if (partnerRow.owner) res.owner = partnerRow.owner;
      if (partnerRow.regency) res.regency = partnerRow.regency;
      if (Array.isArray(partnerRow.gallery) && partnerRow.gallery.length > 0) {
        res.gallery = partnerRow.gallery;
      }
      if (partnerRow.qris_image !== undefined && partnerRow.qris_image !== null) {
        res.qrisImage = partnerRow.qris_image;
      }
      return res;
    }

    // 2. Fallback transisi membaca reviews
    const { data, error } = await supabase
      .from("reviews")
      .select("comment")
      .is("destination_id", null)
      .order("created_at", { ascending: false })
      .limit(150);

    if (error || !Array.isArray(data)) return {};

    const merged: MitraProfileOverrides = {};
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
