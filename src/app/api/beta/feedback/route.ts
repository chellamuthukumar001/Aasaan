import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireBetaTester } from "@/lib/auth";
import { createBetaFeedback } from "@/lib/db";
import { BetaFeedbackSchema } from "@/lib/schemas";

export async function POST(req: Request) {
  try {
    const session = await requireBetaTester();
    const body = await req.json().catch(() => null);
    const parsed = BetaFeedbackSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid feedback." },
        { status: 400 }
      );
    }

    const entry = await createBetaFeedback({
      workshopId: session.workshopId,
      userId: session.userId,
      userName: session.name,
      capability: parsed.data.capability,
      rating: parsed.data.rating,
      tag: parsed.data.tag || null,
      comment: parsed.data.comment || null,
      model: parsed.data.model || null,
      requestId: parsed.data.request_id || null,
      repairCode: parsed.data.repair_code || null,
    });

    return NextResponse.json({ feedback: entry }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
