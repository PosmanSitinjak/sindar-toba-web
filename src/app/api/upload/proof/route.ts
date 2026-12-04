import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServerClient, hasServiceRoleKey } from "@/lib/supabaseAdmin";

const BUCKET_NAME = "payment-proofs";

export async function POST(req: NextRequest) {
  try {
    const supabaseServer = getSupabaseServerClient();
    if (!supabaseServer) {
      return NextResponse.json(
        { ok: false, error: "Supabase Storage belum terkonfigurasi." },
        { status: 503 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file");
    const rawCode = String(formData.get("bookingCode") || "ST-PROOF");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { ok: false, error: "File bukti pembayaran tidak ditemukan." },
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

    const safeCode = rawCode.replace(/[^a-zA-Z0-9_-]/g, "") || "ST-PROOF";
    const ext =
      file.type === "image/png"
        ? "png"
        : file.type === "image/webp"
        ? "webp"
        : "jpg";
    const objectPath = `proofs/${safeCode}-${Date.now()}.${ext}`;
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    let uploadRes = await supabaseServer.storage
      .from(BUCKET_NAME)
      .upload(objectPath, buffer, {
        contentType: file.type || "image/jpeg",
        upsert: true,
      });

    // Auto-provision public bucket if service role key is present and bucket wasn't created yet
    if (
      uploadRes.error &&
      hasServiceRoleKey &&
      String(uploadRes.error.message || "").toLowerCase().includes("not found")
    ) {
      await supabaseServer.storage.createBucket(BUCKET_NAME, {
        public: true,
        fileSizeLimit: 5 * 1024 * 1024,
        allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
      });
      uploadRes = await supabaseServer.storage
        .from(BUCKET_NAME)
        .upload(objectPath, buffer, {
          contentType: file.type || "image/jpeg",
          upsert: true,
        });
    }

    if (uploadRes.error) {
      return NextResponse.json(
        {
          ok: false,
          error: uploadRes.error.message || "Gagal mengunggah bukti ke Supabase Storage.",
        },
        { status: 500 }
      );
    }

    const { data: pub } = supabaseServer.storage
      .from(BUCKET_NAME)
      .getPublicUrl(objectPath);

    return NextResponse.json({
      ok: true,
      path: objectPath,
      publicUrl: pub.publicUrl,
    });
  } catch (err) {
    console.error("Upload proof API error:", err);
    return NextResponse.json(
      { ok: false, error: "Terjadi kesalahan saat mengunggah bukti pembayaran." },
      { status: 500 }
    );
  }
}
