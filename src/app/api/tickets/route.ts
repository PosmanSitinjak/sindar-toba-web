import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabaseAdmin";
import { unpackTicketAddons } from "@/lib/ticketMeta";

/**
 * Mengambil tiket milik wisatawan yang login via Supabase Auth.
 * Berjalan dengan service role agar tiket checkout sebelum login (user_id NULL)
 * yang memakai email akun yang sama tetap terlihat & selalu sinkron statusnya.
 */
export async function GET(req: NextRequest) {
  const supabaseServer = getSupabaseServerClient();
  if (!supabaseServer) {
    return NextResponse.json({ ok: false, tickets: [] }, { status: 503 });
  }

  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) {
    return NextResponse.json({ ok: false, tickets: [] }, { status: 401 });
  }

  try {
    const { data: userData, error: userErr } = await supabaseServer.auth.getUser(token);
    if (userErr || !userData?.user) {
      return NextResponse.json({ ok: false, tickets: [] }, { status: 401 });
    }

    const userId = userData.user.id;
    const cleanEmail = (userData.user.email || "").trim().toLowerCase();

    const { data, error } = await supabaseServer
      .from("tickets")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);

    if (error || !Array.isArray(data)) {
      return NextResponse.json({ ok: false, tickets: [] }, { status: 500 });
    }

    const owned = data.filter((d: any) => {
      if (d.user_id && d.user_id === userId) return true;
      if (cleanEmail) {
        const { meta } = unpackTicketAddons(d.addons);
        if (meta.customerEmail && meta.customerEmail.trim().toLowerCase() === cleanEmail) {
          return true;
        }
      }
      return false;
    });

    return NextResponse.json({ ok: true, tickets: owned });
  } catch (err) {
    console.error("Traveler GET /api/tickets error:", err);
    return NextResponse.json({ ok: false, tickets: [] }, { status: 500 });
  }
}

async function isMidtransOrderPaid(orderId: string): Promise<boolean> {
  const serverKey = process.env.MIDTRANS_SERVER_KEY;
  if (!serverKey || !orderId) return false;
  const isProduction = process.env.MIDTRANS_IS_PRODUCTION === "true";
  const url = isProduction
    ? `https://api.midtrans.com/v2/${encodeURIComponent(orderId)}/status`
    : `https://api.sandbox.midtrans.com/v2/${encodeURIComponent(orderId)}/status`;
  try {
    const authHeader = Buffer.from(`${serverKey}:`).toString("base64");
    const res = await fetch(url, {
      headers: { Accept: "application/json", Authorization: `Basic ${authHeader}` },
      cache: "no-store",
    });
    if (!res.ok) return false;
    const data = await res.json();
    return (
      data?.transaction_status === "settlement" ||
      (data?.transaction_status === "capture" && data?.fraud_status === "accept")
    );
  } catch {
    return false;
  }
}

/**
 * Menyimpan tiket hasil checkout dari server (service role) agar tidak pernah
 * gagal diam-diam akibat RLS atau constraint foreign key destination_id.
 */
export async function POST(req: NextRequest) {
  const supabaseServer = getSupabaseServerClient();
  if (!supabaseServer) {
    return NextResponse.json(
      { ok: false, error: "Supabase server client belum terkonfigurasi." },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const bookingCode = String(body?.bookingCode || "").trim();
    const destinationName = String(body?.destinationName || "").trim();
    if (!bookingCode || !destinationName) {
      return NextResponse.json(
        { ok: false, error: "bookingCode dan destinationName wajib diisi." },
        { status: 400 }
      );
    }

    // Jika tiket dengan bookingCode ini sudah ada, kembalikan sukses idempoten
    const { data: existing } = await supabaseServer
      .from("tickets")
      .select("booking_code")
      .ilike("booking_code", bookingCode)
      .maybeSingle();
    if (existing) {
      return NextResponse.json({ ok: true, duplicate: true });
    }

    let authUserId: string | null = null;
    const authHeader = req.headers.get("authorization") || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (token) {
      const { data: userData } = await supabaseServer.auth.getUser(token);
      if (userData?.user?.id) authUserId = userData.user.id;
    }

    const totalPaid = Math.max(0, Math.round(Number(body?.totalPaid) || 0));
    const requestedStatus = String(body?.status || "Menunggu Verifikasi Pembayaran");
    let safeStatus = "Menunggu Verifikasi Pembayaran";
    if (totalPaid === 0) {
      safeStatus = "Lunas (Reservasi Web Terkonfirmasi)";
    } else if (
      requestedStatus.toLowerCase().includes("lunas") &&
      (await isMidtransOrderPaid(bookingCode))
    ) {
      safeStatus = "Lunas (Siap Digunakan)";
    }

    const baseRow = {
      id: String(body?.id || `TKT-${Date.now().toString().slice(-6)}`),
      user_id: authUserId,
      booking_code: bookingCode,
      destination_name: destinationName,
      geosite_label: String(body?.geositeLabel || "Geosite Kaldera Toba"),
      visit_date: String(body?.visitDate || new Date().toISOString().split("T")[0]),
      visit_time: String(body?.visitTime || "08:00 - 17:00 WIB"),
      visitors: Math.max(1, Math.round(Number(body?.visitors) || 1)),
      addons: Array.isArray(body?.addons) ? body.addons : [],
      total_paid: totalPaid,
      status: safeStatus,
      location: String(body?.location || "Danau Toba"),
      organizer_name: String(body?.organizerName || "Mitra SINDAR TOBA"),
      organizer_phone: String(body?.organizerPhone || "6281373517459"),
    };

    const destId = body?.destinationId ? String(body.destinationId) : null;
    const { error: firstErr } = await supabaseServer.from("tickets").insert({
      ...baseRow,
      destination_id: destId,
    });

    if (firstErr) {
      const { error: fallbackErr } = await supabaseServer.from("tickets").insert({
        ...baseRow,
        destination_id: null,
      });
      if (fallbackErr) {
        return NextResponse.json(
          { ok: false, error: fallbackErr.message },
          { status: 400 }
        );
      }
    }

    return NextResponse.json({ ok: true, status: safeStatus });
  } catch (err) {
    console.error("Traveler POST /api/tickets error:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal menyimpan transaksi tiket ke server." },
      { status: 500 }
    );
  }
}
