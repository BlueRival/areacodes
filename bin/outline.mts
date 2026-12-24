// Writes update/outline.mts, the outline of the land on the map of the web page. Run it with
// `npm run outline -- <folder>` after a change to update/projection.mts. The folder holds three
// files of Natural Earth, from the folder geojson of
// https://github.com/nvkelso/natural-earth-vector:
// ne_50m_admin_1_states_provinces.geojson, ne_50m_admin_0_countries.geojson and
// ne_10m_land.geojson.

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { isInside, project, VIEWS } from '../update/projection.mts';
import type { Part } from '../update/projection.mts';
import { pointsToKeep } from '../update/simplify.mts';

// In units of the drawing, which is about as wide as the page has pixels.
const TOLERANCE = 0.6;
const SMALLEST = 2.5;

const ring = z
  .array(z.tuple([z.number(), z.number()]).rest(z.number()).readonly())
  .readonly();
type Ring = z.infer<typeof ring>;
const feature = z
  .object({
    properties: z
      .object({
        admin: z.string().nullish(),
        name: z.string().nullish(),
        ADM0_A3: z.string().optional(),
        CONTINENT: z.string().optional(),
      })
      .readonly(),
    geometry: z.discriminatedUnion('type', [
      z
        .object({
          type: z.literal('Polygon'),
          coordinates: z.array(ring).readonly(),
        })
        .readonly(),
      z
        .object({
          type: z.literal('MultiPolygon'),
          coordinates: z.array(z.array(ring).readonly()).readonly(),
        })
        .readonly(),
    ]),
  })
  .readonly();
const collection = z.object({ features: z.array(feature) });
type Feature = z.infer<typeof feature>;

const [folder] = process.argv.slice(2);
if (folder === undefined) {
  throw new Error('Name the folder of the Natural Earth files.');
}

function features(name: string): readonly Feature[] {
  const text = readFileSync(join(String(folder), `${name}.geojson`), 'utf8');
  return collection.parse(JSON.parse(text)).features;
}

const ringsOf = ({ geometry }: Feature): readonly Ring[] =>
  geometry.type === 'Polygon'
    ? geometry.coordinates
    : geometry.coordinates.flat();

const STATES_OF = new Set(['United States of America', 'Canada']);
const CONTINENTS = new Set(['North America', 'South America']);

// The line in the points that a reader can see, or no line when it is off its part of the map
// or smaller than `smallest`.
function shorten(part: Part, line: Ring, smallest: number) {
  const view = VIEWS[part];
  const points = line.map(([longitude, latitude]) =>
    project({ latitude, longitude }, view),
  );
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  const size = Math.max(
    Math.max(...xs) - Math.min(...xs),
    Math.max(...ys) - Math.min(...ys),
  );
  // Land may run off the edge of the main map, but not out of a box.
  const visible =
    part === 'main'
      ? points.some(point => isInside(view.box, point, 0))
      : points.every(point => isInside(view.box, point, 2));
  if (size < smallest || !visible) {
    return [];
  }
  // The first point of a ring is also its last, and the path closes itself.
  const kept = pointsToKeep(points, TOLERANCE)
    .slice(0, -1)
    .flatMap(index => {
      const [longitude, latitude] = line[index] ?? [];
      return longitude === undefined || latitude === undefined
        ? []
        : [[Number(longitude.toFixed(2)), Number(latitude.toFixed(2))]];
    });
  return kept.length > 2 ? [{ part, line: kept }] : [];
}

const states = features('ne_50m_admin_1_states_provinces').flatMap(state => {
  const { admin, name } = state.properties;
  if (!STATES_OF.has(admin ?? '') || name === 'Hawaii') {
    return [];
  }
  const part = name === 'Alaska' ? 'alaska' : 'main';
  return ringsOf(state).flatMap(line => shorten(part, line, SMALLEST));
});
const countries = features('ne_50m_admin_0_countries')
  .filter(
    ({ properties: { ADM0_A3: country = '', CONTINENT: continent = '' } }) =>
      CONTINENTS.has(continent) && country !== 'USA' && country !== 'CAN',
  )
  .flatMap(ringsOf)
  .flatMap(line => shorten('main', line, 0));
const land = features('ne_10m_land').flatMap(ringsOf);
const islands = (['hawaii', 'marianas', 'samoa'] as const).flatMap(part =>
  land.flatMap(line => shorten(part, line, SMALLEST)),
);
const lines = [...states, ...countries, ...islands];
writeFileSync(
  fileURLToPath(new URL('../update/outline.mts', import.meta.url)),
  `// The outline of the land on the map of the web page: the states of the United States, the
// provinces of Canada, and the other countries and islands. Each line is a closed ring of
// longitudes and latitudes. bin/outline.mts writes this file. Made with Natural Earth, which is
// in the public domain (https://www.naturalearthdata.com/about/terms-of-use/).

import type { Part } from './projection.mts';

interface Outline {
  readonly part: Part;
  readonly line: readonly (readonly [number, number])[];
}

// One ring per line; the formatter would spread each over many lines.
// prettier-ignore
export const OUTLINE: readonly Outline[] = [
${lines.map(({ part, line }) => `{part:'${part}',line:${JSON.stringify(line)}}`).join(',\n')},
];
`,
);
process.stdout.write(
  `${String(lines.length)} rings, ${String(lines.flatMap(({ line }) => line).length)} points\n`,
);
