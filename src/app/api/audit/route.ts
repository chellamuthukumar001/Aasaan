import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireRole } from "@/lib/auth";
import { listAuditLogs } from "@/lib/db-v4";

export async function GET(req: Request) {
  try {
    const session = await requireRole(["owner"]);
    const url = new URL(req.url);
    const limit = Math.min(200, Math.max(10, Number(url.searchParams.get("limit") || 100)));
    const logs = await listAuditLogs(session.workshopId, limit);
    return NextResponse.json({ logs });
  } catch (err) {
    return handleApiError(err);
  }
}
