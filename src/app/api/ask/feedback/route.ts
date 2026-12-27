import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireRole, requireSession } from "@/lib/auth";
import {
  createMatchRejection,
  getMachineById,
  getRepairById,
  listMatchRejections,
} from "@/lib/db";
import { CreateMatchRejectionSchema } from "@/lib/schemas";

export async function GET(req: Request) {
  try {
    const session = await requireRole(["owner", "technician"]);
    const url = new URL(req.url);
    const statusParam = url.searchParams.get("status");
    const status =
      statusParam === "pending" ||
      statusParam === "approved" ||
      statusParam === "dismissed"
        ? statusParam
        : undefined;
    const rejections = await listMatchRejections({
      workshopId: session.workshopId,
      status,
    });
    return NextResponse.json({ rejections });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireSession();
    const body = await req.json().catch(() => null);
    const parsed = CreateMatchRejectionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Please give a brief reason." },
        { status: 400 }
      );
    }

    const [machine, repair] = await Promise.all([
      getMachineById(session.workshopId, parsed.data.machine_id),
      getRepairById(session.workshopId, parsed.data.repair_id),
    ]);
    if (!machine || !repair) {
      return NextResponse.json(
        { error: "Record not found in your workshop." },
        { status: 404 }
      );
    }

    // Always saved as `pending` — only affects Prism matching after owner approves.
    const rejection = await createMatchRejection({
      workshopId: session.workshopId,
      machineId: machine.id,
      repairId: repair.id,
      recordCode: repair.record_code,
      queryText: parsed.data.query_text,
      reason: parsed.data.reason,
      reportedBy: session.userId,
      reporterName: session.name,
    });

    return NextResponse.json({ rejection }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
