import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireRole, requireSession } from "@/lib/auth";
import { createMachine, listMachines } from "@/lib/db";
import { CreateMachineSchema } from "@/lib/schemas";

export async function GET() {
  try {
    const session = await requireSession();
    const machines = await listMachines(session.workshopId);
    return NextResponse.json({ machines });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireRole(["owner"]);
    const body = await req.json().catch(() => null);
    const parsed = CreateMachineSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid machine details." },
        { status: 400 }
      );
    }

    const machine = await createMachine({
      workshopId: session.workshopId,
      workshopCode: session.workshopCode,
      name: parsed.data.name,
      modelInfo: parsed.data.model_info,
      locationBay: parsed.data.location_bay,
      qrId: parsed.data.qr_id,
    });
    return NextResponse.json({ machine }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
