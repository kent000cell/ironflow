/**
 * Machine Store
 *
 * In-memory store for machine snapshots.
 * No database, no persistence - just a Map.
 */

import { MachineId, MachineSnapshot, MachineState, Event } from '../types.js';
import { applyEvent } from '../snapshot.js';

/**
 * Create initial snapshot for a machine
 */
function createInitialSnapshot(machineId: MachineId, now: number): MachineSnapshot {
  return {
    machineId,
    state: MachineState.UNKNOWN,
    stateSince: now,
    lastSeen: now
  };
}

/**
 * In-memory machine state store
 */
export class MachineStore {
  private machines = new Map<MachineId, MachineSnapshot>();

  /**
   * Apply event to machine
   */
  ingest(machineId: MachineId, event: Event): void {
    const prev = this.machines.get(machineId) || createInitialSnapshot(machineId, event.at);
    const next = applyEvent(prev, event);
    this.machines.set(machineId, next);
  }

  /**
   * Get snapshot for a machine
   */
  get(machineId: MachineId): MachineSnapshot | undefined {
    return this.machines.get(machineId);
  }

  /**
   * Get all snapshots
   */
  getAll(): MachineSnapshot[] {
    return Array.from(this.machines.values());
  }

  /**
   * Clear all machines
   */
  clear(): void {
    this.machines.clear();
  }

  /**
   * Get machine count
   */
  count(): number {
    return this.machines.size;
  }
}
