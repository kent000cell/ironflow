import { describe, it, expect } from 'vitest';
import { computePriority } from '../src/priority.js';
import { MachineSnapshot, MachineState, PriorityLevel, createMachineId } from '../src/types.js';

function createSnapshot(
  state: MachineState,
  stateSince: number,
  lastSeen: number,
  extras?: Partial<MachineSnapshot>
): MachineSnapshot {
  return {
    machineId: createMachineId('M001'),
    state,
    stateSince,
    lastSeen,
    ...extras
  };
}

describe('computePriority - P0 Critical', () => {
  it('should return P0 for ALARM >= 5 minutes', () => {
    const now = 1000000;
    const alarmSince = now - (6 * 60 * 1000); // 6 minutes ago

    const snapshot = createSnapshot(
      MachineState.ALARM,
      alarmSince,
      now,
      {
        currentAlarm: {
          code: 'E404-TOOL-NOT-FOUND',
          since: alarmSince
        }
      }
    );

    const result = computePriority(snapshot, now);

    expect(result.level).toBe(PriorityLevel.P0);
    expect(result.reason).toContain('Critical alarm');
    expect(result.evidence[0]).toContain('E404-TOOL-NOT-FOUND');
    expect(result.evidence[1]).toContain('6min');
  });
});

describe('computePriority - P1 Action Required', () => {
  it('should return P1 for ALARM < 5 minutes', () => {
    const now = 1000000;
    const alarmSince = now - (2 * 60 * 1000); // 2 minutes ago

    const snapshot = createSnapshot(
      MachineState.ALARM,
      alarmSince,
      now,
      {
        currentAlarm: {
          code: 'E500-COOLANT-LOW',
          since: alarmSince
        }
      }
    );

    const result = computePriority(snapshot, now);

    expect(result.level).toBe(PriorityLevel.P1);
    expect(result.reason).toContain('Active alarm');
    expect(result.evidence[0]).toContain('E500-COOLANT-LOW');
  });

  it('should return P1 for OFFLINE with no contact >= 2 minutes', () => {
    const now = 1000000;
    const lastSeen = now - (3 * 60 * 1000); // 3 minutes ago

    const snapshot = createSnapshot(
      MachineState.OFFLINE,
      lastSeen,
      lastSeen
    );

    const result = computePriority(snapshot, now);

    expect(result.level).toBe(PriorityLevel.P1);
    expect(result.reason).toContain('offline');
    expect(result.evidence[1]).toContain('3min');
  });

  it('should return P1 for OFFLINE even with recent contact', () => {
    const now = 1000000;
    const lastSeen = now - (30 * 1000); // 30 seconds ago

    const snapshot = createSnapshot(
      MachineState.OFFLINE,
      lastSeen,
      lastSeen
    );

    const result = computePriority(snapshot, now);

    expect(result.level).toBe(PriorityLevel.P1);
    expect(result.reason).toContain('offline');
  });
});

describe('computePriority - P2 Monitor', () => {
  it('should return P2 for IDLE >= 20 minutes', () => {
    const now = 1000000;
    const stateSince = now - (25 * 60 * 1000); // 25 minutes ago

    const snapshot = createSnapshot(
      MachineState.IDLE,
      stateSince,
      now
    );

    const result = computePriority(snapshot, now);

    expect(result.level).toBe(PriorityLevel.P2);
    expect(result.reason).toContain('idle');
    expect(result.evidence[0]).toContain('25min');
  });

  it('should return P2 for SETUP >= 45 minutes', () => {
    const now = 1000000;
    const stateSince = now - (50 * 60 * 1000); // 50 minutes ago

    const snapshot = createSnapshot(
      MachineState.SETUP,
      stateSince,
      now
    );

    const result = computePriority(snapshot, now);

    expect(result.level).toBe(PriorityLevel.P2);
    expect(result.reason).toContain('Setup');
    expect(result.evidence[0]).toContain('50min');
  });

  it('should return P2 for UNKNOWN state', () => {
    const now = 1000000;

    const snapshot = createSnapshot(
      MachineState.UNKNOWN,
      now - 1000,
      now
    );

    const result = computePriority(snapshot, now);

    expect(result.level).toBe(PriorityLevel.P2);
    expect(result.reason).toContain('Cannot determine');
    expect(result.uncertain).toBe(true);
  });
});

describe('computePriority - P3 Normal', () => {
  it('should return P3 for RUN state', () => {
    const now = 1000000;

    const snapshot = createSnapshot(
      MachineState.RUN,
      now - 10000,
      now,
      { currentProgram: 'PART-123.NC' }
    );

    const result = computePriority(snapshot, now);

    expect(result.level).toBe(PriorityLevel.P3);
    expect(result.reason).toContain('Normal');
    expect(result.evidence).toContain('Program: PART-123.NC');
  });

  it('should return P3 for IDLE < 20 minutes', () => {
    const now = 1000000;
    const stateSince = now - (10 * 60 * 1000); // 10 minutes ago

    const snapshot = createSnapshot(
      MachineState.IDLE,
      stateSince,
      now
    );

    const result = computePriority(snapshot, now);

    expect(result.level).toBe(PriorityLevel.P3);
    expect(result.reason).toContain('Normal');
  });

  it('should return P3 for SETUP < 45 minutes', () => {
    const now = 1000000;
    const stateSince = now - (30 * 60 * 1000); // 30 minutes ago

    const snapshot = createSnapshot(
      MachineState.SETUP,
      stateSince,
      now
    );

    const result = computePriority(snapshot, now);

    expect(result.level).toBe(PriorityLevel.P3);
    expect(result.reason).toContain('Normal');
  });
});

describe('computePriority - uncertain flag logic', () => {
  it('should set uncertain=true when state is UNKNOWN', () => {
    const now = 1000000;

    const snapshot = createSnapshot(
      MachineState.UNKNOWN,
      now - 1000,
      now
    );

    const result = computePriority(snapshot, now);

    expect(result.uncertain).toBe(true);
  });

  it('should set uncertain=true when notes are present', () => {
    const now = 1000000;

    const snapshot = createSnapshot(
      MachineState.RUN,
      now - 1000,
      now,
      {
        notes: ['Some contradiction occurred']
      }
    );

    const result = computePriority(snapshot, now);

    expect(result.uncertain).toBe(true);
  });

  it('should set uncertain=false for normal RUN with no notes', () => {
    const now = 1000000;

    const snapshot = createSnapshot(
      MachineState.RUN,
      now - 1000,
      now
    );

    const result = computePriority(snapshot, now);

    expect(result.uncertain).toBe(false);
  });
});
