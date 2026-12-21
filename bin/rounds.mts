// How many calls one sample of the benchmark makes: enough for the sample to last
// SAMPLE_MILLISECONDS, judged from the time of the warm-up. Every hot path then takes about the
// same time, short enough for npm run metrics to run the benchmark in many turns. The time of
// lookup differs between runs of the same code, not between the samples of one run, so more
// runs, not longer samples, keep a slow run from failing the build.

export const SAMPLE_MILLISECONDS = 50;
export const MIN_ROUNDS = 100;

/** The time a number of calls took. */
export interface Timed {
  calls: number;
  milliseconds: number;
}

/** The calls one sample makes so that it lasts SAMPLE_MILLISECONDS, and never fewer than MIN_ROUNDS. */
export function roundsFor(warmUp: Readonly<Timed>): number {
  if (warmUp.milliseconds <= 0) {
    return MIN_ROUNDS;
  }
  const perCall = warmUp.milliseconds / warmUp.calls;
  return Math.max(MIN_ROUNDS, Math.ceil(SAMPLE_MILLISECONDS / perCall));
}
