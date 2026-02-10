import { describe, it, expect } from 'vitest';
import { safeDurationMs } from '../src/time.js';

describe('safeDurationMs - Time Policy', () => {
  it('should return zero duration when timestamp is missing', () => {
    const now = 1000000;
    const result = safeDurationMs(now, undefined, 'alarm');

    expect(result.durationMs).toBe(0);
    expect(result.uncertain).toBe(true);
    expect(result.note).toBe('Missing timestamp for alarm');
  });

  it('should detect clock skew when timestamp is in the future', () => {
    const now = 1000000;
    const futureTime = 2000000; // 1000 seconds in the future

    const result = safeDurationMs(now, futureTime, 'alarm');

    expect(result.durationMs).toBe(0);
    expect(result.uncertain).toBe(true);
    expect(result.note).toContain('Clock skew');
    expect(result.note).toContain('alarm timestamp is in the future');
  });

  it('should return normal duration for valid past timestamp', () => {
    const now = 1000000;
    const pastTime = 900000; // 100 seconds ago

    const result = safeDurationMs(now, pastTime, 'alarm');

    expect(result.durationMs).toBe(100000);
    expect(result.uncertain).toBe(false);
    expect(result.note).toBeUndefined();
  });
});
