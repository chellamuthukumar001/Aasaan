import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireRole } from "@/lib/auth";
import { getMachineById } from "@/lib/db";
import {
  appendAuditLog,
  createPmSchedule,
  listPmSchedules,
} from "@/lib/db-v4";
import { CreatePmScheduleSchema } from "@/lib/schemas";

export async function GET() {
  try {
    const session = await requireRole(["owner", "technician"]);
    const schedules = await listPmSchedules(session.workshopId);
    return NextResponse.json({ schedules });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireRole(["owner", "technician"]);
    const body = await req.json().catch(() => null);
    const parsed = CreatePmScheduleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid PM schedule." },
        { status: 400 }
      );
    }

    const machine = await getMachineById(session.workshopId, parsed.data.machine_id);
    if (!machine) {
      return NextResponse.json({ error: "Machine not found." }, { status: 404 });
    }

    const schedule = await createPmSchedule({
      workshopId: session.workshopId,
      machineId: machine.id,
      machineName: machine.name,
      title: parsed.data.title,
      intervalDays: parsed.data.interval_days,
      sourceFault: parsed.data.source_fault || null,
      assignedTo: parsed.data.assigned_to || null,
    });

    await appendAuditLog({
      workshopId: session.workshopId,
      actor: session,
      action: "pm.created",
      targetType: "pm_schedule",
      targetId: schedule.id,
      details: { machine: machine.name, title: schedule.title },
    });

    return NextResponse.json({ schedule }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
