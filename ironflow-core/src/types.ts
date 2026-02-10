/**
 * IronFlow Domain Types
 *
 * Read-only, edge-first CNC intervention decision system.
 * Rule-based only. Explicit uncertainty. No machine control.
 */

/**
 * Machine identifier - validated string
 */
export type MachineId = string & { readonly __brand: 'MachineId' };

export function createMachineId(id: string): MachineId {
  if (!id || id.trim().length === 0) {
    throw new Error('MachineId cannot be empty');
  }
  return id.trim() as MachineId;
}

/**
 * Explicit machine states - no guessing
 */
export enum MachineState {
  RUN = 'RUN',
  IDLE = 'IDLE',
  SETUP = 'SETUP',
  ALARM = 'ALARM',
  OFFLINE = 'OFFLINE',
  UNKNOWN = 'UNKNOWN'  // Conservative fallback when contradictions occur
}

/**
 * Current machine snapshot - what we know RIGHT NOW
 */
export interface MachineSnapshot {
  machineId: MachineId;
  state: MachineState;
  stateSince: number;              // Unix timestamp (ms) when this state began
  lastSeen: number;                // Unix timestamp (ms) of last event
  currentProgram?: string;         // Currently loaded program
  currentAlarm?: {                 // Active alarm details
    code: string;
    since: number;                 // Unix timestamp (ms) when alarm raised
  };
  notes?: string[];                // Uncertainty explanations (contradictions, etc.)
}

/**
 * Events that modify machine state - explicit variants only
 */
export type Event =
  | { kind: 'StateTransition'; at: number; to: MachineState }
  | { kind: 'AlarmRaised'; at: number; code: string }
  | { kind: 'AlarmCleared'; at: number; code?: string }
  | { kind: 'ProgramStarted'; at: number; name: string }
  | { kind: 'ProgramEnded'; at: number; name?: string }
  | { kind: 'Heartbeat'; at: number }
  | { kind: 'WentOffline'; at: number; reason?: string };

/**
 * Intervention priority levels
 */
export enum PriorityLevel {
  P0 = 'P0',  // Immediate intervention required
  P1 = 'P1',  // Action required soon
  P2 = 'P2',  // Monitor
  P3 = 'P3'   // Normal operation
}

/**
 * Priority decision with explicit reasoning and evidence
 */
export interface Priority {
  level: PriorityLevel;
  reason: string;                  // Operator-readable sentence
  evidence: string[];              // Short bullet points of key facts
  uncertain: boolean;              // True if UNKNOWN state or notes present
}
