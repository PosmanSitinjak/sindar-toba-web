import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServerClient, hasServiceRoleKey } from "@/lib/supabaseAdmin";

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) return "62" + digits.slice(1);
  return digits;
}

function createEphemeralAuthClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
  if (!url || !anon) return null;
  return createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function findAuthUserByEmail(
  supabaseAdmin: NonNullable<ReturnType<typeof getSupabaseServerClient>>,
  email: string
) {
  let page = 1;
  while (page <= 10) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({
      page,
      perPage: 200,
    });
    if (error || !data?.users?.length) return null;
    const found = data.users.find(
      (u) => (u.email || "").trim().toLowerCase() === email
    );
    if (found) return found;
    if (data.users.length < 200) return null;
    page += 1;
  }
  return null;
}

/**
 * Login wisatawan di server tanpa hambatan verifikasi email:
 * - Mendukung login via email maupun nomor WhatsApp (lookup ke tabel profiles).
 * - Jika akun lama belum berstatus `email_confirmed_at`, server mengaktifkan flag
 *   konfirmasi akun tersebut lalu memvalidasi kata sandinya via `signInWithPassword`.
 */
export async function POST(req: NextRequest) {
  if (!hasServiceRoleKey) {
    return NextResponse.json(
      { ok: false, error: "Supabase service role belum terkonfigurasi." },
      { status: 503 }
    );
  }

  const supabaseAdmin = getSupabaseServerClient();
  const authClient = createEphemeralAuthClient();
  if (!supabaseAdmin || !authClient) {
    return NextResponse.json(
      { ok: false, error: "Konfigurasi Supabase server belum lengkap." },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const rawIdentifier = String(body?.identifier || "").trim();
    const password = String(body?.password || "");

    if (!rawIdentifier || !password) {
      return NextResponse.json(
        { ok: false, error: "Masukkan email/nomor WhatsApp dan kata sandi Anda." },
        { status: 400 }
      );
    }

    let emailToLogin = rawIdentifier.includes("@")
      ? rawIdentifier.toLowerCase()
      : "";

    if (!emailToLogin) {
      const norm = normalizePhone(rawIdentifier);
      if (norm.length >= 8) {
        const { data: profiles } = await supabaseAdmin
          .from("profiles")
          .select("email, phone");
        const matched = Array.isArray(profiles)
          ? profiles.find((p: any) => normalizePhone(p.phone || "") === norm)
          : null;
        if (matched?.email) {
          emailToLogin = String(matched.email).trim().toLowerCase();
        }
      }
    }

    if (!emailToLogin) {
      return NextResponse.json(
        { ok: false, error: "Akun dengan nomor WhatsApp tersebut tidak ditemukan.", code: "not_found" },
        { status: 404 }
      );
    }

    let signInRes = await authClient.auth.signInWithPassword({
      email: emailToLogin,
      password,
    });

    // Jika akun lama masih tertahan "Email not confirmed", aktifkan status konfirmasinya
    // lalu jalankan signInWithPassword untuk memverifikasi kecocokan kata sandi secara aman.
    if (
      signInRes.error &&
      signInRes.error.message.toLowerCase().includes("email not confirmed")
    ) {
      const targetUser = await findAuthUserByEmail(supabaseAdmin, emailToLogin);
      if (targetUser && !targetUser.email_confirmed_at) {
        await supabaseAdmin.auth.admin.updateUserById(targetUser.id, {
          email_confirm: true,
        });
        signInRes = await authClient.auth.signInWithPassword({
          email: emailToLogin,
          password,
        });
      }
    }

    if (signInRes.error || !signInRes.data?.user || !signInRes.data?.session) {
      return NextResponse.json(
        {
          ok: false,
          error: "Email/nomor WhatsApp atau kata sandi salah. Silakan periksa kembali.",
        },
        { status: 401 }
      );
    }

    const user = signInRes.data.user;
    const meta = user.user_metadata || {};
    const resolvedName =
      String(meta.full_name || "").trim() ||
      emailToLogin
        .split("@")[0]
        .replace(/[._-]/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());
    const resolvedEmail = user.email || emailToLogin;
    const resolvedPhone = String(meta.phone || "-");

    const slug = resolvedName.toUpperCase().replace(/[^A-Z0-9]/g, "");
    const ownRefCode = slug
      ? `TOBA-${slug.slice(0, 10)}`
      : `TOBA-${user.id.slice(0, 6).toUpperCase()}`;

    await supabaseAdmin.from("profiles").upsert(
      {
        id: user.id,
        name: resolvedName,
        email: resolvedEmail,
        phone: resolvedPhone,
        role: "wisatawan",
        referral_code: ownRefCode,
        referred_by: meta.referral_code || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );

    return NextResponse.json({
      ok: true,
      user: {
        id: user.id,
        name: resolvedName,
        email: resolvedEmail,
        phone: resolvedPhone,
      },
      session: {
        access_token: signInRes.data.session.access_token,
        refresh_token: signInRes.data.session.refresh_token,
      },
    });
  } catch (err) {
    console.error("Server login error:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal memproses login di server. Silakan coba lagi." },
      { status: 500 }
    );
  }
}
