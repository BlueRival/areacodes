// Measures the tests and the package, prints each metric next to the value recorded in
// metrics.json, and fails when coverage is lower than recorded. The test count is recorded
// with the coverage, so a change in either shows in the same diff. The run time depends on
// the machine and the package size on the data, which the weekly update changes, so those
// are reported and fail nothing. With --update the measured values are written to the file.
// test/bin/metrics.test.mts runs the comparison on made-up numbers.

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const Metrics = z
  .strictObject({
    lineCoverage: z.number(),
    branchCoverage: z.number(),
    testCount: z.number(),
    testSeconds: z.number(),
    packageBytes: z.number(),
  })
  .readonly();
export type Metrics = z.infer<typeof Metrics>;

const Name = Metrics.unwrap().keyof();
type Name = z.infer<typeof Name>;

// The metrics that may never go down. The others are records.
const MAY_NOT_FALL: readonly Name[] = ['lineCoverage', 'branchCoverage'];
// Differs on every run, so a change of it alone is not worth recording.
const DEPENDS_ON_THE_MACHINE: readonly Name[] = ['testSeconds'];

interface Comparison {
  /** The metrics that fail: lower than recorded where they may not fall. */
  readonly worse: readonly Name[];
  /** The metrics worth recording again: those that differ, apart from the run time. */
  readonly changed: readonly Name[];
}

/** Which measured metrics differ from the recorded ones, and which of them fail. */
export function compare(recorded: Metrics, measured: Metrics): Comparison {
  return {
    worse: MAY_NOT_FALL.filter(name => measured[name] < recorded[name]),
    changed: Name.options.filter(
      name =>
        !DEPENDS_ON_THE_MACHINE.includes(name) &&
        measured[name] !== recorded[name],
    ),
  };
}

const Share = z.object({ pct: z.number() });
const Coverage = z.object({
  total: z.object({ lines: Share, branches: Share }),
});
const TestRun = z.object({
  numTotalTests: z.number(),
  startTime: z.number(),
  testResults: z.array(z.object({ endTime: z.number() })),
});
const Packed = z.tuple([z.object({ unpackedSize: z.number() })]);

const root = fileURLToPath(new URL('..', import.meta.url));
const metricsFile = join(root, 'metrics.json');

type Tests = Omit<Metrics, 'packageBytes'>;

// Runs every test once, with coverage. A failing test fails the command.
function measureTests(): Tests {
  const resultsFile = join(root, 'coverage', 'results.json');
  execFileSync(
    join(root, 'node_modules', '.bin', 'vitest'),
    ['run', '--coverage', '--reporter=json', `--outputFile=${resultsFile}`],
    { cwd: root, stdio: ['ignore', 'ignore', 'inherit'] },
  );
  const summaryFile = join(root, 'coverage', 'coverage-summary.json');
  const { total } = Coverage.parse(
    JSON.parse(readFileSync(summaryFile, 'utf8')),
  );
  const run = TestRun.parse(JSON.parse(readFileSync(resultsFile, 'utf8')));
  const end = Math.max(...run.testResults.map(file => file.endTime));
  return {
    lineCoverage: total.lines.pct,
    branchCoverage: total.branches.pct,
    testCount: run.numTotalTests,
    testSeconds: Math.round((end - run.startTime) / 100) / 10,
  };
}

// The size of the files in the package. Its compressed size differs between machines.
function measurePackage(): number {
  const output = execFileSync(
    'npm',
    ['pack', '--dry-run', '--json', '--ignore-scripts'],
    { cwd: root, encoding: 'utf8' },
  );
  return Packed.parse(JSON.parse(output))[0].unpackedSize;
}

function measure(): Metrics {
  execFileSync(process.execPath, [join(root, 'bin', 'build.mts')], {
    stdio: 'inherit',
  });
  return { ...measureTests(), packageBytes: measurePackage() };
}

// Prints each metric with its recorded value. Returns the exit code: 0 when none fails.
function main(update: boolean): number {
  const recorded = Metrics.parse(JSON.parse(readFileSync(metricsFile, 'utf8')));
  const measured = measure();
  const { worse, changed } = compare(recorded, measured);
  for (const name of Name.options) {
    const verdict = worse.includes(name) ? ' LOWER, which fails' : '';
    console.log(
      `${name}: ${String(measured[name])} (recorded ${String(recorded[name])})${verdict}`,
    );
  }
  if (update) {
    writeFileSync(metricsFile, `${JSON.stringify(measured, null, 2)}\n`);
  } else if (changed.length > 0) {
    console.log(
      'To record the new values: npm run metrics -- --update, and commit metrics.json.',
    );
  }
  return worse.length === 0 ? 0 : 1;
}

if (import.meta.main) {
  process.exitCode = main(process.argv.includes('--update'));
}
