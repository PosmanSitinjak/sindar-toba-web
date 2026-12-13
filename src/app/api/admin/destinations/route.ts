import { NextRequest, NextResponse } from "next/server";
import {
  getSupabaseServerClient,
  requireAdminRequest,
} from "@/lib/supabaseAdmin";

export async function POST(req: NextRequest) {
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
    const dest = await req.json();
    if (!dest?.id || !dest?.title) {
      return NextResponse.json(
        { ok: false, error: "ID dan judul destinasi wajib diisi." },
        { status: 400 }
      );
    }

    const { error } = await supabaseServer.from("destinations").insert(dest);
    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Admin POST destination error:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal menambah destinasi di server." },
      { status: 500 }
    );
  }
}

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
    const target = await req.json();
    if (!target?.id) {
      return NextResponse.json(
        { ok: false, error: "ID destinasi wajib disertakan." },
        { status: 400 }
      );
    }

    const patchFields: Record<string, any> = {
      title: target.title,
      category: target.category,
      regency: target.regency,
      subregion: target.subregion,
      price: Number(target.price) || 0,
      price_unit: target.price_unit,
      description: target.description,
    };
    if (target.image !== undefined) patchFields.image = target.image;
    if (Array.isArray(target.tags)) patchFields.tags = target.tags;
    if (target.status !== undefined) patchFields.status = target.status;

    const { data: existingRow } = await supabaseServer
      .from("destinations")
      .select("id")
      .eq("id", target.id)
      .maybeSingle();

    let error: any = null;
    if (existingRow) {
      const res = await supabaseServer
        .from("destinations")
        .update(patchFields)
        .eq("id", target.id);
      error = res.error;

      if (error && String(error.message || "").toLowerCase().includes("status")) {
        const { status: _omitted, ...withoutStatus } = patchFields;
        const retry = await supabaseServer
          .from("destinations")
          .update(withoutStatus)
          .eq("id", target.id);
        error = retry.error;
      }
    } else {
      const upsertRow: Record<string, any> = {
        id: target.id,
        rating: 4.9,
        reviews: 1,
        ...patchFields,
      };
      const res = await supabaseServer.from("destinations").upsert(upsertRow);
      error = res.error;

      if (error && String(error.message || "").toLowerCase().includes("status")) {
        const { status: _omitted, ...withoutStatus } = upsertRow;
        const retry = await supabaseServer.from("destinations").upsert(withoutStatus);
        error = retry.error;
      }
    }

    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Admin PATCH destination error:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal memperbarui destinasi di server." },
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
    if (body?.all) {
      const { error } = await supabaseServer
        .from("destinations")
        .delete()
        .neq("id", "");
      if (error) {
        return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
      }
      return NextResponse.json({ ok: true });
    }

    const id = String(body?.id || "");
    if (!id) {
      return NextResponse.json(
        { ok: false, error: "ID destinasi wajib diisi." },
        { status: 400 }
      );
    }

    const { error } = await supabaseServer
      .from("destinations")
      .delete()
      .eq("id", id);

    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Admin DELETE destination error:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal menghapus destinasi di server." },
      { status: 500 }
    );
  }
}
