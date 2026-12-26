import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AREA_CODES, RECORDS } from '../../src/records.ts';
import type { AreaCode, Location } from '../../src/types.ts';
import { OUTLINE } from '../../update/outline.mts';
import { renderMap, renderPoints } from '../../update/page.mts';
import { isInside, partOf, project, VIEWS } from '../../update/projection.mts';

const PAGE = new URL('../../site/pages/overview/', import.meta.url);

function read(file: string): string {
  return readFileSync(new URL(file, PAGE), 'utf8');
}

function at(areaCode: string, location: Location): AreaCode {
  return {
    countryCode: '1',
    areaCode,
    type: 'geographic',
    location,
    overlays: [],
  };
}

const DENVER = at('303', { latitude: 39.9, longitude: -104.7 });
const TOLL_FREE: AreaCode = {
  countryCode: '1',
  areaCode: '800',
  type: 'toll-free',
  overlays: [],
};
const NOWHERE: AreaCode = {
  countryCode: '1',
  areaCode: '600',
  type: 'non-geographic',
  overlays: [],
};

interface Dot {
  readonly x: number;
  readonly y: number;
}

// The middle of each dot of a map, in the order it draws them.
function dots(svg: string): readonly Dot[] {
  return [...svg.matchAll(/cx="(?<x>[\d.]+)" cy="(?<y>[\d.]+)"/gu)].map(
    ({ groups }) => ({ x: Number(groups?.['x']), y: Number(groups?.['y']) }),
  );
}

describe('the page on bluerival.com', () => {
  it('has the map of the area codes in src/data.ts (npm run page writes it)', () => {
    expect(read('public/map.svg')).toBe(renderMap(RECORDS));
  });

  it('has the counts of the area codes in src/data.ts (npm run page writes them)', () => {
    const points = read('overview.md');
    expect(points).toBe(renderPoints(points, RECORDS));
  });
});

describe('renderMap', () => {
  it('draws one dot for each area code that has a location', () => {
    const placed = AREA_CODES.filter(({ location }) => location !== undefined);
    expect(dots(renderMap(AREA_CODES))).toHaveLength(placed.length);
    expect(dots(renderMap([DENVER, TOLL_FREE]))).toHaveLength(1);
  });

  it('puts north at the top and east at the right', () => {
    const [denver, north, barbados] = dots(
      renderMap([
        DENVER,
        at('867', { latitude: 63.7, longitude: -110 }),
        at('246', { latitude: 13.2, longitude: -59.6 }),
      ]),
    );
    expect(north?.x).toBeLessThan(denver?.x ?? 0);
    expect(north?.y).toBeLessThan(denver?.y ?? 0);
    expect(barbados?.x).toBeGreaterThan(denver?.x ?? Infinity);
    expect(barbados?.y).toBeGreaterThan(denver?.y ?? Infinity);
  });

  it.each([
    ['alaska', { latitude: 61.2, longitude: -149.9 }],
    ['hawaii', { latitude: 21.3, longitude: -157.9 }],
    ['marianas', { latitude: 13.4, longitude: 144.8 }],
    ['samoa', { latitude: -14.3, longitude: -170.7 }],
  ] as const)('puts %s in a box of its own', (part, location) => {
    const [point] = dots(renderMap([at('999', location)]));
    expect(partOf(location)).toBe(part);
    expect(isInside(VIEWS[part].box, point ?? { x: 0, y: 0 }, 5)).toBe(true);
  });

  it('puts no dot of the main map in a box', () => {
    const { main, ...far } = VIEWS;
    const points = AREA_CODES.flatMap(({ location }) =>
      location === undefined || partOf(location) !== 'main'
        ? []
        : [project(location, main)],
    );
    const covered = points.filter(point =>
      Object.values(far).some(({ box }) => isInside(box, point, -5)),
    );
    expect(points.length).toBeGreaterThan(400);
    expect(covered).toEqual([]);
  });

  it('names the same places larger, in place of the small names, on a screen as narrow as a phone', () => {
    const map = renderMap([]);
    expect(map).toContain(
      '<style>.map-names-phone{display:none}@media (max-width:679px){.map-names{display:none}.map-names-phone{display:inline}}</style>',
    );
    const phone = map.slice(map.indexOf('<g class="map-names-phone"'));
    const names = [...phone.matchAll(/<text[^>]*>(?<name>[^<]+)</gu)];
    expect(names.map(({ groups }) => groups?.['name'])).toEqual([
      'Alaska',
      'Hawaii',
      'Guam and',
      'N. Marianas',
      'Am. Samoa',
      'Bermuda',
    ]);
    // The map is about 350 pixels wide on a phone: 32 units of its 1110 are 10 pixels.
    expect(phone).toContain('font-size="32"');
  });

  it('names each far place, and Bermuda, and draws no box around them', () => {
    const map = renderMap([]);
    const wide = map.slice(0, map.indexOf('<g class="map-names-phone"'));
    const names = [...wide.matchAll(/<text[^>]*>(?<name>[^<]+)</gu)];
    expect(names.map(({ groups }) => groups?.['name'])).toEqual([
      'Alaska',
      'Hawaii',
      'Guam and the Northern',
      'Mariana Islands',
      'American Samoa',
      'Bermuda',
    ]);
    expect(renderMap([])).not.toContain('<rect');
  });

  it('draws the outline of the land once, fainter than the dots and behind them', () => {
    const svg = renderMap([DENVER]);
    expect(svg.match(/<path /gu)).toHaveLength(1);
    expect(svg).toMatch(/<path [^>]*fill="none"[^>]*stroke-opacity="0\.35"/u);
    expect(svg.indexOf('<path')).toBeLessThan(svg.indexOf('<circle'));
    expect(svg.match(/M/gu)?.length).toBeGreaterThan(OUTLINE.length);
  });

  it('stops, and names the area code, when a location is off the map', () => {
    expect(() =>
      renderMap([DENVER, at('999', { latitude: 51.5, longitude: 0 })]),
    ).toThrow('Area code 999 is off the map of the web page');
  });
});

describe('the outline of the land', () => {
  it('has land in every part of the map', () => {
    expect(new Set(OUTLINE.map(({ part }) => part))).toEqual(
      new Set(Object.keys(VIEWS)),
    );
  });

  it('keeps the land of a box inside the box', () => {
    const outside = OUTLINE.filter(
      ({ part, line }) =>
        part !== 'main' &&
        !line.every(([longitude, latitude]) =>
          isInside(
            VIEWS[part].box,
            project({ latitude, longitude }, VIEWS[part]),
            0,
          ),
        ),
    );
    expect(outside).toEqual([]);
  });

  // Four corners, where the borders of four states meet, ties the outline to the dots.
  it('stands where the dots stand: a corner of Colorado is at 37 north, 109 west', () => {
    const corner = OUTLINE.flatMap(({ line }) => line).filter(
      ([longitude, latitude]) =>
        Math.abs(longitude + 109.05) < 0.1 && Math.abs(latitude - 37) < 0.1,
    );
    expect(corner.length).toBeGreaterThan(0);
  });
});

// The text of the page around its four counts.
function page(numbers: readonly number[]): string {
  return `The package covers ${String(numbers[0])} area codes in ${String(numbers[1])} countries. In the other ${String(numbers[2])} countries, phone numbers have no area code.\n![Each dot marks one of the ${String(numbers[3])} area codes.](map.svg)\n`;
}

describe('renderPoints', () => {
  it('writes each count, and leaves the rest of the text', () => {
    const berlin = { ...DENVER, countryCode: '49', country: 'DE' };
    const singapore: AreaCode = {
      countryCode: '65',
      type: 'country',
      country: 'SG',
      overlays: [],
    };
    const records = [DENVER, TOLL_FREE, NOWHERE, berlin, singapore];
    expect(renderPoints(page([9, 9, 9, 9]), records)).toBe(page([4, 1, 1, 1]));
  });

  it('counts a territory of the United States as a country with area codes', () => {
    const sanJuan = { ...DENVER, areaCode: '787', country: 'US', region: 'PR' };
    const whole: AreaCode = {
      countryCode: '1',
      type: 'country',
      country: 'PR',
      overlays: [],
    };
    expect(renderPoints(page([9, 9, 9, 9]), [sanJuan, whole])).toBe(
      page([1, 2, 0, 1]),
    );
  });

  it('stops when the page no longer has the words around a count', () => {
    expect(() => renderPoints('Many area codes.', [DENVER])).toThrow(
      'site/pages/overview/overview.md has no text like',
    );
  });
});
