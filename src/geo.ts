// Points on the earth: whether one is valid, and how far apart two are.

import { InvalidInputError } from './errors';
import type { Location } from './types';

// The mean radius of the earth, in kilometers, as the IUGG gives it.
const EARTH_RADIUS_KM = 6371.0088;

const RADIANS_PER_DEGREE = Math.PI / 180;

function within(value: number, limit: number): boolean {
  return Number.isFinite(value) && Math.abs(value) <= limit;
}

/** Throws InvalidInputError unless the latitude and longitude are degrees on the earth. */
export function checkLocation(point: Location): void {
  if (!within(point.latitude, 90) || !within(point.longitude, 180)) {
    throw new InvalidInputError(
      `Not a point on the earth: latitude ${String(point.latitude)}, longitude ${String(point.longitude)}`,
    );
  }
}

/** The distance between two points along the surface of the earth, in kilometers. */
export function distanceKm(from: Location, to: Location): number {
  const fromLatitude = from.latitude * RADIANS_PER_DEGREE;
  const toLatitude = to.latitude * RADIANS_PER_DEGREE;
  const latitudeChange = toLatitude - fromLatitude;
  const longitudeChange = (to.longitude - from.longitude) * RADIANS_PER_DEGREE;
  const half =
    Math.sin(latitudeChange / 2) ** 2 +
    Math.cos(fromLatitude) *
      Math.cos(toLatitude) *
      Math.sin(longitudeChange / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(half)));
}
