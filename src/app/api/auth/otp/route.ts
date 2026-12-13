import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import {
  getSupabaseServerClient,
  hasServiceRoleKey,
  isMissingTableError,
} from "@/lib/supabaseAdmin";
import { signSessionToken, verifySessionToken } from "@/lib/sessionCookie";
import { CURATED_PARTNERS_SEED } from "@/lib/curatedCatalog";

const OTP_COOKIE_NAME = "sindar_otp_challenge";

function sha256PasswordDigest(password: string): string {
  return crypto.createHash("sha256").update(`sindar-toba:${password}`).digest("hex");
}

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
  normId: string,
  accountType: "user" | "mitra" = "user"
): Promise<{ email: string | null; userId: string | null; phone?: string | null; code?: string | null }> {
  if (accountType === "mitra") {
    const cleanCode = normId.toUpperCase();
    const seeded = CURATED_PARTNERS_SEED.find(
      (p) =>
        p.email.toLowerCase() === normId ||
        p.code.toUpperCase() === cleanCode ||
        normalizeIdentifier(p.phone || "") === normId
    );
    if (supabaseAdmin) {
      try {
        const { data: partnerRows } = await supabaseAdmin
          .from("partners")
          .select("id, code, email, phone")
          .limit(300);
        if (Array.isArray(partnerRows)) {
          const dbMatch = partnerRows.find(
            (r: any) =>
              String(r.email || "").toLowerCase() === normId ||
              String(r.code || "").toUpperCase() === cleanCode ||
              normalizeIdentifier(String(r.phone || "")) === normId
          );
          if (dbMatch) {
            return {
              email: dbMatch.email ? String(dbMatch.email).toLowerCase() : seeded?.email || null,
              userId: dbMatch.id ? String(dbMatch.id) : null,
              phone: dbMatch.phone || seeded?.phone || null,
              code: dbMatch.code || seeded?.code || null,
            };
          }
        }
      } catch (err) {
        console.warn("OTP resolveTargetEmail mitra warning:", err);
      }
    }
    if (seeded) {
      return {
        email: seeded.email.toLowerCase(),
        userId: null,
        phone: seeded.phone || null,
        code: seeded.code,
      };
    }
    return {
      email: normId.includes("@") ? normId : null,
      userId: null,
      phone: /^\d+$/.test(normId) ? normId : null,
      code: cleanCode.startsWith("MIT-") ? cleanCode : null,
    };
  }

  if (!supabaseAdmin) {
    return {
      email: normId.includes("@") ? normId : null,
      userId: null,
      phone: /^\d+$/.test(normId) ? normId : null,
    };
  }

  try {
    if (normId.includes("@")) {
      const { data } = await supabaseAdmin
        .from("profiles")
        .select("id, email, phone")
        .eq("email", normId)
        .maybeSingle();
      if (data?.email) {
        return { email: String(data.email).toLowerCase(), userId: data.id || null, phone: data.phone || null };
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
        return { email: String(match.email).toLowerCase(), userId: match.id || null, phone: match.phone || normId };
      }
    }

    if (hasServiceRoleKey) {
      const { data: usersPage } = await supabaseAdmin.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });
      const metaMatch = usersPage?.users?.find((u: any) => {
        const p = u.user_metadata?.phone || u.phone || "";
        return p && normalizeIdentifier(String(p)) === normId;
      });
      if (metaMatch?.email) {
        return {
          email: metaMatch.email.toLowerCase(),
          userId: metaMatch.id,
          phone: metaMatch.user_metadata?.phone || metaMatch.phone || normId,
        };
      }
    }
  } catch (err) {
    console.warn("OTP resolveTargetEmail warning:", err);
  }

  return {
    email: normId.includes("@") ? normId : null,
    userId: null,
    phone: /^\d+$/.test(normId) ? normId : null,
  };
}

async function sendWhatsappOtpIfConfigured(phone: string | null | undefined, otpCode: string): Promise<boolean> {
  if (!phone) return false;
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 9) return false;
  const target = digits.startsWith("0") ? `62${digits.slice(1)}` : digits;

  const fonnteToken = process.env.FONNTE_TOKEN;
  if (fonnteToken) {
    try {
      const res = await fetch("https://api.fonnte.com/send", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: fonnteToken,
        },
        body: JSON.stringify({
          target,
          message: `Kode OTP Reset Kata Sandi SINDAR TOBA Anda: *${otpCode}* (berlaku 10 menit). Jangan bagikan kode ini kepada siapa pun.`,
        }),
      });
      if (res.ok) return true;
    } catch {
      // Fallback below
    }
  }

  const gwUrl = process.env.WHATSAPP_GATEWAY_URL;
  const gwToken = process.env.WHATSAPP_GATEWAY_TOKEN;
  if (gwUrl) {
    try {
      const res = await fetch(gwUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(gwToken ? { Authorization: `Bearer ${gwToken}` } : {}),
        },
        body: JSON.stringify({
          to: target,
          phone: target,
          message: `Kode OTP Reset Kata Sandi SINDAR TOBA Anda: ${otpCode} (berlaku 10 menit).`,
        }),
      });
      if (res.ok) return true;
    } catch {
      // Ignore gateway failure
    }
  }
  return false;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = String(body?.action || "");
    const accountType: "user" | "mitra" = body?.accountType === "mitra" ? "mitra" : "user";
    const rawIdentifier = String(body?.identifier || "").trim();
    const normId = normalizeIdentifier(rawIdentifier);

    if (!normId || normId.length < 4) {
      return NextResponse.json(
        {
          ok: false,
          error:
            accountType === "mitra"
              ? "Masukkan email usaha, nomor WhatsApp, atau kode mitra yang terdaftar."
              : "Masukkan email atau nomor WhatsApp yang terdaftar.",
        },
        { status: 400 }
      );
    }

    const supabaseAdmin = getSupabaseServerClient();

    if (action === "request") {
      const { email: targetEmail, phone: targetPhone, code: targetCode } =
        await resolveTargetEmail(supabaseAdmin, normId, accountType);

      if (accountType === "mitra" && !targetEmail && !targetPhone && !targetCode) {
        return NextResponse.json(
          { ok: false, error: "Akun mitra tidak ditemukan. Periksa email, WhatsApp, atau kode mitra Anda." },
          { status: 404 }
        );
      }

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
              accountType,
              identifier: normId,
              otpHash,
              expiresAt,
              used: false,
            }),
          });
        }
      }

      let deliveredVia: "resend_email" | "whatsapp_otp" | "supabase_email" | "challenge_only" =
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
            subject:
              accountType === "mitra"
                ? "Kode OTP Reset Sandi Mitra — SINDAR TOBA"
                : "Kode OTP Reset Kata Sandi — SINDAR TOBA",
            html: `<div style="font-family:sans-serif;max-width:480px;margin:auto;padding:24px;border:1px solid #e8e2d9;border-radius:16px">
              <h2 style="color:#1a3a34;margin:0 0 8px">Reset Kata Sandi ${accountType === "mitra" ? "Mitra " : ""}SINDAR TOBA</h2>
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

      // 2) WhatsApp OTP delivery via Fonnte / custom WA gateway if configured
      if (deliveredVia === "challenge_only" && (targetPhone || /^\d+$/.test(normId))) {
        const waSent = await sendWhatsappOtpIfConfigured(targetPhone || normId, otpCode);
        if (waSent) {
          deliveredVia = "whatsapp_otp";
        }
      }

      // 3) Fallback Supabase Auth recovery email for traveler accounts when Resend/WA isn't configured
      if (deliveredVia === "challenge_only" && accountType === "user" && supabaseAdmin && targetEmail) {
        try {
          const origin = req.nextUrl.origin;
          const { error: supaResetErr } = await supabaseAdmin.auth.resetPasswordForEmail(
            targetEmail,
            { redirectTo: `${origin}/lupa-sandi` }
          );
          if (!supaResetErr) {
            deliveredVia = "supabase_email";
          } else {
            const errMsg = supaResetErr.message.toLowerCase();
            if (errMsg.includes("rate limit") || errMsg.includes("security purposes") || supaResetErr.status === 429) {
              return NextResponse.json(
                {
                  ok: false,
                  error:
                    "Permintaan reset sandi untuk email ini terlalu sering. Mohon tunggu 60 detik sebelum meminta ulang, atau periksa kotak masuk & folder Spam email Anda.",
                },
                { status: 429 }
              );
            }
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
        accountType,
        deliveredVia,
        maskedTarget: targetEmail || targetPhone || rawIdentifier,
        message:
          deliveredVia === "resend_email"
            ? `Kode OTP 6 digit telah dikirim ke email ${targetEmail}.`
            : deliveredVia === "whatsapp_otp"
            ? `Kode OTP 6 digit telah dikirim ke WhatsApp ${targetPhone || rawIdentifier}.`
            : deliveredVia === "supabase_email"
            ? `Email verifikasi reset sandi telah dikirim via Supabase ke ${targetEmail}. Masukkan 6 digit token dari email Anda.`
            : "Gateway Email/WhatsApp OTP belum dikonfigurasi di server (RESEND_API_KEY / WHATSAPP_GATEWAY_URL). Hubungi Admin SINDAR TOBA untuk verifikasi manual.",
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
      const { email: targetEmail, userId, code: mitraCode } = await resolveTargetEmail(
        supabaseAdmin,
        normId,
        accountType
      );

      let otpVerified = false;
      let verifiedAuthUserId: string | null = userId;

      // Check 1: Verify against Supabase Auth native email OTP recovery token (user accounts only)
      if (!otpVerified && accountType === "user" && supabaseAdmin && targetEmail) {
        try {
          const { data: verifyData, error: verifyErr } =
            await supabaseAdmin.auth.verifyOtp({
              email: targetEmail,
              token: otpCode,
              type: "recovery",
            });
          if (!verifyErr && verifyData?.user) {
            otpVerified = true;
            verifiedAuthUserId = verifyData.user.id;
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

      // Update password cleanly on server when service_role is available
      if (supabaseAdmin && hasServiceRoleKey) {
        if (accountType === "mitra") {
          try {
            const digest = sha256PasswordDigest(newPassword);
            if (mitraCode) {
              await supabaseAdmin
                .from("partners")
                .update({ password_digest: digest })
                .eq("code", mitraCode);
            } else if (targetEmail) {
              await supabaseAdmin
                .from("partners")
                .update({ password_digest: digest })
                .eq("email", targetEmail);
            }
          } catch (err) {
            console.error("Server mitra password sync error:", err);
          }
        } else {
          try {
            let resolvedUid = verifiedAuthUserId;
            if (!resolvedUid && targetEmail) {
              const { data: usersPage } = await supabaseAdmin.auth.admin.listUsers({
                page: 1,
                perPage: 1000,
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
                return NextResponse.json(
                  { ok: false, error: updErr.message || "Gagal memperbarui kata sandi akun di server." },
                  { status: 400 }
                );
              }
            }
          } catch (err) {
            console.error("Server password sync error:", err);
          }
        }
      }

      const res = NextResponse.json({
        ok: true,
        accountType,
        resolvedEmail: targetEmail || undefined,
        resolvedCode: mitraCode || undefined,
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
