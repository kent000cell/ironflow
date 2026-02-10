import { describe, it, expect, beforeEach } from 'vitest';
import { MachineStore } from '../../src/runtime/store.js';
import { RuntimeEngine } from '../../src/runtime/engine.js';
import { createMachineId, MachineState, PriorityLevel } from '../../src/types.js';

describe('Runtime Engine - Ordering', () => {
  let store: MachineStore;
  let engine: RuntimeEngine;

  beforeEach(() => {
    store = new MachineStore();
    engine = new RuntimeEngine(store);
  });

  it('should rank P0 machines first', () => {
    const now = 1000000;

    // Machine 1: P0 (alarm > 5min)
    store.ingest(createMachineId('M001'), {
      kind: 'StateTransition',
      at: now - 10000,
      to: MachineState.IDLE
    });
    store.ingest(createMachineId('M001'), {
      kind: 'AlarmRaised',
      at: now - (6 * 60 * 1000), // 6 minutes ago
      code: 'E500'
    });

    // Machine 2: P3 (running)
    store.ingest(createMachineId('M002'), {
      kind: 'StateTransition',
      at: now - 5000,
      to: MachineState.RUN
    });

    const ranking = engine.computeRanking(now);

    expect(ranking[0].priority.level).toBe(PriorityLevel.P0);
    expect(ranking[0].snapshot.machineId).toBe('M001');
    expect(ranking[1].priority.level).toBe(PriorityLevel.P3);
    expect(ranking[1].snapshot.machineId).toBe('M002');
  });

  it('should rank P1 before P2 before P3', () => {
    const now = 1000000;

    // Machine 1: P3 (running)
    store.ingest(createMachineId('M001'), {
      kind: 'StateTransition',
      at: now - 1000,
      to: MachineState.RUN
    });

    // Machine 2: P1 (alarm < 5min)
    store.ingest(createMachineId('M002'), {
      kind: 'AlarmRaised',
      at: now - (2 * 60 * 1000), // 2 minutes ago
      code: 'E404'
    });

    // Machine 3: P2 (idle > 20min)
    store.ingest(createMachineId('M003'), {
      kind: 'StateTransition',
      at: now - (25 * 60 * 1000), // 25 minutes ago
      to: MachineState.IDLE
    });

    const ranking = engine.computeRanking(now);

    expect(ranking[0].priority.level).toBe(PriorityLevel.P1);
    expect(ranking[1].priority.level).toBe(PriorityLevel.P2);
    expect(ranking[2].priority.level).toBe(PriorityLevel.P3);
  });

  it('should sort by duration within same priority level', () => {
    const now = 1000000;

    // Machine 1: P1 alarm for 4 minutes
    store.ingest(createMachineId('M001'), {
      kind: 'AlarmRaised',
      at: now - (4 * 60 * 1000),
      code: 'E500'
    });

    // Machine 2: P1 alarm for 2 minutes
    store.ingest(createMachineId('M002'), {
      kind: 'AlarmRaised',
      at: now - (2 * 60 * 1000),
      code: 'E404'
    });

    const ranking = engine.computeRanking(now);

    // Both P1, but M001 has longer alarm (should be first)
    expect(ranking[0].snapshot.machineId).toBe('M001');
    expect(ranking[1].snapshot.machineId).toBe('M002');
  });

  it('should return top K interventions', () => {
    const now = 1000000;

    // Create 20 machines with various states
    for (let i = 1; i <= 20; i++) {
      const machineId = createMachineId(`M${String(i).padStart(3, '0')}`);

      if (i <= 5) {
        // P1: Alarms (all < 5 minutes to stay P1)
        store.ingest(machineId, {
          kind: 'AlarmRaised',
          at: now - ((i % 4 + 1) * 60 * 1000), // 1-4 minutes ago
          code: `E${i}00`
        });
      } else if (i <= 10) {
        // P2: Long idle
        store.ingest(machineId, {
          kind: 'StateTransition',
          at: now - (30 * 60 * 1000),
          to: MachineState.IDLE
        });
      } else {
        // P3: Running
        store.ingest(machineId, {
          kind: 'StateTransition',
          at: now - 1000,
          to: MachineState.RUN
        });
      }
    }

    const top10 = engine.getTopInterventions(now, 10);

    // Should return exactly 10
    expect(top10.length).toBe(10);

    // All should be P1 or P2 (not P3)
    for (const intervention of top10) {
      expect([PriorityLevel.P1, PriorityLevel.P2]).toContain(intervention.priority.level);
    }
  });

  it('should handle empty store', () => {
    const now = 1000000;
    const ranking = engine.computeRanking(now);
    expect(ranking).toEqual([]);
  });
});
