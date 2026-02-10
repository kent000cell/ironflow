/**
 * Event Generator
 *
 * Generates realistic CNC machine event streams:
 * - Heartbeats (with occasional drops)
 * - State transitions (RUN/IDLE/SETUP/ALARM)
 * - Alarm storms
 * - Out-of-order events
 * - Missing events
 *
 * Deterministic via seed.
 */

import { createMachineId, MachineState, Event } from '../types.js';
import { SeededRandom } from './random.js';
import { SimConfig, SimulatedEvent } from './types.js';

const ALARM_CODES = [
  'E404-TOOL-NOT-FOUND',
  'E500-COOLANT-LOW',
  'E503-SPINDLE-OVERLOAD',
  'E600-AXIS-LIMIT',
  'E700-SERVO-ERROR',
  'E800-POWER-FAULT'
];

const PROGRAMS = [
  'PART-001.NC',
  'PART-002.NC',
  'PART-003.NC',
  'FIXTURE-A.NC',
  'FIXTURE-B.NC',
  'DRILL-PATTERN.NC'
];

/**
 * Machine state machine for realistic behavior
 */
class MachineSim {
  private state: MachineState = MachineState.IDLE;
  private stateStartedAt: number;
  private currentAlarm: string | null = null;
  private currentProgram: string | null = null;

  constructor(
    public readonly machineId: string,
    private random: SeededRandom,
    startTime: number
  ) {
    this.stateStartedAt = startTime;
  }

  /**
   * Generate events for a time step
   */
  tick(now: number, config: SimConfig): Event[] {
    const events: Event[] = [];

    // Heartbeat (with drop probability)
    if (!this.random.nextBool(config.heartbeatDropRate)) {
      events.push({ kind: 'Heartbeat', at: now });
    }

    // State duration
    const stateDuration = now - this.stateStartedAt;

    // State machine transitions
    switch (this.state) {
      case MachineState.IDLE:
        // Idle → Setup (20% per tick if idle > 5min)
        if (stateDuration > 5 * 60 * 1000 && this.random.nextBool(0.2)) {
          this.state = MachineState.SETUP;
          this.stateStartedAt = now;
          events.push({ kind: 'StateTransition', at: now, to: MachineState.SETUP });
        }
        break;

      case MachineState.SETUP:
        // Setup → Run (30% per tick if setup > 2min)
        if (stateDuration > 2 * 60 * 1000 && this.random.nextBool(0.3)) {
          this.state = MachineState.RUN;
          this.stateStartedAt = now;
          this.currentProgram = this.random.pick(PROGRAMS);
          events.push({ kind: 'StateTransition', at: now, to: MachineState.RUN });
          events.push({ kind: 'ProgramStarted', at: now, name: this.currentProgram });
        }
        break;

      case MachineState.RUN:
        // Run → Alarm (rare, configurable)
        if (this.random.nextBool(config.alarmRate)) {
          this.state = MachineState.ALARM;
          this.stateStartedAt = now;
          this.currentAlarm = this.random.pick(ALARM_CODES);
          events.push({ kind: 'AlarmRaised', at: now, code: this.currentAlarm });
        }
        // Run → Idle (program complete, 10% per tick if run > 10min)
        else if (stateDuration > 10 * 60 * 1000 && this.random.nextBool(0.1)) {
          this.state = MachineState.IDLE;
          this.stateStartedAt = now;
          if (this.currentProgram) {
            events.push({ kind: 'ProgramEnded', at: now, name: this.currentProgram });
            this.currentProgram = null;
          }
          events.push({ kind: 'StateTransition', at: now, to: MachineState.IDLE });
        }
        break;

      case MachineState.ALARM:
        // Alarm → Idle (cleared, 15% per tick if alarm > 30s)
        if (stateDuration > 30 * 1000 && this.random.nextBool(0.15)) {
          this.state = MachineState.IDLE;
          this.stateStartedAt = now;
          events.push({ kind: 'AlarmCleared', at: now, code: this.currentAlarm! });
          this.currentAlarm = null;
          events.push({ kind: 'StateTransition', at: now, to: MachineState.IDLE });
        }
        break;

      case MachineState.OFFLINE:
        // Offline → Idle (reconnected, 5% per tick if offline > 1min)
        if (stateDuration > 60 * 1000 && this.random.nextBool(0.05)) {
          this.state = MachineState.IDLE;
          this.stateStartedAt = now;
          events.push({ kind: 'StateTransition', at: now, to: MachineState.IDLE });
        }
        break;

      default:
        break;
    }

    // Random offline events (very rare)
    if (this.state !== MachineState.OFFLINE && this.random.nextBool(0.0001)) {
      this.state = MachineState.OFFLINE;
      this.stateStartedAt = now;
      events.push({ kind: 'WentOffline', at: now, reason: 'Connection timeout' });
    }

    return events;
  }
}

/**
 * Generate simulation event stream
 */
export function generateEvents(config: SimConfig): SimulatedEvent[] {
  const random = new SeededRandom(config.seed);
  const events: SimulatedEvent[] = [];

  // Create machines
  const machines: MachineSim[] = [];
  for (let i = 1; i <= config.machineCount; i++) {
    const machineId = `${config.machineNamePrefix}${String(i).padStart(3, '0')}`;
    machines.push(new MachineSim(machineId, random, config.startTime));
  }

  // Simulate time steps (1 second intervals)
  const tickInterval = 1000; // 1 second
  const ticks = Math.floor(config.duration / tickInterval);

  for (let tick = 0; tick < ticks; tick++) {
    const now = config.startTime + tick * tickInterval;

    // Alarm storm (rare event affecting multiple machines)
    if (random.nextBool(config.alarmStormProbability / ticks)) {
      const stormSize = random.nextInt(3, 8);
      const victims = random.shuffle([...machines]).slice(0, stormSize);

      for (const machine of victims) {
        const alarmCode = random.pick(ALARM_CODES);
        events.push({
          machineId: createMachineId(machine.machineId),
          event: { kind: 'AlarmRaised', at: now, code: alarmCode }
        });
      }
    }

    // Regular machine behavior
    for (const machine of machines) {
      const machineEvents = machine.tick(now, config);
      for (const event of machineEvents) {
        events.push({
          machineId: createMachineId(machine.machineId),
          event
        });
      }
    }
  }

  // Sort events by timestamp
  events.sort((a, b) => a.event.at - b.event.at);

  // Inject out-of-order events
  const outOfOrderCount = Math.floor(events.length * config.outOfOrderRate);
  for (let i = 0; i < outOfOrderCount; i++) {
    const idx1 = random.nextInt(0, events.length - 2);
    const idx2 = idx1 + 1;
    [events[idx1], events[idx2]] = [events[idx2], events[idx1]];
  }

  return events;
}
