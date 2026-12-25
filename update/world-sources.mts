// Reads the GeoNames files that only the world outside +1 needs: its places with all their names,
// and its states and provinces with their ISO 3166-2 codes. A value that is not known to be one
// GeoNames writes stops the update.

import { z } from 'zod';
import type { Admin1, NamedPlace } from './locate.mts';

// The columns of a GeoNames line, as https://download.geonames.org/export/dump/readme.txt
// lists them.
const COLUMN = {
  name: 1,
  asciiName: 2,
  alternateNames: 3,
  latitude: 4,
  longitude: 5,
  featureCode: 7,
  country: 8,
  admin1: 10,
  population: 14,
} as const;

// A section of a city, such as the Salamanca of Madrid, is not a place of its own.
const SECTION = 'PPLX';

const decimal = (low: number, high: number) =>
  z
    .string()
    .regex(/^-?\d+(?:\.\d+)?$/u)
    .transform(Number)
    .pipe(z.number().min(low).max(high));

const PLACE = z.object({
  name: z.string().min(1),
  asciiName: z.string().min(1),
  alternateNames: z.string(),
  latitude: decimal(-90, 90),
  longitude: decimal(-180, 180),
  featureCode: z.string(),
  country: z.string().regex(/^[A-Z]{2}$/u),
  admin1: z.string(),
  population: decimal(0, Number.MAX_SAFE_INTEGER),
});

const REGION = z.object({
  key: z.string().regex(/^[A-Z]{2}\..+$/u),
  name: z.string().min(1),
});

/** The ISO 3166-2 codes without the country, by the GeoNames codes: 'DE.16' is 'BE'. */
export type IsoCodes = Readonly<Record<string, string>>;

/** The ISO 3166-2 codes in the text of update/iso-3166-2.json. */
export function parseIsoCodes(text: string): IsoCodes {
  return z
    .record(
      z.string().regex(/^[A-Z]{2}\..+$/u),
      z.string().regex(/^[A-Z\d]{1,3}$/u),
    )
    .parse(JSON.parse(text));
}

const problem = (source: string, index: number, message: string): Error =>
  new Error(`${source}, line ${String(index + 1)}:\n${message}`);

function placeOf(line: string, index: number): readonly NamedPlace[] {
  const values = line.split('\t');
  const result = PLACE.safeParse(
    Object.fromEntries(
      Object.entries(COLUMN).map(([name, column]) => [name, values[column]]),
    ),
  );
  if (!result.success) {
    throw problem('the GeoNames places', index, z.prettifyError(result.error));
  }
  const { latitude, longitude, alternateNames, featureCode, ...place } =
    result.data;
  return featureCode === SECTION
    ? []
    : [
        {
          ...place,
          alternateNames: alternateNames.split(',').filter(name => name !== ''),
          location: { latitude, longitude },
        },
      ];
}

const linesOf = (text: string): readonly string[] =>
  text.split('\n').filter(line => line !== '');

/** The places of a GeoNames dump, without the sections of cities. */
export const namedPlaces = (text: string): readonly NamedPlace[] =>
  linesOf(text).flatMap((line, index) => placeOf(line, index));

/** The states and provinces of admin1CodesASCII.txt, with their ISO 3166-2 codes. */
export function admin1Regions(
  text: string,
  isoCodes: IsoCodes,
): readonly Admin1[] {
  return linesOf(text).map((line, index) => {
    const [key, name] = line.split('\t');
    const result = REGION.safeParse({ key, name });
    if (!result.success) {
      throw problem(
        'the GeoNames states',
        index,
        z.prettifyError(result.error),
      );
    }
    const isoCode = isoCodes[result.data.key];
    return {
      country: result.data.key.slice(0, 2),
      admin1: result.data.key.slice(3),
      name: result.data.name,
      ...(isoCode === undefined ? {} : { isoCode }),
    };
  });
}
