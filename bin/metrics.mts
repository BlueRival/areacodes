// Measures the health of the project, prints each metric next to the value recorded in
// metrics.json, and fails when one is worse than recorded: coverage or the Best Practices
// percentage lower; lint diagnostics or open vulnerabilities higher; or a
// hot path more than 25% slower than the latest release. The size of the package has a ceiling instead (L7 of the
// BlueRival open-source standard): it may grow with features and fixes, and fails only above
// 125% of the median size of the comparable packages that metrics.json names. Compare again,
// and edit that list, at each major release and when areacodes adds a feature they lack.
// The test count is recorded with the coverage, so a change in either shows in the same
// diff. The time of a hot path depends on the machine, so the build and the latest release,
// downloaded from npm, run in turns on the same machine, and the build fails only beyond
// 125% of the release's time. The recorded time is a record, and a change of it alone is
// not worth recording. The run time of the tests,
// the Scorecard score and the release time are reported and fail nothing. With --update the measured values are
// written to the file, with the ceiling of the comparable packages.
// The Scorecard score, the Best Practices percentage, the release time and the latest
// release come from the network, so only this command reads them; test/bin/metrics.test.mts runs the comparison
// and the readers of each source on made-up output.

import { execFileSync, spawnSync } from 'node:child_process';
import {
  copyFileSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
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
// The Scorecard score is a record: it moves with past merges, so a pull request can neither
// cause nor repair a change of it.
const MAY_NOT_FALL: readonly Name[] = [
  'lineCoverage',
  'branchCoverage',
  'bestPracticesPercent',
];
const MAY_NOT_RISE: readonly Name[] = ['lintDiagnostics', 'vulnerabilities'];
// The hot paths: each may take up to SLOWER_ALLOWED times the time of the latest release,
// measured on the same machine in turns with the build, and fails beyond it. The allowance
// covers the noise between two runs of the same code.
const HotPath = z.enum([
  'lookupMicroseconds',
  'findMicroseconds',
  'nearestMicroseconds',
]);
type HotPath = z.infer<typeof HotPath>;
const HOT_PATHS: readonly Name[] = HotPath.options;

function isHotPath(name: Name): name is HotPath {
  return HotPath.safeParse(name).success;
}
const SLOWER_ALLOWED = 1.25;
// Differ on every run, so a change of one alone is not worth recording.
type Speed = Pick<Metrics, HotPath>;
/** What the metrics are held against, beyond their recorded values. */
export interface Limits {
  /** The most bytes the package may hold. */
  readonly ceilingBytes: number;
  /** The time of each hot path of the latest release, on the same machine as the build. */
  readonly release: Speed;
}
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
  recorded: Metrics,
  measured: Metrics,
  { ceilingBytes, release }: Limits,
): Comparison {
  return {
    worse: Name.options.filter(
      name =>
        (name === 'packageBytes' && measured[name] > ceilingBytes) ||
        (MAY_NOT_FALL.includes(name) && measured[name] < recorded[name]) ||
        (MAY_NOT_RISE.includes(name) && measured[name] > recorded[name]) ||
        (isHotPath(name) && measured[name] > release[name] * SLOWER_ALLOWED),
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
const PackedRelease = z.tuple([z.object({ filename: z.string() })]);
// How many times the build and the release each run the benchmark, in turns. A run of lookup
// on a busy machine can be twice as slow as the next run of the same code; with 9 turns, the
// fastest of the build passes the fastest of the release by a quarter about once in 100 checks.
const BENCH_PAIRS = 9;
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

/** The fastest time of each hot path over several runs. */
export function fastest(runs: readonly Speed[]): Speed {
  const least = (name: HotPath) => Math.min(...runs.map(run => run[name]));
  return {
    lookupMicroseconds: least('lookupMicroseconds'),
    findMicroseconds: least('findMicroseconds'),
    nearestMicroseconds: least('nearestMicroseconds'),
  };
}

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

// The latest release, unpacked under .release with a copy of the benchmark, whose import of
// ../dist/index.js then reads the release, and of bin/rounds.mts, which it imports. Returns the
// path of that copy.
function unpackRelease(): string {
  const base = resolve(root);
  const folder = join(base, '.release');
  // The folder is deleted below: it must sit directly in the checkout, two levels or more below /.
  if (base.split(sep).length < 3 || dirname(folder) !== base) {
    throw new Error(`${folder} is not directly in the checkout ${base}`);
  }
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder);
  const [{ filename }] = PackedRelease.parse(
    JSON.parse(
      execFileSync(
        'npm',
        ['pack', `${pkg.name}@latest`, '--json', '--pack-destination', folder],
        { cwd: folder, encoding: 'utf8' },
      ),
    ),
  );
  execFileSync('tar', ['-xzf', join(folder, filename), '-C', folder]);
  const bench = join(folder, 'package', 'bin', 'bench.mts');
  mkdirSync(dirname(bench));
  copyFileSync(join(root, 'bin', 'bench.mts'), bench);
  copyFileSync(
    join(root, 'bin', 'rounds.mts'),
    join(dirname(bench), 'rounds.mts'),
  );
  return bench;
}

function runBench(bench: string): Speed {
  return benchMicroseconds(
    execFileSync(process.execPath, [bench, '--json'], {
      cwd: root,
      encoding: 'utf8',
    }),
  );
}

// The time of each hot path of the build and of the latest release, on this machine. The two
// run in turns, and each keeps its fastest run, so a busy moment of the machine slows neither.
function measureSpeed(): { build: Speed; release: Speed } {
  const releaseBench = unpackRelease();
  const buildBench = join(root, 'bin', 'bench.mts');
  const pairs = Array.from({ length: BENCH_PAIRS }, () => ({
    build: runBench(buildBench),
    release: runBench(releaseBench),
  }));
  return {
    build: fastest(pairs.map(pair => pair.build)),
    release: fastest(pairs.map(pair => pair.release)),
  };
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

async function measure(): Promise<{ metrics: Metrics; release: Speed }> {
  execFileSync(process.execPath, [join(root, 'bin', 'build.mts')], {
    stdio: 'inherit',
  });
  const speed = measureSpeed();
  return {
    metrics: {
      ...measureTests(),
      ...measurePackage(),
      ...speed.build,
      ...(await measureHealth()),
      releaseMinutes: measureReleaseMinutes(),
    },
    release: speed.release,
  };
}

// What a metric is held against, after its recorded value.
function limitOf(name: Name, ceilingBytes: number, release: Speed): string {
  if (name === 'packageBytes') {
    return `, ceiling ${String(ceilingBytes)}`;
  }
  return isHotPath(name) ? `, release ${String(release[name])}` : '';
}

// Prints each metric with its recorded value. Returns the exit code: 0 when none fails.
async function main(update: boolean): Promise<number> {
  const { metrics: recorded, size } = readMetricsFile(
    readFileSync(metricsFile, 'utf8'),
  );
  const ceilingBytes = sizeCeiling(size.comparablePackages);
  const { metrics: measured, release } = await measure();
  const { worse, changed } = compare(recorded, measured, {
    ceilingBytes,
    release,
  });
  for (const name of Name.options) {
    const verdict = worse.includes(name) ? ' WORSE, which fails' : '';
    const limit = limitOf(name, ceilingBytes, release);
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
