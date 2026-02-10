#!/usr/bin/env node
/**
 * IronFlow CLI - Main Entry Point
 *
 * Live operational screen showing top interventions.
 * Reads from saved events file and displays in real-time.
 */

import * as path from 'path';
import { loadEvents } from '../sim/replay.js';
import { MachineStore } from '../runtime/store.js';
import { RuntimeEngine } from '../runtime/engine.js';
import { renderScreen } from './display.js';

const EVENTS_FILE = path.join(process.cwd(), 'data', 'events.jsonl');
const UPDATE_INTERVAL = 1000; // 1 second
const TOP_K = 10;

async function main() {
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
  console.log('Starting IronFlow runtime...\n');

  const store = new MachineStore();
  const engine = new RuntimeEngine(store);

  // Ingest all events
  for (const { machineId, event } of events) {
    store.ingest(machineId, event);
  }

  console.log('Events ingested. Starting live operational screen...\n');

  // Display loop - use real-time clock
  setInterval(() => {
    const interventions = engine.getTopInterventions(Date.now(), TOP_K);
    renderScreen(interventions, Date.now(), store.count());
  }, UPDATE_INTERVAL);

  // Initial render
  const interventions = engine.getTopInterventions(Date.now(), TOP_K);
  renderScreen(interventions, Date.now(), store.count());
}

main().catch(console.error);
