import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import {
  buildSessionCookieOptions,
  createSessionToken,
  verifyPin,
} from "@/lib/auth";
import { findWorkshopByCode, listUsersInWorkshop } from "@/lib/db";
import { appendAuditLog } from "@/lib/db-v4";
import {
  checkRateLimit,
  clearRateLimit,
  lockKeyTemporarily,
} from "@/lib/rate-limit";
import { LoginSchema } from "@/lib/schemas";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = LoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid login details." },
        { status: 400 }
      );
    }

    const { workshop_code, pin } = parsed.data;
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const rlKey = `login:${ip}:${workshop_code}`;
    const rl = checkRateLimit({ key: rlKey, limit: 10, windowMs: 5 * 60_000 });
    if (!rl.allowed) {
      return NextResponse.json(
        {
          error: `Too many login attempts. Please wait ${rl.retryAfterSec}s before trying again.`,
        },
        { status: 429 }
      );
    }

    const workshop = await findWorkshopByCode(workshop_code);
    if (!workshop) {
      return NextResponse.json(
        { error: "Workshop code not found." },
        { status: 401 }
      );
    }

    const users = await listUsersInWorkshop(workshop.id);
    const matched = users.find((u) => verifyPin(pin, u.pin_hash));
    if (!matched) {
      if (rl.remaining === 0) {
        lockKeyTemporarily(rlKey, 2 * 60_000);
      }
      await appendAuditLog({
        workshopId: workshop.id,
        actor: { userId: null, name: "Unknown", role: "anonymous" },
        action: "auth.login_failed",
        targetType: "workshop",
        targetId: workshop.code,
        details: { ip },
      });
      return NextResponse.json(
        { error: "Incorrect PIN for this workshop." },
        { status: 401 }
      );
    }

    if (matched.is_active === false) {
      return NextResponse.json(
        { error: "This staff account is deactivated. Contact your workshop owner." },
        { status: 403 }
      );
    }

    clearRateLimit(rlKey);

    const session = {
      userId: matched.id,
      workshopId: workshop.id,
      workshopCode: workshop.code,
      workshopName: workshop.name,
      name: matched.name,
      role: matched.role,
      preferredLang: matched.preferred_lang,
    };

    await appendAuditLog({
      workshopId: workshop.id,
      actor: session,
      action: "auth.login_success",
      targetType: "user",
      targetId: matched.id,
      details: { ip },
    });

    const token = createSessionToken(session);
    const res = NextResponse.json({ user: session });
    res.cookies.set(buildSessionCookieOptions().name, token, buildSessionCookieOptions());
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
