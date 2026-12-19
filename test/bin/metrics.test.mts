// The comparison of the measured metrics with the recorded ones, and the reading of each
// source's output, on made-up numbers. No test reaches the network.

import { describe, expect, it } from 'vitest';
import {
  bestPracticesPercent,
  compare,
  lintDiagnostics,
  type Metrics,
  minutesBetween,
  scorecardScore,
  vulnerabilities,
} from '../../bin/metrics.mts';

const RECORDED: Metrics = {
  lineCoverage: 100,
  branchCoverage: 100,
  testCount: 50,
  testSeconds: 2,
  packageBytes: 10_000,
  lintDiagnostics: 0,
  vulnerabilities: 0,
  scorecardScore: 7.8,
  bestPracticesPercent: 100,
  releaseMinutes: 5,
};

describe('compare', () => {
  it('finds nothing when every metric is as recorded', () => {
    expect(compare(RECORDED, RECORDED)).toEqual({ worse: [], changed: [] });
  });

  it.each([
    ['lineCoverage', 99.5],
    ['branchCoverage', 90],
    ['scorecardScore', 7.7],
    ['bestPracticesPercent', 99],
  ] as const)('fails when %s is lower, at %d', (name, value) => {
    expect(compare(RECORDED, { ...RECORDED, [name]: value })).toEqual({
      worse: [name],
      changed: [name],
    });
  });

  it.each([
    ['lintDiagnostics', 1],
    ['vulnerabilities', 2],
  ] as const)('fails when %s is higher, at %d', (name, value) => {
    expect(compare(RECORDED, { ...RECORDED, [name]: value })).toEqual({
      worse: [name],
      changed: [name],
    });
  });

  it.each([
    ['testCount', 49],
    ['testCount', 51],
    ['packageBytes', 10_001],
    ['packageBytes', 9999],
    ['scorecardScore', 8],
    ['releaseMinutes', 50],
  ] as const)('only reports %s when it changes to %d', (name, value) => {
    expect(compare(RECORDED, { ...RECORDED, [name]: value })).toEqual({
      worse: [],
      changed: [name],
    });
  });

  it('never fails on the run time, nor asks to record it', () => {
    expect(compare(RECORDED, { ...RECORDED, testSeconds: 3 })).toEqual({
      worse: [],
      changed: [],
    });
  });

  it('lists every change in the order of the file', () => {
    const measured = { ...RECORDED, packageBytes: 9000, testCount: 60 };
    expect(compare(RECORDED, measured)).toEqual({
      worse: [],
      changed: ['testCount', 'packageBytes'],
    });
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

  it('refuses output in another shape', () => {
    expect(() => scorecardScore('{"score":"high"}')).toThrow();
  });

  it('counts the whole minutes from the merge to npm, rounded', () => {
    expect(
      minutesBetween('2026-12-17T19:14:53Z', '2026-12-17T19:17:13.761Z'),
    ).toBe(2);
  });
});
