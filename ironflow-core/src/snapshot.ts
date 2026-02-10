/**
 * Event Application Logic
 *
 * Pure function: applyEvent(snapshot, event) -> newSnapshot
 *
 * Requirements:
 * - Deterministic
 * - Updates stateSince on state change
 * - Updates lastSeen for every event
 * - Handles contradictions conservatively (UNKNOWN + note)
 * - Never throws (except for invalid input types)
 *
 * Failure modes:
 * - Contradiction (e.g., AlarmCleared when no alarm active): UNKNOWN + note
 * - Out-of-order events: last write wins (no time validation)
 */

import { MachineSnapshot, Event, MachineState } from './types.js';

export function applyEvent(
  prev: MachineSnapshot,
  ev: Event
): MachineSnapshot {
  switch (ev.kind) {
    case 'StateTransition': {
      // Explicit state transition
      const stateChanged = prev.state !== ev.to;
      return {
        ...prev,
        state: ev.to,
        stateSince: stateChanged ? ev.at : prev.stateSince,
        lastSeen: ev.at
      };
    }

    case 'AlarmRaised': {
      // Alarm forces state to ALARM
      const stateChanged = prev.state !== MachineState.ALARM;
      return {
        ...prev,
        state: MachineState.ALARM,
        stateSince: stateChanged ? ev.at : prev.stateSince,
        lastSeen: ev.at,
        currentAlarm: {
          code: ev.code,
          since: ev.at
        }
      };
    }

    case 'AlarmCleared': {
      // Clear alarm - but check if there was one
      if (!prev.currentAlarm) {
        // Contradiction: clearing non-existent alarm
        return {
          ...prev,
          state: MachineState.UNKNOWN,
          stateSince: ev.at,
          lastSeen: ev.at,
          notes: [
            ...(prev.notes || []),
            `AlarmCleared event at ${ev.at} but no alarm was active`
          ]
        };
      }

      // Clear alarm but preserve state (machine will send StateTransition if needed)
      const { currentAlarm, ...rest } = prev;
      return {
        ...rest,
        lastSeen: ev.at
      };
    }

    case 'ProgramStarted': {
      // Track program execution
      return {
        ...prev,
        currentProgram: ev.name,
        lastSeen: ev.at
      };
    }

    case 'ProgramEnded': {
      // Clear program tracking
      const { currentProgram, ...rest } = prev;
      return {
        ...rest,
        lastSeen: ev.at
      };
    }

    case 'Heartbeat': {
      // Keep-alive signal - updates lastSeen only
      return {
        ...prev,
        lastSeen: ev.at
      };
    }

    case 'WentOffline': {
      // Explicit offline notification
      const stateChanged = prev.state !== MachineState.OFFLINE;
      const result: MachineSnapshot = {
        ...prev,
        state: MachineState.OFFLINE,
        stateSince: stateChanged ? ev.at : prev.stateSince,
        lastSeen: ev.at
      };

      // Add reason to notes if provided
      if (ev.reason) {
        result.notes = [
          ...(prev.notes || []),
          `Offline: ${ev.reason}`
        ];
      }

      return result;
    }

    default: {
      // Exhaustiveness check
      const _exhaustive: never = ev;
      return prev;
    }
  }
}
