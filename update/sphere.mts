// Points on the surface of the earth: the middle of several, and how far apart two are.

import type { Location } from '../src/types.ts';

const DEGREES = 180 / Math.PI;
const PRECISION = 1e6;
const EARTH_RADIUS_KM = 6371;

const toDegrees = (radians: number): number =>
  Math.round(radians * DEGREES * PRECISION) / PRECISION;

/** A direction from the center of the earth, with length 1 for one location. */
type Vector = readonly [number, number, number];

function toVector({ latitude, longitude }: Location): Vector {
  const [phi, lambda] = [latitude / DEGREES, longitude / DEGREES];
  return [
    Math.cos(phi) * Math.cos(lambda),
    Math.cos(phi) * Math.sin(lambda),
    Math.sin(phi),
  ];
}

function sum(locations: readonly Location[]): Vector {
  return locations
    .map(toVector)
    .reduce<Vector>(
      ([x, y, z], [dx, dy, dz]) => [x + dx, y + dy, z + dz],
      [0, 0, 0],
    );
}

/** The location nearest to the middle of them all: the one whose direction is the closest. */
export function nearestToMiddle(
  first: Location,
  locations: readonly Location[],
): Location {
  const [x, y, z] = sum(locations);
  const closeness = (location: Location): number => {
    const [dx, dy, dz] = toVector(location);
    return x * dx + y * dy + z * dz;
  };
  return locations.reduce(
    (best, location) =>
      closeness(location) > closeness(best) ? location : best,
    first,
  );
}

/** The middle of the locations on the surface of the earth. */
export function middle(locations: readonly Location[]): Location {
  const [x, y, z] = sum(locations);
  return {
    latitude: toDegrees(Math.atan2(z, Math.hypot(x, y))),
    longitude: toDegrees(Math.atan2(y, x)),
  };
}

/** The distance between two locations, in kilometers. */
export function kilometers(from: Location, to: Location): number {
  const [x, y, z] = toVector(from);
  const [dx, dy, dz] = toVector(to);
  return EARTH_RADIUS_KM * Math.acos(Math.min(1, x * dx + y * dy + z * dz));
}
