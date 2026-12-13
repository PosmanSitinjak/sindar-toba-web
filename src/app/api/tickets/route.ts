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
