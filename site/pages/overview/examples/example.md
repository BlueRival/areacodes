## Example

This phone number is from London. The number has no `+` and country code, so we pass the country of the person who wrote it. You get a list, because a few countries share phone numbers. Here it has one item. The person may live somewhere else now.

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
