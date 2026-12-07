import { NextRequest, NextResponse } from "next/server";
import { verifyMitraLogin } from "@/lib/mitra";
import {
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifySessionToken,
} from "@/lib/sessionCookie";
import { getProductionSecurityStatus } from "@/lib/supabaseAdmin";

function buildSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7, // 7 days
  };
}

export async function GET(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);
  if (!session) {
    return NextResponse.json({ authenticated: false, session: null }, { status: 401 });
  }
  return NextResponse.json({
    authenticated: true,
    session,
    ...(session.role === "admin"
      ? { securityStatus: getProductionSecurityStatus() }
      : {}),
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    if (body?.role === "admin") {
      const adminEmail = (process.env.ADMIN_EMAIL || "admin@sindartoba.id").toLowerCase();
      const adminPassword = process.env.ADMIN_PASSWORD || "sindartoba2026";

      const cleanId = String(body.adminId || "").trim().toLowerCase();
      const password = String(body.password || "");
      const requestedStaff = String(body.staffName || "").trim();

      if (requestedStaff.length < 2) {
        return NextResponse.json(
          {
            ok: false,
            error: "Nama staf / petugas bertugas wajib diisi (minimal 2 karakter) untuk log audit.",
          },
          { status: 400 }
        );
      }

      let matchedStaffName = requestedStaff;
      let isValidAdmin =
        (cleanId === adminEmail || cleanId === "admin-sindartoba") &&
        password === adminPassword;

      // Support optional multi-staff accounts via ADMIN_STAFF_ACCOUNTS JSON env
      if (!isValidAdmin && process.env.ADMIN_STAFF_ACCOUNTS) {
        try {
          const staffList = JSON.parse(process.env.ADMIN_STAFF_ACCOUNTS);
          if (Array.isArray(staffList)) {
            const matched = staffList.find(
              (s: any) =>
                String(s.email || "").trim().toLowerCase() === cleanId &&
                String(s.password || "") === password
            );
            if (matched) {
              isValidAdmin = true;
              matchedStaffName = requestedStaff || String(matched.name || cleanId);
            }
          }
        } catch {
          // Ignore malformed ADMIN_STAFF_ACCOUNTS JSON
        }
      }

      if (!isValidAdmin) {
        return NextResponse.json(
          { ok: false, error: "Email/ID Admin atau kata sandi tidak sesuai." },
          { status: 401 }
        );
      }

      const token = await signSessionToken({
        role: "admin",
        name: matchedStaffName,
      });
      const res = NextResponse.json({
        ok: true,
        role: "admin",
        staffName: matchedStaffName,
      });
      res.cookies.set(SESSION_COOKIE_NAME, token, buildSessionCookieOptions());
      return res;
    }

    if (body?.role === "mitra") {
      const result = await verifyMitraLogin({
        identifier: String(body.identifier || ""),
        password: String(body.password || ""),
        partnerCode: String(body.partnerCode || ""),
      });

      if (!result.ok || !result.mitra) {
        return NextResponse.json(
          { ok: false, error: result.error || "Gagal masuk ke akun mitra." },
          { status: 401 }
        );
      }

      const token = await signSessionToken({
        role: "mitra",
        code: result.mitra.code,
        name: result.mitra.name,
      });
      const res = NextResponse.json({ ok: true, role: "mitra", mitra: result.mitra });
      res.cookies.set(SESSION_COOKIE_NAME, token, buildSessionCookieOptions());
      return res;
    }

    return NextResponse.json({ ok: false, error: "Role tidak valid." }, { status: 400 });
  } catch (err) {
    console.error("Session API error:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal memproses autentikasi server." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}
