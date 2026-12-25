## Example

We look up a number in London and get the city of its area code. The person who has the number may live somewhere else. `lookup` gives a list, because some area codes belong to more than one country.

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
