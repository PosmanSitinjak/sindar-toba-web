import { NextRequest, NextResponse } from "next/server";
import {
  getSupabaseServerClient,
  isMissingTableError,
  requireAdminRequest,
} from "@/lib/supabaseAdmin";

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  const supabaseServer = getSupabaseServerClient();
  if (!supabaseServer) {
    return NextResponse.json(
      { ok: false, error: "Supabase server client belum terkonfigurasi." },
      { status: 503 }
    );
  }

  try {
    const { partnerId, status } = await req.json();
    if (!partnerId || !status) {
      return NextResponse.json(
        { ok: false, error: "partnerId dan status wajib diisi." },
        { status: 400 }
      );
    }

    const { error } = await supabaseServer
      .from("partners")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", partnerId);

    // Dual-support fallback when legacy reviews storage is still active
    if (error && isMissingTableError(error)) {
      await supabaseServer.from("reviews").insert({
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
    } else if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Admin PATCH partner error:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal memperbarui status mitra." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  const supabaseServer = getSupabaseServerClient();
  if (!supabaseServer) {
    return NextResponse.json(
      { ok: false, error: "Supabase server client belum terkonfigurasi." },
      { status: 503 }
    );
  }

  try {
    const body = await req.json().catch(() => ({}));
    const todayDate = new Date().toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

    if (body?.all) {
      const codes: string[] = Array.isArray(body.codes) ? body.codes : [];

      const { error: delPartnersErr } = await supabaseServer
        .from("partners")
        .delete()
        .neq("id", "");

      if (delPartnersErr && !isMissingTableError(delPartnersErr)) {
        return NextResponse.json(
          { ok: false, error: delPartnersErr.message },
          { status: 400 }
        );
      }

      // Clean legacy markers & write delete-all marker for backward compatibility
      await supabaseServer.from("reviews").delete().like("comment", "%__mitra_partner__%");
      await supabaseServer.from("reviews").delete().like("comment", "%__mitra_status__%");
      await supabaseServer.from("reviews").delete().like("comment", "%__mitra_profile__%");
      await supabaseServer.from("reviews").insert({
        destination_id: null,
        author_name: "Admin SINDAR TOBA",
        rating: 5,
        date: todayDate,
        comment: JSON.stringify({
          __mitra_delete_all__: true,
          deletedAt: new Date().toISOString(),
        }),
      });

      await supabaseServer
        .from("destinations")
        .delete()
        .contains("tags", ["Mitra Resmi"]);

      for (const code of codes) {
        if (code) {
          await supabaseServer
            .from("destinations")
            .delete()
            .contains("tags", [`mitra:${code}`]);
        }
      }

      return NextResponse.json({ ok: true });
    }

    const partnerId = String(body?.partnerId || "");
    const partnerCode = String(body?.partnerCode || "");
    if (!partnerId) {
      return NextResponse.json(
        { ok: false, error: "partnerId wajib diisi." },
        { status: 400 }
      );
    }

    const { error: delErr } = await supabaseServer
      .from("partners")
      .delete()
      .eq("id", partnerId);

    if (delErr && !isMissingTableError(delErr)) {
      return NextResponse.json({ ok: false, error: delErr.message }, { status: 400 });
    }

    await supabaseServer
      .from("reviews")
      .delete()
      .like("comment", "%__mitra_partner__%")
      .like("comment", `%${partnerId}%`);

    await supabaseServer.from("reviews").insert({
      destination_id: null,
      author_name: "Admin SINDAR TOBA",
      rating: 5,
      date: todayDate,
      comment: JSON.stringify({
        __mitra_delete__: true,
        partnerId,
        partnerCode,
      }),
    });

    if (partnerCode) {
      await supabaseServer
        .from("destinations")
        .delete()
        .contains("tags", [`mitra:${partnerCode}`]);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Admin DELETE partner error:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal menghapus mitra." },
      { status: 500 }
    );
  }
}
