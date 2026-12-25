import { describe, expect, it } from 'vitest';
import { firstOrder, groupBy } from '../../update/group.mts';

describe('groupBy', () => {
  it('puts the items with the same key together, in their order', () => {
    const groups = groupBy([5, 2, 7, 4], item =>
      item % 2 === 1 ? 'odd' : 'even',
    );
    expect([...groups]).toEqual([
      ['odd', [5, 7]],
      ['even', [2, 4]],
    ]);
  });
});

describe('firstOrder', () => {
  it('is the first order that tells two items apart', () => {
    expect(firstOrder(0, -1, 1)).toBe(-1);
    expect(firstOrder(0, 0)).toBe(0);
  });
});
