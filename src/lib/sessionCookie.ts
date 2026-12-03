export interface ServerSessionPayload {
  role: "admin" | "mitra";
  code?: string;
  name?: string;
  exp: number;
}

export const SESSION_COOKIE_NAME = "sindar_session";

function getSessionSecret(): string {
  const explicit =
    process.env.AUTH_SESSION_SECRET || process.env.ADMIN_SESSION_SECRET;
  if (explicit && explicit.length >= 16) return explicit;
  const adminPw = process.env.ADMIN_PASSWORD || "";
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "sindar-toba-2026";
  return `sindar-hmac-key:${adminPw}:${anon}`;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function importHmacKey(): Promise<CryptoKey> {
  const enc = new TextEncoder().encode(getSessionSecret());
  return globalThis.crypto.subtle.importKey(
    "raw",
    enc,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

/**
 * Signs a compact HMAC-SHA256 session token compatible with both Edge Middleware and Node runtime.
 */
export async function signSessionToken(
  payload: Omit<ServerSessionPayload, "exp">,
  ttlSeconds = 60 * 60 * 24 * 7
): Promise<string> {
  const fullPayload: ServerSessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const jsonBytes = new TextEncoder().encode(JSON.stringify(fullPayload));
  const payloadB64 = toBase64Url(jsonBytes);
  const key = await importHmacKey();
  const sigBuffer = await globalThis.crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(payloadB64)
  );
  return `${payloadB64}.${toBase64Url(new Uint8Array(sigBuffer))}`;
}

/**
 * Verifies signature and expiration of a signed session cookie token.
 */
export async function verifySessionToken(
  token?: string | null
): Promise<ServerSessionPayload | null> {
  if (!token || !token.includes(".")) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  try {
    const key = await importHmacKey();
    const sigBytes = fromBase64Url(sigB64);
    const valid = await globalThis.crypto.subtle.verify(
      "HMAC",
      key,
      sigBytes as unknown as BufferSource,
      new TextEncoder().encode(payloadB64)
    );
    if (!valid) return null;

    const payloadJson = new TextDecoder().decode(fromBase64Url(payloadB64));
    const parsed = JSON.parse(payloadJson) as ServerSessionPayload;
    if (!parsed || (parsed.role !== "admin" && parsed.role !== "mitra")) {
      return null;
    }
    if (typeof parsed.exp !== "number" || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
