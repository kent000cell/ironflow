#!/usr/bin/env node
/**
 * Event Simulator CLI
 *
 * Generate realistic event stream and save to JSONL.
 */

import * as path from 'path';
import { generateEvents } from '../sim/generator.js';
import { saveEvents } from '../sim/replay.js';
import { DEFAULT_SIM_CONFIG } from '../sim/types.js';

const OUTPUT_FILE = path.join(process.cwd(), 'data', 'events.jsonl');

async function main() {
  console.log('IronFlow Event Simulator');
  console.log('========================\n');

  const config = {
    ...DEFAULT_SIM_CONFIG,
    // Start simulation in the past so events end at "now"
    startTime: Date.now() - DEFAULT_SIM_CONFIG.duration
  };

  console.log('Configuration:');
  console.log(`  Seed: ${config.seed}`);
  console.log(`  Machines: ${config.machineCount}`);
  console.log(`  Duration: ${config.duration / 1000}s (${config.duration / 60000}min)`);
  console.log(`  Heartbeat interval: ${config.heartbeatInterval / 1000}s`);
  console.log(`  Alarm rate: ${config.alarmRate * 100}% per second`);
  console.log(`  Out-of-order rate: ${config.outOfOrderRate * 100}%`);
  console.log();

  console.log('Generating events...');
  const events = generateEvents(config);
  console.log(`Generated ${events.length} events`);

  console.log(`Saving to ${OUTPUT_FILE}...`);
  saveEvents(events, OUTPUT_FILE);
  console.log('Done!');
  console.log();
  console.log('Run `npm run cli` to view the operational screen.');
}

main().catch(console.error);
