// Turns the rows of the downloaded sources into the values the build reads. Every value is
// checked against what the source is known to hold, so a change in a source stops the update
// with a message that names the row and the field, instead of building wrong records.

import { z } from 'zod';
import type { Exchange, Place, PlanCode } from './build.mts';
import { COUNTRIES, REGIONS } from './places.mts';

type Rows = readonly (readonly string[])[];
type Fields = Readonly<Record<string, string>>;

interface Layout {
  /** What the source is called in a message. */
  readonly source: string;
  /** The index of the header row. */
  readonly headerAt: number;
  /** The index of the first row of data. */
  readonly dataAt: number;
}

interface Row {
  readonly fields: Fields;
  /** Where the row is, for a message. */
  readonly where: string;
}

const CODE = z.string().regex(/^\d{3}$/u);
const NAME = z.string().min(1);

// A number written in plain decimal digits: GeoNames writes no other form, and an empty field
// is not zero.
const decimal = (low: number, high: number) =>
  z
    .string()
    .regex(/^-?\d+(?:\.\d+)?$/u)
    .transform(Number)
    .pipe(z.number().min(low).max(high));

const PLAN_ROW = z.object({
  NPA_ID: CODE,
  IN_SERVICE: z.enum(['Y', 'N']),
  USE: z.enum(['G', 'N', '']),
  SERVICE: z.string(),
  COUNTRY: z.string(),
  LOCATION: z.string(),
  // One overlay complex, '303/720/983', or more for a code in two of them, '206/564, 360/564'.
  OVERLAY_COMPLEX: z
    .string()
    .trim()
    .regex(/^(?:\d{3}(?:[/,] *\d{3})*)?$/u),
});

const RATE_CENTER_ROW = z.object({
  State: z.string().regex(/^[A-Z]{2}$/u),
  NPA: CODE,
  'Rate Center Full Name': NAME,
});

const EXCHANGE_AREA_ROW = z.object({
  NPA: CODE,
  Status: z.string(),
  'Exchange Area': z.string(),
  Province: z.string(),
});

const IN_SERVICE_EXCHANGE_AREA = z.object({
  'Exchange Area': NAME,
  Province: z.string().regex(/^[A-Z]{2}$/u),
});

const PLACE_LINE = z.object({
  name: NAME,
  asciiName: NAME,
  latitude: decimal(-90, 90),
  longitude: decimal(-180, 180),
  geoNamesCountry: z.string().regex(/^[A-Z]{2}$/u),
  admin1: z.string(),
  population: decimal(0, Number.MAX_SAFE_INTEGER),
});

// The columns of a GeoNames line, as https://download.geonames.org/export/dump/readme.txt
// lists them, under the names the build gives those it reads.
const GEONAMES_HEADER = [
  'geonameid',
  'name',
  'asciiName',
  'alternatenames',
  'latitude',
  'longitude',
  'feature class',
  'feature code',
  'geoNamesCountry',
  'cc2',
  'admin1',
  'admin2 code',
  'admin3 code',
  'admin4 code',
  'population',
];
const GEONAMES_COUNTRY = GEONAMES_HEADER.indexOf('geoNamesCountry');

function check<Schema extends z.ZodType>(
  schema: Schema,
  fields: Fields,
  where: string,
): z.output<Schema> {
  const result = schema.safeParse(fields);
  if (!result.success) {
    throw new Error(`${where}:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

// A row as its fields by the names in the header. A field the row does not reach is left
// out, so the schema names its column.
const named = (header: readonly string[], row: readonly string[]): Fields =>
  Object.fromEntries(
    header.flatMap((name, column) => {
      const value = row[column];
      return value === undefined ? [] : [[name, value]];
    }),
  );

function records(rows: Rows, layout: Layout): readonly Row[] {
  const header = rows[layout.headerAt];
  if (header === undefined) {
    throw new Error(`${layout.source} has no header`);
  }
  return rows.slice(layout.dataAt).map((row, index) => ({
    fields: named(header, row),
    where: `${layout.source}, row ${String(layout.dataAt + index + 1)}`,
  }));
}

/** The codes of the NANPA NPA report: a line with its date, the header, then one row a code. */
export function planCodes(rows: Rows): readonly PlanCode[] {
  const layout = { source: 'the NPA report', headerAt: 1, dataAt: 2 };
  return records(rows, layout).map(row => {
    const fields = check(PLAN_ROW, row.fields, row.where);
    return {
      code: fields.NPA_ID,
      inService: fields.IN_SERVICE === 'Y',
      geographic: fields.USE === 'G',
      tollFree: fields.SERVICE === 'Toll-Free',
      country: fields.COUNTRY,
      location: fields.LOCATION,
      overlayComplex: [...new Set(fields.OVERLAY_COMPLEX.match(/\d{3}/gu))],
    };
  });
}

/** The rate centers of the NANPA rate center report: the header, then one row a rate center. */
export function rateCenters(rows: Rows): readonly Exchange[] {
  const layout = { source: 'the rate center report', headerAt: 0, dataAt: 1 };
  return records(rows, layout).map(row => {
    const fields = check(RATE_CENTER_ROW, row.fields, row.where);
    return {
      code: fields.NPA,
      region: fields.State,
      name: fields['Rate Center Full Name'],
    };
  });
}

function exchangeArea({ fields, where }: Row): Exchange | undefined {
  const row = check(EXCHANGE_AREA_ROW, fields, where);
  // A code in service with no province is a service code, such as 310, not an exchange.
  if (row.Status !== 'In Service' || row.Province === '') {
    return undefined;
  }
  const area = check(IN_SERVICE_EXCHANGE_AREA, fields, where);
  return { code: row.NPA, region: area.Province, name: area['Exchange Area'] };
}

/**
 * The exchange areas of the codes in service in the CNAC code report: the header, a line with
 * its date, then one row a central office code. An exchange area has many codes, and comes
 * back once.
 */
export function exchangeAreas(rows: Rows): readonly Exchange[] {
  const layout = { source: 'the CNAC code report', headerAt: 0, dataAt: 2 };
  const areas = new Map<string, Exchange>();
  for (const row of records(rows, layout)) {
    const area = exchangeArea(row);
    if (area !== undefined) {
      areas.set(`${area.code}|${area.region}|${area.name}`, area);
    }
  }
  return [...areas.values()];
}

/** The places of a GeoNames dump (one place a line, fields split by tabs) in the countries. */
export function geoNamesPlaces(
  text: string,
  countries: ReadonlySet<string>,
): readonly Place[] {
  return text.split('\n').flatMap((line, index) => {
    const values = line.split('\t');
    if (!countries.has(values[GEONAMES_COUNTRY] ?? '')) {
      return [];
    }
    const place = check(
      PLACE_LINE,
      named(GEONAMES_HEADER, values),
      `GeoNames, line ${String(index + 1)}`,
    );
    const { latitude, longitude, ...rest } = place;
    return [{ ...rest, location: { latitude, longitude } }];
  });
}

/** The GeoNames countries of the regions and countries of the plan. */
export function nanpCountries(): ReadonlySet<string> {
  return new Set([
    ...[...REGIONS.values()].map(region => region.geoNamesCountry),
    ...COUNTRIES.values(),
  ]);
}
