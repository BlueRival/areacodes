// Where a place is on the map of the web page. The dots (page.mts) and the outline of the land
// (bin/outline.mts) both use it, so they always match.

import type { Location } from '../src/types.ts';

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Box extends Point {
  readonly width: number;
  readonly height: number;
}

/** A part of the map: a box, and the place on the earth that is drawn in it. */
export interface View {
  readonly box: Box;
  readonly center: Location;
  /** The point of the drawing where the center is. */
  readonly centerAt: Point;
  /** Units of the drawing for one degree of latitude at the center. */
  readonly scale: number;
  /** The name of the place, in lines. */
  readonly label: readonly string[];
  /** The name in short lines, for the larger letters on a phone. */
  readonly phoneLabel: readonly string[];
}

/** The parts of the map: the continent, and a box with its own scale for each far place. */
export type Part = 'main' | 'alaska' | 'hawaii' | 'marianas' | 'samoa';

// The map measures in units of the drawing. Its frame is fixed and not fitted to the data, so
// an update that moves one area code moves one dot.
export const VIEWS: Readonly<Record<Part, View>> = {
  main: {
    box: { x: 0, y: 0, width: 1110, height: 760 },
    center: { latitude: 40, longitude: -100 },
    centerAt: { x: 490, y: 422 },
    scale: 14.43,
    label: [],
    phoneLabel: [],
  },
  alaska: {
    box: { x: 8, y: 8, width: 192, height: 156 },
    center: { latitude: 62, longitude: -152 },
    centerAt: { x: 112, y: 78 },
    scale: 6.8,
    label: ['Alaska'],
    phoneLabel: ['Alaska'],
  },
  hawaii: {
    box: { x: 8, y: 196, width: 192, height: 126 },
    center: { latitude: 20.55, longitude: -157.5 },
    centerAt: { x: 104, y: 246 },
    scale: 26,
    label: ['Hawaii'],
    phoneLabel: ['Hawaii'],
  },
  marianas: {
    box: { x: 8, y: 332, width: 192, height: 158 },
    center: { latitude: 14.3, longitude: 145.3 },
    centerAt: { x: 104, y: 392 },
    scale: 44,
    label: ['Guam and the Northern', 'Mariana Islands'],
    phoneLabel: ['Guam and', 'N. Marianas'],
  },
  samoa: {
    box: { x: 8, y: 512, width: 192, height: 90 },
    center: { latitude: -14.26, longitude: -170.13 },
    centerAt: { x: 104, y: 548 },
    scale: 110,
    label: ['American Samoa'],
    phoneLabel: ['Am. Samoa'],
  },
};

const radians = (degrees: number): number => (degrees * Math.PI) / 180;

/** The part of the map that a place is drawn in. */
export function partOf({ latitude, longitude }: Location): Part {
  if (Math.abs(longitude) <= 141) {
    return 'main';
  }
  if (latitude > 50) {
    return 'alaska';
  }
  if (longitude > 0) {
    return 'marianas';
  }
  return latitude > 0 ? 'hawaii' : 'samoa';
}

/** The point of the drawing where a place is: Lambert's azimuthal equal-area projection. */
export function project(
  { latitude, longitude }: Location,
  { center, centerAt, scale }: View,
): Point {
  const lat = radians(latitude);
  const lat0 = radians(center.latitude);
  const east = radians(longitude - center.longitude);
  const across = Math.cos(lat) * Math.sin(east);
  const up =
    Math.cos(lat0) * Math.sin(lat) -
    Math.sin(lat0) * Math.cos(lat) * Math.cos(east);
  const toCenter =
    Math.sin(lat0) * Math.sin(lat) +
    Math.cos(lat0) * Math.cos(lat) * Math.cos(east);
  const size = (scale / radians(1)) * Math.sqrt(2 / (1 + toCenter));
  return { x: centerAt.x + size * across, y: centerAt.y - size * up };
}

/** Whether a point is in the box, at least `margin` from its edge. */
export function isInside(
  { x, y, width, height }: Box,
  point: Point,
  margin: number,
): boolean {
  return (
    Math.abs(point.x - x - width / 2) <= width / 2 - margin &&
    Math.abs(point.y - y - height / 2) <= height / 2 - margin
  );
}
