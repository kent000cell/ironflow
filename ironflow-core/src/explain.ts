/**
 * Human-Readable Explanation
 *
 * Pure function: explain(snapshot, priority) -> string
 *
 * Output: Single operator sentence with machineId, state, and what to do.
 *
 * Design: Clarity > completeness
 * - Short sentences
 * - No jargon
 * - Actionable when possible
 */

import { MachineSnapshot, Priority, PriorityLevel } from './types.js';

export function explain(s: MachineSnapshot, p: Priority): string {
  const id = s.machineId;

  switch (p.level) {
    case PriorityLevel.P0:
      // Critical - immediate action required
      if (s.currentAlarm) {
        return `${id}: ALARM ${s.currentAlarm.code} - intervene immediately`;
      }
      return `${id}: Critical issue - intervene immediately`;

    case PriorityLevel.P1:
      // Action required soon
      if (s.currentAlarm) {
        return `${id}: ALARM ${s.currentAlarm.code} - check now`;
      }
      if (s.state === 'OFFLINE') {
        return `${id}: Machine offline - investigate`;
      }
      return `${id}: Requires attention`;

    case PriorityLevel.P2:
      // Monitor
      if (s.state === 'UNKNOWN') {
        return `${id}: Status unknown - verify machine state`;
      }
      if (s.state === 'IDLE') {
        return `${id}: Idle too long - check if work available`;
      }
      if (s.state === 'SETUP') {
        return `${id}: Setup taking long - check progress`;
      }
      return `${id}: Monitor - ${p.reason}`;

    case PriorityLevel.P3:
      // Normal operation
      if (s.state === 'RUN' && s.currentProgram) {
        return `${id}: Running ${s.currentProgram}`;
      }
      return `${id}: ${s.state} - normal`;

    default:
      return `${id}: ${p.reason}`;
  }
}
