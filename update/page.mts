// Writes what the web page (site/pages/overview) says about the data: the map with one dot for
// each area code that has a location, and the counts in the text. `npm run update` and
// `npm run page` write both files; test/update/page.test.mts fails when they differ from
// src/data.ts.

import type { AreaCode, Location } from '../src/types.ts';
import { OUTLINE } from './outline.mts';
import { isInside, partOf, project, VIEWS } from './projection.mts';
import type { Point, View } from './projection.mts';

const RADIUS = 5;
const DIGITS = 1;
const FONT_SIZE = 16;
const LINE_HEIGHT = 18;
const FAINT = 'fill="none" stroke="currentColor" stroke-opacity="0.35"';

// Bermuda is alone in the Atlantic, and smaller than its dot, so the map names it.
const BERMUDA: Location = { latitude: 32.3, longitude: -64.75 };

const place = ({ x, y }: Point): string =>
  `${x.toFixed(DIGITS)} ${y.toFixed(DIGITS)}`;

function dot(areaCode: string, location: Location): string {
  const view = VIEWS[partOf(location)];
  const point = project(location, view);
  if (!isInside(view.box, point, RADIUS)) {
    throw new Error(
      `Area code ${areaCode} is off the map of the web page: change the frame of the map in update/projection.mts.`,
    );
  }
  return `<circle cx="${point.x.toFixed(DIGITS)}" cy="${point.y.toFixed(DIGITS)}" r="${String(RADIUS)}"/>`;
}

// One path for all of the land: a border that two states share is then as faint as a coast.
function land(): string {
  const lines = OUTLINE.map(
    ({ part, line }) =>
      `M${line.map(([longitude, latitude]) => place(project({ latitude, longitude }, VIEWS[part]))).join('L')}Z`,
  );
  return `<path d="${lines.join('')}" ${FAINT} stroke-linejoin="round"/>`;
}

function words(text: string, { x, y }: Point): string {
  return `<text x="${x.toFixed(DIGITS)}" y="${y.toFixed(DIGITS)}" text-anchor="middle" font-size="${String(FONT_SIZE)}" fill="currentColor">${text}</text>`;
}

// The edge of a box and its name, which stands at the bottom.
function frame({ box, label }: View): string {
  const x = box.x + box.width / 2;
  const last = box.y + box.height - 10;
  return [
    `<rect x="${String(box.x)}" y="${String(box.y)}" width="${String(box.width)}" height="${String(box.height)}" rx="8" ${FAINT}/>`,
    ...label.map((text, line) =>
      words(text, { x, y: last - LINE_HEIGHT * (label.length - 1 - line) }),
    ),
  ].join('\n');
}

/**
 * The map of the web page, as an SVG: the outline of the land, and on it one dot for each area
 * code that has a location.
 */
export function renderMap(records: readonly AreaCode[]): string {
  const { main, ...far } = VIEWS;
  const bermuda = project(BERMUDA, main);
  const dots = records.flatMap(({ areaCode, location }) =>
    location === undefined ? [] : [dot(areaCode, location)],
  );
  return `${[
    `<svg class="site-drawing" viewBox="0 0 ${String(main.box.width)} ${String(main.box.height)}" aria-hidden="true" focusable="false">`,
    land(),
    ...Object.values(far).map(frame),
    words('Bermuda', { x: bermuda.x, y: bermuda.y + 24 }),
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
