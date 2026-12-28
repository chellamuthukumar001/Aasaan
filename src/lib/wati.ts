import { env } from "./env";

export function formatWatiTarget(rawPhoneOrTarget: string, sandboxOverride?: boolean): string {
  const trimmed = rawPhoneOrTarget.trim();
  if (!trimmed) return "";
  if (trimmed.toLowerCase().startsWith("sandbox:")) {
    const digits = trimmed.slice(8).replace(/[^\d]/g, "");
    return digits ? `sandbox:${digits}` : trimmed;
  }
  const digits = trimmed.replace(/[^\d]/g, "");
  if (!digits) return trimmed;
  const useSandbox = sandboxOverride ?? env.watiSandboxMode();
  return useSandbox ? `sandbox:${digits}` : digits;
}

export async function sendWatiTextMessage(params: {
  target: string;
  text: string;
  sandbox?: boolean;
}): Promise<{
  ok: boolean;
  status: number;
  target: string;
  data?: unknown;
  error?: string;
}> {
  const apiKey = env.watiApiKey();
  if (!apiKey) {
    return {
      ok: false,
      status: 503,
      target: params.target,
      error: "WATI_API_KEY is not configured on the server.",
    };
  }

  const target = formatWatiTarget(params.target, params.sandbox);
  if (!target) {
    return { ok: false, status: 400, target: "", error: "Missing recipient phone number." };
  }

  const url = `${env.watiBaseUrl()}/conversations/messages/text`;
  const resp = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      target,
      text: params.text.slice(0, 4096),
    }),
  });

  const raw = await resp.text().catch(() => "");
  let parsed: unknown = null;
  try {
    parsed = raw ? JSON.parse(raw) : null;
  } catch {
    parsed = raw;
  }

  if (!resp.ok) {
    return {
      ok: false,
      status: resp.status,
      target,
      data: parsed,
      error: `Wati API error (${resp.status}): ${raw.slice(0, 200)}`,
    };
  }

  return { ok: true, status: resp.status, target, data: parsed };
}
