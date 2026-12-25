import { NextResponse } from "next/server";
import { mergeSparePartsInventory } from "@/lib/analytics";
import { handleApiError } from "@/lib/api-utils";
import { requireRole, requireSession } from "@/lib/auth";
import {
  listMachines,
  listRepairs,
  listSpareParts,
  upsertSparePart,
} from "@/lib/db";
import { UpsertSparePartSchema } from "@/lib/schemas";

export async function GET() {
  try {
    const session = await requireSession();
    const [machines, repairs, storedParts] = await Promise.all([
      listMachines(session.workshopId),
      listRepairs({ workshopId: session.workshopId }),
      listSpareParts(session.workshopId),
    ]);

    const parts = mergeSparePartsInventory(
      session.workshopId,
      machines,
      repairs,
      storedParts
    );

    return NextResponse.json({
      parts,
      stats: {
        total: parts.length,
        inStock: parts.filter((p) => p.in_stock).length,
        outOfStock: parts.filter((p) => !p.in_stock).length,
        lowStock: parts.filter((p) => p.in_stock && p.quantity <= p.min_stock)
          .length,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: Request) {
  try {
    const session = await requireRole(["owner", "technician"]);
    const body = await req.json().catch(() => null);
    const parsed = UpsertSparePartSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid part details." },
        { status: 400 }
      );
    }

    const part = await upsertSparePart({
      workshopId: session.workshopId,
      name: parsed.data.name,
      sku: parsed.data.sku,
      inStock: parsed.data.in_stock,
      quantity: parsed.data.quantity,
      minStock: parsed.data.min_stock,
      unitCost: parsed.data.unit_cost,
      notes: parsed.data.notes,
    });

    return NextResponse.json({ part });
  } catch (err) {
    return handleApiError(err);
  }
}
