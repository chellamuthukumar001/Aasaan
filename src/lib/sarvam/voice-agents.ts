// 9. Voice Agents — Instant Outbound Call API (https://apps.sarvam.ai)
//    Endpoint: POST https://apps.sarvam.ai/api/outbounds/v1/orgs/{org_id}/workspaces/{workspace_id}/outbounds
//    Auth: `X-API-Key` header (separate Voice Agents workspace key).
//    Job: when no approved fix is found on /ask, place an outbound AI call ONLY
//    to a senior technician who has explicitly consented, collect their answer
//    via webhook (`interaction_transcript`), and save it as a `pending` record.
import { fetchWithTimeout, SarvamError } from "./http";

export interface VoiceAgentConfig {
  apiKey: string;
  orgId: string;
  workspaceId: string;
  appId: string;
  appVersion: number;
  connectionId: string;
  agentPhoneNumber: string;
  webhookSecret: string;
}

export function getVoiceAgentConfig(): VoiceAgentConfig | null {
  const apiKey = process.env.SARVAM_VA_API_KEY?.trim() || "";
  const orgId = process.env.SARVAM_VA_ORG_ID?.trim() || "";
  const workspaceId = process.env.SARVAM_VA_WORKSPACE_ID?.trim() || "";
  const appId = process.env.SARVAM_VA_APP_ID?.trim() || "";
  const appVersion = Number(process.env.SARVAM_VA_APP_VERSION || "1");
  const connectionId = process.env.SARVAM_VA_CONNECTION_ID?.trim() || "";
  const agentPhoneNumber =
    process.env.SARVAM_VA_AGENT_PHONE?.trim() || "";
  const webhookSecret = process.env.SARVAM_VA_WEBHOOK_SECRET?.trim() || "";

  if (
    !apiKey ||
    !orgId ||
    !workspaceId ||
    !appId ||
    !connectionId ||
    !agentPhoneNumber
  ) {
    return null;
  }

  return {
    apiKey,
    orgId,
    workspaceId,
    appId,
    appVersion: Number.isFinite(appVersion) ? appVersion : 1,
    connectionId,
    agentPhoneNumber,
    webhookSecret,
  };
}

export async function placeConsentedOutboundCall(params: {
  recipientPhone: string;
  consentGiven: boolean;
  workshopId: string;
  machineId: string;
  machineName: string;
  faultQuery: string;
  languageName: "Tamil" | "Hindi" | "English";
  webhookUrl?: string;
}): Promise<{ attemptId: string }> {
  if (!params.consentGiven) {
    throw new SarvamError(
      "Cannot place call: senior technician has not opted in to voice-agent calls.",
      403,
      "NO_CALL_CONSENT"
    );
  }

  const cfg = getVoiceAgentConfig();
  if (!cfg) {
    throw new SarvamError(
      "Voice Agents workspace credentials (SARVAM_VA_*) are not configured on this server.",
      503,
      "VOICE_AGENTS_NOT_CONFIGURED"
    );
  }

  const url = `https://apps.sarvam.ai/api/outbounds/v1/orgs/${encodeURIComponent(cfg.orgId)}/workspaces/${encodeURIComponent(cfg.workspaceId)}/outbounds`;

  const body: Record<string, unknown> = {
    app_config: {
      app_id: cfg.appId,
      app_version: cfg.appVersion,
      connection_config: {
        connection_id: cfg.connectionId,
        agent_phone_number: cfg.agentPhoneNumber,
      },
      agent_variables: {
        machine_name: params.machineName,
        fault_query: params.faultQuery,
      },
      app_overrides: {
        initial_language_name: params.languageName,
      },
    },
    user_config: {
      user_phone_number: params.recipientPhone,
    },
  };

  if (params.webhookUrl) {
    body.webhook_config = {
      url: params.webhookUrl,
      metadata: {
        workshop_id: params.workshopId,
        machine_id: params.machineId,
        fault_query: params.faultQuery.slice(0, 200),
      },
    };
  }

  const res = await fetchWithTimeout(url, {
    method: "POST",
    headers: {
      "X-API-Key": cfg.apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    console.error("[sarvam.voice-agents] HTTP", res.status, errText.slice(0, 300));
    throw new SarvamError(
      `Voice Agent call failed (${res.status}).`,
      res.status >= 500 ? 502 : res.status,
      "OUTBOUND_CALL_FAILED"
    );
  }

  const data = (await res.json()) as { attempt_id: string };
  return { attemptId: data.attempt_id };
}
