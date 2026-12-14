import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServerClient, hasServiceRoleKey } from "@/lib/supabaseAdmin";

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) return "62" + digits.slice(1);
  return digits;
}

/**
 * Mendaftarkan akun wisatawan langsung melalui server (service role) dengan
 * `email_confirm: true` agar pengguna baru dapat langsung login tanpa terhambat
 * tautan aktivasi email (ideal untuk alur checkout & demo).
 */
export async function POST(req: NextRequest) {
  if (!hasServiceRoleKey) {
    return NextResponse.json(
      { ok: false, error: "Supabase service role belum terkonfigurasi." },
      { status: 503 }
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
    const name = String(body?.name || "").trim();
    const email = String(body?.email || "").trim().toLowerCase();
    const phone = String(body?.phone || "").trim();
    const password = String(body?.password || "");
    const referralCode = String(body?.referralCode || "").trim().toUpperCase();

    if (name.length < 2) {
      return NextResponse.json(
        { ok: false, error: "Nama lengkap minimal 2 karakter." },
        { status: 400 }
      );
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { ok: false, error: "Format alamat email tidak valid." },
        { status: 400 }
      );
    }
    if (normalizePhone(phone).length < 9) {
      return NextResponse.json(
        { ok: false, error: "Nomor WhatsApp minimal 9 digit angka." },
        { status: 400 }
      );
    }
    if (password.length < 8) {
      return NextResponse.json(
        { ok: false, error: "Kata sandi minimal 8 karakter." },
        { status: 400 }
      );
    }

    const normPhone = normalizePhone(phone);
    const { data: profileRows } = await supabaseServer
      .from("profiles")
      .select("email, phone");
    if (Array.isArray(profileRows)) {
      const phoneTaken = profileRows.find(
        (p: any) => normalizePhone(p.phone || "") === normPhone
      );
      if (phoneTaken) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Nomor WhatsApp ini sudah terdaftar di akun lain. Silakan masuk menggunakan akun Anda.",
          },
          { status: 409 }
        );
      }
    }

    const { data, error } = await supabaseServer.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: name,
        phone,
        referral_code: referralCode || null,
      },
    });

    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes("already") || msg.includes("registered") || msg.includes("exists")) {
        return NextResponse.json(
          { ok: false, error: "Email ini sudah terdaftar di sistem. Silakan masuk." },
          { status: 409 }
        );
      }
      return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    }

    if (data?.user?.id) {
      const slug = name.toUpperCase().replace(/[^A-Z0-9]/g, "");
      const ownRefCode = slug ? `TOBA-${slug.slice(0, 10)}` : `TOBA-${data.user.id.slice(0, 6).toUpperCase()}`;
      await supabaseServer.from("profiles").upsert(
        {
          id: data.user.id,
          name,
          email,
          phone,
          role: "wisatawan",
          referral_code: ownRefCode,
          referred_by: referralCode || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" }
      );
    }

    return NextResponse.json({ ok: true, confirmed: true });
  } catch (err) {
    console.error("Server register error:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal mendaftarkan akun. Silakan coba lagi." },
      { status: 500 }
    );
  }
}
