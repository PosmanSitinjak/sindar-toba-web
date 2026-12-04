import { supabase, isSupabaseConfigured } from "@/lib/supabase";

export type AcquisitionChannel =
  | "Instagram"
  | "WhatsApp"
  | "TikTok"
  | "Referral Teman"
  | "Website Langsung"
  | "Komunitas / Forum";

export type FeedbackCategory =
  | "Produk & Layanan"
  | "Harga"
  | "Alur Pemesanan & UI"
  | "Pembayaran"
  | "Channel & Promosi";

export interface TransactionRecord {
  trxId: string;
  bookingCode: string;
  dateISO: string;
  dateFormatted: string;
  time: string;
  customerCode: string;
  traveler: string;
  customerEmail?: string;
  customerPhone?: string;
  item: string;
  quantity?: number;
  grossAmount: number;
  discountAmount: number;
  netAmount: number;
  amount: string;
  promoCode?: string;
  channel: string;
  acquisitionChannel: AcquisitionChannel;
  escrowStatus: string;
  referenceNote?: string;
  isRepeatBuyer?: boolean;
}

export interface CustomerFeedback {
  id: string;
  bookingCode: string;
  customerCode: string;
  customerName: string;
  product: string;
  rating: number;
  category: FeedbackCategory;
  comment: string;
  wouldRecommend: boolean;
  createdAt: string;
}

const CHANNEL_STORAGE_KEY = "sindar_acquisition_channel";
const FEEDBACK_STORAGE_KEY = "sindar_customer_feedbacks";
const TRANSACTIONS_STORAGE_KEY = "sindar_transactions";
const EXPENSES_STORAGE_KEY = "sindar_operational_expenses";

export type ExpenseCategory =
  | "Pencairan Mitra"
  | "Promosi & Konten"
  | "Operasional & Transport"
  | "Lainnya";

export interface ExpenseRecord {
  id: string;
  date: string;
  category: ExpenseCategory;
  description: string;
  amount: number;
  proofRef?: string;
  createdAt: string;
}

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  "Pencairan Mitra",
  "Promosi & Konten",
  "Operasional & Transport",
  "Lainnya",
];

export const ACQUISITION_CHANNELS: AcquisitionChannel[] = [
  "Instagram",
  "WhatsApp",
  "TikTok",
  "Referral Teman",
  "Website Langsung",
  "Komunitas / Forum",
];

export const FEEDBACK_CATEGORIES: FeedbackCategory[] = [
  "Produk & Layanan",
  "Harga",
  "Alur Pemesanan & UI",
  "Pembayaran",
  "Channel & Promosi",
];

/**
 * Generates a deterministic short customer code (e.g. CUS-4821)
 * from an email or phone identifier so repeat buyers are tracked accurately.
 */
export function generateCustomerCode(identifier: string): string {
  const clean = (identifier || "guest").trim().toLowerCase();
  let hash = 2166136261;
  for (let i = 0; i < clean.length; i++) {
    hash ^= clean.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const codeNum = (Math.abs(hash) % 9000) + 1000;
  return `CUS-${codeNum}`;
}

export function captureAcquisitionChannelFromUrl(): AcquisitionChannel {
  if (typeof window === "undefined") return "Website Langsung";
  try {
    const params = new URLSearchParams(window.location.search);
    const utm = (
      params.get("utm_source") ||
      params.get("utm_medium") ||
      params.get("src") ||
      params.get("source") ||
      params.get("channel") ||
      ""
    )
      .toLowerCase()
      .trim();
    const ref = params.get("ref");

    let detected: AcquisitionChannel | null = null;
    if (utm.includes("ig") || utm.includes("insta")) detected = "Instagram";
    else if (utm.includes("wa") || utm.includes("whats")) detected = "WhatsApp";
    else if (utm.includes("tiktok") || utm.includes("tt")) detected = "TikTok";
    else if (utm.includes("forum") || utm.includes("komunitas") || utm.includes("fb"))
      detected = "Komunitas / Forum";
    else if (ref || utm.includes("ref")) detected = "Referral Teman";

    if (detected) {
      sessionStorage.setItem(CHANNEL_STORAGE_KEY, detected);
      localStorage.setItem(CHANNEL_STORAGE_KEY, detected);
      return detected;
    }

    const storedSession = sessionStorage.getItem(CHANNEL_STORAGE_KEY) as AcquisitionChannel | null;
    if (storedSession && ACQUISITION_CHANNELS.includes(storedSession)) {
      return storedSession;
    }

    const storedLocal = localStorage.getItem(CHANNEL_STORAGE_KEY) as AcquisitionChannel | null;
    if (storedLocal && ACQUISITION_CHANNELS.includes(storedLocal)) {
      sessionStorage.setItem(CHANNEL_STORAGE_KEY, storedLocal);
      return storedLocal;
    }

    const docRef = (document.referrer || "").toLowerCase();
    if (docRef.includes("instagram.com") || docRef.includes("l.instagram.com")) {
      sessionStorage.setItem(CHANNEL_STORAGE_KEY, "Instagram");
      localStorage.setItem(CHANNEL_STORAGE_KEY, "Instagram");
      return "Instagram";
    }
    if (docRef.includes("tiktok.com")) {
      sessionStorage.setItem(CHANNEL_STORAGE_KEY, "TikTok");
      localStorage.setItem(CHANNEL_STORAGE_KEY, "TikTok");
      return "TikTok";
    }
    if (docRef.includes("whatsapp.com") || docRef.includes("wa.me")) {
      sessionStorage.setItem(CHANNEL_STORAGE_KEY, "WhatsApp");
      localStorage.setItem(CHANNEL_STORAGE_KEY, "WhatsApp");
      return "WhatsApp";
    }

    if (localStorage.getItem("sindar_applied_referral")) {
      return "Referral Teman";
    }
  } catch {
    // Ignore storage error
  }
  return "Website Langsung";
}

export function getSavedAcquisitionChannel(): AcquisitionChannel {
  if (typeof window === "undefined") return "Website Langsung";
  try {
    const storedSession = sessionStorage.getItem(CHANNEL_STORAGE_KEY) as AcquisitionChannel | null;
    if (storedSession && ACQUISITION_CHANNELS.includes(storedSession)) return storedSession;
    const storedLocal = localStorage.getItem(CHANNEL_STORAGE_KEY) as AcquisitionChannel | null;
    if (storedLocal && ACQUISITION_CHANNELS.includes(storedLocal)) return storedLocal;
  } catch {
    // Ignore
  }
  return "Website Langsung";
}

export function getStoredTransactions(): TransactionRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(TRANSACTIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function countCustomerOrders(emailOrPhone: string): number {
  if (typeof window === "undefined" || !emailOrPhone.trim()) return 0;
  const clean = emailOrPhone.trim().toLowerCase();
  const cleanDigits = clean.replace(/\D/g, "");
  const code = generateCustomerCode(clean);
  const transactions = getStoredTransactions();
  const trxCount = transactions.filter(
    (t) =>
      t.customerCode === code ||
      (t.customerEmail && t.customerEmail.toLowerCase() === clean) ||
      (cleanDigits.length >= 8 &&
        t.customerPhone &&
        t.customerPhone.replace(/\D/g, "") === cleanDigits)
  ).length;

  try {
    const tickets = JSON.parse(localStorage.getItem("sindar_purchased_tickets") || "[]");
    const tktCount = Array.isArray(tickets)
      ? tickets.filter(
          (t: any) =>
            (t.customerEmail && t.customerEmail.toLowerCase() === clean) ||
            (cleanDigits.length >= 8 &&
              t.customerPhone &&
              t.customerPhone.replace(/\D/g, "") === cleanDigits) ||
            t.customerCode === code
        ).length
      : 0;
    return Math.max(trxCount, tktCount);
  } catch {
    return trxCount;
  }
}

export function getStoredFeedbacks(): CustomerFeedback[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(FEEDBACK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomerFeedback(
  input: Omit<CustomerFeedback, "id" | "createdAt">
): CustomerFeedback {
  const entry: CustomerFeedback = {
    ...input,
    id: `FB-${Date.now().toString().slice(-6)}`,
    createdAt: new Date().toISOString(),
  };
  if (typeof window !== "undefined") {
    try {
      const existing = getStoredFeedbacks();
      const filtered = existing.filter((f) => f.bookingCode !== entry.bookingCode);
      localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify([entry, ...filtered]));
    } catch (err) {
      console.error("Failed to save customer feedback:", err);
    }
  }
  return entry;
}

export async function submitFeedbackWithSync(
  input: Omit<CustomerFeedback, "id" | "createdAt">
): Promise<CustomerFeedback> {
  const entry = saveCustomerFeedback(input);

  if (isSupabaseConfigured && supabase) {
    try {
      const packedComment = JSON.stringify({
        __feedback__: true,
        bookingCode: entry.bookingCode,
        customerCode: entry.customerCode,
        product: entry.product,
        category: entry.category,
        wouldRecommend: entry.wouldRecommend,
        comment: entry.comment,
      });

      await supabase.from("reviews").insert({
        destination_id: null,
        author_name: entry.customerName || "Wisatawan",
        rating: Math.max(1, Math.min(5, Math.round(entry.rating || 5))),
        date: new Date(entry.createdAt).toLocaleDateString("id-ID", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }),
        comment: packedComment,
      });
    } catch (err) {
      console.error("Supabase feedback sync error:", err);
    }
  }

  return entry;
}

export async function fetchAllFeedbacksWithSync(): Promise<CustomerFeedback[]> {
  const localList = getStoredFeedbacks();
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

    const remoteList: CustomerFeedback[] = [];
    for (const row of data) {
      if (typeof row.comment !== "string") continue;
      if (!row.comment.startsWith("{")) continue;
      try {
        const parsed = JSON.parse(row.comment);
        if (parsed && parsed.__feedback__) {
          remoteList.push({
            id: row.id || `FB-${parsed.bookingCode}`,
            bookingCode: parsed.bookingCode || "-",
            customerCode: parsed.customerCode || "-",
            customerName: row.author_name || "Wisatawan",
            product: parsed.product || "Layanan SINDAR TOBA",
            rating: Number(row.rating) || 5,
            category: parsed.category || "Produk & Layanan",
            comment: parsed.comment || "",
            wouldRecommend: Boolean(parsed.wouldRecommend),
            createdAt: row.created_at || new Date().toISOString(),
          });
        }
      } catch {
        // Ignore non-feedback reviews
      }
    }

    const byBooking = new Map<string, CustomerFeedback>();
    remoteList.forEach((f) => {
      if (!byBooking.has(f.bookingCode)) byBooking.set(f.bookingCode, f);
    });
    localList.forEach((f) => {
      if (!byBooking.has(f.bookingCode)) byBooking.set(f.bookingCode, f);
    });

    return Array.from(byBooking.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  } catch {
    return localList;
  }
}

export function getStoredExpenses(): ExpenseRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(EXPENSES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveExpenseRecord(
  input: Omit<ExpenseRecord, "id" | "createdAt">
): ExpenseRecord[] {
  const entry: ExpenseRecord = {
    ...input,
    id: `EXP-${Date.now().toString().slice(-6)}`,
    createdAt: new Date().toISOString(),
  };
  const updated = [entry, ...getStoredExpenses()];
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(EXPENSES_STORAGE_KEY, JSON.stringify(updated));
    } catch (err) {
      console.error("Failed to save expense:", err);
    }
  }
  return updated;
}

export function deleteExpenseRecord(id: string): ExpenseRecord[] {
  const updated = getStoredExpenses().filter((e) => e.id !== id);
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(EXPENSES_STORAGE_KEY, JSON.stringify(updated));
    } catch (err) {
      console.error("Failed to delete expense:", err);
    }
  }
  return updated;
}

export async function saveExpenseWithSync(
  input: Omit<ExpenseRecord, "id" | "createdAt">
): Promise<ExpenseRecord[]> {
  const updated = saveExpenseRecord(input);
  const created = updated[0];

  if (created && typeof window !== "undefined") {
    try {
      const res = await fetch("/api/admin/operations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "expense_add", expense: created }),
      });
      if (res.ok) return updated;
    } catch {
      // Fallback below
    }
  }

  if (created && isSupabaseConfigured && supabase) {
    try {
      await supabase.from("reviews").insert({
        destination_id: null,
        author_name: "Admin SINDAR TOBA",
        rating: 5,
        date: created.date,
        comment: JSON.stringify({
          __expense__: true,
          ...created,
        }),
      });
    } catch (err) {
      console.error("Supabase expense sync error:", err);
    }
  }

  return updated;
}

export async function deleteExpenseWithSync(id: string): Promise<ExpenseRecord[]> {
  const updated = deleteExpenseRecord(id);

  if (typeof window !== "undefined") {
    try {
      const res = await fetch("/api/admin/operations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "expense_delete", id }),
      });
      if (res.ok) return updated;
    } catch {
      // Fallback below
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
          __expense_delete__: true,
          targetId: id,
        }),
      });
    } catch (err) {
      console.error("Supabase expense delete sync error:", err);
    }
  }

  return updated;
}

export async function fetchAllExpensesWithSync(): Promise<ExpenseRecord[]> {
  const localList = getStoredExpenses();

  if (typeof window !== "undefined") {
    try {
      const res = await fetch("/api/admin/operations?resource=expenses");
      if (res.ok) {
        const json = await res.json();
        if (json?.ok && Array.isArray(json.expenses) && json.expenses.length > 0) {
          localStorage.setItem(EXPENSES_STORAGE_KEY, JSON.stringify(json.expenses));
          return json.expenses;
        }
      }
    } catch {
      // Fallback to direct/reviews read if table not yet migrated
    }
  }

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

    const deletedIds = new Set<string>();
    const remoteList: ExpenseRecord[] = [];

    for (const row of data) {
      if (typeof row.comment !== "string" || !row.comment.startsWith("{")) continue;
      try {
        const parsed = JSON.parse(row.comment);
        if (parsed?.__expense_delete__ && parsed.targetId) {
          deletedIds.add(String(parsed.targetId));
        } else if (parsed?.__expense__ && parsed.id) {
          remoteList.push({
            id: String(parsed.id),
            date: parsed.date || row.date || "-",
            category: parsed.category || "Lainnya",
            description: parsed.description || "-",
            amount: Number(parsed.amount) || 0,
            proofRef: parsed.proofRef || "-",
            createdAt: parsed.createdAt || row.created_at || new Date().toISOString(),
          });
        }
      } catch {
        // Ignore malformed JSON
      }
    }

    const mergedMap = new Map<string, ExpenseRecord>();
    [...remoteList, ...localList].forEach((exp) => {
      if (!deletedIds.has(exp.id) && !mergedMap.has(exp.id)) {
        mergedMap.set(exp.id, exp);
      }
    });

    const merged = Array.from(mergedMap.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(EXPENSES_STORAGE_KEY, JSON.stringify(merged));
      } catch {
        // Ignore storage error
      }
    }

    return merged;
  } catch {
    return localList;
  }
}

export function parseRupiah(val: string | number | undefined): number {
  if (typeof val === "number" && !Number.isNaN(val)) return val;
  if (!val) return 0;
  const digits = String(val).replace(/[^\d]/g, "");
  return parseInt(digits, 10) || 0;
}

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCsvFile(filename: string, headers: string[], rows: unknown[][]) {
  if (typeof window === "undefined") return;
  const csvLines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  const blob = new Blob(["\uFEFF" + csvLines.join("\r\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export interface AdminActivityRecord {
  id: string;
  staffName: string;
  action: string;
  target: string;
  createdAt: string;
}

export interface WeatherAlertState {
  active: boolean;
  message: string;
  updatedBy?: string;
  updatedAt: string;
}

const ADMIN_ACTIVITIES_KEY = "sindar_admin_activities";
const WEATHER_ALERT_KEY = "sindar_weather_alert";

export const DEFAULT_WEATHER_MESSAGE =
  "Angin kencang terpantau di perairan Parapat & Samosir. Seluruh kapal solu & feri dihimbau waspada.";

export async function logAdminActivityWithSync(input: {
  staffName: string;
  action: string;
  target: string;
}): Promise<AdminActivityRecord[]> {
  const entry: AdminActivityRecord = {
    id: `ACT-${Date.now().toString().slice(-6)}`,
    staffName: input.staffName.trim() || "Admin SINDAR TOBA",
    action: input.action,
    target: input.target,
    createdAt: new Date().toISOString(),
  };

  let updated: AdminActivityRecord[] = [entry];
  if (typeof window !== "undefined") {
    try {
      const existing = JSON.parse(localStorage.getItem(ADMIN_ACTIVITIES_KEY) || "[]");
      updated = [entry, ...(Array.isArray(existing) ? existing : [])].slice(0, 100);
      localStorage.setItem(ADMIN_ACTIVITIES_KEY, JSON.stringify(updated));
    } catch {
      updated = [entry];
    }

    try {
      const res = await fetch("/api/admin/operations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "audit_log", entry }),
      });
      if (res.ok) return updated;
    } catch {
      // Fallback below
    }
  }

  if (isSupabaseConfigured && supabase) {
    try {
      await supabase.from("reviews").insert({
        destination_id: null,
        author_name: entry.staffName,
        rating: 5,
        date: new Date().toISOString().split("T")[0],
        comment: JSON.stringify({
          __admin_activity__: true,
          ...entry,
        }),
      });
    } catch (err) {
      console.error("Supabase admin activity sync error:", err);
    }
  }

  return updated;
}

export async function fetchAdminActivitiesWithSync(): Promise<AdminActivityRecord[]> {
  let localList: AdminActivityRecord[] = [];
  if (typeof window !== "undefined") {
    try {
      const parsed = JSON.parse(localStorage.getItem(ADMIN_ACTIVITIES_KEY) || "[]");
      if (Array.isArray(parsed)) localList = parsed;
    } catch {
      localList = [];
    }

    try {
      const res = await fetch("/api/admin/operations?resource=logs");
      if (res.ok) {
        const json = await res.json();
        if (json?.ok && Array.isArray(json.logs) && json.logs.length > 0) {
          localStorage.setItem(ADMIN_ACTIVITIES_KEY, JSON.stringify(json.logs));
          return json.logs;
        }
      }
    } catch {
      // Fallback below
    }
  }

  if (!isSupabaseConfigured || !supabase) return localList;

  try {
    const { data, error } = await supabase
      .from("reviews")
      .select("comment, created_at")
      .is("destination_id", null)
      .order("created_at", { ascending: false })
      .limit(150);

    if (error || !Array.isArray(data)) return localList;

    const remoteList: AdminActivityRecord[] = [];
    for (const row of data) {
      if (typeof row.comment !== "string" || !row.comment.startsWith("{")) continue;
      try {
        const parsed = JSON.parse(row.comment);
        if (parsed?.__admin_activity__ && parsed.id) {
          remoteList.push({
            id: String(parsed.id),
            staffName: parsed.staffName || "Admin SINDAR TOBA",
            action: parsed.action || "Aksi Operasional",
            target: parsed.target || "-",
            createdAt: parsed.createdAt || row.created_at || new Date().toISOString(),
          });
        }
      } catch {
        // Ignore malformed JSON
      }
    }

    const byId = new Map<string, AdminActivityRecord>();
    [...remoteList, ...localList].forEach((item) => {
      if (!byId.has(item.id)) byId.set(item.id, item);
    });

    const merged = Array.from(byId.values())
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 100);

    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(ADMIN_ACTIVITIES_KEY, JSON.stringify(merged));
      } catch {
        // Ignore
      }
    }
    return merged;
  } catch {
    return localList;
  }
}

export async function saveWeatherAlertWithSync(input: {
  active: boolean;
  message?: string;
  updatedBy?: string;
}): Promise<WeatherAlertState> {
  const state: WeatherAlertState = {
    active: input.active,
    message: input.message?.trim() || DEFAULT_WEATHER_MESSAGE,
    updatedBy: input.updatedBy || "Admin SINDAR TOBA",
    updatedAt: new Date().toISOString(),
  };

  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(WEATHER_ALERT_KEY, JSON.stringify(state));
    } catch {
      // Ignore
    }

    try {
      const res = await fetch("/api/admin/operations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          op: "weather_alert",
          active: state.active,
          message: state.message,
          updatedBy: state.updatedBy,
        }),
      });
      if (res.ok) return state;
    } catch {
      // Fallback below
    }
  }

  if (isSupabaseConfigured && supabase) {
    try {
      await supabase.from("reviews").insert({
        destination_id: null,
        author_name: state.updatedBy || "Admin SINDAR TOBA",
        rating: 5,
        date: new Date().toISOString().split("T")[0],
        comment: JSON.stringify({
          __weather_alert__: true,
          ...state,
        }),
      });
    } catch (err) {
      console.error("Supabase weather alert sync error:", err);
    }
  }

  return state;
}

export async function fetchWeatherAlertWithSync(): Promise<WeatherAlertState> {
  let localState: WeatherAlertState = {
    active: false,
    message: DEFAULT_WEATHER_MESSAGE,
    updatedAt: "",
  };

  if (typeof window !== "undefined") {
    try {
      const parsed = JSON.parse(localStorage.getItem(WEATHER_ALERT_KEY) || "null");
      if (parsed && typeof parsed.active === "boolean") {
        localState = parsed;
      }
    } catch {
      // Ignore
    }
  }

  if (!isSupabaseConfigured || !supabase) return localState;

  try {
    // 1. Baca dari tabel app_settings terlebih dahulu
    const { data: settingRow, error: settingErr } = await supabase
      .from("app_settings")
      .select("value")
      .eq("key", "weather_alert")
      .maybeSingle();

    if (!settingErr && settingRow?.value && typeof settingRow.value.active === "boolean") {
      const remoteState: WeatherAlertState = {
        active: Boolean(settingRow.value.active),
        message: settingRow.value.message || DEFAULT_WEATHER_MESSAGE,
        updatedBy: settingRow.value.updatedBy || "Admin SINDAR TOBA",
        updatedAt: settingRow.value.updatedAt || "",
      };
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(WEATHER_ALERT_KEY, JSON.stringify(remoteState));
        } catch {
          // Ignore
        }
      }
      return remoteState;
    }

    // 2. Fallback transisi membaca reviews
    const { data, error } = await supabase
      .from("reviews")
      .select("comment")
      .is("destination_id", null)
      .order("created_at", { ascending: false })
      .limit(100);

    if (error || !Array.isArray(data)) return localState;

    for (const row of data) {
      if (typeof row.comment !== "string" || !row.comment.startsWith("{")) continue;
      try {
        const parsed = JSON.parse(row.comment);
        if (parsed?.__weather_alert__ && typeof parsed.active === "boolean") {
          const remoteState: WeatherAlertState = {
            active: parsed.active,
            message: parsed.message || DEFAULT_WEATHER_MESSAGE,
            updatedBy: parsed.updatedBy || "Admin SINDAR TOBA",
            updatedAt: parsed.updatedAt || "",
          };
          if (typeof window !== "undefined") {
            try {
              localStorage.setItem(WEATHER_ALERT_KEY, JSON.stringify(remoteState));
            } catch {
              // Ignore
            }
          }
          return remoteState;
        }
      } catch {
        // Ignore malformed JSON
      }
    }
    return localState;
  } catch {
    return localState;
  }
}
