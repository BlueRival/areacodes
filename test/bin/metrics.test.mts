// The comparison of the measured metrics with the recorded ones, on made-up numbers.

import { describe, expect, it } from 'vitest';
import { compare, type Metrics } from '../../bin/metrics.mts';

const RECORDED: Metrics = {
  lineCoverage: 100,
  branchCoverage: 100,
  testCount: 50,
  testSeconds: 2,
  packageBytes: 10_000,
};

describe('compare', () => {
  it('finds nothing when every metric is as recorded', () => {
    expect(compare(RECORDED, RECORDED)).toEqual({ worse: [], changed: [] });
  });

  it.each([
    ['lineCoverage', 99.5],
    ['branchCoverage', 90],
  ] as const)('fails when %s is lower, at %d', (name, value) => {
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
