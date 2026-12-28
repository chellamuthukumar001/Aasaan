import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireRole } from "@/lib/auth";
import { appendAuditLog, updatePmScheduleAction } from "@/lib/db-v4";
import { UpdatePmScheduleSchema } from "@/lib/schemas";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireRole(["owner", "technician"]);
    const { id } = await context.params;
    const body = await req.json().catch(() => null);
    const parsed = UpdatePmScheduleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid action." },
        { status: 400 }
      );
    }

    const updated = await updatePmScheduleAction({
      workshopId: session.workshopId,
      scheduleId: id,
      action: parsed.data.action,
    });
    if (!updated) {
      return NextResponse.json({ error: "Schedule not found." }, { status: 404 });
    }

    await appendAuditLog({
      workshopId: session.workshopId,
      actor: session,
      action: `pm.${parsed.data.action}`,
      targetType: "pm_schedule",
      targetId: id,
    });

    return NextResponse.json({ schedule: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
