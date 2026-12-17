import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseConfig } from '../../update/config.mts';

const TEXT = readFileSync(
  new URL('../../update/config.json', import.meta.url),
  'utf8',
);

describe('parseConfig', () => {
  it('reads the configuration in the repository', () => {
    expect(parseConfig(TEXT).exchangeAreas.entry).toBe('COCodeStatus_ALL.csv');
  });

  it('names every problem: a source not on HTTPS, and a share over 1', () => {
    const config = {
      ...parseConfig(TEXT),
      plan: 'http://example.com/plan.csv',
      maxChangedShare: 2,
    };
    expect(() => parseConfig(JSON.stringify(config))).toThrow(
      /^the update configuration:\n[^]*plan[^]*maxChangedShare/u,
    );
  });
});
