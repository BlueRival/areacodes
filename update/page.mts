// Writes what the web page (site/pages/overview) says about the data: the map with one dot for
// each area code that has a location, and the counts in the text. `npm run update` and
// `npm run page` write both files; test/update/page.test.mts fails when they differ from
// src/data.ts.

import type { AreaCode, Location } from '../src/types.ts';

interface Point {
  readonly x: number;
  readonly y: number;
}

interface Box extends Point {
  readonly width: number;
  readonly height: number;
}

// The map measures in units of the drawing. Its frame is fixed and not fitted to the data, so
// an update that moves one area code moves one dot.
const MAP: Box = { x: 0, y: 0, width: 1000, height: 760 };
const RADIUS = 5;
const DIGITS = 1;

// The main map: Lambert's azimuthal equal-area projection around the middle of the 48 states.
const CENTER: Location = { latitude: 40, longitude: -100 };
const CENTER_AT: Point = { x: 380, y: 422 };
const SCALE = 827;

// Hawaii, Guam, the Northern Mariana Islands and American Samoa are thousands of kilometers from
// the rest, so they have a box of their own, with a smaller scale.
const PACIFIC: Box = { x: 20, y: 580, width: 250, height: 160 };
const PACIFIC_CENTER: Location = { latitude: 3.5, longitude: -186 };
const PACIFIC_SCALE = 2.9;

const radians = (degrees: number): number => (degrees * Math.PI) / 180;

function onMainMap({ latitude, longitude }: Location): Point {
  const lat = radians(latitude);
  const lat0 = radians(CENTER.latitude);
  const east = radians(longitude - CENTER.longitude);
  const across = Math.cos(lat) * Math.sin(east);
  const up =
    Math.cos(lat0) * Math.sin(lat) -
    Math.sin(lat0) * Math.cos(lat) * Math.cos(east);
  const toCenter =
    Math.sin(lat0) * Math.sin(lat) +
    Math.cos(lat0) * Math.cos(lat) * Math.cos(east);
  const scale = SCALE * Math.sqrt(2 / (1 + toCenter));
  return { x: CENTER_AT.x + scale * across, y: CENTER_AT.y - scale * up };
}

// Degrees west of the date line continue those east of it: Guam, at 145, is at -215.
function onPacificMap({ latitude, longitude }: Location): Point {
  const east =
    (longitude > 0 ? longitude - 360 : longitude) - PACIFIC_CENTER.longitude;
  const north = latitude - PACIFIC_CENTER.latitude;
  return {
    x: PACIFIC.x + PACIFIC.width / 2 + PACIFIC_SCALE * east,
    y: PACIFIC.y + PACIFIC.height / 2 - PACIFIC_SCALE * north,
  };
}

// South of 30 degrees and west of 140 degrees west there are only the islands of the Pacific.
function isPacific({ latitude, longitude }: Location): boolean {
  return latitude < 30 && (longitude < -140 || longitude > 140);
}

function isInside(box: Box, { x, y }: Point): boolean {
  return (
    Math.abs(x - box.x - box.width / 2) <= box.width / 2 - RADIUS &&
    Math.abs(y - box.y - box.height / 2) <= box.height / 2 - RADIUS
  );
}

function dot(areaCode: string, location: Location): string {
  const pacific = isPacific(location);
  const point = pacific ? onPacificMap(location) : onMainMap(location);
  if (!isInside(pacific ? PACIFIC : MAP, point)) {
    throw new Error(
      `Area code ${areaCode} is off the map of the web page: change the frame of the map in update/page.mts.`,
    );
  }
  return `<circle cx="${point.x.toFixed(DIGITS)}" cy="${point.y.toFixed(DIGITS)}" r="${String(RADIUS)}"/>`;
}

/** The map of the web page, as an SVG: one dot for each area code that has a location. */
export function renderMap(records: readonly AreaCode[]): string {
  const dots = records.flatMap(({ areaCode, location }) =>
    location === undefined ? [] : [dot(areaCode, location)],
  );
  return `${[
    `<svg class="site-drawing" viewBox="0 0 ${String(MAP.width)} ${String(MAP.height)}" aria-hidden="true" focusable="false">`,
    `<rect x="${String(PACIFIC.x)}" y="${String(PACIFIC.y)}" width="${String(PACIFIC.width)}" height="${String(PACIFIC.height)}" rx="8" fill="none" stroke="currentColor" stroke-opacity="0.4" stroke-width="2"/>`,
    ...dots,
    '</svg>',
  ].join('\n')}\n`;
}

// Puts the count in place of the number that stands between the two texts.
function withCount(
  text: string,
  [before, after]: readonly [string, string],
  count: number,
): string {
  const start = text.indexOf(before) + before.length;
  const digits = /^\d+/u.exec(text.slice(start))?.[0] ?? '';
  const end = text.slice(start + digits.length);
  if (!text.includes(before) || digits === '' || !end.startsWith(after)) {
    throw new Error(
      `site/pages/overview/overview.md has no text like "${before}<number>${after}", so update/page.mts cannot write the count.`,
    );
  }
  return `${text.slice(0, start)}${String(count)}${end}`;
}

/** The points of the web page (overview.md), with each count taken from the records. */
export function renderPoints(
  text: string,
  records: readonly AreaCode[],
): string {
  const placed = records.filter(({ location }) => location !== undefined);
  const free = records.filter(({ type }) => type === 'toll-free');
  const counts: readonly (readonly [string, string, number])[] = [
    ['It knows ', ' area codes in ', records.length],
    ["That's ", ' that have a place, ', placed.length],
    [' that have a place, ', ' that are toll-free and ', free.length],
    [
      ' that are toll-free and ',
      ' others that have no place',
      records.length - placed.length - free.length,
    ],
    ['dot for each of the ', ' area codes that have a place', placed.length],
  ];
  return counts.reduce(
    (page, [before, after, count]) => withCount(page, [before, after], count),
    text,
  );
}
