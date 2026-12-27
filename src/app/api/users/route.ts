import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireRole } from "@/lib/auth";
import { listUsersInWorkshop } from "@/lib/db";

export async function GET() {
  try {
    const session = await requireRole(["owner"]);
    const users = await listUsersInWorkshop(session.workshopId);
    // Never expose pin_hash to any client.
    return NextResponse.json({
      users: users.map((u) => ({
        id: u.id,
        name: u.name,
        role: u.role,
        preferred_lang: u.preferred_lang,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
