import { describe, it, expect } from 'vitest';
import { generateEvents } from '../../src/sim/generator.js';
import { DEFAULT_SIM_CONFIG } from '../../src/sim/types.js';

describe('Event Generator - Determinism', () => {
  it('should generate identical events for same seed', () => {
    const config1 = {
      ...DEFAULT_SIM_CONFIG,
      seed: 42,
      machineCount: 5,
      duration: 10000, // 10 seconds for fast test
      startTime: 1000000
    };

    const config2 = {
      ...DEFAULT_SIM_CONFIG,
      seed: 42, // Same seed
      machineCount: 5,
      duration: 10000,
      startTime: 1000000
    };

    const events1 = generateEvents(config1);
    const events2 = generateEvents(config2);

    // Should generate exact same events
    expect(events1.length).toBe(events2.length);

    for (let i = 0; i < events1.length; i++) {
      expect(events1[i].machineId).toBe(events2[i].machineId);
      expect(events1[i].event.kind).toBe(events2[i].event.kind);
      expect(events1[i].event.at).toBe(events2[i].event.at);
    }
  });

  it('should generate different events for different seeds', () => {
    const config1 = {
      ...DEFAULT_SIM_CONFIG,
      seed: 42,
      machineCount: 5,
      duration: 10000,
      startTime: 1000000
    };

    const config2 = {
      ...DEFAULT_SIM_CONFIG,
      seed: 99, // Different seed
      machineCount: 5,
      duration: 10000,
      startTime: 1000000
    };

    const events1 = generateEvents(config1);
    const events2 = generateEvents(config2);

    // Events should differ
    let differences = 0;
    const minLen = Math.min(events1.length, events2.length);

    for (let i = 0; i < minLen; i++) {
      if (events1[i].event.kind !== events2[i].event.kind ||
          events1[i].machineId !== events2[i].machineId) {
        differences++;
      }
    }

    // Should have some differences
    expect(differences).toBeGreaterThan(0);
  });

  it('should generate events for all machines', () => {
    const config = {
      ...DEFAULT_SIM_CONFIG,
      seed: 42,
      machineCount: 10,
      duration: 60000, // 1 minute
      startTime: 1000000
    };

    const events = generateEvents(config);
    const machineIds = new Set(events.map(e => e.machineId));

    // Should have events for all 10 machines
    expect(machineIds.size).toBe(10);
  });

  it('should generate events in chronological order (mostly)', () => {
    const config = {
      ...DEFAULT_SIM_CONFIG,
      seed: 42,
      machineCount: 5,
      duration: 10000,
      startTime: 1000000,
      outOfOrderRate: 0 // No disorder for this test
    };

    const events = generateEvents(config);

    // Check timestamps are ordered
    for (let i = 1; i < events.length; i++) {
      expect(events[i].event.at).toBeGreaterThanOrEqual(events[i - 1].event.at);
    }
  });

  it('should inject out-of-order events when configured', () => {
    const config = {
      ...DEFAULT_SIM_CONFIG,
      seed: 42,
      machineCount: 10,
      duration: 60000,
      startTime: 1000000,
      outOfOrderRate: 0.1 // 10% disorder
    };

    const events = generateEvents(config);

    // Count out-of-order events
    let outOfOrder = 0;
    for (let i = 1; i < events.length; i++) {
      if (events[i].event.at < events[i - 1].event.at) {
        outOfOrder++;
      }
    }

    // Should have some out-of-order events
    expect(outOfOrder).toBeGreaterThan(0);
  });
});
