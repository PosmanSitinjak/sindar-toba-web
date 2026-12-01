export const SITE_CONFIG = {
  brandName: "SINDAR TOBA",
  tagline: "Dari Toba, Untuk Masa Depan",
  whatsappNumber:
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "6281260002026",
  whatsappDisplay:
    process.env.NEXT_PUBLIC_WHATSAPP_DISPLAY || "+62 812-6000-2026",
  email: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "halo@sindartoba.id",
  instagramUrl:
    process.env.NEXT_PUBLIC_INSTAGRAM_URL || "https://instagram.com/sindartoba",
  instagramHandle: "@sindartoba",
  facebookUrl:
    process.env.NEXT_PUBLIC_FACEBOOK_URL || "https://facebook.com/sindartoba",
  youtubeUrl:
    process.env.NEXT_PUBLIC_YOUTUBE_URL || "https://youtube.com/@sindartoba",
  siteUrl:
    process.env.NEXT_PUBLIC_SITE_URL || "https://sindar-toba-web.vercel.app",
};

export interface PromoRule {
  code: string;
  label: string;
  type: "percent" | "fixed";
  value: number;
  minAmount: number;
  repeatBuyerOnly?: boolean;
}

export const PROMO_CODES: Record<string, PromoRule> = {
  REPEAT15: {
    code: "REPEAT15",
    label: "Diskon 15% Pelanggan Setia (Repeat Buyer)",
    type: "percent",
    value: 15,
    minAmount: 10000,
    repeatBuyerOnly: true,
  },
  TOBA10: {
    code: "TOBA10",
    label: "Diskon 10% Eksplorasi Kaldera",
    type: "percent",
    value: 10,
    minAmount: 15000,
  },
  WELCOME5K: {
    code: "WELCOME5K",
    label: "Potongan Rp 5.000 Transaksi Pertama",
    type: "fixed",
    value: 5000,
    minAmount: 20000,
  },
};

export function evaluatePromoCode(
  rawCode: string,
  subtotal: number,
  isRepeatBuyer: boolean
): { valid: boolean; discount: number; rule?: PromoRule; message: string } {
  const clean = rawCode.trim().toUpperCase();
  if (!clean) {
    return { valid: false, discount: 0, message: "Masukkan kode promo." };
  }
  const rule = PROMO_CODES[clean];
  if (!rule) {
    return {
      valid: false,
      discount: 0,
      message: "Kode promo tidak ditemukan. Coba TOBA10, WELCOME5K, atau REPEAT15.",
    };
  }
  if (rule.repeatBuyerOnly && !isRepeatBuyer) {
    return {
      valid: false,
      discount: 0,
      message:
        "Kode REPEAT15 khusus untuk pelanggan yang sudah pernah bertransaksi sebelumnya.",
    };
  }
  if (subtotal < rule.minAmount) {
    return {
      valid: false,
      discount: 0,
      message: `Minimal transaksi Rp ${rule.minAmount.toLocaleString("id-ID")} untuk kode ${rule.code}.`,
    };
  }
  const discount =
    rule.type === "percent"
      ? Math.round((subtotal * rule.value) / 100)
      : Math.min(rule.value, subtotal);

  return {
    valid: true,
    discount,
    rule,
    message: `${rule.label} diterapkan (-Rp ${discount.toLocaleString("id-ID")}).`,
  };
}
