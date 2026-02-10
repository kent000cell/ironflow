import { describe, it, expect } from 'vitest';
import { explain } from '../src/explain.js';
import { MachineSnapshot, Priority, MachineState, PriorityLevel, createMachineId } from '../src/types.js';

describe('explain - operator messages', () => {
  it('should format P0 critical alarm message', () => {
    const snapshot: MachineSnapshot = {
      machineId: createMachineId('M001'),
      state: MachineState.ALARM,
      stateSince: 1000,
      lastSeen: 2000,
      currentAlarm: {
        code: 'E404-TOOL-NOT-FOUND',
        since: 1000
      }
    };

    const priority: Priority = {
      level: PriorityLevel.P0,
      reason: 'Critical alarm',
      evidence: ['Alarm code: E404-TOOL-NOT-FOUND'],
      uncertain: false
    };

    const result = explain(snapshot, priority);

    expect(result).toContain('M001');
    expect(result).toContain('E404-TOOL-NOT-FOUND');
    expect(result).toContain('immediately');
  });

  it('should format P1 active alarm message', () => {
    const snapshot: MachineSnapshot = {
      machineId: createMachineId('M002'),
      state: MachineState.ALARM,
      stateSince: 1000,
      lastSeen: 2000,
      currentAlarm: {
        code: 'E500-COOLANT-LOW',
        since: 1000
      }
    };

    const priority: Priority = {
      level: PriorityLevel.P1,
      reason: 'Active alarm',
      evidence: [],
      uncertain: false
    };

    const result = explain(snapshot, priority);

    expect(result).toContain('M002');
    expect(result).toContain('E500-COOLANT-LOW');
    expect(result).toContain('check now');
  });

  it('should format P1 offline message', () => {
    const snapshot: MachineSnapshot = {
      machineId: createMachineId('M003'),
      state: MachineState.OFFLINE,
      stateSince: 1000,
      lastSeen: 2000
    };

    const priority: Priority = {
      level: PriorityLevel.P1,
      reason: 'Machine offline',
      evidence: [],
      uncertain: false
    };

    const result = explain(snapshot, priority);

    expect(result).toContain('M003');
    expect(result).toContain('offline');
    expect(result).toContain('investigate');
  });

  it('should format P2 UNKNOWN message', () => {
    const snapshot: MachineSnapshot = {
      machineId: createMachineId('M004'),
      state: MachineState.UNKNOWN,
      stateSince: 1000,
      lastSeen: 2000
    };

    const priority: Priority = {
      level: PriorityLevel.P2,
      reason: 'Cannot determine',
      evidence: [],
      uncertain: true
    };

    const result = explain(snapshot, priority);

    expect(result).toContain('M004');
    expect(result).toContain('unknown');
    expect(result).toContain('verify');
  });

  it('should format P2 idle message', () => {
    const snapshot: MachineSnapshot = {
      machineId: createMachineId('M005'),
      state: MachineState.IDLE,
      stateSince: 1000,
      lastSeen: 2000
    };

    const priority: Priority = {
      level: PriorityLevel.P2,
      reason: 'Idle too long',
      evidence: [],
      uncertain: false
    };

    const result = explain(snapshot, priority);

    expect(result).toContain('M005');
    expect(result).toContain('Idle');
    expect(result).toContain('work available');
  });

  it('should format P3 running program message', () => {
    const snapshot: MachineSnapshot = {
      machineId: createMachineId('M006'),
      state: MachineState.RUN,
      stateSince: 1000,
      lastSeen: 2000,
      currentProgram: 'PART-999.NC'
    };

    const priority: Priority = {
      level: PriorityLevel.P3,
      reason: 'Normal operation',
      evidence: [],
      uncertain: false
    };

    const result = explain(snapshot, priority);

    expect(result).toContain('M006');
    expect(result).toContain('Running');
    expect(result).toContain('PART-999.NC');
  });
});
