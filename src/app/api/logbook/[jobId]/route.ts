import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireRole } from "@/lib/auth";
import { getDocAiExtractResults, getDocAiJobStatus } from "@/lib/sarvam/doc-ai";

export async function GET(
  _req: Request,
  context: { params: Promise<{ jobId: string }> }
) {
  try {
    await requireRole(["owner", "technician"]);
    const { jobId } = await context.params;
    const status = await getDocAiJobStatus(jobId);

    if (
      status.status === "completed" ||
      status.status === "partially_completed"
    ) {
      const results = await getDocAiExtractResults(jobId);
      return NextResponse.json({
        job_id: jobId,
        status: status.status,
        entries: results.entries,
      });
    }

    return NextResponse.json({
      job_id: jobId,
      status: status.status,
      error: status.error || null,
      entries: [],
    });
  } catch (err) {
    return handleApiError(err);
  }
}
