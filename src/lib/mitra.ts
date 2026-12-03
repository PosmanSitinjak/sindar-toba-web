import { supabase, isSupabaseConfigured } from "@/lib/supabase";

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
}

const PARTNERS_STORAGE_KEY = "sindar_registered_partners";

export const DEFAULT_ADMIN_PARTNERS: RegisteredMitraRecord[] = [
  {
    id: "MTR-2026-081",
    code: "MIT-ST-0810",
    businessName: "Homestay Tao Silalahi",
    owner: "Jansen Silalahi",
    regency: "Dairi",
    category: "Homestay Tepi Danau",
    dateApplied: "12 Nov 2026",
    status: "Menunggu Verifikasi",
    nib: "91203049182",
  },
  {
    id: "MTR-2026-082",
    code: "MIT-ST-0820",
    businessName: "Sanggar Ulos Harungguan Tarutung",
    owner: "Inang Tiurma Hutabarat",
    regency: "Tapanuli Utara",
    category: "Kriya & Tenun",
    dateApplied: "11 Nov 2026",
    status: "Menunggu Verifikasi",
    nib: "81920194812",
  },
  {
    id: "MTR-2026-083",
    code: "MIT-ST-0830",
    businessName: "Tur Perahu Tradisional Solu Tipang",
    owner: "Maruba Purba",
    regency: "Humbang Hasundutan",
    category: "Transportasi Danau",
    dateApplied: "10 Nov 2026",
    status: "Menunggu Verifikasi",
    nib: "71029381923",
  },
  {
    id: "MTR-2026-079",
    code: "MIT-ST-0482",
    businessName: "Homestay Rura Batak Samosir",
    owner: "Mangatur Sitinjak",
    regency: "Samosir",
    category: "Homestay",
    dateApplied: "05 Nov 2026",
    status: "Disetujui",
    nib: "91827361920",
  },
];

export const PRESET_MITRA_LIST: MitraProfile[] = [
  {
    name: "Homestay Rura Batak & Tour Samosir",
    owner: "Mangatur Sitinjak",
    regency: "Kabupaten Samosir",
    code: "MIT-ST-0482",
    category: "Homestay & Penginapan",
    verifiedDate: "15 Januari 2024",
    bank: "Bank Sumut",
    accountNumber: "102.02.04.098124-1",
    accountHolder: "Mangatur Sitinjak",
    email: "homestay.rurabatak@gmail.com",
    balance: 0,
  },
  {
    name: "Pokdarwis Savana Bukit Holbung",
    owner: "Poltak Malau",
    regency: "Kabupaten Samosir",
    code: "MIT-ST-0104",
    category: "Geosite & Tiket Masuk",
    verifiedDate: "10 Maret 2024",
    bank: "Bank Sumut",
    accountNumber: "102.04.11.892110-3",
    accountHolder: "Pokdarwis Harian Boho",
    email: "pokdarwis.holbung@gmail.com",
    balance: 0,
  },
  {
    name: "Sentra Tenun Ulos Harungguan Meat",
    owner: "Nai Tiurma Tambunan",
    regency: "Kabupaten Toba",
    code: "MIT-ST-0238",
    category: "Kriya Tenun & Kerajinan",
    verifiedDate: "05 Mei 2024",
    bank: "Bank Mandiri",
    accountNumber: "107.00.198234-9",
    accountHolder: "Nai Tiurma Tambunan",
    email: "ulos.harungguan@gmail.com",
    balance: 0,
  },
  {
    name: "Kopi Arabika Organik Dolok Sipiak",
    owner: "Jogi Sihombing",
    regency: "Kabupaten Humbang Hasundutan",
    code: "MIT-ST-0319",
    category: "Kuliner & Agrowisata",
    verifiedDate: "20 Juni 2024",
    bank: "Bank Sumut",
    accountNumber: "102.05.22.449102-8",
    accountHolder: "Jogi Sihombing",
    email: "kopi.lintong@gmail.com",
    balance: 0,
  },
];

export function getStoredPartners(): RegisteredMitraRecord[] {
  if (typeof window === "undefined") return DEFAULT_ADMIN_PARTNERS;
  try {
    const raw = localStorage.getItem(PARTNERS_STORAGE_KEY);
    if (!raw) return DEFAULT_ADMIN_PARTNERS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_ADMIN_PARTNERS;
  } catch {
    return DEFAULT_ADMIN_PARTNERS;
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

    // Rows are sorted newest first -> first __mitra_status__ seen for a partnerId is latest
    for (const row of data) {
      if (typeof row.comment !== "string" || !row.comment.startsWith("{")) continue;
      try {
        const parsed = JSON.parse(row.comment);
        if (parsed?.__mitra_status__ && parsed.partnerId && parsed.status) {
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
    [...remotePartners, ...localList, ...DEFAULT_ADMIN_PARTNERS].forEach((p) => {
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
