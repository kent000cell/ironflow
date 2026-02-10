/**
 * Event Replay
 *
 * Save and load event streams to/from JSONL files.
 */

import * as fs from 'fs';
import * as path from 'path';
import { createMachineId } from '../types.js';
import { SimulatedEvent } from './types.js';

/**
 * Save events to JSONL file
 */
export function saveEvents(events: SimulatedEvent[], filepath: string): void {
  const lines = events.map(e => JSON.stringify({
    machineId: e.machineId,
    event: e.event
  }));

  const dir = path.dirname(filepath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  fs.writeFileSync(filepath, lines.join('\n') + '\n', 'utf-8');
}

/**
 * Load events from JSONL file
 */
export function loadEvents(filepath: string): SimulatedEvent[] {
  if (!fs.existsSync(filepath)) {
    throw new Error(`File not found: ${filepath}`);
  }

  const content = fs.readFileSync(filepath, 'utf-8');
  const lines = content.trim().split('\n');

  return lines.map(line => {
    const parsed = JSON.parse(line);
    return {
      machineId: createMachineId(parsed.machineId),
      event: parsed.event
    };
  });
}
