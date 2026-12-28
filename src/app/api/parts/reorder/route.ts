import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireRole } from "@/lib/auth";
import { mergeSparePartsInventory } from "@/lib/analytics";
import { listMachines, listRepairs, listSpareParts } from "@/lib/db";

export async function GET() {
  try {
    const session = await requireRole(["owner", "technician"]);
    const [machines, repairs, parts] = await Promise.all([
      listMachines(session.workshopId),
      listRepairs({ workshopId: session.workshopId, status: "approved" }),
      listSpareParts(session.workshopId),
    ]);
    const merged = mergeSparePartsInventory(session.workshopId, machines, repairs, parts);
    const lowStock = merged.filter((p) => !p.in_stock || p.quantity <= p.min_stock);

    const lines = [
      `Spare Parts Reorder Request — ${session.workshopName} (${session.workshopCode})`,
      ...lowStock.map(
        (p) =>
          `• ${p.name}${p.sku ? ` (${p.sku})` : ""}: have ${p.quantity}, need min ${Math.max(p.min_stock, 2)}`
      ),
    ];
    const message = lines.join("\n");
    return NextResponse.json({
      lowStock,
      whatsappShareUrl: `https://wa.me/?text=${encodeURIComponent(message)}`,
      message,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
