import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  admin1Regions,
  namedPlaces,
  parseIsoCodes,
} from '../../update/world-sources.mts';

const line = (name: string, featureCode: string, latitude = '48.1'): string =>
  [
    '1',
    name,
    'Munich',
    'Monaco di Baviera,,Muenchen',
    latitude,
    '11.5',
    'P',
    featureCode,
    'DE',
    '',
    '02',
    '',
    '',
    '',
    '1260391',
  ].join('\t');

describe('namedPlaces', () => {
  it('reads each place with all its names, and leaves out the sections of cities', () => {
    const text = `${line('München', 'PPLA')}\n${line('Schwabing', 'PPLX')}\n`;
    expect(namedPlaces(text)).toEqual([
      {
        name: 'München',
        asciiName: 'Munich',
        alternateNames: ['Monaco di Baviera', 'Muenchen'],
        country: 'DE',
        admin1: '02',
        location: { latitude: 48.1, longitude: 11.5 },
        population: 1260391,
      },
    ]);
  });

  it('names the line with a value it does not know', () => {
    expect(() => namedPlaces(line('München', 'PPLA', '95'))).toThrow(
      /^the GeoNames places, line 1:\n[^]*latitude/u,
    );
  });
});

describe('admin1Regions', () => {
  it('reads each state, with its ISO 3166-2 code when it is known', () => {
    const text = 'DE.16\tBerlin\tBerlin\t2950157\nDE.99\tNowhere\tNowhere\t1\n';
    expect(admin1Regions(text, { 'DE.16': 'BE' })).toEqual([
      { country: 'DE', admin1: '16', name: 'Berlin', isoCode: 'BE' },
      { country: 'DE', admin1: '99', name: 'Nowhere' },
    ]);
  });

  it('names the line with a value it does not know', () => {
    expect(() => admin1Regions('Berlin\n', {})).toThrow(
      'the GeoNames states, line 1:',
    );
  });
});

describe('parseIsoCodes', () => {
  it('reads the codes in the repository', () => {
    const url = new URL('../../update/iso-3166-2.json', import.meta.url);
    const codes = parseIsoCodes(readFileSync(url, 'utf8'));
    expect(codes['DE.16']).toBe('BE');
    expect(Object.keys(codes).length).toBeGreaterThan(3000);
  });

  it('refuses a code that is not one', () => {
    expect(() => parseIsoCodes('{"DE.16":"DE-BE"}')).toThrow('DE.16');
  });
});
