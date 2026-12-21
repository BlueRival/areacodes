import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AREA_CODES } from '../../src/records.ts';
import type { AreaCode, Location } from '../../src/types.ts';
import { renderMap, renderPoints } from '../../update/page.mts';

const PAGE = new URL('../../site/pages/overview/', import.meta.url);

function read(file: string): string {
  return readFileSync(new URL(file, PAGE), 'utf8');
}

function at(areaCode: string, location: Location): AreaCode {
  return { areaCode, type: 'geographic', location, overlays: [] };
}

const DENVER = at('303', { latitude: 39.9, longitude: -104.7 });
const TOLL_FREE: AreaCode = {
  areaCode: '800',
  type: 'toll-free',
  overlays: [],
};
const NOWHERE: AreaCode = {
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
    expect(read('public/map.svg')).toBe(renderMap(AREA_CODES));
  });

  it('has the counts of the area codes in src/data.ts (npm run page writes them)', () => {
    const points = read('overview.md');
    expect(points).toBe(renderPoints(points, AREA_CODES));
  });
});

describe('renderMap', () => {
  it('draws one dot for each area code that has a location', () => {
    const placed = AREA_CODES.filter(({ location }) => location !== undefined);
    expect(dots(renderMap(AREA_CODES))).toHaveLength(placed.length);
    expect(dots(renderMap([DENVER, TOLL_FREE]))).toHaveLength(1);
  });

  it('puts north at the top and east at the right', () => {
    const [denver, alaska, barbados] = dots(
      renderMap([
        DENVER,
        at('907', { latitude: 60.5, longitude: -149.4 }),
        at('246', { latitude: 13.2, longitude: -59.6 }),
      ]),
    );
    expect(alaska?.x).toBeLessThan(denver?.x ?? 0);
    expect(alaska?.y).toBeLessThan(denver?.y ?? 0);
    expect(barbados?.x).toBeGreaterThan(denver?.x ?? Infinity);
    expect(barbados?.y).toBeGreaterThan(denver?.y ?? Infinity);
  });

  it('puts the islands of the Pacific in the box, with Guam west of Hawaii', () => {
    const svg = renderMap([
      at('671', { latitude: 13.4, longitude: 144.8 }),
      at('808', { latitude: 21, longitude: -157.1 }),
      at('684', { latitude: -14.1, longitude: -170.5 }),
    ]);
    const box = /<rect x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)"/u.exec(
      svg,
    );
    const [left = 0, top = 0, width = 0, height = 0] = (box ?? [])
      .slice(1)
      .map(Number);
    const [guam, hawaii, samoa] = dots(svg);
    for (const dot of dots(svg)) {
      expect(dot.x).toBeGreaterThan(left);
      expect(dot.x).toBeLessThan(left + width);
      expect(dot.y).toBeGreaterThan(top);
      expect(dot.y).toBeLessThan(top + height);
    }
    expect(guam?.x).toBeLessThan(samoa?.x ?? 0);
    expect(samoa?.x).toBeLessThan(hawaii?.x ?? 0);
    expect(samoa?.y).toBeGreaterThan(hawaii?.y ?? Infinity);
  });

  it('puts no dot of the main map in the box', () => {
    const svg = renderMap(
      AREA_CODES.filter(
        ({ region = '' }) => !['HI', 'GU', 'MP', 'AS'].includes(region),
      ),
    );
    expect(dots(svg).filter(({ x, y }) => x < 290 && y > 550)).toEqual([]);
  });

  it('stops, and names the area code, when a location is off the map', () => {
    expect(() =>
      renderMap([DENVER, at('999', { latitude: 51.5, longitude: 0 })]),
    ).toThrow('Area code 999 is off the map of the web page');
  });
});

// The text of the page around its five counts.
function page(numbers: readonly number[]): string {
  return `It knows ${String(numbers[0])} area codes in Canada. That's ${String(numbers[1])} that have a place, ${String(numbers[2])} that are toll-free and ${String(numbers[3])} others that have no place.\n![One dot for each of the ${String(numbers[4])} area codes that have a place.](map.svg)\n`;
}

describe('renderPoints', () => {
  it('writes each count, and leaves the rest of the text', () => {
    expect(
      renderPoints(page([9, 9, 9, 9, 9]), [DENVER, DENVER, TOLL_FREE, NOWHERE]),
    ).toBe(page([4, 2, 1, 1, 2]));
  });

  it('stops when the page no longer has the words around a count', () => {
    expect(() => renderPoints('Many area codes.', [DENVER])).toThrow(
      'site/pages/overview/overview.md has no text like',
    );
  });
});
