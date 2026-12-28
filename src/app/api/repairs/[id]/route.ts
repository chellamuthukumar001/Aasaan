import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireRole } from "@/lib/auth";
import { appendAuditLog, editRepairWithVersion } from "@/lib/db-v4";
import { EditRepairSchema } from "@/lib/schemas";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireRole(["owner", "technician"]);
    const { id } = await context.params;
    const body = await req.json().catch(() => null);
    const parsed = EditRepairSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid repair update." },
        { status: 400 }
      );
    }

    const { change_note, ...patch } = parsed.data;
    const updated = await editRepairWithVersion({
      workshopId: session.workshopId,
      repairId: id,
      actor: session,
      patch,
      changeNote: change_note || null,
    });
    if (!updated) {
      return NextResponse.json({ error: "Repair not found." }, { status: 404 });
    }

    await appendAuditLog({
      workshopId: session.workshopId,
      actor: session,
      action: "repair.edited",
      targetType: "repair",
      targetId: id,
      details: { version: updated.version, status: updated.status, note: change_note || null },
    });

    return NextResponse.json({ repair: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
