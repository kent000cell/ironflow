/**
 * Terminal Display
 *
 * Single operational screen showing top interventions.
 * Updates every 1 second.
 */

import chalk from 'chalk';
import { RankedMachine } from '../runtime/engine.js';
import { PriorityLevel } from '../types.js';
import { safeDurationMs } from '../time.js';

/**
 * Clear terminal screen
 */
export function clearScreen(): void {
  console.clear();
}

/**
 * Format timestamp
 */
function formatTimestamp(ms: number): string {
  return new Date(ms).toISOString();
}

/**
 * Format duration from ms
 */
function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (hours > 0) {
    return `${hours}h ${minutes % 60}m`;
  }
  if (minutes > 0) {
    return `${minutes}m ${seconds % 60}s`;
  }
  return `${seconds}s`;
}

/**
 * Colorize priority level
 */
function colorPriority(level: PriorityLevel): string {
  switch (level) {
    case PriorityLevel.P0:
      return chalk.red.bold(level);
    case PriorityLevel.P1:
      return chalk.yellow.bold(level);
    case PriorityLevel.P2:
      return chalk.blue(level);
    case PriorityLevel.P3:
      return chalk.green(level);
    default:
      return level;
  }
}

/**
 * Render single machine row
 */
function renderMachineRow(ranked: RankedMachine, now: number): string {
  const { snapshot, priority } = ranked;

  const machineId = snapshot.machineId.padEnd(8);
  const state = snapshot.state.padEnd(8);
  const priorityStr = colorPriority(priority.level);
  const reason = priority.reason.substring(0, 40).padEnd(40);

  // Key evidence (first item only for brevity)
  const evidence = priority.evidence[0] || '';
  const evidenceStr = evidence.substring(0, 50);

  // Uncertain marker
  const uncertainMarker = priority.uncertain ? chalk.gray(' [?]') : '   ';

  // State duration (using time policy)
  const stateDuration = safeDurationMs(now, snapshot.stateSince, 'state');
  const duration = formatDuration(stateDuration.durationMs);

  return `${machineId} │ ${state} │ ${priorityStr} │ ${reason} │ ${evidenceStr} ${uncertainMarker} │ ${duration}`;
}

/**
 * Render operational screen
 */
export function renderScreen(interventions: RankedMachine[], now: number, totalMachines: number): void {
  clearScreen();

  // Header
  console.log(chalk.bold.cyan('╔════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════╗'));
  console.log(chalk.bold.cyan('║') + chalk.bold.white('                                    IRONFLOW - CNC INTERVENTION DECISION SYSTEM                                      ') + chalk.bold.cyan('║'));
  console.log(chalk.bold.cyan('╚════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════╝'));
  console.log();

  // Timestamp and stats
  console.log(chalk.gray(`Timestamp: ${formatTimestamp(now)}`));
  console.log(chalk.gray(`Total Machines: ${totalMachines} | Showing Top ${interventions.length} Interventions`));
  console.log();

  // Table header
  console.log(chalk.bold('Machine  │ State    │ Pri │ Reason                                   │ Evidence                                           │ Duration'));
  console.log('─'.repeat(130));

  // Intervention rows
  if (interventions.length === 0) {
    console.log(chalk.gray('No machines tracked yet.'));
  } else {
    for (const intervention of interventions) {
      console.log(renderMachineRow(intervention, now));
    }
  }

  console.log();
  console.log(chalk.gray('─'.repeat(130)));
  console.log(chalk.gray('Legend: P0=Critical | P1=Action Required | P2=Monitor | P3=Normal | [?]=Uncertain'));
  console.log();
}
