import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireRole } from "@/lib/auth";
import {
  createMachineChangeAndFlagRepairs,
  getMachineById,
  listMachineChanges,
} from "@/lib/db";
import { CreateMachineChangeSchema } from "@/lib/schemas";

export async function GET() {
  try {
    const session = await requireRole(["owner", "technician"]);
    const changes = await listMachineChanges(session.workshopId);
    return NextResponse.json({ changes });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireRole(["owner"]);
    const body = await req.json().catch(() => null);
    const parsed = CreateMachineChangeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid change entry." },
        { status: 400 }
      );
    }

    const machine = await getMachineById(
      session.workshopId,
      parsed.data.machine_id
    );
    if (!machine) {
      return NextResponse.json(
        { error: "Machine not found in your workshop." },
        { status: 404 }
      );
    }

    const result = await createMachineChangeAndFlagRepairs({
      workshopId: session.workshopId,
      machineId: machine.id,
      changeType: parsed.data.change_type,
      summary: parsed.data.summary,
      createdBy: session.userId,
      creatorName: session.name,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
