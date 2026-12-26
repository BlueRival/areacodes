## Overview {#points}

### Works offline

The package includes the area codes, so your app can look up a phone number without sending it anywhere.

### Reads numbers as people write them

You can leave spaces, dots, dashes, brackets and a leading `0` in a phone number. Unless it starts with `+` and the country code, use `country` to say where you're dialing from. If the text isn't a phone number, you get an error that says so.

### Covers every country

The package covers 17576 area codes in 182 countries and territories. In the other 63 countries, phone numbers have no area code, so you get the country.

### Finds the area codes near a place

Give `nearest` a latitude and longitude. You get the closest area codes first, with the distance to each one in kilometers. 1 in 4 area codes has no known location, so it is never in the list.

### Weekly checks for changes

Every week we rebuild the data from North American numbering reports and Google's libphonenumber. We release changes once the checks pass. Before release, we review any update that removes an area code or changes more than 10% of the records.

![Each dot marks one of the 454 area codes with a known location in the North American Numbering Plan (+1), from Alaska to Trinidad and Tobago. Some area codes share a location, so their dots overlap.](map.svg 'wide')

The faint lines mark coasts and national, state and provincial borders. The maps on the left show Alaska, Hawaii, Guam and the Northern Mariana Islands, and American Samoa, each at its own scale.
