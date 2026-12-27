import crypto from "crypto";
import { cookies } from "next/headers";
import { env } from "./env";
import type { UserRole } from "./schemas";
import type { SessionUser } from "./types";

export const SESSION_COOKIE_NAME = "aasaan_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

// ---------------------------------------------------------------------------
// Password/PIN Hashing (scrypt, salted, timing-safe)
// ---------------------------------------------------------------------------
export function hashPin(pin: string, fixedSalt?: string): string {
  const salt = fixedSalt || crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(pin, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPin(pin: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(pin, salt, 64);
    const expected = Buffer.from(expectedHex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Signed HttpOnly Session Cookie (HMAC-SHA256)
// ---------------------------------------------------------------------------
function signPayload(payloadB64: string): string {
  return crypto
    .createHmac("sha256", env.sessionSecret())
    .update(payloadB64)
    .digest("base64url");
}

export function createSessionToken(session: SessionUser): string {
  const payload = {
    ...session,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = signPayload(payloadB64);
  return `${payloadB64}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionUser | null {
  if (!token) return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const payloadB64 = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!payloadB64 || !sig) return null;

  const expectedSig = signPayload(payloadB64);
  try {
    const a = Buffer.from(sig, "utf8");
    const b = Buffer.from(expectedSig, "utf8");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  } catch {
    return null;
  }

  try {
    const decoded = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as SessionUser & { exp?: number };
    if (!decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    if (!decoded.userId || !decoded.workshopId || !decoded.role) {
      return null;
    }
    return {
      userId: decoded.userId,
      workshopId: decoded.workshopId,
      workshopCode: decoded.workshopCode,
      workshopName: decoded.workshopName,
      name: decoded.name,
      role: decoded.role,
      preferredLang: decoded.preferredLang || "en-IN",
    };
  } catch {
    return null;
  }
}

export async function getSession(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function requireSession(): Promise<SessionUser> {
  const session = await getSession();
  if (!session) {
    throw new AuthError("Please log in with your workshop code and PIN.", 401);
  }
  return session;
}

export async function requireRole(allowed: UserRole[]): Promise<SessionUser> {
  const session = await requireSession();
  if (!allowed.includes(session.role)) {
    throw new AuthError(
      "You do not have permission for this action.",
      403
    );
  }
  return session;
}

export function isAuthorizedBetaTester(
  user: Pick<SessionUser, "userId" | "workshopCode" | "role" | "isBetaTester">
): boolean {
  // Workers are strictly blocked from beta lab tools.
  if (user.role === "worker") return false;

  const userAllow = (process.env.BETA_TESTER_USER_IDS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const codeAllow = (process.env.BETA_TESTER_CODES || "")
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);

  if (userAllow.length > 0 || codeAllow.length > 0) {
    return (
      userAllow.includes(user.userId) ||
      codeAllow.includes((user.workshopCode || "").toUpperCase())
    );
  }

  return user.role === "owner" || user.isBetaTester === true;
}

export async function requireBetaTester(): Promise<SessionUser> {
  const session = await requireSession();
  if (!isAuthorizedBetaTester(session)) {
    throw new AuthError(
      "Beta Lab is restricted to authorised testers only.",
      403
    );
  }
  return session;
}

export function buildSessionCookieOptions() {
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}
