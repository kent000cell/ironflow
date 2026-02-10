/**
 * Intervention Priority Computation
 *
 * Pure function: computePriority(snapshot, now) -> Priority
 *
 * Rules (evaluated in order):
 * 1. P0: ALARM state AND alarm duration >= 5 minutes
 * 2. P1: ALARM state AND alarm duration < 5 minutes
 * 3. P1: OFFLINE state AND (now - lastSeen) >= 2 minutes
 * 4. P2: IDLE state AND idle duration >= 20 minutes
 * 5. P2: SETUP state AND setup duration >= 45 minutes
 * 6. P2: UNKNOWN state (uncertain=true)
 * 7. P3: RUN or normal operation
 *
 * Every Priority includes:
 * - reason: operator-readable sentence
 * - evidence: array of short bullet strings with durations/key fields
 * - uncertain: true if state==UNKNOWN OR notes non-empty
 *
 * Assumptions:
 * - `now` is accurate unix timestamp (ms)
 * - All timestamps in snapshot are valid
 *
 * Failure modes:
 * - None (pure computation, no IO)
 */

import { MachineSnapshot, Priority, PriorityLevel, MachineState } from './types.js';
import { safeDurationMs } from './time.js';

const FIVE_MINUTES_MS = 5 * 60 * 1000;
const TWO_MINUTES_MS = 2 * 60 * 1000;
const TWENTY_MINUTES_MS = 20 * 60 * 1000;
const FORTY_FIVE_MINUTES_MS = 45 * 60 * 1000;

export function computePriority(s: MachineSnapshot, now: number): Priority {
  const hasNotes = (s.notes && s.notes.length > 0) || false;
  const uncertain = s.state === MachineState.UNKNOWN || hasNotes;

  // Rule 1: P0 for ALARM >= 5 minutes
  if (s.state === MachineState.ALARM && s.currentAlarm) {
    const alarmTime = safeDurationMs(now, s.currentAlarm.since, 'alarm');

    if (alarmTime.durationMs >= FIVE_MINUTES_MS) {
      const evidence = [
        `Alarm code: ${s.currentAlarm.code}`,
        `Duration: ${formatDuration(alarmTime.durationMs)}`,
        `Since: ${new Date(s.currentAlarm.since).toISOString()}`
      ];

      if (alarmTime.note) {
        evidence.push(alarmTime.note);
      }

      return {
        level: PriorityLevel.P0,
        reason: 'Critical alarm unresolved',
        evidence,
        uncertain: uncertain || alarmTime.uncertain
      };
    }
  }

  // Rule 2: P1 for ALARM < 5 minutes
  if (s.state === MachineState.ALARM && s.currentAlarm) {
    const alarmTime = safeDurationMs(now, s.currentAlarm.since, 'alarm');
    const evidence = [
      `Alarm code: ${s.currentAlarm.code}`,
      `Duration: ${formatDuration(alarmTime.durationMs)}`
    ];

    if (alarmTime.note) {
      evidence.push(alarmTime.note);
    }

    return {
      level: PriorityLevel.P1,
      reason: 'Active alarm requires attention',
      evidence,
      uncertain: uncertain || alarmTime.uncertain
    };
  }

  // Rule 3: P1 for OFFLINE AND no contact >= 2 minutes
  if (s.state === MachineState.OFFLINE) {
    const offlineTime = safeDurationMs(now, s.lastSeen, 'last seen');

    if (offlineTime.durationMs >= TWO_MINUTES_MS) {
      const evidence = [
        `Last seen: ${new Date(s.lastSeen).toISOString()}`,
        `Time offline: ${formatDuration(offlineTime.durationMs)}`
      ];

      if (offlineTime.note) {
        evidence.push(offlineTime.note);
      }

      return {
        level: PriorityLevel.P1,
        reason: 'Machine offline - no contact',
        evidence,
        uncertain: uncertain || offlineTime.uncertain
      };
    }

    // OFFLINE but recent contact - still P1 but different reason
    const evidence = [
      `State: ${s.state}`,
      `Last seen: ${new Date(s.lastSeen).toISOString()}`
    ];

    if (offlineTime.note) {
      evidence.push(offlineTime.note);
    }

    return {
      level: PriorityLevel.P1,
      reason: 'Machine offline',
      evidence,
      uncertain: uncertain || offlineTime.uncertain
    };
  }

  // Rule 4: P2 for IDLE >= 20 minutes
  if (s.state === MachineState.IDLE) {
    const idleTime = safeDurationMs(now, s.stateSince, 'idle state');

    if (idleTime.durationMs >= TWENTY_MINUTES_MS) {
      const evidence = [
        `Idle duration: ${formatDuration(idleTime.durationMs)}`,
        `Since: ${new Date(s.stateSince).toISOString()}`
      ];

      if (idleTime.note) {
        evidence.push(idleTime.note);
      }

      return {
        level: PriorityLevel.P2,
        reason: 'Machine idle too long',
        evidence,
        uncertain: uncertain || idleTime.uncertain
      };
    }
  }

  // Rule 5: P2 for SETUP >= 45 minutes
  if (s.state === MachineState.SETUP) {
    const setupTime = safeDurationMs(now, s.stateSince, 'setup state');

    if (setupTime.durationMs >= FORTY_FIVE_MINUTES_MS) {
      const evidence = [
        `Setup duration: ${formatDuration(setupTime.durationMs)}`,
        `Since: ${new Date(s.stateSince).toISOString()}`
      ];

      if (setupTime.note) {
        evidence.push(setupTime.note);
      }

      return {
        level: PriorityLevel.P2,
        reason: 'Setup taking too long',
        evidence,
        uncertain: uncertain || setupTime.uncertain
      };
    }
  }

  // Rule 6: P2 for UNKNOWN state
  if (s.state === MachineState.UNKNOWN) {
    const evidence = [
      'State: UNKNOWN',
      `Last seen: ${new Date(s.lastSeen).toISOString()}`
    ];

    // Add notes to evidence if present
    if (s.notes && s.notes.length > 0) {
      evidence.push(...s.notes.map(note => `Note: ${note}`));
    }

    return {
      level: PriorityLevel.P2,
      reason: 'Cannot determine machine status',
      evidence,
      uncertain: true  // Always true for UNKNOWN
    };
  }

  // Rule 7: P3 for normal operation (RUN, IDLE < 20min, SETUP < 45min)
  const evidence = [`State: ${s.state}`];

  if (s.currentProgram) {
    evidence.push(`Program: ${s.currentProgram}`);
  }

  return {
    level: PriorityLevel.P3,
    reason: 'Normal operation',
    evidence,
    uncertain
  };
}

/**
 * Format milliseconds into human-readable duration
 */
function formatDuration(ms: number): string {
  const minutes = Math.floor(ms / 60000);

  if (minutes < 60) {
    return `${minutes}min`;
  }

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (remainingMinutes === 0) {
    return `${hours}h`;
  }

  return `${hours}h ${remainingMinutes}min`;
}
