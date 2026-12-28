import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { hashPin, requireRole } from "@/lib/auth";
import { listUsersInWorkshop } from "@/lib/db";
import { appendAuditLog, createStaffUser } from "@/lib/db-v4";
import { CreateStaffUserSchema } from "@/lib/schemas";

export async function GET() {
  try {
    const session = await requireRole(["owner"]);
    const users = await listUsersInWorkshop(session.workshopId);
    // Never expose pin_hash to any client.
    return NextResponse.json({
      users: users.map((u) => ({
        id: u.id,
        name: u.name,
        role: u.role,
        preferred_lang: u.preferred_lang,
        phone: u.phone || null,
        shift: u.shift || "General",
        is_active: u.is_active !== false,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireRole(["owner"]);
    const body = await req.json().catch(() => null);
    const parsed = CreateStaffUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid staff user details." },
        { status: 400 }
      );
    }

    const created = await createStaffUser({
      workshopId: session.workshopId,
      name: parsed.data.name,
      role: parsed.data.role,
      pinHash: hashPin(parsed.data.pin),
      preferredLang: parsed.data.preferred_lang,
      phone: parsed.data.phone || null,
      shift: parsed.data.shift,
    });

    await appendAuditLog({
      workshopId: session.workshopId,
      actor: session,
      action: "staff.created",
      targetType: "user",
      targetId: created.id,
      details: { name: created.name, role: created.role, shift: created.shift },
    });

    return NextResponse.json(
      {
        user: {
          id: created.id,
          name: created.name,
          role: created.role,
          preferred_lang: created.preferred_lang,
          phone: created.phone || null,
          shift: created.shift || "General",
          is_active: created.is_active !== false,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
