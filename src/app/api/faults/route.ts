import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireSession } from "@/lib/auth";
import { createOpenFault, getMachineById, listOpenFaults } from "@/lib/db";
import { CreateOpenFaultSchema } from "@/lib/schemas";

export async function GET() {
  try {
    const session = await requireSession();
    const faults = await listOpenFaults(session.workshopId);
    return NextResponse.json({ faults });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireSession();
    const body = await req.json().catch(() => null);
    const parsed = CreateOpenFaultSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid fault report." },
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

    const fault = await createOpenFault({
      workshopId: session.workshopId,
      machineId: machine.id,
      reportedBy: session.userId,
      reporterName: session.name,
      language: parsed.data.language,
      queryText: parsed.data.query_text,
    });

    return NextResponse.json({ fault }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
