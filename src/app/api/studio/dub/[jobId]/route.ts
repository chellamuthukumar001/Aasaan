import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireRole } from "@/lib/auth";
import { getDubbingJobStatusAndExports } from "@/lib/sarvam/content-studio";

export async function GET(
  _req: Request,
  context: { params: Promise<{ jobId: string }> }
) {
  try {
    await requireRole(["owner", "technician"]);
    const { jobId } = await context.params;
    const status = await getDubbingJobStatusAndExports(jobId);
    return NextResponse.json(status);
  } catch (err) {
    return handleApiError(err);
  }
}
