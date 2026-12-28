import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireRole, requireSession } from "@/lib/auth";
import { getMachineById, listUsersInWorkshop } from "@/lib/db";
import {
  appendAuditLog,
  issueTrainingCert,
  listTrainingCerts,
} from "@/lib/db-v4";
import { IssueCertSchema } from "@/lib/schemas";

export async function GET() {
  try {
    const session = await requireSession();
    const certs = await listTrainingCerts(session.workshopId);
    const visible =
      session.role === "worker"
        ? certs.filter((c) => c.user_id === session.userId)
        : certs;
    return NextResponse.json({ certs: visible });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireRole(["owner", "technician"]);
    const body = await req.json().catch(() => null);
    const parsed = IssueCertSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid certificate details." },
        { status: 400 }
      );
    }

    const [users, machine] = await Promise.all([
      listUsersInWorkshop(session.workshopId),
      getMachineById(session.workshopId, parsed.data.machine_id),
    ]);
    const targetUser = users.find((u) => u.id === parsed.data.user_id);
    if (!targetUser || !machine) {
      return NextResponse.json(
        { error: "User or machine not found in your workshop." },
        { status: 404 }
      );
    }

    const cert = await issueTrainingCert({
      workshopId: session.workshopId,
      userId: targetUser.id,
      userName: targetUser.name,
      machineId: machine.id,
      machineName: machine.name,
      repairId: parsed.data.repair_id || null,
      score: parsed.data.score,
      validityDays: parsed.data.validity_days,
    });

    await appendAuditLog({
      workshopId: session.workshopId,
      actor: session,
      action: cert.passed ? "cert.issued" : "cert.failed",
      targetType: "training_cert",
      targetId: cert.id,
      details: { user: targetUser.name, machine: machine.name, score: cert.score },
    });

    return NextResponse.json({ cert }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
