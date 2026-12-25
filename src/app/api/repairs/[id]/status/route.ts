import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireRole } from "@/lib/auth";
import { updateRepairStatus } from "@/lib/db";
import { UpdateRepairStatusSchema } from "@/lib/schemas";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireRole(["owner"]);
    const { id } = await context.params;
    const body = await req.json().catch(() => null);
    const parsed = UpdateRepairStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid status update." },
        { status: 400 }
      );
    }

    const updated = await updateRepairStatus({
      workshopId: session.workshopId,
      repairId: id,
      status: parsed.data.status,
      reviewerId: session.userId,
      reviewNote: parsed.data.review_note || null,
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
