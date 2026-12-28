// Sliding-window in-memory rate limiter for auth & sensitive API routes.
// In multi-instance serverless deployments, pair this with edge/WAF rate limiting.

interface Bucket {
  timestamps: number[];
  lockedUntil: number;
}

const buckets = new Map<string, Bucket>();

export function checkRateLimit(params: {
  key: string;
  limit: number;
  windowMs: number;
}): { allowed: boolean; retryAfterSec: number; remaining: number } {
  const now = Date.now();
  const existing = buckets.get(params.key) || { timestamps: [], lockedUntil: 0 };

  if (existing.lockedUntil > now) {
    return {
      allowed: false,
      retryAfterSec: Math.ceil((existing.lockedUntil - now) / 1000),
      remaining: 0,
    };
  }

  const pruned = existing.timestamps.filter((t) => now - t < params.windowMs);
  if (pruned.length >= params.limit) {
    existing.timestamps = pruned;
    buckets.set(params.key, existing);
    const oldest = pruned[0] || now;
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((params.windowMs - (now - oldest)) / 1000)),
      remaining: 0,
    };
  }

  pruned.push(now);
  existing.timestamps = pruned;
  buckets.set(params.key, existing);
  return {
    allowed: true,
    retryAfterSec: 0,
    remaining: Math.max(0, params.limit - pruned.length),
  };
}

export function lockKeyTemporarily(key: string, durationMs: number): void {
  const now = Date.now();
  const existing = buckets.get(key) || { timestamps: [], lockedUntil: 0 };
  existing.lockedUntil = now + durationMs;
  buckets.set(key, existing);
}

export function clearRateLimit(key: string): void {
  buckets.delete(key);
}
