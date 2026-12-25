import { describe, expect, it } from 'vitest';
import { numberPlans } from '../../update/plans.mts';

const territory = (
  attributes: string,
  lengths = 'national="10"',
  pattern = '[1-9]\\d+',
): string => `<territory ${attributes}>
  <generalDesc>
    <nationalNumberPattern>
      ${pattern}
    </nationalNumberPattern>
  </generalDesc>
  <fixedLine><possibleLengths ${lengths} localOnly="7"/></fixedLine>
  <mobile><possibleLengths national="-1"/></mobile>
</territory>`;

const file = (...territories: readonly string[]): string =>
  `<phoneNumberMetadata><territories>${territories.join('\n')}</territories></phoneNumberMetadata>`;

describe('numberPlans', () => {
  it('reads how the numbers of a country are written and dialed', () => {
    const xml = file(
      territory(
        `id="AR" countryCode="54" internationalPrefix="00" nationalPrefix="0"
         nationalPrefixForParsing="0?(?:(11)15)?" nationalPrefixTransformRule="9$1"`,
        'national="[6-8],10,11"',
      ),
      '<!-- <territory id="XX" countryCode="0"></territory> -->',
    );
    expect(numberPlans(xml)).toEqual([
      {
        country: 'AR',
        countryCode: '54',
        internationalPrefix: '00',
        nationalPrefix: '0?(?:(11)15)?',
        nationalPrefixTransform: '9$1',
        pattern: '[1-9]\\d+',
        lengths: [6, 7, 8, 10, 11],
      },
    ]);
  });

  it('puts the main country of a code first, and gives a code of no country none', () => {
    const plans = numberPlans(
      file(
        territory('id="001" countryCode="800"'),
        territory('id="JE" countryCode="44"'),
        territory('id="GG" countryCode="44"'),
        territory('id="GB" countryCode="44" mainCountryForCode="true"'),
        territory('id="FR" countryCode="33" nationalPrefix="0"'),
      ),
    );
    expect(plans.map(plan => [plan.countryCode, plan.country])).toEqual([
      ['33', 'FR'],
      ['44', 'GB'],
      ['44', 'GG'],
      ['44', 'JE'],
      ['800', undefined],
    ]);
    expect(plans[0]?.nationalPrefix).toBe('0');
  });

  it('names what it does not know, so a change in the source stops the update', () => {
    expect(() =>
      numberPlans(file(territory('id="FR" countryCode="33"', '', '[1-'))),
    ).toThrow(
      /^the number plan of id="FR" countryCode="33":\n[^]*not a regular expression: \[1-/u,
    );
    expect(() => numberPlans(file())).toThrow(
      'the number plans: the file has no territory',
    );
  });
});
