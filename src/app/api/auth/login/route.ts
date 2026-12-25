import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import {
  buildSessionCookieOptions,
  createSessionToken,
  verifyPin,
} from "@/lib/auth";
import { findWorkshopByCode, listUsersInWorkshop } from "@/lib/db";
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
      return NextResponse.json(
        { error: "Incorrect PIN for this workshop." },
        { status: 401 }
      );
    }

    const session = {
      userId: matched.id,
      workshopId: workshop.id,
      workshopCode: workshop.code,
      workshopName: workshop.name,
      name: matched.name,
      role: matched.role,
      preferredLang: matched.preferred_lang,
    };

    const token = createSessionToken(session);
    const res = NextResponse.json({ user: session });
    res.cookies.set(buildSessionCookieOptions().name, token, buildSessionCookieOptions());
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
