// Client-side helper for low-bitrate Opus audio capture on 2G/weak shop-floor networks.

export function getRecommendedAudioBitrate(effectiveType?: string): number {
  if (effectiveType === "slow-2g" || effectiveType === "2g") return 16000;
  if (effectiveType === "3g") return 24000;
  return 32000; // crisp speech, tiny file (~240 KB per 60 seconds!)
}

export function getNetworkEffectiveType(): string | undefined {
  if (typeof navigator === "undefined") return undefined;
  const conn = (navigator as Navigator & { connection?: { effectiveType?: string } }).connection;
  return conn?.effectiveType;
}

export function estimateAudioKb(durationSec: number, bitrateBps = 24000): number {
  return Math.max(1, Math.round((durationSec * bitrateBps) / 8 / 1024));
}

export function buildMediaRecorderOptions(preferredMime?: string): MediaRecorderOptions {
  const bitrate = getRecommendedAudioBitrate(getNetworkEffectiveType());
  const opts: MediaRecorderOptions = { audioBitsPerSecond: bitrate };
  if (preferredMime) opts.mimeType = preferredMime;
  return opts;
}
