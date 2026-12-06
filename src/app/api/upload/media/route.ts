import { NextRequest, NextResponse } from "next/server";
import {
  getRequestSession,
  getSupabaseServerClient,
  hasServiceRoleKey,
} from "@/lib/supabaseAdmin";

const MEDIA_BUCKET = "listing-media";

export async function POST(req: NextRequest) {
  const session = await getRequestSession(req);
  if (!session || (session.role !== "mitra" && session.role !== "admin")) {
    return NextResponse.json(
      { ok: false, error: "Akses ditolak: silakan login sebagai Mitra atau Admin." },
      { status: 401 }
    );
  }

  const supabaseServer = getSupabaseServerClient();
  if (!supabaseServer) {
    return NextResponse.json(
      { ok: false, error: "Supabase Storage belum terkonfigurasi." },
      { status: 503 }
    );
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const folderRaw = String(formData.get("folder") || "listings");
    const safeFolder =
      folderRaw.replace(/[^a-zA-Z0-9_-]/g, "") || "listings";

    if (!(file instanceof File)) {
      return NextResponse.json(
        { ok: false, error: "File gambar tidak ditemukan." },
        { status: 400 }
      );
    }

    if (!file.type.startsWith("image/")) {
      return NextResponse.json(
        { ok: false, error: "Format file harus berupa gambar (JPG, PNG, atau WEBP)." },
        { status: 400 }
      );
    }

    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json(
        { ok: false, error: "Ukuran gambar maksimal 5 MB." },
        { status: 400 }
      );
    }

    const actorKey =
      (session.code || session.role || "mitra").replace(/[^a-zA-Z0-9_-]/g, "");
    const ext =
      file.type === "image/png"
        ? "png"
        : file.type === "image/webp"
        ? "webp"
        : "jpg";
    const objectPath = `${safeFolder}/${actorKey}-${Date.now()}-${Math.floor(
      100 + Math.random() * 899
    )}.${ext}`;

    const buffer = Buffer.from(await file.arrayBuffer());

    let uploadRes = await supabaseServer.storage
      .from(MEDIA_BUCKET)
      .upload(objectPath, buffer, {
        contentType: file.type || "image/jpeg",
        upsert: true,
      });

    if (
      uploadRes.error &&
      hasServiceRoleKey &&
      String(uploadRes.error.message || "").toLowerCase().includes("not found")
    ) {
      await supabaseServer.storage.createBucket(MEDIA_BUCKET, {
        public: true,
        fileSizeLimit: 5 * 1024 * 1024,
        allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
      });
      uploadRes = await supabaseServer.storage
        .from(MEDIA_BUCKET)
        .upload(objectPath, buffer, {
          contentType: file.type || "image/jpeg",
          upsert: true,
        });
    }

    if (uploadRes.error) {
      return NextResponse.json(
        { ok: false, error: uploadRes.error.message },
        { status: 500 }
      );
    }

    const { data: pub } = supabaseServer.storage
      .from(MEDIA_BUCKET)
      .getPublicUrl(objectPath);

    return NextResponse.json({
      ok: true,
      path: objectPath,
      publicUrl: pub.publicUrl,
    });
  } catch (err) {
    console.error("Upload media API error:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal memproses unggahan gambar." },
      { status: 500 }
    );
  }
}
