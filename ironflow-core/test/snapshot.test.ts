import { describe, it, expect } from 'vitest';
import { applyEvent } from '../src/snapshot.js';
import { MachineSnapshot, MachineState, createMachineId } from '../src/types.js';

function createInitialSnapshot(at: number = 1000000): MachineSnapshot {
  return {
    machineId: createMachineId('M001'),
    state: MachineState.UNKNOWN,
    stateSince: at,
    lastSeen: at
  };
}

describe('applyEvent - stateSince updates', () => {
  it('should update stateSince when state changes', () => {
    const snapshot = createInitialSnapshot(1000);

    const result = applyEvent(snapshot, {
      kind: 'StateTransition',
      at: 2000,
      to: MachineState.RUN
    });

    expect(result.state).toBe(MachineState.RUN);
    expect(result.stateSince).toBe(2000);
    expect(result.lastSeen).toBe(2000);
  });

  it('should NOT update stateSince when state stays the same', () => {
    const snapshot = createInitialSnapshot(1000);

    const result = applyEvent(snapshot, {
      kind: 'StateTransition',
      at: 2000,
      to: MachineState.UNKNOWN  // Same state
    });

    expect(result.state).toBe(MachineState.UNKNOWN);
    expect(result.stateSince).toBe(1000);  // Unchanged
    expect(result.lastSeen).toBe(2000);    // Updated
  });
});

describe('applyEvent - alarm behavior', () => {
  it('should raise alarm and set state to ALARM', () => {
    const snapshot = createInitialSnapshot(1000);

    const result = applyEvent(snapshot, {
      kind: 'AlarmRaised',
      at: 2000,
      code: 'E404-TOOL-NOT-FOUND'
    });

    expect(result.state).toBe(MachineState.ALARM);
    expect(result.stateSince).toBe(2000);
    expect(result.currentAlarm).toEqual({
      code: 'E404-TOOL-NOT-FOUND',
      since: 2000
    });
    expect(result.lastSeen).toBe(2000);
  });

  it('should clear alarm when one exists', () => {
    const snapshot: MachineSnapshot = {
      ...createInitialSnapshot(1000),
      state: MachineState.ALARM,
      currentAlarm: {
        code: 'E500',
        since: 1000
      }
    };

    const result = applyEvent(snapshot, {
      kind: 'AlarmCleared',
      at: 3000
    });

    expect(result.currentAlarm).toBeUndefined();
    expect(result.lastSeen).toBe(3000);
  });

  it('should set UNKNOWN and add note when clearing non-existent alarm (contradiction)', () => {
    const snapshot = createInitialSnapshot(1000);
    // No alarm present

    const result = applyEvent(snapshot, {
      kind: 'AlarmCleared',
      at: 2000
    });

    expect(result.state).toBe(MachineState.UNKNOWN);
    expect(result.stateSince).toBe(2000);
    expect(result.notes).toBeDefined();
    expect(result.notes?.length).toBe(1);
    expect(result.notes?.[0]).toContain('AlarmCleared');
    expect(result.notes?.[0]).toContain('no alarm was active');
  });
});

describe('applyEvent - program tracking', () => {
  it('should store program name when started', () => {
    const snapshot = createInitialSnapshot(1000);

    const result = applyEvent(snapshot, {
      kind: 'ProgramStarted',
      at: 2000,
      name: 'PART-123.NC'
    });

    expect(result.currentProgram).toBe('PART-123.NC');
    expect(result.lastSeen).toBe(2000);
  });

  it('should clear program when ended', () => {
    const snapshot: MachineSnapshot = {
      ...createInitialSnapshot(1000),
      currentProgram: 'PART-123.NC'
    };

    const result = applyEvent(snapshot, {
      kind: 'ProgramEnded',
      at: 3000,
      name: 'PART-123.NC'
    });

    expect(result.currentProgram).toBeUndefined();
    expect(result.lastSeen).toBe(3000);
  });
});

describe('applyEvent - WentOffline behavior', () => {
  it('should set state to OFFLINE', () => {
    const snapshot: MachineSnapshot = {
      ...createInitialSnapshot(1000),
      state: MachineState.RUN
    };

    const result = applyEvent(snapshot, {
      kind: 'WentOffline',
      at: 2000
    });

    expect(result.state).toBe(MachineState.OFFLINE);
    expect(result.stateSince).toBe(2000);
    expect(result.lastSeen).toBe(2000);
  });

  it('should add reason to notes when provided', () => {
    const snapshot = createInitialSnapshot(1000);

    const result = applyEvent(snapshot, {
      kind: 'WentOffline',
      at: 2000,
      reason: 'Network timeout'
    });

    expect(result.state).toBe(MachineState.OFFLINE);
    expect(result.notes).toBeDefined();
    expect(result.notes?.[0]).toContain('Network timeout');
  });
});

describe('applyEvent - Heartbeat behavior', () => {
  it('should update lastSeen without changing state', () => {
    const snapshot: MachineSnapshot = {
      ...createInitialSnapshot(1000),
      state: MachineState.RUN,
      stateSince: 1000
    };

    const result = applyEvent(snapshot, {
      kind: 'Heartbeat',
      at: 2000
    });

    expect(result.state).toBe(MachineState.RUN);
    expect(result.stateSince).toBe(1000);  // Unchanged
    expect(result.lastSeen).toBe(2000);    // Updated
  });
});
