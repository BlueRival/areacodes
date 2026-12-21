// The comparison of the measured metrics with the recorded ones, and the reading of each
// source's output, on made-up numbers. No test reaches the network.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  benchMicroseconds,
  bestPracticesPercent,
  compare,
  lintDiagnostics,
  type Metrics,
  minutesBetween,
  packageSizes,
  readMetricsFile,
  scorecardScore,
  sizeCeiling,
  vulnerabilities,
} from '../../bin/metrics.mts';

const RECORDED: Metrics = {
  lineCoverage: 100,
  branchCoverage: 100,
  testCount: 50,
  testSeconds: 2,
  packageBytes: 10_000,
  codeBytes: 3000,
  lookupMicroseconds: 1,
  findMicroseconds: 2,
  nearestMicroseconds: 20,
  lintDiagnostics: 0,
  vulnerabilities: 0,
  scorecardScore: 7.8,
  bestPracticesPercent: 100,
  releaseMinutes: 5,
};
const CEILING = 20_000;

describe('compare', () => {
  it('finds nothing when every metric is as recorded', () => {
    expect(compare(CEILING, RECORDED, RECORDED)).toEqual({
      worse: [],
      changed: [],
    });
  });

  it.each([
    ['lineCoverage', 99.5],
    ['branchCoverage', 90],
    ['scorecardScore', 7.7],
    ['bestPracticesPercent', 99],
  ] as const)('fails when %s is lower, at %d', (name, value) => {
    expect(compare(CEILING, RECORDED, { ...RECORDED, [name]: value })).toEqual({
      worse: [name],
      changed: [name],
    });
  });

  it.each([
    ['lintDiagnostics', 1],
    ['vulnerabilities', 2],
  ] as const)('fails when %s is higher, at %d', (name, value) => {
    expect(compare(CEILING, RECORDED, { ...RECORDED, [name]: value })).toEqual({
      worse: [name],
      changed: [name],
    });
  });

  it.each([
    ['testCount', 49],
    ['testCount', 51],
    ['packageBytes', 10_001],
    ['packageBytes', 9999],
    ['packageBytes', 20_000],
    ['codeBytes', 3001],
    ['codeBytes', 2999],
    ['scorecardScore', 8],
    ['releaseMinutes', 50],
  ] as const)('only reports %s when it changes to %d', (name, value) => {
    expect(compare(CEILING, RECORDED, { ...RECORDED, [name]: value })).toEqual({
      worse: [],
      changed: [name],
    });
  });

  it('fails when the package is larger than the ceiling (L7), however it grew', () => {
    expect(
      compare(CEILING, RECORDED, { ...RECORDED, packageBytes: 20_001 }),
    ).toEqual({ worse: ['packageBytes'], changed: ['packageBytes'] });
  });

  it('never fails on the run time, nor asks to record it', () => {
    expect(compare(CEILING, RECORDED, { ...RECORDED, testSeconds: 3 })).toEqual(
      {
        worse: [],
        changed: [],
      },
    );
  });

  it.each([
    ['lookupMicroseconds', 2.1],
    ['findMicroseconds', 4.1],
    ['nearestMicroseconds', 41],
  ] as const)(
    'fails when %s is more than twice as slow, at %d',
    (name, value) => {
      expect(
        compare(CEILING, RECORDED, { ...RECORDED, [name]: value }),
      ).toEqual({
        worse: [name],
        changed: [],
      });
    },
  );

  it('allows a hot path up to twice as slow, for the difference between machines', () => {
    const measured = {
      ...RECORDED,
      lookupMicroseconds: 2,
      nearestMicroseconds: 39,
    };
    expect(compare(CEILING, RECORDED, measured)).toEqual({
      worse: [],
      changed: [],
    });
  });

  it('never asks to record a faster hot path, which differs on every run', () => {
    expect(
      compare(CEILING, RECORDED, { ...RECORDED, findMicroseconds: 0.5 }),
    ).toEqual({
      worse: [],
      changed: [],
    });
  });

  it('lists every change in the order of the file', () => {
    const measured = { ...RECORDED, packageBytes: 9000, testCount: 60 };
    expect(compare(CEILING, RECORDED, measured)).toEqual({
      worse: [],
      changed: ['testCount', 'packageBytes'],
    });
  });
});

// Comparable packages of the sizes given.
function sizes(...bytes: readonly number[]) {
  return bytes.map(unpackedBytes => ({ name: 'p', why: 'w', unpackedBytes }));
}

describe('sizeCeiling', () => {
  it('is 125% of the middle size of an odd number of packages', () => {
    expect(sizeCeiling(sizes(300, 100, 200))).toBe(250);
  });

  it('is 125% of the mean of the two middle sizes of an even number, in whole bytes down', () => {
    expect(sizeCeiling(sizes(100, 400, 201, 9000))).toBe(375);
  });
});

const FILE_TEXT = readFileSync(
  new URL('../../metrics.json', import.meta.url),
  'utf8',
);

describe('metrics.json', () => {
  const file = readMetricsFile(FILE_TEXT);

  it('names 2 to 5 comparable packages, each with why it compares', () => {
    expect(file.size.comparablePackages.length).toBeGreaterThanOrEqual(2);
    expect(file.size.comparablePackages.length).toBeLessThanOrEqual(5);
    for (const comparable of file.size.comparablePackages) {
      expect(comparable.why.length).toBeGreaterThan(20);
    }
  });

  it('records the ceiling of its comparable packages, and a size under it', () => {
    expect(file.size.ceilingBytes).toBe(
      sizeCeiling(file.size.comparablePackages),
    );
    expect(file.metrics.packageBytes).toBeLessThanOrEqual(
      file.size.ceilingBytes,
    );
  });

  it('refuses a file with no comparable package', () => {
    const text = JSON.stringify({
      ...RECORDED,
      size: { comparablePackages: [], ceilingBytes: 0 },
    });
    expect(() => readMetricsFile(text)).toThrow();
  });
});

describe('the readers of each source', () => {
  it('counts every lint diagnostic', () => {
    const output =
      '{"diagnostics":[{"severity":"warning"},{"severity":"error"}],"number_of_files":2}';
    expect(lintDiagnostics(output)).toBe(2);
  });

  it('reads the total of open vulnerabilities', () => {
    const output = JSON.stringify({
      auditReportVersion: 2,
      metadata: { vulnerabilities: { low: 1, high: 2, total: 3 } },
    });
    expect(vulnerabilities(output)).toBe(3);
  });

  it('reads the Scorecard score', () => {
    const output = JSON.stringify({ date: '2026-12-17T19:15:14Z', score: 7.8 });
    expect(scorecardScore(output)).toBe(7.8);
  });

  it('reads the Best Practices percentage of the one project found', () => {
    const output = '[{"badge_level":"passing","tiered_percentage":112}]';
    expect(bestPracticesPercent(output)).toBe(112);
  });

  it('gives 0 when the project is not registered with Best Practices', () => {
    expect(bestPracticesPercent('[]')).toBe(0);
  });

  it('reads the size of the package, and of the compiled code without the data', () => {
    const output = JSON.stringify([
      {
        unpackedSize: 1000,
        files: [
          { path: 'dist/data.js', size: 600 },
          { path: 'dist/index.js', size: 250 },
          { path: 'dist/index.d.ts', size: 50 },
          { path: 'README.md', size: 50 },
          { path: 'package.json', size: 50 },
        ],
      },
    ]);
    expect(packageSizes(output)).toEqual({
      packageBytes: 1000,
      codeBytes: 300,
    });
  });

  it('reads the microseconds of each hot path from npm run bench -- --json', () => {
    const output = '{"lookup":0.42,"find":1.5,"nearest":12.25}';
    expect(benchMicroseconds(output)).toEqual({
      lookupMicroseconds: 0.42,
      findMicroseconds: 1.5,
      nearestMicroseconds: 12.25,
    });
  });

  it('refuses output in another shape', () => {
    expect(() => scorecardScore('{"score":"high"}')).toThrow();
  });

  it('counts the whole minutes from the merge to npm, rounded', () => {
    expect(
      minutesBetween('2026-12-17T19:14:53Z', '2026-12-17T19:17:13.761Z'),
    ).toBe(2);
  });
});
