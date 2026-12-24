// Takes the points out of a line that a reader of the map cannot see.

import type { Point } from './projection.mts';

// How far a point is from the straight line between two others.
function offset(point: Point, from: Point, to: Point): number {
  const x = to.x - from.x;
  const y = to.y - from.y;
  const length = Math.hypot(x, y);
  return length === 0
    ? Math.hypot(point.x - from.x, point.y - from.y)
    : Math.abs(x * (from.y - point.y) - y * (from.x - point.x)) / length;
}

interface Place {
  readonly at: number;
  readonly point: Point;
}

// The place between two others that is furthest from the line between them, or nothing when
// none is further than `tolerance`.
function furthest(
  between: readonly Place[],
  [from, to]: readonly [Point, Point],
  tolerance: number,
): readonly Place[] {
  const distances = between.map(({ point }) => offset(point, from, to));
  const most = Math.max(tolerance, ...distances);
  return between
    .filter((_, index) => most > tolerance && distances[index] === most)
    .slice(0, 1);
}

/**
 * The places of the points to keep, the first and the last included: no point that is left out
 * is further than `tolerance` from the line. Each turn adds the furthest point of each part of
 * the line (Ramer, Douglas and Peucker), until no part has one.
 */
export function pointsToKeep(
  line: readonly Point[],
  tolerance: number,
): readonly number[] {
  const places = line.map((point, at) => ({ at, point }));
  const addFurthest = (kept: readonly Place[]): readonly Place[] =>
    kept.flatMap((end, index) => {
      const start = kept[index - 1] ?? end;
      return [
        ...furthest(
          places.slice(start.at + 1, end.at),
          [start.point, end.point],
          tolerance,
        ),
        end,
      ];
    });
  let kept: readonly Place[] = places.filter(
    ({ at }) => at === 0 || at === line.length - 1,
  );
  let next = addFurthest(kept);
  while (next.length > kept.length) {
    kept = next;
    next = addFurthest(kept);
  }
  return kept.map(({ at }) => at);
}
