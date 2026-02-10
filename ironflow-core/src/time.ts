/**
 * Time Policy
 *
 * Centralized time calculation with uncertainty detection.
 * Prevents negative durations from leaking into priority computation.
 */

export interface DurationResult {
  durationMs: number;      // Duration in ms (0 if uncertain)
  uncertain: boolean;      // True if time anomaly detected
  note?: string;           // Human-readable explanation of anomaly
}

/**
 * Safely compute duration with anomaly detection
 *
 * @param now - Current timestamp (ms)
 * @param since - Timestamp of event start (ms, may be undefined)
 * @param context - Human description of what's being measured (e.g., "alarm")
 * @returns Duration result with uncertainty flag
 */
export function safeDurationMs(
  now: number,
  since: number | undefined,
  context: string
): DurationResult {
  // Missing timestamp
  if (since === undefined) {
    return {
      durationMs: 0,
      uncertain: true,
      note: `Missing timestamp for ${context}`
    };
  }

  // Future timestamp (clock skew)
  if (since > now) {
    return {
      durationMs: 0,
      uncertain: true,
      note: `Clock skew: ${context} timestamp is in the future`
    };
  }

  // Normal case
  return {
    durationMs: now - since,
    uncertain: false
  };
}
