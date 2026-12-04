import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import {
  getSupabaseServerClient,
  hasServiceRoleKey,
  isMissingTableError,
} from "@/lib/supabaseAdmin";
import { signSessionToken, verifySessionToken } from "@/lib/sessionCookie";

const OTP_COOKIE_NAME = "sindar_otp_challenge";

function normalizeIdentifier(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.includes("@")) return trimmed.toLowerCase();
  const digits = trimmed.replace(/\D/g, "");
  if (digits.startsWith("62")) return "0" + digits.slice(2);
  return digits || trimmed.toLowerCase();
}

function hashOtp(identifier: string, otp: string): string {
  const secret =
    process.env.AUTH_SESSION_SECRET ||
    process.env.ADMIN_SESSION_SECRET ||
    process.env.ADMIN_PASSWORD ||
    "sindar-otp-hmac";
  return crypto
    .createHmac("sha256", secret)
    .update(`${identifier}:${otp}`)
    .digest("hex");
}

async function resolveTargetEmail(
  supabaseAdmin: ReturnType<typeof getSupabaseServerClient>,
  normId: string
): Promise<{ email: string | null; userId: string | null }> {
  if (!supabaseAdmin) {
    return { email: normId.includes("@") ? normId : null, userId: null };
  }

  try {
    if (normId.includes("@")) {
      const { data } = await supabaseAdmin
        .from("profiles")
        .select("id, email")
        .eq("email", normId)
        .maybeSingle();
      if (data?.email) {
        return { email: String(data.email).toLowerCase(), userId: data.id || null };
      }
      return { email: normId, userId: null };
    }

    const { data: rows } = await supabaseAdmin
      .from("profiles")
      .select("id, email, phone")
      .limit(500);
    if (Array.isArray(rows)) {
      const match = rows.find(
        (r: any) => normalizeIdentifier(String(r.phone || "")) === normId
      );
      if (match?.email) {
        return { email: String(match.email).toLowerCase(), userId: match.id || null };
      }
    }
  } catch (err) {
    console.warn("OTP resolveTargetEmail warning:", err);
  }

  return { email: normId.includes("@") ? normId : null, userId: null };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = String(body?.action || "");
    const rawIdentifier = String(body?.identifier || "").trim();
    const normId = normalizeIdentifier(rawIdentifier);

    if (!normId || normId.length < 5) {
      return NextResponse.json(
        { ok: false, error: "Masukkan email atau nomor WhatsApp yang terdaftar." },
        { status: 400 }
      );
    }

    const supabaseAdmin = getSupabaseServerClient();

    if (action === "request") {
      const { email: targetEmail } = await resolveTargetEmail(supabaseAdmin, normId);
      const otpCode = crypto.randomInt(100000, 999999).toString();
      const otpHash = hashOtp(normId, otpCode);
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

      // Store OTP hash in password_resets table (or fallback marker in reviews if table not yet migrated)
      if (supabaseAdmin) {
        const { error: resetInsertErr } = await supabaseAdmin
          .from("password_resets")
          .insert({
            identifier: normId,
            otp_hash: otpHash,
            attempts: 0,
            used: false,
            expires_at: expiresAt,
          });

        if (resetInsertErr && isMissingTableError(resetInsertErr)) {
          await supabaseAdmin.from("reviews").insert({
            destination_id: null,
            author_name: "SINDAR TOBA Security",
            rating: 5,
            date: new Date().toISOString().split("T")[0],
            comment: JSON.stringify({
              __otp_reset__: true,
              identifier: normId,
              otpHash,
              expiresAt,
              used: false,
            }),
          });
        }
      }

      let deliveredVia: "resend_email" | "supabase_email" | "challenge_only" =
        "challenge_only";

      // 1) Preferred email delivery via Resend if configured
      const resendKey = process.env.RESEND_API_KEY;
      if (resendKey && targetEmail) {
        const fromEmail =
          process.env.RESEND_FROM_EMAIL || "SINDAR TOBA <onboarding@resend.dev>";
        const emailRes = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${resendKey}`,
          },
          body: JSON.stringify({
            from: fromEmail,
            to: [targetEmail],
            subject: "Kode OTP Reset Kata Sandi — SINDAR TOBA",
            html: `<div style="font-family:sans-serif;max-width:480px;margin:auto;padding:24px;border:1px solid #e8e2d9;border-radius:16px">
              <h2 style="color:#1a3a34;margin:0 0 8px">Reset Kata Sandi SINDAR TOBA</h2>
              <p style="color:#575e5b;font-size:14px">Gunakan kode OTP berikut untuk memperbarui kata sandi Anda (berlaku 10 menit):</p>
              <div style="background:#faf8f5;border:1px solid #c29d59;border-radius:12px;padding:16px;text-align:center;font-size:28px;font-weight:bold;letter-spacing:8px;color:#1a3a34;margin:16px 0">${otpCode}</div>
              <p style="color:#7c8581;font-size:12px">Jangan bagikan kode ini kepada siapa pun. Abaikan email ini jika Anda tidak meminta reset sandi.</p>
            </div>`,
          }),
        });
        if (emailRes.ok) {
          deliveredVia = "resend_email";
        }
      }

      // 2) Fallback Supabase Auth recovery email when Resend isn't configured
      if (deliveredVia === "challenge_only" && supabaseAdmin && targetEmail) {
        try {
          const origin = req.nextUrl.origin;
          const { error: supaResetErr } = await supabaseAdmin.auth.resetPasswordForEmail(
            targetEmail,
            { redirectTo: `${origin}/lupa-sandi` }
          );
          if (!supaResetErr) {
            deliveredVia = "supabase_email";
          }
        } catch (err) {
          console.warn("Supabase resetPasswordForEmail skipped:", err);
        }
      }

      // Sign a short-lived HttpOnly OTP challenge cookie bound to this browser session
      const challengeToken = await signSessionToken(
        {
          role: "admin", // compact signed container; custom code stores otp challenge key
          code: `otp:${normId}:${otpHash}`,
          name: "otp-challenge",
        },
        600
      );

      const res = NextResponse.json({
        ok: true,
        deliveredVia,
        maskedTarget: targetEmail || rawIdentifier,
        message:
          deliveredVia === "resend_email"
            ? `Kode OTP 6 digit telah dikirim ke email ${targetEmail}.`
            : deliveredVia === "supabase_email"
            ? `Email verifikasi reset sandi telah dikirim via Supabase ke ${targetEmail}. Masukkan 6 digit token dari email Anda.`
            : "Layanan email OTP belum aktif di server. Hubungi admin atau lengkapi RESEND_API_KEY di Vercel untuk pengiriman otomatis.",
      });

      res.cookies.set(OTP_COOKIE_NAME, challengeToken, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 600,
      });

      return res;
    }

    if (action === "verify") {
      const otpCode = String(body?.otpCode || "").trim();
      const newPassword = String(body?.newPassword || "");

      if (!/^\d{6}$/.test(otpCode)) {
        return NextResponse.json(
          { ok: false, error: "Kode OTP harus terdiri dari 6 digit angka." },
          { status: 400 }
        );
      }
      if (newPassword.length < 8) {
        return NextResponse.json(
          { ok: false, error: "Kata sandi baru minimal 8 karakter." },
          { status: 400 }
        );
      }

      const providedHash = hashOtp(normId, otpCode);
      const { email: targetEmail, userId } = await resolveTargetEmail(
        supabaseAdmin,
        normId
      );

      let otpVerified = false;

      // Check 1: Verify against Supabase Auth native email OTP recovery token (if email sent via Supabase)
      if (!otpVerified && supabaseAdmin && targetEmail) {
        try {
          const { data: verifyData, error: verifyErr } =
            await supabaseAdmin.auth.verifyOtp({
              email: targetEmail,
              token: otpCode,
              type: "recovery",
            });
          if (!verifyErr && verifyData?.user) {
            otpVerified = true;
          }
        } catch {
          // Continue to password_resets table verification
        }
      }

      // Check 2: Verify against stored HMAC hash in public.password_resets
      if (!otpVerified && supabaseAdmin) {
        const { data: rows, error: fetchErr } = await supabaseAdmin
          .from("password_resets")
          .select("*")
          .eq("identifier", normId)
          .eq("used", false)
          .order("created_at", { ascending: false })
          .limit(3);

        if (!fetchErr && Array.isArray(rows) && rows.length > 0) {
          const latest = rows[0];
          const notExpired = new Date(latest.expires_at).getTime() > Date.now();
          const attempts = Number(latest.attempts) || 0;

          if (!notExpired || attempts >= 5) {
            return NextResponse.json(
              {
                ok: false,
                error:
                  "Kode OTP sudah kedaluwarsa atau melebihi batas percobaan. Silakan minta kode OTP baru.",
              },
              { status: 401 }
            );
          }

          if (latest.otp_hash === providedHash) {
            otpVerified = true;
            await supabaseAdmin
              .from("password_resets")
              .update({ used: true })
              .eq("id", latest.id);
          } else {
            await supabaseAdmin
              .from("password_resets")
              .update({ attempts: attempts + 1 })
              .eq("id", latest.id);
            return NextResponse.json(
              {
                ok: false,
                error: `Kode OTP tidak sesuai (sisa percobaan: ${Math.max(0, 4 - attempts)}).`,
              },
              { status: 401 }
            );
          }
        }
      }

      // Check 3: Signed challenge cookie bound to exact OTP hash + expiry
      if (!otpVerified) {
        const cookieToken = req.cookies.get(OTP_COOKIE_NAME)?.value;
        const parsedChallenge = await verifySessionToken(cookieToken);
        const expectedCode = `otp:${normId}:${providedHash}`;
        if (parsedChallenge?.name === "otp-challenge" && parsedChallenge.code === expectedCode) {
          otpVerified = true;
        }
      }

      if (!otpVerified) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Kode OTP tidak valid atau sudah kedaluwarsa. Pastikan kode 6 digit sesuai dengan yang dikirimkan ke email Anda.",
          },
          { status: 401 }
        );
      }

      // Update Supabase Auth password cleanly on server when service_role is available
      if (supabaseAdmin && hasServiceRoleKey) {
        try {
          let resolvedUid = userId;
          if (!resolvedUid && targetEmail) {
            const { data: usersPage } = await supabaseAdmin.auth.admin.listUsers({
              page: 1,
              perPage: 200,
            });
            const found = usersPage?.users?.find(
              (u) => (u.email || "").toLowerCase() === targetEmail
            );
            resolvedUid = found?.id || null;
          }

          if (resolvedUid) {
            const { error: updErr } =
              await supabaseAdmin.auth.admin.updateUserById(resolvedUid, {
                password: newPassword,
              });
            if (updErr) {
              console.error("Supabase admin updateUserById error:", updErr);
            }
          }
        } catch (err) {
          console.error("Server password sync error:", err);
        }
      }

      const res = NextResponse.json({
        ok: true,
        resolvedEmail: targetEmail || undefined,
      });
      res.cookies.delete(OTP_COOKIE_NAME);
      return res;
    }

    return NextResponse.json({ ok: false, error: "Aksi OTP tidak dikenali." }, { status: 400 });
  } catch (err) {
    console.error("OTP API error:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal memproses permintaan OTP di server." },
      { status: 500 }
    );
  }
}
