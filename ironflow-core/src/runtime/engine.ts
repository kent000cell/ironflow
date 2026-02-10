/**
 * Runtime Engine
 *
 * Core runtime loop:
 * 1. Ingest events
 * 2. Compute priorities for all machines
 * 3. Rank by urgency
 */

import { MachineSnapshot, Priority, PriorityLevel } from '../types.js';
import { computePriority } from '../priority.js';
import { MachineStore } from './store.js';

/**
 * Machine with computed priority
 */
export interface RankedMachine {
  snapshot: MachineSnapshot;
  priority: Priority;
}

/**
 * Priority ordering (P0 > P1 > P2 > P3)
 */
const PRIORITY_ORDER: Record<PriorityLevel, number> = {
  [PriorityLevel.P0]: 0,
  [PriorityLevel.P1]: 1,
  [PriorityLevel.P2]: 2,
  [PriorityLevel.P3]: 3
};

/**
 * Compare priorities for sorting
 */
function comparePriority(a: RankedMachine, b: RankedMachine): number {
  const levelDiff = PRIORITY_ORDER[a.priority.level] - PRIORITY_ORDER[b.priority.level];
  if (levelDiff !== 0) return levelDiff;

  // Within same priority level, sort by state duration (longer first)
  const aDuration = Date.now() - a.snapshot.stateSince;
  const bDuration = Date.now() - b.snapshot.stateSince;
  return bDuration - aDuration;
}

/**
 * Runtime engine
 */
export class RuntimeEngine {
  constructor(private store: MachineStore) {}

  /**
   * Compute priorities for all machines and return ranked list
   */
  computeRanking(now: number): RankedMachine[] {
    const machines = this.store.getAll();

    const ranked: RankedMachine[] = machines.map(snapshot => ({
      snapshot,
      priority: computePriority(snapshot, now)
    }));

    ranked.sort(comparePriority);

    return ranked;
  }

  /**
   * Get top K machines by urgency
   */
  getTopInterventions(now: number, k: number): RankedMachine[] {
    return this.computeRanking(now).slice(0, k);
  }
}
