import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { hashPin, requireRole } from "@/lib/auth";
import { appendAuditLog, updateStaffUser } from "@/lib/db-v4";
import { UpdateStaffUserSchema } from "@/lib/schemas";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireRole(["owner"]);
    const { id } = await context.params;
    const body = await req.json().catch(() => null);
    const parsed = UpdateStaffUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid staff update." },
        { status: 400 }
      );
    }

    const patch: Record<string, unknown> = {};
    if (parsed.data.name !== undefined) patch.name = parsed.data.name;
    if (parsed.data.role !== undefined) patch.role = parsed.data.role;
    if (parsed.data.preferred_lang !== undefined) patch.preferred_lang = parsed.data.preferred_lang;
    if (parsed.data.phone !== undefined) patch.phone = parsed.data.phone;
    if (parsed.data.shift !== undefined) patch.shift = parsed.data.shift;
    if (parsed.data.is_active !== undefined) patch.is_active = parsed.data.is_active;
    if (parsed.data.pin !== undefined) patch.pin_hash = hashPin(parsed.data.pin);

    const updated = await updateStaffUser({
      workshopId: session.workshopId,
      userId: id,
      patch,
    });
    if (!updated) {
      return NextResponse.json({ error: "Staff user not found." }, { status: 404 });
    }
    await appendAuditLog({
      workshopId: session.workshopId,
      actor: session,
      action: "staff.updated",
      targetType: "user",
      targetId: id,
      details: { role: updated.role, is_active: updated.is_active, pin_reset: Boolean(parsed.data.pin) },
    });
    return NextResponse.json({
      user: {
        id: updated.id,
        name: updated.name,
        role: updated.role,
        preferred_lang: updated.preferred_lang,
        phone: updated.phone || null,
        shift: updated.shift || "General",
        is_active: updated.is_active !== false,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
