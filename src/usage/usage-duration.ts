export const HEARTBEAT_MAX_GAP_MS = 30_000;

export function addedDurationSec(
  lastSeenAt: Date,
  now: Date,
  maxGapMs = HEARTBEAT_MAX_GAP_MS,
): number {
  const gap = now.getTime() - lastSeenAt.getTime();
  if (gap <= 0 || gap > maxGapMs) {
    return 0;
  }
  return Math.round(gap / 1000);
}
