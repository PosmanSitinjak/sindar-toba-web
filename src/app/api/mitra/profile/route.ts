import { NextRequest, NextResponse } from "next/server";
import {
  getRequestSession,
  getSupabaseServerClient,
  isMissingTableError,
} from "@/lib/supabaseAdmin";

export async function PATCH(req: NextRequest) {
  const session = await getRequestSession(req);
  if (!session || session.role !== "mitra" || !session.code) {
    return NextResponse.json(
      { ok: false, error: "Sesi mitra tidak valid." },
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
    const updates = await req.json();
    const mitraCode = session.code;

    const partnerPatch: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };
    if (updates.owner !== undefined) partnerPatch.owner = String(updates.owner);
    if (updates.regency !== undefined) partnerPatch.regency = String(updates.regency);
    if (updates.gallery !== undefined) partnerPatch.gallery = updates.gallery;
    if (updates.qrisImage !== undefined) partnerPatch.qris_image = updates.qrisImage;

    const { error } = await supabaseServer
      .from("partners")
      .update(partnerPatch)
      .eq("code", mitraCode);

    if (error && isMissingTableError(error)) {
      await supabaseServer.from("reviews").insert({
        destination_id: null,
        author_name: session.name || "Mitra SINDAR TOBA",
        rating: 5,
        date: new Date().toISOString().split("T")[0],
        comment: JSON.stringify({
          __mitra_profile_update__: true,
          mitraCode,
          ...updates,
          updatedAt: new Date().toISOString(),
        }),
      });
    } else if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Mitra PATCH profile error:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal menyimpan profil mitra." },
      { status: 500 }
    );
  }
}
