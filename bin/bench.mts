// Prints how long the queries of the built package take on this machine, in microseconds,
// the mean of many calls after a warm-up. Run it with `npm run bench`, which builds first.

import { lookup, nearest } from '../dist/index.js';

const WARM_UP = 2000;
const ROUNDS = 20_000;

async function microseconds(
  query: () => Promise<object | undefined>,
): Promise<number> {
  for (let round = 0; round < WARM_UP; round += 1) {
    await query();
  }
  const start = performance.now();
  for (let round = 0; round < ROUNDS; round += 1) {
    await query();
  }
  return ((performance.now() - start) * 1000) / ROUNDS;
}

const point = { latitude: 40, longitude: -100 };
const results = {
  nearest: await microseconds(async () => await nearest(point, { limit: 5 })),
  lookup: await microseconds(async () => await lookup('303-555-1234')),
};
for (const [name, value] of Object.entries(results)) {
  console.log(`${name}: ${value.toFixed(2)} microseconds`);
}
