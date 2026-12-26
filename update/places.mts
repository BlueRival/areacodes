// Fixed tables that join the sources: the states, territories and provinces of the plan, the
// place names the NANPA report uses for them, and the countries of the plan. The names of
// states and provinces are those of GeoNames (admin1CodesASCII.txt).

/** A state, territory or province, and where GeoNames files its places. */
export interface Region {
  /** 'CO', 'PR', 'ON'. */
  readonly code: string;
  /** The ISO 3166-1 alpha-2 code of the country of a record: US or CA. */
  readonly country: string;
  readonly name: string;
  /** The country code GeoNames gives the places of the region. */
  readonly geoNamesCountry: string;
  /** The admin1 code GeoNames gives the places of the region, when it is one of several. */
  readonly geoNamesAdmin1?: string;
}

const STATES: readonly (readonly [string, string])[] = [
  ['AK', 'Alaska'],
  ['AL', 'Alabama'],
  ['AR', 'Arkansas'],
  ['AZ', 'Arizona'],
  ['CA', 'California'],
  ['CO', 'Colorado'],
  ['CT', 'Connecticut'],
  ['DC', 'District of Columbia'],
  ['DE', 'Delaware'],
  ['FL', 'Florida'],
  ['GA', 'Georgia'],
  ['HI', 'Hawaii'],
  ['IA', 'Iowa'],
  ['ID', 'Idaho'],
  ['IL', 'Illinois'],
  ['IN', 'Indiana'],
  ['KS', 'Kansas'],
  ['KY', 'Kentucky'],
  ['LA', 'Louisiana'],
  ['MA', 'Massachusetts'],
  ['MD', 'Maryland'],
  ['ME', 'Maine'],
  ['MI', 'Michigan'],
  ['MN', 'Minnesota'],
  ['MO', 'Missouri'],
  ['MS', 'Mississippi'],
  ['MT', 'Montana'],
  ['NC', 'North Carolina'],
  ['ND', 'North Dakota'],
  ['NE', 'Nebraska'],
  ['NH', 'New Hampshire'],
  ['NJ', 'New Jersey'],
  ['NM', 'New Mexico'],
  ['NV', 'Nevada'],
  ['NY', 'New York'],
  ['OH', 'Ohio'],
  ['OK', 'Oklahoma'],
  ['OR', 'Oregon'],
  ['PA', 'Pennsylvania'],
  ['RI', 'Rhode Island'],
  ['SC', 'South Carolina'],
  ['SD', 'South Dakota'],
  ['TN', 'Tennessee'],
  ['TX', 'Texas'],
  ['UT', 'Utah'],
  ['VA', 'Virginia'],
  ['VT', 'Vermont'],
  ['WA', 'Washington'],
  ['WI', 'Wisconsin'],
  ['WV', 'West Virginia'],
  ['WY', 'Wyoming'],
];

// GeoNames files each territory as a country of its own, under the same code.
const TERRITORIES: readonly (readonly [string, string])[] = [
  ['AS', 'American Samoa'],
  ['GU', 'Guam'],
  ['MP', 'Northern Mariana Islands'],
  ['PR', 'Puerto Rico'],
  ['VI', 'U.S. Virgin Islands'],
];

// GeoNames gives the provinces of Canada numbers as their admin1 codes.
const PROVINCES: readonly (readonly [string, string, string])[] = [
  ['AB', 'Alberta', '01'],
  ['BC', 'British Columbia', '02'],
  ['MB', 'Manitoba', '03'],
  ['NB', 'New Brunswick', '04'],
  ['NL', 'Newfoundland and Labrador', '05'],
  ['NS', 'Nova Scotia', '07'],
  ['ON', 'Ontario', '08'],
  ['PE', 'Prince Edward Island', '09'],
  ['QC', 'Quebec', '10'],
  ['SK', 'Saskatchewan', '11'],
  ['YT', 'Yukon', '12'],
  ['NT', 'Northwest Territories', '13'],
  ['NU', 'Nunavut', '14'],
];

/** The regions of the plan, by their codes: 'CO', 'PR', 'ON'. */
export const REGIONS: ReadonlyMap<string, Region> = new Map([
  ...STATES.map(([code, name]): [string, Region] => [
    code,
    { code, country: 'US', name, geoNamesCountry: 'US', geoNamesAdmin1: code },
  ]),
  ...TERRITORIES.map(([code, name]): [string, Region] => [
    code,
    { code, country: 'US', name, geoNamesCountry: code },
  ]),
  ...PROVINCES.map(([code, name, admin1]): [string, Region] => [
    code,
    {
      code,
      country: 'CA',
      name,
      geoNamesCountry: 'CA',
      geoNamesAdmin1: admin1,
    },
  ]),
]);

/**
 * The regions of the LOCATION names of the NANPA report that are not region codes
 * themselves. One code may serve several provinces.
 */
export const LOCATION_REGIONS: ReadonlyMap<string, readonly string[]> = new Map(
  [
    ['CNMI', ['MP']],
    ['ALBERTA', ['AB']],
    ['BRITISH COLUMBIA', ['BC']],
    ['MANITOBA', ['MB']],
    ['NEW BRUNSWICK', ['NB']],
    ['NEWFOUNDLAND AND LABRADOR', ['NL']],
    ['NOVA SCOTIA - PRINCE EDWARD ISLAND', ['NS', 'PE']],
    ['NORTHWEST TERRITORIES -YUKON - NUNAVUT', ['NT', 'YT', 'NU']],
    ['ONTARIO', ['ON']],
    ['QUEBEC', ['QC']],
    ['SASKATCHEWAN', ['SK']],
  ],
);

/**
 * Rate centers and exchange areas named after an area rather than a place, by their region
 * and name, with the GeoNames places the area covers.
 */
export const AREA_NAMES: ReadonlyMap<string, readonly string[]> = new Map([
  ['MN|TWIN CITIES', ['Minneapolis', 'Saint Paul']],
  // Districts of San Juan, and the two halves of Bayamon.
  ['PR|SANTURCE', ['San Juan']],
  ['PR|SANTURCE ESTE', ['San Juan']],
  ['PR|RIO PIEDRAS', ['San Juan']],
  ['PR|BAYAMON NORTE', ['Bayamon']],
  ['PR|BAYAMON SUR', ['Bayamon']],
]);

/**
 * The ISO 3166-1 alpha-2 codes of the COUNTRY names of the NANPA report. GeoNames files the
 * places of each country under the same code.
 */
export const COUNTRIES: ReadonlyMap<string, string> = new Map([
  ['US', 'US'],
  ['CANADA', 'CA'],
  ['ANGUILLA', 'AI'],
  ['ANTIGUA/BARBUDA', 'AG'],
  ['BAHAMAS', 'BS'],
  ['BARBADOS', 'BB'],
  ['BERMUDA', 'BM'],
  ['BRITISH VIRGIN ISLANDS', 'VG'],
  ['CAYMAN ISLANDS', 'KY'],
  ['DOMINICA', 'DM'],
  ['DOMINICAN REPUBLIC', 'DO'],
  ['GRENADA', 'GD'],
  ['JAMAICA', 'JM'],
  ['MONTSERRAT', 'MS'],
  ['SINT MAARTEN', 'SX'],
  ['ST. KITTS & NEVIS', 'KN'],
  ['ST.LUCIA', 'LC'],
  ['ST. VINCENT & GRENADINES', 'VC'],
  ['TRINIDAD & TOBAGO', 'TT'],
  ['TURKS & CAICOS ISLANDS', 'TC'],
]);
