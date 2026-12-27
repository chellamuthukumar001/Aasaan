import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireRole } from "@/lib/auth";
import { reviewMatchRejection } from "@/lib/db";
import { ReviewMatchRejectionSchema } from "@/lib/schemas";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireRole(["owner"]);
    const { id } = await context.params;
    const body = await req.json().catch(() => null);
    const parsed = ReviewMatchRejectionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid decision." },
        { status: 400 }
      );
    }

    const updated = await reviewMatchRejection({
      workshopId: session.workshopId,
      rejectionId: id,
      status: parsed.data.status,
      reviewerId: session.userId,
    });
    if (!updated) {
      return NextResponse.json(
        { error: "Rejection note not found in your workshop." },
        { status: 404 }
      );
    }
    return NextResponse.json({ rejection: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
