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
  const code = generateCustomerCode(clean);
  const transactions = getStoredTransactions();
  const trxCount = transactions.filter(
    (t) =>
      t.customerCode === code ||
      (t.customerEmail && t.customerEmail.toLowerCase() === clean) ||
      (t.customerPhone && t.customerPhone.replace(/\D/g, "") === clean.replace(/\D/g, ""))
  ).length;

  try {
    const tickets = JSON.parse(localStorage.getItem("sindar_purchased_tickets") || "[]");
    const tktCount = Array.isArray(tickets)
      ? tickets.filter(
          (t: any) =>
            !t.customerEmail ||
            t.customerEmail.toLowerCase() === clean ||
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
