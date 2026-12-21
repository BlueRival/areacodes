// How many calls one sample of the benchmark makes, on made-up times.

import { describe, expect, it } from 'vitest';
import {
  MIN_ROUNDS,
  roundsFor,
  SAMPLE_MILLISECONDS,
} from '../../bin/rounds.mts';

describe('roundsFor', () => {
  it('makes a sample of a fast call last the sample time', () => {
    // 1000 calls in 0.5 ms: 0.5 microseconds a call.
    const rounds = roundsFor({ calls: 1000, milliseconds: 0.5 });
    expect(rounds).toBe((SAMPLE_MILLISECONDS * 1000) / 0.5);
  });

  it('never makes fewer calls than the minimum', () => {
    // 1000 calls in 10 seconds: 10 milliseconds a call.
    expect(roundsFor({ calls: 1000, milliseconds: 10_000 })).toBe(MIN_ROUNDS);
  });

  it('makes the minimum when the warm-up was too fast to time', () => {
    expect(roundsFor({ calls: 1000, milliseconds: 0 })).toBe(MIN_ROUNDS);
  });

  it('makes a whole number of calls', () => {
    expect(Number.isInteger(roundsFor({ calls: 3, milliseconds: 0.007 }))).toBe(
      true,
    );
  });
});
