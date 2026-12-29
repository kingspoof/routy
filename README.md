# Routy

A one-file page to plan shop stops along a GPX route. No build, no server: open `index.html` in a browser.

1. Open a GPX, set flat speed, uphill watts, total weight, downhill maximum and start time. Uphill speed comes from watts, gradient and weight; downhill speed rises with the gradient up to your maximum, reached at 4%. Each stop shows an earliest and a planned arrival; set "Earliest, % faster" to 0 for one time only.
2. "Find shops" looks up supermarkets, kiosks, bakeries, petrol stations and drinking water within 1 km.
3. "Suggest stops" proposes a shop about every 3 hours and water about every 1.5 hours, from what is likely open. Add stops, note what to buy, print the list.

The map turns dark where you ride after sunset, and shops closed on arrival are hidden. Unknown hours are faded.

Your plan is kept in the browser. "Save plan" writes it to a file you can open again.

Map: OpenFreeMap. Shops and hours: OpenStreetMap through public Overpass servers, which are often busy. Regional public holidays are not checked.
