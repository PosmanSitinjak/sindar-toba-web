import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { NextRequest } from "next/server";
import {
  SESSION_COOKIE_NAME,
  ServerSessionPayload,
  verifySessionToken,
} from "./sessionCookie";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

export const hasServiceRoleKey = Boolean(supabaseUrl && serviceRoleKey);
export const hasServerSupabase = Boolean(supabaseUrl && (serviceRoleKey || anonKey));

let cachedClient: SupabaseClient | null = null;

/**
 * Server-side Supabase client. Uses SUPABASE_SERVICE_ROLE_KEY when configured
 * so server route handlers enforce authorization and bypass browser RLS safely.
 */
export function getSupabaseServerClient(): SupabaseClient | null {
  if (!hasServerSupabase) return null;
  if (cachedClient) return cachedClient;
  cachedClient = createClient(supabaseUrl, serviceRoleKey || anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
  return cachedClient;
}

/**
 * Detects PostgreSQL/PostgREST missing-table errors so code can gracefully
 * bridge pre-migration and post-migration schemas.
 */
export function isMissingTableError(error: any): boolean {
  if (!error) return false;
  const code = String(error.code || "");
  const msg = String(error.message || "").toLowerCase();
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    msg.includes("does not exist") ||
    msg.includes("could not find the table")
  );
}

export async function getRequestSession(
  req: NextRequest
): Promise<ServerSessionPayload | null> {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export async function requireAdminRequest(
  req: NextRequest
): Promise<{ ok: true; session: ServerSessionPayload } | { ok: false; status: number; error: string }> {
  const session = await getRequestSession(req);
  if (!session || session.role !== "admin") {
    return {
      ok: false,
      status: 401,
      error: "Akses ditolak: sesi Admin tidak valid atau sudah berakhir.",
    };
  }
  return { ok: true, session };
}

export function getProductionSecurityStatus() {
  const adminPasswordConfigured = Boolean(
    process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.length >= 10
  );
  const sessionSecretConfigured = Boolean(
    (process.env.AUTH_SESSION_SECRET && process.env.AUTH_SESSION_SECRET.length >= 24) ||
      (process.env.ADMIN_SESSION_SECRET && process.env.ADMIN_SESSION_SECRET.length >= 24)
  );
  return {
    hasServiceRoleKey,
    adminPasswordConfigured,
    sessionSecretConfigured,
    allConfigured:
      hasServiceRoleKey && adminPasswordConfigured && sessionSecretConfigured,
  };
}
