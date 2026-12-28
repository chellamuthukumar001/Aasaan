import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireRole } from "@/lib/auth";
import { getWorkshopSettings, listMachines, listRepairs } from "@/lib/db";

function csvCell(v: unknown): string {
  const s = String(v ?? "").replace(/\r?\n/g, " ");
  return `"${s.replace(/"/g, '""')}"`;
}

export async function GET(req: Request) {
  try {
    const session = await requireRole(["owner", "technician"]);
    const url = new URL(req.url);
    const format = url.searchParams.get("format") || "json";
    const machineId = url.searchParams.get("machine_id") || undefined;

    const [machines, repairs, settings] = await Promise.all([
      listMachines(session.workshopId),
      listRepairs({ workshopId: session.workshopId, machineId }),
      getWorkshopSettings(session.workshopId),
    ]);

    if (format === "csv") {
      const header = [
        "Record Code",
        "Date",
        "Machine",
        "Status",
        "Technician",
        "Symptom",
        "Cause",
        "Fix",
        "Parts",
        "Downtime (min)",
        "Dangerous",
        "Version",
      ].join(",");
      const rows = repairs.map((r) =>
        [
          r.record_code,
          r.created_at,
          r.machine_name || "",
          r.status,
          r.technician_name,
          r.symptom || "",
          r.cause || "",
          r.fix || "",
          (r.parts || []).join("; "),
          r.downtime_minutes ?? "",
          r.is_dangerous ? "YES" : "NO",
          r.version || 1,
        ]
          .map(csvCell)
          .join(",")
      );
      return new NextResponse([header, ...rows].join("\n"), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="aasaan-maintenance-report-${session.workshopCode}.csv"`,
        },
      });
    }

    return NextResponse.json({
      workshop: {
        code: session.workshopCode,
        name: session.workshopName,
        brand_name: settings.brand_name || "Aasaan",
      },
      generated_at: new Date().toISOString(),
      machines,
      repairs,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
