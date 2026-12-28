import { env } from "./env";

function parseSentryDsn(dsn: string): { host: string; projectId: string; publicKey: string } | null {
  try {
    const u = new URL(dsn);
    const publicKey = u.username;
    const projectId = u.pathname.replace(/^\//, "");
    if (!publicKey || !projectId) return null;
    return { host: u.host, projectId, publicKey };
  } catch {
    return null;
  }
}

export async function reportError(
  scope: string,
  err: unknown,
  context?: Record<string, string | number | boolean | null | undefined>
): Promise<void> {
  const message = err instanceof Error ? err.message : String(err);
  const stack = err instanceof Error ? err.stack : undefined;

  // Structured server log (never include secrets, PINs, or raw audio).
  console.error(
    JSON.stringify({
      level: "error",
      service: "aasaan",
      scope,
      message,
      context: context || {},
      ts: new Date().toISOString(),
    })
  );

  const dsn = env.sentryDsn();
  if (!dsn) return;
  const parsed = parseSentryDsn(dsn);
  if (!parsed) return;

  try {
    const endpoint = `https://${parsed.host}/api/${parsed.projectId}/store/`;
    await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Sentry-Auth": `Sentry sentry_version=7, sentry_key=${parsed.publicKey}, sentry_client=aasaan/1.0`,
      },
      body: JSON.stringify({
        platform: "node",
        level: "error",
        logger: scope,
        message,
        extra: { ...(context || {}), stack: stack?.slice(0, 1500) || null },
        timestamp: Math.floor(Date.now() / 1000),
      }),
    }).catch(() => {});
  } catch {
    // Monitoring must never break app responses.
  }
}
