import { NextResponse } from "next/server";
import { getStorageModeLabel } from "@/lib/db";
import { env } from "@/lib/env";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "aasaan",
    storage: getStorageModeLabel(),
    sarvamConfigured: Boolean(env.sarvamApiKey()),
    autoApproveNewRepairs: env.autoApproveNewRepairs(),
    models: {
      stt: env.sarvamSttModel(),
      chat: env.sarvamChatModel(),
      translate: env.sarvamTranslateModel(),
      tts: env.sarvamTtsModel(),
    },
  });
}
