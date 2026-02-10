#!/usr/bin/env node
/**
 * Event Replay CLI
 *
 * Replay saved events in real-time or accelerated.
 */

import * as path from 'path';
import { loadEvents } from '../sim/replay.js';
import { MachineStore } from '../runtime/store.js';
import { RuntimeEngine } from '../runtime/engine.js';
import { renderScreen } from './display.js';

const EVENTS_FILE = path.join(process.cwd(), 'data', 'events.jsonl');
const TOP_K = 10;

async function main() {
  const speedMultiplier = parseFloat(process.argv[2] || '10'); // Default 10x speed

  console.log('Loading events from', EVENTS_FILE);

  let events;
  try {
    events = loadEvents(EVENTS_FILE);
  } catch (error) {
    console.error('Error loading events. Run `npm run simulate` first.');
    console.error(error);
    process.exit(1);
  }

  console.log(`Loaded ${events.length} events`);
  console.log(`Replaying at ${speedMultiplier}x speed...\n`);

  const store = new MachineStore();
  const engine = new RuntimeEngine(store);

  // Sort events by timestamp
  events.sort((a, b) => a.event.at - b.event.at);

  const startTime = events[0]?.event.at || Date.now();
  const startWallClock = Date.now();

  let eventIndex = 0;

  // Replay loop
  const interval = setInterval(() => {
    const elapsed = (Date.now() - startWallClock) * speedMultiplier;
    const simTime = startTime + elapsed;

    // Ingest all events up to current sim time
    while (eventIndex < events.length && events[eventIndex].event.at <= simTime) {
      const { machineId, event } = events[eventIndex];
      store.ingest(machineId, event);
      eventIndex++;
    }

    // Render current state
    const interventions = engine.getTopInterventions(simTime, TOP_K);
    renderScreen(interventions, simTime, store.count());

    // Stop when all events processed
    if (eventIndex >= events.length) {
      console.log('\nReplay complete!');
      clearInterval(interval);
      process.exit(0);
    }
  }, 100); // Update every 100ms
}

main().catch(console.error);
