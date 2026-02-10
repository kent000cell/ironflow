/**
 * Simulator Types
 */

import { Event, MachineId } from '../types.js';

/**
 * Event with machine context for simulation
 */
export interface SimulatedEvent {
  machineId: MachineId;
  event: Event;
}

/**
 * Simulation configuration
 */
export interface SimConfig {
  seed: number;                    // Random seed for deterministic runs
  machineCount: number;            // Number of machines to simulate
  duration: number;                // Simulation duration (ms)
  startTime: number;               // Starting timestamp (ms)
  heartbeatInterval: number;       // Mean heartbeat interval (ms)
  heartbeatDropRate: number;       // Probability of dropped heartbeat
  alarmRate: number;               // Probability of alarm per second per machine
  alarmStormProbability: number;   // Probability of alarm storm
  outOfOrderRate: number;          // Probability of out-of-order event (1-2%)
  machineNamePrefix: string;       // Machine ID prefix (e.g., "M")
}

/**
 * Default simulation configuration
 */
export const DEFAULT_SIM_CONFIG: SimConfig = {
  seed: 42,
  machineCount: 50,
  duration: 60 * 60 * 1000,        // 1 hour
  startTime: Date.now(),
  heartbeatInterval: 30 * 1000,    // 30 seconds
  heartbeatDropRate: 0.05,         // 5% drop rate
  alarmRate: 0.001,                // 0.1% per second per machine
  alarmStormProbability: 0.02,     // 2% chance of storm
  outOfOrderRate: 0.015,           // 1.5%
  machineNamePrefix: 'M'
};
