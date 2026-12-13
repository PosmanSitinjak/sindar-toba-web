import { NextRequest, NextResponse } from "next/server";
import { evaluatePromoCode } from "@/lib/config";
import { getSupabaseServerClient } from "@/lib/supabaseAdmin";
import { unpackTicketAddons } from "@/lib/ticketMeta";

type PaymentChannel = "qris" | "va_sumut" | "va_mandiri" | "va_bca";

interface CheckoutPayload {
  orderId: string;
  amount: number;
  grossAmount?: number;
  promoCode?: string;
  referralCode?: string;
  isRepeatBuyer?: boolean;
  itemTitle: string;
  quantity: number;
  customerName: string;
  customerEmail?: string;
  customerPhone: string;
  paymentMethod: PaymentChannel;
}

const CHANNEL_TO_MIDTRANS: Record<PaymentChannel, string[]> = {
  qris: ["other_qris", "gopay", "shopeepay"],
  va_bca: ["bca_va"],
  va_mandiri: ["echannel"],
  va_sumut: ["permata_va", "bni_va", "bri_va"],
};

async function checkServerRepeatBuyer(
  customerEmail?: string,
  customerPhone?: string
): Promise<boolean> {
  const supabaseAdmin = getSupabaseServerClient();
  if (!supabaseAdmin) return false;
  const cleanEmail = (customerEmail || "").trim().toLowerCase();
  const cleanPhone = (customerPhone || "").replace(/\D/g, "");
  if (!cleanEmail && cleanPhone.length < 8) return false;

  try {
    const { data, error } = await supabaseAdmin
      .from("tickets")
      .select("addons, status")
      .order("created_at", { ascending: false })
      .limit(120);
    if (error || !Array.isArray(data)) return false;

    return data.some((row: any) => {
      if (String(row.status || "").toLowerCase().includes("ditolak")) return false;
      const { meta } = unpackTicketAddons(row.addons);
      if (cleanEmail && meta.customerEmail?.trim().toLowerCase() === cleanEmail) {
        return true;
      }
      if (
        cleanPhone.length >= 8 &&
        meta.customerPhone?.replace(/\D/g, "") === cleanPhone
      ) {
        return true;
      }
      return false;
    });
  } catch {
    return false;
  }
}

async function checkServerReferralValid(rawRef?: string): Promise<boolean> {
  const clean = (rawRef || "").trim().toUpperCase();
  if (!clean || !/^TOBA-[A-Z0-9]{2,16}$/.test(clean)) return false;
  const supabaseAdmin = getSupabaseServerClient();
  if (!supabaseAdmin) return true;
  try {
    const { data } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("referral_code", clean)
      .maybeSingle();
    return Boolean(data?.id);
  } catch {
    return true;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as CheckoutPayload;
    const {
      orderId,
      amount,
      grossAmount,
      promoCode,
      referralCode,
      isRepeatBuyer,
      itemTitle,
      quantity,
      customerName,
      customerEmail,
      customerPhone,
      paymentMethod,
    } = body;

    const rawSubtotal = Math.round(Number(grossAmount ?? amount) || 0);
    if (!orderId || rawSubtotal <= 0 || !itemTitle || !customerName) {
      return NextResponse.json(
        { ok: false, error: "Data pesanan tidak lengkap." },
        { status: 400 }
      );
    }

    let authoritativeAmount = Math.round(Number(amount) || rawSubtotal);
    let validatedDiscount = 0;
    let appliedPromo: string | undefined;

    if (promoCode && promoCode.trim()) {
      const cleanPromo = promoCode.trim().toUpperCase();
      let serverRepeat = false;
      if (cleanPromo === "REPEAT15") {
        serverRepeat =
          (await checkServerRepeatBuyer(customerEmail, customerPhone)) ||
          Boolean(isRepeatBuyer && !getSupabaseServerClient());
      }
      const promoCheck = evaluatePromoCode(cleanPromo, rawSubtotal, serverRepeat);
      if (!promoCheck.valid) {
        return NextResponse.json(
          { ok: false, error: promoCheck.message },
          { status: 400 }
        );
      }
      validatedDiscount = promoCheck.discount;
      authoritativeAmount = Math.max(1000, rawSubtotal - validatedDiscount);
      appliedPromo = promoCheck.rule?.code || cleanPromo;
    } else {
      authoritativeAmount = Math.max(1000, rawSubtotal);
    }

    const referralValid = referralCode?.trim()
      ? await checkServerReferralValid(referralCode)
      : false;

    const serverKey = process.env.MIDTRANS_SERVER_KEY;
    const clientKey = process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY;
    const isProduction = process.env.MIDTRANS_IS_PRODUCTION === "true";

    if (serverKey && clientKey) {
      const snapBaseUrl = isProduction
        ? "https://app.midtrans.com/snap/v1/transactions"
        : "https://app.sandbox.midtrans.com/snap/v1/transactions";

      const authHeader = Buffer.from(`${serverKey}:`).toString("base64");
      const safeItemName = itemTitle.slice(0, 50);

      const midtransRes = await fetch(snapBaseUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Basic ${authHeader}`,
        },
        body: JSON.stringify({
          transaction_details: {
            order_id: orderId,
            gross_amount: authoritativeAmount,
          },
          item_details: [
            {
              id: orderId,
              price: Math.round(authoritativeAmount / Math.max(1, quantity)),
              quantity: Math.max(1, quantity),
              name: safeItemName,
            },
          ],
          customer_details: {
            first_name: customerName,
            email: customerEmail || undefined,
            phone: customerPhone,
          },
          enabled_payments: CHANNEL_TO_MIDTRANS[paymentMethod] || ["other_qris", "bca_va"],
        }),
      });

      const midtransData = await midtransRes.json();
      if (!midtransRes.ok || !midtransData?.token) {
        return NextResponse.json(
          {
            ok: false,
            error:
              midtransData?.error_messages?.[0] ||
              "Gagal membuat transaksi pada payment gateway.",
          },
          { status: 502 }
        );
      }

      return NextResponse.json({
        ok: true,
        mode: "midtrans",
        token: midtransData.token,
        redirectUrl: midtransData.redirect_url,
        clientKey,
        isProduction,
        validatedAmount: authoritativeAmount,
        validatedDiscount,
        promoCode: appliedPromo,
        referralValid,
      });
    }

    // Fallback ke QRIS resmi SINDAR TOBA dengan nominal kode unik verifikasi
    const uniqueCode = Math.floor(100 + Math.random() * 899);
    return NextResponse.json({
      ok: true,
      mode: "manual",
      paymentRef: orderId,
      uniqueCode,
      validatedAmount: authoritativeAmount,
      validatedDiscount,
      promoCode: appliedPromo,
      referralValid,
      finalAmount: authoritativeAmount + uniqueCode,
    });
  } catch (err) {
    console.error("Payment checkout error:", err);
    return NextResponse.json(
      { ok: false, error: "Terjadi kesalahan saat memproses checkout." },
      { status: 500 }
    );
  }
}
