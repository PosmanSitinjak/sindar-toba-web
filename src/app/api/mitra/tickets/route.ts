import { NextRequest, NextResponse } from "next/server";
import { getRequestSession, getSupabaseServerClient } from "@/lib/supabaseAdmin";
import { isTicketOwnedByMitra } from "@/lib/mitra";
import { CURATED_PARTNERS_SEED } from "@/lib/curatedCatalog";

const ALLOWED_STATUS = ["Selesai (Sudah Digunakan)"];

/**
 * Check-in tiket oleh Mitra / Admin. Dijalankan di server (service role)
 * karena RLS browser tidak mengizinkan UPDATE pada tabel tickets.
 */
export async function PATCH(req: NextRequest) {
  const session = await getRequestSession(req);
  if (!session || (session.role !== "mitra" && session.role !== "admin")) {
    return NextResponse.json(
      { ok: false, error: "Sesi mitra/admin tidak valid. Silakan login ulang." },
      { status: 401 }
    );
  }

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
    const status = String(body?.status || "");
    if (!bookingCode || !ALLOWED_STATUS.includes(status)) {
      return NextResponse.json(
        { ok: false, error: "bookingCode / status tidak valid." },
        { status: 400 }
      );
    }

    const { data: ticket, error: findErr } = await supabaseServer
      .from("tickets")
      .select("booking_code, destination_id, destination_name, organizer_name, status")
      .ilike("booking_code", bookingCode)
      .maybeSingle();

    if (findErr || !ticket) {
      return NextResponse.json(
        { ok: false, error: "Tiket tidak ditemukan." },
        { status: 404 }
      );
    }

    if (session.role === "mitra") {
      const mitraCode = String(session.code || "");
      let ownedListingIds = new Set<string>();
      const { data: destRows } = await supabaseServer
        .from("destinations")
        .select("id, tags");
      if (Array.isArray(destRows)) {
        const tag = `mitra:${mitraCode}`;
        ownedListingIds = new Set(
          destRows
            .filter((d: any) => Array.isArray(d.tags) && d.tags.includes(tag))
            .map((d: any) => String(d.id))
        );
      }
      const seedMatch = CURATED_PARTNERS_SEED.find(
        (p) => p.code.toUpperCase() === mitraCode.toUpperCase()
      );
      let resolvedOwner = seedMatch?.owner || "";
      if (!resolvedOwner) {
        const { data: partnerRow } = await supabaseServer
          .from("partners")
          .select("owner")
          .ilike("code", mitraCode)
          .maybeSingle();
        if (partnerRow?.owner) resolvedOwner = String(partnerRow.owner);
      }

      const owns = isTicketOwnedByMitra({
        mitraCode,
        mitraName: String(session.name || seedMatch?.businessName || ""),
        mitraOwner: resolvedOwner,
        destId: ticket.destination_id ? String(ticket.destination_id) : undefined,
        destName: ticket.destination_name,
        organizerName: ticket.organizer_name,
        ownedListingIds,
      });
      if (!owns) {
        return NextResponse.json(
          { ok: false, error: "Tiket ini bukan milik mitra Anda." },
          { status: 403 }
        );
      }
    }

    const lower = String(ticket.status || "").toLowerCase();
    if (lower.includes("menunggu") || lower.includes("ditolak") || lower.includes("batal")) {
      return NextResponse.json(
        { ok: false, error: "Pembayaran tiket belum diverifikasi Lunas." },
        { status: 409 }
      );
    }

    const alreadyUsed =
      lower.includes("selesai") ||
      (lower.includes("digunakan") && !lower.includes("siap"));
    if (alreadyUsed) {
      return NextResponse.json(
        { ok: false, error: "Tiket ini sudah check-in / digunakan sebelumnya." },
        { status: 409 }
      );
    }

    const { error } = await supabaseServer
      .from("tickets")
      .update({ status })
      .eq("booking_code", ticket.booking_code);

    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Mitra ticket check-in error:", err);
    return NextResponse.json({ ok: false, error: "Gagal memproses check-in." }, { status: 500 });
  }
}
