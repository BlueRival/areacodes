# What the README promises, and the test that checks it

Each promise of the README, and the test that checks it. A change that adds or changes a promise adds or changes its line here, with its test. Unit tests are in test/unit. The types a user sees are checked by test/consumer (`npm run typecheck:package`).

## Usage

| Promise                                               | Checked by                                                                                                 |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Every function returns a promise.                     | index.test.ts, every test awaits the function it calls; test/consumer/use.cts and use.mts type the results |
| require and import both load the package by its name. | test/consumer/use.cts (require) and test/consumer/use.mts (import), type checked against the built package |

## Functions

| Promise                                                                                                            | Checked by                                                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| all() returns every area code, sorted by code, one record each.                                                    | index.test.ts "returns the whole dataset, one record per area code"; search.test.ts "lists every record, in the order of the area codes"                                     |
| get() returns the record of a code, or undefined.                                                                  | index.test.ts "gets a record by its area code"                                                                                                                               |
| lookup() reads a number written with spaces, dashes, dots, parentheses, 1, or +1.                                  | phone.test.ts "reads %s as area code %s"; phone.test.ts "reads the area code of every valid number, however it is written"                                                   |
| lookup() rejects with InvalidInputError for letters, extensions, wrong lengths, other country codes, 0 or 1 first. | phone.test.ts "refuses %s (%s)"; index.test.ts "rejects a number it cannot read"                                                                                             |
| lookup() resolves to undefined for a valid number whose code is not in the dataset.                                | index.test.ts "gives no record for a valid number whose area code is not in service"                                                                                         |
| find() matches every field given; a field left out matches everything; city ignores case.                          | search.test.ts "finds %j"; index.test.ts "finds area codes by what they serve"                                                                                               |
| nearest() sorts by distance in kilometers on the earth, nearest first.                                             | search.test.ts "sorts the codes that have a location by distance, nearest first"; search.test.ts "measures the distance on the earth in kilometers"                          |
| nearest() takes the query fields and limit, and leaves out codes without a location.                               | search.test.ts "applies the query"; search.test.ts "returns at most limit codes"; search.test.ts "sorts the codes that have a location..."                                   |
| nearest() rejects with InvalidInputError for a point not on the earth or a limit below 1.                          | search.test.ts "refuses the point %j with the options %j"; search.test.ts "accepts the poles and the antimeridian"; index.test.ts "rejects a point that is not on the earth" |

## Records

| Promise                                    | Checked by                                                                                                                                                                                                                                                   |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Records are frozen and cannot be changed.  | search.test.ts "freezes every record, its location and its overlays"; index.test.ts "hands out records that cannot be changed"                                                                                                                               |
| Every record has the fields of the README. | The compiler: src/data.ts is typed as Row[], so a row with a missing or wrong field does not build; rows.test.ts "gives every field of a code that has them all" and render.test.mts "gives back the same record through toAreaCode, whatever fields it has" |

## Data

The update is tested in test/update, with mocks for every source: the tests never reach the network.

| Promise                                                                                                                                | Checked by                                                                                                                                                                                                                  |
| -------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Codes not in service are left out.                                                                                                     | build.test.mts "lists the other codes of an overlay that are in service, in order, and leaves out the rest"                                                                                                                 |
| The places of a code are the rate centers or exchange areas that GeoNames knows by name.                                               | build.test.mts "names the most populous place of a code its city, at the middle of its places"; "matches the names of the sources to those of GeoNames"; "places an exchange named after an area at the places of the area" |
| City is the most populous place a code serves; location is the middle of its places.                                                   | build.test.mts "names the most populous place of a code its city, at the middle of its places"; "finds the middle of places on both sides of the 180th meridian"                                                            |
| Codes of other countries of the plan take their city and location from all the places of the country, with no region.                  | build.test.mts "places a code of a Caribbean country at all the places of that country, with no region"                                                                                                                     |
| src/data.ts names its sources and the GeoNames license.                                                                                | render.test.mts "writes the records as the data module, with the sources and their licenses"                                                                                                                                |
| A source that does not answer, or a value the update does not know, stops the update.                                                  | run.test.mts "stops at a source that does not answer with its file"; build.test.mts "names what it does not know, so a change in a source stops the update"                                                                 |
| An update opens ready for review only when it removes no area code and changes at most 10% of the records; any other opens as a draft. | compare.test.mts "calls an update safe when it removes nothing and changes at most the share"; config.test.mts "reads the configuration in the repository"                                                                  |
| Every week a workflow runs the update and opens a pull request when the data changed.                                                  | Not tested here: .github/workflows/update.yml runs only on GitHub. Its first run there checks it.                                                                                                                           |

## Speed

| Promise                                                            | Checked by                                                                                                                                                                                                                                       |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| nearest() measures the distance to each code with a location once. | cost.test.ts "measures the distance to each record with a location once, and no more"                                                                                                                                                            |
| nearest() answers in tens of microseconds.                         | `npm run metrics` on the pull request fails when `nearest`, `find` or `lookup` is more than 25% slower than in the latest release, measured in turns on the same machine. Time is not asserted in unit tests, because it depends on the machine. |
