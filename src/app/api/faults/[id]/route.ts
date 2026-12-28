import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireRole } from "@/lib/auth";
import { appendAuditLog, updateFaultSla } from "@/lib/db-v4";
import { UpdateFaultSlaSchema } from "@/lib/schemas";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireRole(["owner", "technician"]);
    const { id } = await context.params;
    const body = await req.json().catch(() => null);
    const parsed = UpdateFaultSlaSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid SLA update." },
        { status: 400 }
      );
    }

    const patch: Record<string, unknown> = {};
    if (parsed.data.assigned_to !== undefined) patch.assigned_to = parsed.data.assigned_to;
    if (parsed.data.assigned_name !== undefined) patch.assigned_name = parsed.data.assigned_name;
    if (parsed.data.severity !== undefined) patch.severity = parsed.data.severity;
    if (parsed.data.resolution_note !== undefined) patch.resolution_note = parsed.data.resolution_note;
    if (parsed.data.status !== undefined) patch.status = parsed.data.status;
    if (parsed.data.sla_hours !== undefined) {
      patch.sla_due_at = new Date(Date.now() + parsed.data.sla_hours * 3600_000).toISOString();
    }

    const updated = await updateFaultSla({
      workshopId: session.workshopId,
      faultId: id,
      patch,
    });
    if (!updated) {
      return NextResponse.json({ error: "Fault ticket not found." }, { status: 404 });
    }
    await appendAuditLog({
      workshopId: session.workshopId,
      actor: session,
      action: "fault.updated",
      targetType: "open_fault",
      targetId: id,
      details: patch,
    });
    return NextResponse.json({ fault: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
