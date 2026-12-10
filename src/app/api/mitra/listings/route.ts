import { NextRequest, NextResponse } from "next/server";
import { CURATED_CATALOG } from "@/lib/curatedCatalog";
import {
  getRequestSession,
  getSupabaseServerClient,
} from "@/lib/supabaseAdmin";

async function requireMitra(req: NextRequest) {
  const session = await getRequestSession(req);
  if (!session || session.role !== "mitra" || !session.code) {
    return null;
  }
  return { ...session, code: session.code };
}

export async function GET(req: NextRequest) {
  const mitra = await requireMitra(req);
  if (!mitra) {
    return NextResponse.json(
      { ok: false, error: "Sesi mitra tidak valid atau sudah berakhir." },
      { status: 401 }
    );
  }

  const supabaseServer = getSupabaseServerClient();
  if (!supabaseServer) {
    return NextResponse.json({ ok: true, listings: [] });
  }

  try {
    const mitraTag = `mitra:${mitra.code}`;
    const { data, error } = await supabaseServer
      .from("destinations")
      .select("*")
      .contains("tags", [mitraTag])
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    }

    const dbListings = Array.isArray(data) ? data : [];
    if (dbListings.length > 0) {
      return NextResponse.json({ ok: true, listings: dbListings });
    }

    const fallbackCurated = CURATED_CATALOG.filter(
      (item) => item.mitraCode === mitra.code
    ).map((item) => ({
      id: item.id,
      title: item.title,
      category: item.category,
      regency: item.regency,
      subregion: item.subregion,
      rating: item.rating,
      reviews: item.reviews,
      price: item.price,
      price_unit: item.priceUnit,
      image: item.image,
      description: item.description,
      tags: [...(item.displayTags || []), "Mitra Resmi", mitraTag],
      status: "Aktif",
    }));

    return NextResponse.json({ ok: true, listings: fallbackCurated });
  } catch (err) {
    console.error("Mitra GET listings error:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal memuat layanan mitra." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const mitra = await requireMitra(req);
  if (!mitra) {
    return NextResponse.json(
      { ok: false, error: "Sesi mitra tidak valid atau sudah berakhir." },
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
    if (!body?.id || !body?.title) {
      return NextResponse.json(
        { ok: false, error: "ID dan judul layanan wajib diisi." },
        { status: 400 }
      );
    }

    const mitraTag = `mitra:${mitra.code}`;
    const incomingTags: string[] = Array.isArray(body.tags) ? body.tags : [];
    const safeTags = Array.from(
      new Set([
        ...incomingTags.filter((t) => !String(t).startsWith("mitra:")),
        body.category || "Layanan Wisata",
        "Mitra Resmi",
        mitraTag,
        "mode:mitra_qr",
      ])
    );

    const payload = {
      id: String(body.id),
      title: String(body.title).trim(),
      category: String(body.category || "Layanan Wisata"),
      regency: String(body.regency || "Samosir"),
      subregion: String(body.subregion || body.regency || "Danau Toba"),
      rating: Number(body.rating) || 5.0,
      reviews: Number(body.reviews) || 1,
      price: Number(body.price) || 0,
      price_unit: String(body.price_unit || "orang"),
      image: String(body.image || "/images/placeholders/needs-verification.svg"),
      description: String(
        body.description || `Layanan resmi terkurasi SINDAR TOBA oleh ${mitra.name || mitra.code}.`
      ),
      tags: safeTags,
      status: body.status === "Nonaktif" ? "Nonaktif" : "Aktif",
    };

    let { error } = await supabaseServer.from("destinations").insert(payload);

    // Fallback apabila kolom status belum ada di tabel destinations
    if (error && String(error.message || "").toLowerCase().includes("status")) {
      const { status: _omitted, ...withoutStatus } = payload;
      const retry = await supabaseServer.from("destinations").insert(withoutStatus);
      error = retry.error;
    }

    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Mitra POST listing error:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal menyimpan layanan mitra." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const mitra = await requireMitra(req);
  if (!mitra) {
    return NextResponse.json(
      { ok: false, error: "Sesi mitra tidak valid atau sudah berakhir." },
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
    const id = String(body?.id || "");
    if (!id) {
      return NextResponse.json({ ok: false, error: "ID layanan wajib diisi." }, { status: 400 });
    }

    const { data: existing, error: fetchErr } = await supabaseServer
      .from("destinations")
      .select("id, tags")
      .eq("id", id)
      .maybeSingle();

    if (fetchErr || !existing) {
      return NextResponse.json(
        { ok: false, error: "Layanan tidak ditemukan di database." },
        { status: 404 }
      );
    }

    const existingTags: string[] = Array.isArray(existing.tags) ? existing.tags : [];
    const mitraTag = `mitra:${mitra.code}`;
    if (!existingTags.includes(mitraTag)) {
      return NextResponse.json(
        { ok: false, error: "Anda tidak memiliki izin untuk mengubah layanan milik mitra lain." },
        { status: 403 }
      );
    }

    const patchFields: Record<string, any> = {};
    if (body.title !== undefined) patchFields.title = String(body.title).trim();
    if (body.category !== undefined) patchFields.category = String(body.category);
    if (body.price !== undefined) patchFields.price = Number(body.price) || 0;
    if (body.image !== undefined) patchFields.image = String(body.image);
    if (body.description !== undefined) patchFields.description = String(body.description);
    if (body.status !== undefined) {
      patchFields.status = body.status === "Nonaktif" ? "Nonaktif" : "Aktif";
    }

    let { error } = await supabaseServer
      .from("destinations")
      .update(patchFields)
      .eq("id", id);

    if (error && String(error.message || "").toLowerCase().includes("status")) {
      const { status: _omitted, ...withoutStatus } = patchFields;
      const retry = await supabaseServer
        .from("destinations")
        .update(withoutStatus)
        .eq("id", id);
      error = retry.error;
    }

    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Mitra PATCH listing error:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal memperbarui layanan mitra." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const mitra = await requireMitra(req);
  if (!mitra) {
    return NextResponse.json(
      { ok: false, error: "Sesi mitra tidak valid atau sudah berakhir." },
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
    const body = await req.json().catch(() => ({}));
    const id = String(body?.id || "");
    if (!id) {
      return NextResponse.json({ ok: false, error: "ID layanan wajib diisi." }, { status: 400 });
    }

    const { data: existing } = await supabaseServer
      .from("destinations")
      .select("id, tags")
      .eq("id", id)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json({ ok: true });
    }

    const existingTags: string[] = Array.isArray(existing.tags) ? existing.tags : [];
    if (!existingTags.includes(`mitra:${mitra.code}`)) {
      return NextResponse.json(
        { ok: false, error: "Anda tidak berhak menghapus layanan milik mitra lain." },
        { status: 403 }
      );
    }

    const { error } = await supabaseServer.from("destinations").delete().eq("id", id);
    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Mitra DELETE listing error:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal menghapus layanan mitra." },
      { status: 500 }
    );
  }
}
