// Writes what the web page (site/pages/overview) says about the data: the map with one dot for
// each area code of +1 that has a location, and the counts in the text. `npm run update` and
// `npm run page` write both files; test/update/page.test.mts fails when they differ from
// src/data.ts and src/world.ts.

import { countriesOf } from '../src/countries.ts';
import type { AreaCode, Location } from '../src/types.ts';
import { OUTLINE } from './outline.mts';
import { isInside, partOf, project, VIEWS } from './projection.mts';
import type { Point, View } from './projection.mts';

const RADIUS = 5;
const DIGITS = 1;

interface Lettering {
  readonly group: string;
  readonly fontSize: number;
  readonly lineHeight: number;
  /** From the bottom of a far place's box up to the last line of its name; below 0 is under it. */
  readonly rise: number;
  /** From Bermuda's dot down to its name. */
  readonly drop: number;
  readonly lines: (view: View) => readonly string[];
}

// The map is as wide as the page, so on a phone its letters shrink with it. The names are there
// twice, and the style shows the set for the width of the screen.
const WIDE: Lettering = {
  group: 'map-names',
  fontSize: 16,
  lineHeight: 18,
  rise: 10,
  drop: 24,
  lines: view => view.label,
};
const PHONE: Lettering = {
  group: 'map-names-phone',
  fontSize: 32,
  lineHeight: 32,
  rise: -8,
  drop: 38,
  lines: view => view.phoneLabel,
};
const STYLE = `<style>.${PHONE.group}{display:none}@media (max-width:679px){.${WIDE.group}{display:none}.${PHONE.group}{display:inline}}</style>`;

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
  return `<path d="${lines.join('')}" fill="none" stroke="currentColor" stroke-opacity="0.35" stroke-linejoin="round"/>`;
}

function words(text: string, { x, y }: Point): string {
  return `<text x="${x.toFixed(DIGITS)}" y="${y.toFixed(DIGITS)}">${text}</text>`;
}

// The name of a far place, at the bottom of its box. The box itself is not drawn.
function name(view: View, lettering: Lettering): readonly string[] {
  const { box } = view;
  const { rise, lineHeight } = lettering;
  const lines = lettering.lines(view);
  const x = box.x + box.width / 2;
  const last = box.y + box.height - rise;
  return lines.map((text, line) =>
    words(text, { x, y: last - lineHeight * (lines.length - 1 - line) }),
  );
}

function names(lettering: Lettering): readonly string[] {
  const { main, ...far } = VIEWS;
  const { x, y } = project(BERMUDA, main);
  return [
    `<g class="${lettering.group}" text-anchor="middle" font-size="${String(lettering.fontSize)}" fill="currentColor">`,
    ...Object.values(far).flatMap(view => name(view, lettering)),
    words('Bermuda', { x, y: y + lettering.drop }),
    '</g>',
  ];
}

// The dots of the map: the area codes of +1 that have a location.
const dotsOf = (records: readonly AreaCode[]): readonly string[] =>
  records.flatMap(({ countryCode, areaCode, location }) =>
    countryCode === '1' && areaCode !== undefined && location !== undefined
      ? [dot(areaCode, location)]
      : [],
  );

/**
 * The map of the web page, as an SVG: the outline of the land, and on it one dot for each area
 * code of +1 that has a location.
 */
export function renderMap(records: readonly AreaCode[]): string {
  const { main } = VIEWS;
  return `${[
    `<svg class="site-drawing" viewBox="0 0 ${String(main.box.width)} ${String(main.box.height)}" aria-hidden="true" focusable="false">`,
    STYLE,
    land(),
    ...names(WIDE),
    ...names(PHONE),
    ...dotsOf(records),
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
  const areas = records.filter(({ areaCode }) => areaCode !== undefined);
  const countries = new Set(records.flatMap(countriesOf));
  const divided = new Set(areas.flatMap(countriesOf));
  const counts: readonly (readonly [string, string, number])[] = [
    ['The package covers ', ' area codes in ', areas.length],
    [' area codes in ', ' countries', divided.size],
    [
      'In the other ',
      ' countries, phone numbers have no area code',
      countries.size - divided.size,
    ],
    ['marks one of the ', ' area codes', dotsOf(records).length],
  ];
  return counts.reduce(
    (page, [before, after, count]) => withCount(page, [before, after], count),
    text,
  );
}
