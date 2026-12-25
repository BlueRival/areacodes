import { describe, expect, it } from 'vitest';
import { callingCodes, numberRanges } from '../../update/ranges.mts';

const HEADER =
  'Prefix ; Length ; Type ; Tariff ; Area Code Length ; Format ; Regions ; Geocode:en';

const ranges = (...rows: readonly string[]) =>
  numberRanges(`${[HEADER, ...rows].join('\n')}\n`, '49');

describe('callingCodes', () => {
  it('reads each country code, its countries and whether it has a trunk prefix', () => {
    const text = [
      'Calling Code ; Main Region ; Extra Regions ; National Prefix',
      '800 ; "001" ; ; ',
      '47 ; "NO" ; "SJ" ; ',
      '44 ; "GB" ; "GG,IM,JE" ; "0"',
      '',
    ].join('\n');
    expect(callingCodes(text)).toEqual([
      {
        countryCode: '44',
        countries: ['GB', 'GG', 'IM', 'JE'],
        hasTrunkPrefix: true,
      },
      { countryCode: '47', countries: ['NO', 'SJ'], hasTrunkPrefix: false },
      { countryCode: '800', countries: [], hasTrunkPrefix: false },
    ]);
  });
});

describe('numberRanges', () => {
  it('reads the digits, the longest length and the place of a range', () => {
    expect(
      ranges(
        '3[0-24]x ; 7-9,11 ; FIXED_LINE ; STANDARD_RATE ; ; "fmt1_2/3-6" ; "DE" ; "Berlin; the ""city"""',
      ),
    ).toEqual([
      {
        digits: ['3', '0124', '0123456789'],
        length: 11,
        geographic: true,
        fixed: true,
        firstGroup: 2,
        countries: ['DE'],
        place: 'Berlin; the "city"',
      },
    ]);
  });

  it('takes only ordinary fixed numbers, or those with an area code, as of a place', () => {
    const found = ranges(
      '1 ; 8 ; MOBILE ; STANDARD_RATE ; ; ; "DE" ; ',
      '2 ; 8 ; FIXED_LINE ; TOLL_FREE ; ; ; "DE" ; ',
      '3 ; 8 ; MOBILE ; STANDARD_RATE ; 2 ; ; "DE" ; ',
      '4 ; 8 ; FIXED_LINE_OR_MOBILE ; STANDARD_RATE ; ; ; "001" ; ',
    );
    expect(found.map(range => range.geographic)).toEqual([
      false,
      false,
      true,
      true,
    ]);
    expect(found[2]).toMatchObject({ areaCodeLength: 2 });
    expect(found[3]).toMatchObject({ countries: [] });
  });

  it('reads a file with no columns for the area code, the format and the place', () => {
    const text = 'Prefix;Length;Type;Tariff;Regions\n1;8;MOBILE;x;"SG"';
    expect(numberRanges(text, '65')).toEqual([
      {
        digits: ['1'],
        length: 8,
        geographic: false,
        fixed: false,
        countries: ['SG'],
      },
    ]);
  });

  it('names what it does not know, so a change in the source stops the update', () => {
    expect(() => ranges('3a ; 8 ; X ; X ; ; ; "DE" ; ')).toThrow(
      /^the ranges of \+49, row 2:\n[^]*Prefix/u,
    );
    expect(() => ranges('3 ; 8 ; X ; X ; ; ; "DE" ; "Berlin')).toThrow(
      'a quote is not closed in: 3 ; 8',
    );
    expect(() => ranges('3 ; 8')).toThrow('the ranges of +49, row 2:');
  });

  it('reads no digits from an empty prefix', () => {
    expect(ranges(' ; 8 ; X ; X ; ; ; "DE" ; ')[0]?.digits).toEqual([]);
  });
});
