import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireRole } from "@/lib/auth";
import { listUsersInWorkshop, updateRepairDangerSettings } from "@/lib/db";
import { UpdateRepairDangerSchema } from "@/lib/schemas";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireRole(["owner"]);
    const { id } = await context.params;
    const body = await req.json().catch(() => null);
    const parsed = UpdateRepairDangerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid danger settings." },
        { status: 400 }
      );
    }

    // Ensure every trained_user_id belongs strictly to this workshop
    const workshopUsers = await listUsersInWorkshop(session.workshopId);
    const validIds = new Set(workshopUsers.map((u) => u.id));
    const filteredTrainedIds = parsed.data.trained_user_ids.filter((uid) =>
      validIds.has(uid)
    );

    const updated = await updateRepairDangerSettings({
      workshopId: session.workshopId,
      repairId: id,
      isDangerous: parsed.data.is_dangerous,
      dangerWarning: parsed.data.danger_warning || null,
      dangerContactName: parsed.data.danger_contact_name || null,
      dangerContactPhone: parsed.data.danger_contact_phone || null,
      trainedUserIds: filteredTrainedIds,
    });

    if (!updated) {
      return NextResponse.json(
        { error: "Repair not found in your workshop." },
        { status: 404 }
      );
    }

    return NextResponse.json({ repair: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
