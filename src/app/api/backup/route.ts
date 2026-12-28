import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireRole } from "@/lib/auth";
import {
  getWorkshopSettings,
  listMachines,
  listOpenFaults,
  listRepairs,
  listSpareParts,
} from "@/lib/db";
import { listAuditLogs, listPmSchedules, listTrainingCerts } from "@/lib/db-v4";

// #22 Full Workshop JSON Backup Export (owner only, zero secrets/PIN hashes)
export async function GET() {
  try {
    const session = await requireRole(["owner"]);
    const [machines, repairs, faults, parts, settings, pm, certs, audit] =
      await Promise.all([
        listMachines(session.workshopId),
        listRepairs({ workshopId: session.workshopId }),
        listOpenFaults(session.workshopId),
        listSpareParts(session.workshopId),
        getWorkshopSettings(session.workshopId),
        listPmSchedules(session.workshopId),
        listTrainingCerts(session.workshopId),
        listAuditLogs(session.workshopId, 500),
      ]);

    const snapshot = {
      schema_version: 4,
      exported_at: new Date().toISOString(),
      workshop: {
        code: session.workshopCode,
        name: session.workshopName,
      },
      settings,
      machines,
      repairs,
      open_faults: faults,
      spare_parts: parts,
      pm_schedules: pm,
      training_certs: certs,
      audit_logs: audit,
    };

    return new NextResponse(JSON.stringify(snapshot, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="aasaan-backup-${session.workshopCode}.json"`,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
