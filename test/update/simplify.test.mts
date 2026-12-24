import { describe, expect, it } from 'vitest';
import { pointsToKeep } from '../../update/simplify.mts';

describe('pointsToKeep', () => {
  it('leaves out the points on a straight line', () => {
    const line = [0, 1, 2, 3].map(x => ({ x, y: 0 }));
    expect(pointsToKeep(line, 0.5)).toEqual([0, 3]);
  });

  it('keeps each corner, and leaves out what is closer than the tolerance', () => {
    const line = [
      { x: 0, y: 0 },
      { x: 5, y: 0.2 },
      { x: 10, y: 0 },
      { x: 10, y: 5 },
      { x: 10, y: 10 },
    ];
    expect(pointsToKeep(line, 0.5)).toEqual([0, 2, 4]);
    expect(pointsToKeep(line, 0.1)).toEqual([0, 1, 2, 4]);
  });

  it('keeps the shape of a ring, which ends where it starts', () => {
    const ring = [
      { x: 0, y: 0 },
      { x: 4, y: 0 },
      { x: 4, y: 4 },
      { x: 0, y: 4 },
      { x: 0, y: 0 },
    ];
    expect(pointsToKeep(ring, 0.5)).toEqual([0, 1, 2, 3, 4]);
  });

  it('takes a line of one point, or of none, as it is', () => {
    expect(pointsToKeep([], 0.5)).toEqual([]);
    expect(pointsToKeep([{ x: 1, y: 1 }], 0.5)).toEqual([0]);
  });
});
