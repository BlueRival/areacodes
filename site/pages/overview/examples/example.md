## Example

We look up a Colorado number and get the main city of its area code. The person who has the number may live somewhere else.

```javascript Example of areacodes
import { lookup } from 'areacodes';

const place = await lookup('+1 (303) 555-0100');
console.log(place);
// {
//   areaCode: '303',
//   type: 'geographic',
//   country: 'US',
//   region: 'CO',
//   regionName: 'Colorado',
//   city: 'Denver',
//   location: { latitude: 39.899441, longitude: -104.748683 },
//   overlays: [ '720', '983' ]
// }
```
