import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-utils";
import { requireRole } from "@/lib/auth";
import { appendAuditLog, setCertRevoked } from "@/lib/db-v4";

const BodySchema = z.object({ revoked: z.boolean() });

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireRole(["owner"]);
    const { id } = await context.params;
    const body = await req.json().catch(() => null);
    const parsed = BodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }
    const updated = await setCertRevoked({
      workshopId: session.workshopId,
      certId: id,
      revoked: parsed.data.revoked,
    });
    if (!updated) {
      return NextResponse.json({ error: "Certificate not found." }, { status: 404 });
    }
    await appendAuditLog({
      workshopId: session.workshopId,
      actor: session,
      action: parsed.data.revoked ? "cert.revoked" : "cert.restored",
      targetType: "training_cert",
      targetId: id,
    });
    return NextResponse.json({ cert: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
