import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireRole } from "@/lib/auth";
import { listRepairVersions } from "@/lib/db-v4";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireRole(["owner", "technician"]);
    const { id } = await context.params;
    const versions = await listRepairVersions(session.workshopId, id);
    return NextResponse.json({ versions });
  } catch (err) {
    return handleApiError(err);
  }
}
