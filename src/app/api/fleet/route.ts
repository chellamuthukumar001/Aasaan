import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-utils";
import { requireRole } from "@/lib/auth";
import { findWorkshopByCode, listRepairs } from "@/lib/db";
import { createOrLinkPlant, listFleetGroups } from "@/lib/db-v4";

const LinkSchema = z.object({
  group_name: z.string().trim().min(2).max(80).default("My Plant Fleet"),
  target_workshop_code: z.string().trim().min(2).max(20),
});

export async function GET() {
  try {
    const session = await requireRole(["owner"]);
    const groups = await listFleetGroups(session.workshopId);

    const summaries = [];
    for (const g of groups) {
      const plantStats = [];
      for (const p of g.plants || []) {
        const reps = await listRepairs({ workshopId: p.workshop_id, status: "approved" });
        plantStats.push({
          workshop_id: p.workshop_id,
          workshop_code: p.workshop_code,
          workshop_name: p.workshop_name,
          approved_repairs: reps.length,
          downtime_minutes: reps.reduce((s, r) => s + (r.downtime_minutes || 0), 0),
        });
      }
      summaries.push({ ...g, plantStats });
    }
    return NextResponse.json({ groups: summaries });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireRole(["owner"]);
    const body = await req.json().catch(() => null);
    const parsed = LinkSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Provide a valid target workshop code." }, { status: 400 });
    }
    const target = await findWorkshopByCode(parsed.data.target_workshop_code);
    if (!target) {
      return NextResponse.json({ error: "Target workshop code not found." }, { status: 404 });
    }
    const group = await createOrLinkPlant({
      ownerWorkshopId: session.workshopId,
      ownerWorkshopCode: session.workshopCode,
      ownerWorkshopName: session.workshopName,
      groupName: parsed.data.group_name,
      targetWorkshop: target,
    });
    return NextResponse.json({ group }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
