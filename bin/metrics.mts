// Measures the health of the project, prints each metric next to the value recorded in
// metrics.json, and fails when one is worse than recorded: coverage, the Scorecard score or
// the Best Practices percentage lower; lint diagnostics or open vulnerabilities higher; or a
// hot path more than twice as slow. The size of the package has a ceiling instead (L7 of the
// BlueRival open-source standard): it may grow with features and fixes, and fails only above
// 125% of the median size of the comparable packages that metrics.json names. Compare again,
// and edit that list, at each major release and when areacodes adds a feature they lack.
// The test count is recorded with the coverage, so a change in either shows in the same
// diff. The time of a hot path depends on the machine, so it fails only beyond twice the
// recorded time, and a change of it alone is not worth recording. The run time of the tests
// and the release time are reported and fail nothing. With --update the measured values are
// written to the file, with the ceiling of the comparable packages.
// The Scorecard score, the Best Practices percentage and the release time come from the
// network, so only this command reads them; test/bin/metrics.test.mts runs the comparison
// and the readers of each source on made-up output.

import { execFileSync, spawnSync } from 'node:child_process';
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
    codeBytes: z.number(),
    lookupMicroseconds: z.number(),
    findMicroseconds: z.number(),
    nearestMicroseconds: z.number(),
    lintDiagnostics: z.number(),
    vulnerabilities: z.number(),
    scorecardScore: z.number(),
    bestPracticesPercent: z.number(),
    releaseMinutes: z.number(),
  })
  .readonly();
export type Metrics = z.infer<typeof Metrics>;

const Name = Metrics.unwrap().keyof();
type Name = z.infer<typeof Name>;

// The metrics that may never go down, and those that may never go up. The others are records.
const MAY_NOT_FALL: readonly Name[] = [
  'lineCoverage',
  'branchCoverage',
  'scorecardScore',
  'bestPracticesPercent',
];
const MAY_NOT_RISE: readonly Name[] = ['lintDiagnostics', 'vulnerabilities'];
// The hot paths: each may take up to SLOWER_ALLOWED times its recorded time, which covers
// the difference between one machine and the next, and fails beyond it.
const HOT_PATHS: readonly Name[] = [
  'lookupMicroseconds',
  'findMicroseconds',
  'nearestMicroseconds',
];
const SLOWER_ALLOWED = 2;
// Differ on every run, so a change of one alone is not worth recording.
const DEPENDS_ON_THE_MACHINE: readonly Name[] = ['testSeconds', ...HOT_PATHS];

interface Comparison {
  /** The metrics that fail: lower where they may not fall, higher where they may not rise. */
  readonly worse: readonly Name[];
  /** The metrics worth recording again: those that differ, apart from the run time. */
  readonly changed: readonly Name[];
}

// A package that does the same job as areacodes, with a similar set of features, and its
// size as npm reports it: dist.unpackedSize.
const Comparable = z.strictObject({
  name: z.string(),
  why: z.string(),
  unpackedBytes: z.number(),
});
type Comparable = z.infer<typeof Comparable>;
const Size = z.strictObject({
  comparablePackages: z.array(Comparable).min(2).max(5),
  ceilingBytes: z.number(),
});
type Size = z.infer<typeof Size>;
const MetricsFile = Metrics.unwrap().extend({ size: Size });

/** The metrics recorded in metrics.json, and the comparable packages that set the size ceiling. */
export function readMetricsFile(text: string): {
  readonly metrics: Metrics;
  readonly size: Size;
} {
  const { size, ...metrics } = MetricsFile.parse(JSON.parse(text));
  return { metrics, size };
}

/** 125% of the median size of the comparable packages, in whole bytes. */
export function sizeCeiling(comparables: readonly Comparable[]): number {
  const sizes = comparables
    .map(comparable => comparable.unpackedBytes)
    .toSorted((a, b) => a - b);
  const upper = Math.floor(sizes.length / 2);
  const lower = sizes.length % 2 === 0 ? upper - 1 : upper;
  const middle = sizes.slice(lower, upper + 1);
  const median = middle.reduce((sum, bytes) => sum + bytes, 0) / middle.length;
  return Math.floor(median * 1.25);
}

/** Which measured metrics differ from the recorded ones, and which of them fail. */
export function compare(
  ceilingBytes: number,
  recorded: Metrics,
  measured: Metrics,
): Comparison {
  return {
    worse: Name.options.filter(
      name =>
        (name === 'packageBytes' && measured[name] > ceilingBytes) ||
        (MAY_NOT_FALL.includes(name) && measured[name] < recorded[name]) ||
        (MAY_NOT_RISE.includes(name) && measured[name] > recorded[name]) ||
        (HOT_PATHS.includes(name) &&
          measured[name] > recorded[name] * SLOWER_ALLOWED),
    ),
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
const Packed = z.tuple([
  z.object({
    unpackedSize: z.number(),
    files: z.array(z.object({ path: z.string(), size: z.number() })),
  }),
]);
// The compiled code of the package, and its data, which the weekly update writes.
const CODE_FOLDER = 'dist/';
const DATA_FILE = 'dist/data.js';
const Bench = z.strictObject({
  lookup: z.number(),
  find: z.number(),
  nearest: z.number(),
});
const Lint = z.object({ diagnostics: z.array(z.object({})) });
const Audit = z.object({
  metadata: z.object({ vulnerabilities: z.object({ total: z.number() }) }),
});
const Scorecard = z.object({ score: z.number() });
// The API names its fields in snake case; the computed key keeps that name as data.
const BestPractices = z.array(z.object({ ['tiered_percentage']: z.number() }));
const PublishTimes = z.record(z.string(), z.string());
const Pulls = z.array(
  z.object({ mergedAt: z.string().nullable(), mergeCommit: z.string() }),
);

type Sizes = Pick<Metrics, 'packageBytes' | 'codeBytes'>;

/** The size of the files in the package, and of its compiled code without the data, from npm pack --json. */
export function packageSizes(output: string): Sizes {
  const [{ unpackedSize, files }] = Packed.parse(JSON.parse(output));
  const code = files.filter(
    file => file.path.startsWith(CODE_FOLDER) && file.path !== DATA_FILE,
  );
  return {
    packageBytes: unpackedSize,
    codeBytes: code.reduce((sum, file) => sum + file.size, 0),
  };
}

type Speed = Pick<
  Metrics,
  'lookupMicroseconds' | 'findMicroseconds' | 'nearestMicroseconds'
>;

/** The microseconds of each hot path, from the output of npm run bench -- --json. */
export function benchMicroseconds(output: string): Speed {
  const { lookup, find, nearest } = Bench.parse(JSON.parse(output));
  return {
    lookupMicroseconds: lookup,
    findMicroseconds: find,
    nearestMicroseconds: nearest,
  };
}

/** The number of diagnostics in the output of oxlint --format json. */
export function lintDiagnostics(output: string): number {
  return Lint.parse(JSON.parse(output)).diagnostics.length;
}

/** The number of open vulnerabilities in the output of npm audit --json. */
export function vulnerabilities(output: string): number {
  return Audit.parse(JSON.parse(output)).metadata.vulnerabilities.total;
}

/** The score in a result of the Scorecard API. */
export function scorecardScore(output: string): number {
  return Scorecard.parse(JSON.parse(output)).score;
}

/** The percentage of the project found by the Best Practices API, 0 when none is. */
export function bestPracticesPercent(output: string): number {
  const [project] = BestPractices.parse(JSON.parse(output));
  return project === undefined ? 0 : project.tiered_percentage;
}

/** The whole minutes from one time to a later one. */
export function minutesBetween(start: string, end: string): number {
  return Math.round((Date.parse(end) - Date.parse(start)) / 60_000);
}

const root = fileURLToPath(new URL('..', import.meta.url));
const metricsFile = join(root, 'metrics.json');
const Package = z.object({
  name: z.string(),
  repository: z.object({ url: z.string() }),
});
const pkg = Package.parse(
  JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')),
);
// owner/name, from git+https://github.com/owner/name.git
const repo = pkg.repository.url.replace(
  /^git\+https:\/\/github\.com\/(.+)\.git$/u,
  '$1',
);

type Tests = Pick<
  Metrics,
  'lineCoverage' | 'branchCoverage' | 'testCount' | 'testSeconds'
>;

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
function measurePackage(): Sizes {
  return packageSizes(
    execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], {
      cwd: root,
      encoding: 'utf8',
    }),
  );
}

// The time of each hot path of the built package on this machine.
function measureSpeed(): Speed {
  return benchMicroseconds(
    execFileSync(process.execPath, [join(root, 'bin', 'bench.mts'), '--json'], {
      cwd: root,
      encoding: 'utf8',
    }),
  );
}

// The standard output of a command that exits with 1 when it finds something.
function outputOf(command: string, args: readonly string[]): string {
  return spawnSync(command, args, { cwd: root, encoding: 'utf8' }).stdout;
}

async function fetchText(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${url} answered ${String(response.status)}`);
  }
  return await response.text();
}

function gh(path: string, jq: string): string {
  return execFileSync('gh', ['api', path, '--jq', jq], { encoding: 'utf8' });
}

// From the merge of the latest release into main to that version being on npm.
function measureReleaseMinutes(): number {
  const times = PublishTimes.parse(
    JSON.parse(outputOf('npm', ['view', pkg.name, 'time', '--json'])),
  );
  const version = outputOf('npm', [
    'view',
    pkg.name,
    'dist-tags.latest',
  ]).trim();
  const commit = `repos/${repo}/commits/v${version}`;
  const sha = gh(commit, '.sha').trim();
  const pulls = Pulls.parse(
    JSON.parse(
      gh(
        `${commit}/pulls`,
        '[.[] | {mergedAt: .merged_at, mergeCommit: .merge_commit_sha}]',
      ),
    ),
  );
  const merge = pulls.find(pull => pull.mergeCommit === sha)?.mergedAt;
  const published = times[version];
  if (merge === undefined || merge === null || published === undefined) {
    throw new Error(`v${version} is not the merge of a pull request on npm`);
  }
  return minutesBetween(merge, published);
}

type Health = Pick<
  Metrics,
  | 'lintDiagnostics'
  | 'vulnerabilities'
  | 'scorecardScore'
  | 'bestPracticesPercent'
>;

async function measureHealth(): Promise<Health> {
  const oxlint = join(root, 'node_modules', '.bin', 'oxlint');
  const github = `https://github.com/${repo}`;
  return {
    lintDiagnostics: lintDiagnostics(outputOf(oxlint, ['--format', 'json'])),
    vulnerabilities: vulnerabilities(outputOf('npm', ['audit', '--json'])),
    scorecardScore: scorecardScore(
      await fetchText(`https://api.scorecard.dev/projects/github.com/${repo}`),
    ),
    bestPracticesPercent: bestPracticesPercent(
      await fetchText(
        `https://www.bestpractices.dev/projects.json?url=${github}`,
      ),
    ),
  };
}

async function measure(): Promise<Metrics> {
  execFileSync(process.execPath, [join(root, 'bin', 'build.mts')], {
    stdio: 'inherit',
  });
  return {
    ...measureTests(),
    ...measurePackage(),
    ...measureSpeed(),
    ...(await measureHealth()),
    releaseMinutes: measureReleaseMinutes(),
  };
}

// Prints each metric with its recorded value. Returns the exit code: 0 when none fails.
async function main(update: boolean): Promise<number> {
  const { metrics: recorded, size } = readMetricsFile(
    readFileSync(metricsFile, 'utf8'),
  );
  const ceilingBytes = sizeCeiling(size.comparablePackages);
  const measured = await measure();
  const { worse, changed } = compare(ceilingBytes, recorded, measured);
  for (const name of Name.options) {
    const verdict = worse.includes(name) ? ' WORSE, which fails' : '';
    const limit =
      name === 'packageBytes' ? `, ceiling ${String(ceilingBytes)}` : '';
    console.log(
      `${name}: ${String(measured[name])} (recorded ${String(recorded[name])}${limit})${verdict}`,
    );
  }
  if (update) {
    const file = { ...measured, size: { ...size, ceilingBytes } };
    writeFileSync(metricsFile, `${JSON.stringify(file, null, 2)}\n`);
  } else if (changed.length > 0) {
    console.log(
      'To record the new values: npm run metrics -- --update, and commit metrics.json.',
    );
  }
  return worse.length === 0 ? 0 : 1;
}

if (import.meta.main) {
  process.exitCode = await main(process.argv.includes('--update'));
}
