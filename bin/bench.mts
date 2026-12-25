// Prints how long each hot path of the built package takes on this machine, in microseconds:
// lookup (a phone number), find (a query) and nearest (a point). Each is the mean of many
// calls after a warm-up, and the fastest of several such samples, so a moment when the
// machine is busy with something else does not count. Each sample lasts long enough to be
// steady: bin/rounds.mts says how many calls it makes. Run it with `npm run bench`, which
// builds first. With --json it prints one JSON object, which `npm run metrics` reads.

import { find, lookup, nearest } from '../dist/index.js';
import { roundsFor } from './rounds.mts';

const WARM_UP = 2000;
const SAMPLES = 5;

// The mean time of one call, in microseconds, over a number of calls.
async function sample(
  query: () => Promise<object | undefined>,
  rounds: number,
): Promise<number> {
  const start = performance.now();
  for (let round = 0; round < rounds; round += 1) {
    await query();
  }
  return ((performance.now() - start) * 1000) / rounds;
}

async function microseconds(
  query: () => Promise<object | undefined>,
): Promise<number> {
  const warmUpStart = performance.now();
  for (let round = 0; round < WARM_UP; round += 1) {
    await query();
  }
  const rounds = roundsFor({
    calls: WARM_UP,
    milliseconds: performance.now() - warmUpStart,
  });
  const samples: number[] = [];
  for (let count = 0; count < SAMPLES; count += 1) {
    samples.push(await sample(query, rounds));
  }
  return Math.round(Math.min(...samples) * 100) / 100;
}

const point = { latitude: 40, longitude: -100 };
const results = {
  lookup: await microseconds(async () => await lookup('+1 303-555-1234')),
  find: await microseconds(
    async () => await find({ country: 'US', region: 'CO' }),
  ),
  nearest: await microseconds(async () => await nearest(point, { limit: 5 })),
};
if (process.argv.includes('--json')) {
  console.log(JSON.stringify(results));
} else {
  for (const [name, value] of Object.entries(results)) {
    console.log(`${name}: ${value.toFixed(2)} microseconds`);
  }
}
