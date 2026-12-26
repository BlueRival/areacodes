## Example

We look up a phone number and get London, the main city for its area code. The person who has the number may live somewhere else. Some countries share a range of phone numbers, so `lookup` returns a list. We take the first match.

```javascript Example of areacodes
import { lookup } from 'areacodes';

const [place] = await lookup('020 7946 0018', { country: 'GB' });
console.log(place);
// {
//   countryCode: '44',
//   areaCode: '20',
//   type: 'geographic',
//   country: 'GB',
//   region: 'ENG',
//   regionName: 'England',
//   city: 'London',
//   location: { latitude: 51.50853, longitude: -0.12574 },
//   overlays: []
// }
```
