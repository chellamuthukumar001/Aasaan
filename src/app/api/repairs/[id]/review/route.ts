import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireRole } from "@/lib/auth";
import { clearRepairNeedsReview } from "@/lib/db";

export async function PATCH(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireRole(["owner", "technician"]);
    const { id } = await context.params;
    const updated = await clearRepairNeedsReview({
      workshopId: session.workshopId,
      repairId: id,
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
