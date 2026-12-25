import { describe, expect, it } from 'vitest';
import {
  buildAreaCodes,
  placeKey,
  type Exchange,
  type PlanCode,
  type Place,
  type Sources,
} from '../../update/build.mts';

const code = (
  fields: Partial<PlanCode> & Pick<PlanCode, 'code'>,
): PlanCode => ({
  inService: true,
  geographic: true,
  tollFree: false,
  country: 'US',
  location: 'CO',
  overlayComplex: [],
  ...fields,
});

const place = (
  name: string,
  where: Pick<Place, 'geoNamesCountry' | 'admin1'>,
  [latitude, longitude, population]: readonly [number, number, number],
): Place => ({
  name,
  asciiName: name.normalize('NFD').replaceAll(/\p{M}/gu, ''),
  ...where,
  location: { latitude, longitude },
  population,
});

const CO = { geoNamesCountry: 'US', admin1: 'CO' };
const DENVER = place('Denver', CO, [39.74, -104.98, 715_000]);
const BOULDER = place('Boulder', CO, [40.01, -105.27, 108_000]);

const sources = (fields: Partial<Sources>): Sources => ({
  codes: [],
  exchanges: [],
  places: [DENVER, BOULDER],
  ...fields,
});

const exchange = (codeOf: string, region: string, name: string): Exchange => ({
  code: codeOf,
  region,
  name,
});

const build303 =
  (fields: Partial<PlanCode>, exchanges: readonly Exchange[] = []) =>
  () =>
    buildAreaCodes(
      sources({ codes: [code({ code: '303', ...fields })], exchanges }),
    );

describe('buildAreaCodes', () => {
  it('names the most populous place of a code its city, at the middle of its places', () => {
    const built = buildAreaCodes(
      sources({
        codes: [code({ code: '303' })],
        exchanges: [
          exchange('303', 'CO', 'BOULDER'),
          exchange('303', 'CO', 'DENVER'),
        ],
      }),
    );
    expect(built).toEqual([
      {
        countryCode: '1',
        areaCode: '303',
        type: 'geographic',
        country: 'US',
        region: 'CO',
        regionName: 'Colorado',
        city: 'Denver',
        location: { latitude: 39.87509, longitude: -105.124715 },
        overlays: [],
      },
    ]);
  });

  it('lists the other codes of an overlay that are in service, in order, and leaves out the rest', () => {
    const complex = ['303', '983', '720', '999'];
    const built = buildAreaCodes(
      sources({
        codes: [
          code({ code: '720', overlayComplex: complex }),
          code({ code: '303', overlayComplex: complex }),
          code({ code: '983', overlayComplex: complex }),
          code({ code: '999', overlayComplex: complex, inService: false }),
        ],
        exchanges: [exchange('303', 'CO', 'DENVER')],
      }),
    );
    expect(built.map(record => [record.areaCode, record.overlays])).toEqual([
      ['303', ['720', '983']],
      ['720', ['303', '983']],
      ['983', ['303', '720']],
    ]);
  });

  it('gives the codes of an overlay without places of their own the places of the others', () => {
    const complex = ['303', '720'];
    const [, other] = buildAreaCodes(
      sources({
        codes: [
          code({ code: '303', overlayComplex: complex }),
          code({ code: '720', overlayComplex: complex }),
        ],
        exchanges: [exchange('303', 'CO', 'DENVER')],
      }),
    );
    expect(other).toMatchObject({
      areaCode: '720',
      city: 'Denver',
      region: 'CO',
    });
  });

  it('builds a toll-free code with no country, place or overlays', () => {
    const built = buildAreaCodes(
      sources({
        codes: [
          code({
            code: '800',
            geographic: false,
            tollFree: true,
            country: '',
            location: 'NANP AREA',
            overlayComplex: ['800', '888'],
          }),
        ],
      }),
    );
    expect(built).toEqual([
      { countryCode: '1', areaCode: '800', type: 'toll-free', overlays: [] },
    ]);
  });

  it('builds a toll-free code with no country when the report names one', () => {
    const built = buildAreaCodes(
      sources({
        codes: [
          code({
            code: '800',
            geographic: false,
            tollFree: true,
            country: 'US',
            location: '',
          }),
        ],
      }),
    );
    expect(built).toEqual([
      { countryCode: '1', areaCode: '800', type: 'toll-free', overlays: [] },
    ]);
  });

  it('builds a non-geographic code with its country and nothing else', () => {
    const built = buildAreaCodes(
      sources({
        codes: [
          code({
            code: '600',
            geographic: false,
            country: 'CANADA',
            location: '',
          }),
        ],
      }),
    );
    expect(built).toEqual([
      {
        countryCode: '1',
        areaCode: '600',
        type: 'non-geographic',
        country: 'CA',
        overlays: [],
      },
    ]);
  });

  it('builds a non-geographic code of a country whose location is the whole plan', () => {
    const built = buildAreaCodes(
      sources({
        codes: [
          code({ code: '544', geographic: false, location: 'NANP AREA' }),
        ],
      }),
    );
    expect(built).toEqual([
      {
        countryCode: '1',
        areaCode: '544',
        type: 'non-geographic',
        country: 'US',
        overlays: [],
      },
    ]);
  });

  it('stops at a geographic code whose location is the whole plan', () => {
    expect(() =>
      buildAreaCodes(
        sources({ codes: [code({ code: '303', location: 'NANP AREA' })] }),
      ),
    ).toThrow('303: the location NANP AREA is not known');
  });

  it('places a code of a Caribbean country among all the places of that country, with no region', () => {
    const jm = { geoNamesCountry: 'JM', admin1: '08' };
    const built = buildAreaCodes(
      sources({
        codes: [code({ code: '876', country: 'JAMAICA', location: 'JAMAICA' })],
        places: [
          place('Kingston', jm, [18, -76.8, 937_700]),
          place('Montego Bay', jm, [18.4, -77.9, 110_000]),
          place('Mandeville', jm, [18.2, -77.5, 47_000]),
        ],
      }),
    );
    expect(built[0]).toEqual({
      countryCode: '1',
      areaCode: '876',
      type: 'geographic',
      country: 'JM',
      city: 'Kingston',
      location: { latitude: 18.2, longitude: -77.5 },
      overlays: [],
    });
  });

  it('places a code of a group of islands at the place nearest to the middle, never in the sea between them', () => {
    const as = { geoNamesCountry: 'AS', admin1: '' };
    const samoa = buildAreaCodes(
      sources({
        codes: [code({ code: '684', location: 'AS' })],
        places: [
          place('Pago Pago', as, [-14.278, -170.7, 11_500]),
          place('Leone', as, [-14.344, -170.785, 4050]),
          place('Taulaga', as, [-11.055, -171.088, 37]),
        ],
      }),
    );
    expect(samoa[0]?.location).toEqual({
      latitude: -14.278,
      longitude: -170.7,
    });

    const hi = { geoNamesCountry: 'US', admin1: 'HI' };
    const hawaii = buildAreaCodes(
      sources({
        codes: [code({ code: '808', location: 'HI' })],
        exchanges: [
          exchange('808', 'HI', 'HONOLULU'),
          exchange('808', 'HI', 'KAHULUI'),
          exchange('808', 'HI', 'HILO'),
        ],
        places: [
          place('Honolulu', hi, [21.31, -157.86, 345_000]),
          place('Kahului', hi, [20.89, -156.47, 26_000]),
          place('Hilo', hi, [19.73, -155.09, 43_000]),
        ],
      }),
    );
    expect(hawaii[0]).toMatchObject({
      city: 'Honolulu',
      location: { latitude: 20.89, longitude: -156.47 },
    });
  });

  it('places a code of a territory at all the places of the territory', () => {
    const built = buildAreaCodes(
      sources({
        codes: [code({ code: '670', location: 'CNMI' })],
        places: [
          place(
            'Saipan',
            { geoNamesCountry: 'MP', admin1: '085' },
            [15.2, 145.75, 48_000],
          ),
        ],
      }),
    );
    expect(built[0]).toMatchObject({
      country: 'US',
      region: 'MP',
      regionName: 'Northern Mariana Islands',
      city: 'Saipan',
    });
  });

  it('matches the exchanges of a territory in the whole territory, and skips those it cannot find', () => {
    const PR = { geoNamesCountry: 'PR', admin1: '127' };
    const built = buildAreaCodes(
      sources({
        codes: [code({ code: '787', location: 'PR' })],
        exchanges: [
          exchange('787', 'PR', 'PONCE'),
          exchange('787', 'PR', 'NOWHERE'),
        ],
        places: [
          place('San Juan', PR, [18.47, -66.11, 342_000]),
          place('Ponce', { ...PR, admin1: '113' }, [18.01, -66.61, 132_000]),
        ],
      }),
    );
    expect(built[0]).toMatchObject({
      region: 'PR',
      city: 'Ponce',
      location: { latitude: 18.01, longitude: -66.61 },
    });
  });

  it('takes the region of a code that serves two provinces from its city', () => {
    const built = buildAreaCodes(
      sources({
        codes: [
          code({
            code: '902',
            country: 'CANADA',
            location: 'NOVA SCOTIA - PRINCE EDWARD ISLAND',
          }),
        ],
        exchanges: [
          exchange('902', 'PE', 'Charlottetown'),
          exchange('902', 'NS', 'Halifax'),
        ],
        places: [
          place(
            'Charlottetown',
            { geoNamesCountry: 'CA', admin1: '09' },
            [46.24, -63.13, 36_000],
          ),
          place(
            'Halifax',
            { geoNamesCountry: 'CA', admin1: '07' },
            [44.65, -63.57, 439_800],
          ),
        ],
      }),
    );
    expect(built[0]).toMatchObject({
      country: 'CA',
      region: 'NS',
      city: 'Halifax',
    });
  });

  it('places an exchange named after an area at the places of the area', () => {
    const MN = { geoNamesCountry: 'US', admin1: 'MN' };
    const built = buildAreaCodes(
      sources({
        codes: [code({ code: '612', location: 'MN' })],
        exchanges: [exchange('612', 'MN', 'TWIN CITIES')],
        places: [
          place('Minneapolis', MN, [44.98, -93.26, 410_000]),
          place('Saint Paul', MN, [44.94, -93.09, 303_000]),
        ],
      }),
    );
    expect(built[0]).toMatchObject({
      city: 'Minneapolis',
      location: { latitude: 44.960032, longitude: -93.17497 },
    });
  });

  it('takes the most populous of the places that share a name', () => {
    const built = buildAreaCodes(
      sources({
        codes: [code({ code: '303' })],
        exchanges: [exchange('303', 'CO', 'AURORA')],
        places: [
          place('Aurora', CO, [39.6, -104.9, 900]),
          place('Aurora', CO, [39.7, -104.8, 390_000]),
          place('Aurora', CO, [39.8, -104.7, 800]),
        ],
      }),
    );
    expect(built[0]?.location).toEqual({ latitude: 39.7, longitude: -104.8 });
  });

  it('gives a code of a country with no places in GeoNames only its country', () => {
    const built = buildAreaCodes(
      sources({
        codes: [
          code({ code: '264', country: 'ANGUILLA', location: 'ANGUILLA' }),
        ],
      }),
    );
    expect(built).toEqual([
      {
        countryCode: '1',
        areaCode: '264',
        type: 'geographic',
        country: 'AI',
        overlays: [],
      },
    ]);
  });

  it('gives a code with no places the region its location names, and no city', () => {
    const built = buildAreaCodes(sources({ codes: [code({ code: '719' })] }));
    expect(built).toEqual([
      {
        countryCode: '1',
        areaCode: '719',
        type: 'geographic',
        country: 'US',
        region: 'CO',
        regionName: 'Colorado',
        overlays: [],
      },
    ]);
  });

  it('finds the middle of places on both sides of the 180th meridian', () => {
    const ak = { geoNamesCountry: 'US', admin1: 'AK' };
    const built = buildAreaCodes(
      sources({
        codes: [code({ code: '907', location: 'AK' })],
        exchanges: [
          exchange('907', 'AK', 'EAST'),
          exchange('907', 'AK', 'WEST'),
        ],
        places: [
          place('East', ak, [50, 179, 2]),
          place('West', ak, [50, -179, 1]),
        ],
      }),
    );
    expect(Math.abs(built[0]?.location?.longitude ?? 0)).toBe(180);
  });

  it('names what it does not know, so a change in a source stops the update', () => {
    expect(build303({ country: 'ATLANTIS' })).toThrow(
      '303: the country ATLANTIS is not known',
    );
    expect(build303({ location: 'ATLANTIS' })).toThrow(
      '303: the location ATLANTIS is not known',
    );
    expect(build303({}, [exchange('303', 'XX', 'DENVER')])).toThrow(
      '303: the region XX of the exchange DENVER is not known',
    );
  });
});

describe('placeKey', () => {
  it('matches the names of the sources to those of GeoNames', () => {
    expect(placeKey('DENVER ZONE 01')).toBe(placeKey('Denver'));
    expect(placeKey('ST PAUL DA 02')).toBe(placeKey('Saint Paul'));
    expect(placeKey('STE-AGATHE')).toBe(placeKey('Sainte-Agathe'));
    expect(placeKey('MONTREAL: CENTRE')).toBe(placeKey('Montréal'));
    expect(placeKey("COEUR D'ALENE")).toBe(placeKey('Coeur d\u2019Alene'));
  });
});
