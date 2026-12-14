import { NextRequest, NextResponse } from "next/server";
import { getRequestSession, getSupabaseServerClient } from "@/lib/supabaseAdmin";
import { isTicketOwnedByMitra } from "@/lib/mitra";
import { CURATED_CATALOG, CURATED_PARTNERS_SEED } from "@/lib/curatedCatalog";

const ALLOWED_STATUS = ["Selesai (Sudah Digunakan)"];

async function resolveMitraScope(
  supabaseServer: NonNullable<ReturnType<typeof getSupabaseServerClient>>,
  mitraCode: string,
  sessionName: string
) {
  const ownedListingIds = new Set<string>(
    CURATED_CATALOG.filter((c) => c.mitraCode === mitraCode).map((c) => c.id)
  );
  const { data: destRows } = await supabaseServer
    .from("destinations")
    .select("id, tags");
  if (Array.isArray(destRows)) {
    const tag = `mitra:${mitraCode}`;
    destRows.forEach((d: any) => {
      if (Array.isArray(d.tags) && d.tags.includes(tag)) {
        ownedListingIds.add(String(d.id));
      }
    });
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

  return {
    ownedListingIds,
    mitraName: String(sessionName || seedMatch?.businessName || ""),
    mitraOwner: resolvedOwner,
  };
}

/**
 * Mengambil tiket milik Mitra / seluruh tiket untuk Admin (service role, bebas blokir RLS browser).
 */
export async function GET(req: NextRequest) {
  const session = await getRequestSession(req);
  if (!session || (session.role !== "mitra" && session.role !== "admin")) {
    return NextResponse.json(
      { ok: false, error: "Sesi mitra/admin tidak valid. Silakan login ulang." },
      { status: 401 }
    );
  }

  const supabaseServer = getSupabaseServerClient();
  if (!supabaseServer) {
    return NextResponse.json({ ok: true, tickets: [] });
  }

  try {
    const bookingCode = String(req.nextUrl.searchParams.get("bookingCode") || "").trim();
    const isAdmin = session.role === "admin";
    const mitraCode = String(session.code || "");
    const scope = isAdmin
      ? null
      : await resolveMitraScope(supabaseServer, mitraCode, String(session.name || ""));

    if (bookingCode) {
      const { data: ticket, error } = await supabaseServer
        .from("tickets")
        .select("*")
        .ilike("booking_code", bookingCode)
        .maybeSingle();
      if (error || !ticket) {
        return NextResponse.json({ ok: true, ticket: null, owned: false });
      }
      const owned =
        isAdmin ||
        isTicketOwnedByMitra({
          mitraCode,
          mitraName: scope!.mitraName,
          mitraOwner: scope!.mitraOwner,
          destId: ticket.destination_id ? String(ticket.destination_id) : undefined,
          destName: ticket.destination_name,
          organizerName: ticket.organizer_name,
          ownedListingIds: scope!.ownedListingIds,
        });
      return NextResponse.json({ ok: true, ticket, owned });
    }

    const { data, error } = await supabaseServer
      .from("tickets")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(300);

    if (error || !Array.isArray(data)) {
      return NextResponse.json({ ok: true, tickets: [] });
    }

    const tickets = isAdmin
      ? data
      : data.filter((d: any) =>
          isTicketOwnedByMitra({
            mitraCode,
            mitraName: scope!.mitraName,
            mitraOwner: scope!.mitraOwner,
            destId: d.destination_id ? String(d.destination_id) : undefined,
            destName: d.destination_name,
            organizerName: d.organizer_name,
            ownedListingIds: scope!.ownedListingIds,
          })
        );

    return NextResponse.json({ ok: true, tickets });
  } catch (err) {
    console.error("Mitra GET /api/mitra/tickets error:", err);
    return NextResponse.json({ ok: false, tickets: [] }, { status: 500 });
  }
}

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
      const scope = await resolveMitraScope(
        supabaseServer,
        mitraCode,
        String(session.name || "")
      );

      const owns = isTicketOwnedByMitra({
        mitraCode,
        mitraName: scope.mitraName,
        mitraOwner: scope.mitraOwner,
        destId: ticket.destination_id ? String(ticket.destination_id) : undefined,
        destName: ticket.destination_name,
        organizerName: ticket.organizer_name,
        ownedListingIds: scope.ownedListingIds,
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
