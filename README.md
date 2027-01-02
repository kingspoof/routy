# Routy

A page to plan shop stops along a GPX route. No build step. To run it on your computer, start a web server in this folder, for example `python3 -m http.server`, and open http://localhost:8000. Opening `index.html` directly does not work, because browsers do not load JavaScript modules from files.

1. Open a GPX (tracks that follow each other are joined, of separate ones the longest is used), set flat speed and start time. Uphill watts, total weight, downhill maximum, stop intervals and shop preferences are under "Settings". Uphill speed comes from watts, gradient and weight; downhill speed rises with the gradient up to your maximum, reached at 4%. The two sliders above the graph say how much faster or slower you might be; stop times, the chance a shop is open and the suggestions all use them. The chance is a rough estimate.
2. "Find shops" looks up supermarkets, kiosks, bakeries, petrol stations and drinking water within 1 km. Long routes load in small parts, one at a time per server, with growing breaks when a server is busy. Every part is kept, and loading carries on after a reload. A place the route passes twice is listed at both km.
3. "Suggest stops" proposes a shop about every 3 hours and water about every 1.5 hours, from what is likely open. Shops you list as preferred win when they are open at about the right time, and big chains come before independent shops, which are marked. Every fountain shows a backup in case it is off: a likely open shop within 500 m, or the next fountain or open shop within 10 km, or as a last resort a cemetery (the tap is not confirmed unless it is on the map). Shops without opening hours stay in the list but are never suggested. If no open shop fits within 1 km of the route, it looks further away, up to 3 km (see "Settings"), as a last resort. The detour, there and back to the same spot, is shown and counts in your times. It only searches the stretches where a stop is due; "Load the rest" fills in the whole route. Add stops, note what to buy, print the list.

Under the elevation profile, two strips show the carbs and water you carry. Set what you start with and how much you eat and drink per hour; time at stops counts too. The page suggests how many carbs to buy at each shop: enough to reach the next shop you can rely on (likely open, not maybe just pumps) at the slower end of your range, up to the most you can carry. Shops and fountains fill your bottles. Suggested amounts are blue; type your own to replace one, clear it to go back. Where it still doesn't last, the stop list offers an extra stop if it knows one. Red marks where you run out, the dashed line is the slower end of your range, and the stop list says how much you are short.

Drinks machines within 1 km of the route show as pink rings on the map, for emergencies only. They are never suggested, listed or counted as a stop, because a machine can be empty or broken. OpenStreetMap knows only some of them. Plans searched before machines were added need "Find shops" once more.

The map turns dark where you ride after sunset, and shops closed on arrival are hidden. Unknown hours are faded.

Map, time graph, elevation profile, stops and shops share one screen, made for laptops and larger. The time graph shows clock time against distance: your ride as a band, shop opening hours as bars. Point at a km in the graph, the profile, the map or a list to see it in the others; click to move the map and the shop list there. Drag the bar under the charts to change their height.

Petrol stations listed as open 24/7 are often pumps only. "Settings" can ignore those without a listed shop, per country (on for Switzerland).

Every change is saved in the browser, in the version that is open. "+ New version" copies it, so you can compare, say, a cautious and a fast plan: the versions of a route sit next to its name, one click apart. "All plans" lists every route and version to open, duplicate, rename or delete. Opening a GPX again brings back the version you changed last. Clearing the browser's data deletes the plans, so "Save plan as file" is your backup; opening that file adds it as a version.

Map: OpenFreeMap. Shops and hours: OpenStreetMap through public Overpass servers, which are often busy. Regional public holidays are not checked.

## Code

`index.html` holds the page, `css/` the styles and `js/` the code. `js/main.js` starts everything.

| Folder | What is in it |
| --- | --- |
| `js/model/` | The calculations: route, riding time, opening hours, backups, carbs and water, choice of stops |
| `js/storage/` | Saving: settings, plans and their versions |
| `js/actions/` | What the main buttons do: find shops, suggest stops, add a stop |
| `js/ui/` | What you see: map, charts, lists, panels, printed list |

- `js/state.js` holds everything the page knows right now (route, stops, shops and so on). Shop brands, favourites and servers are in `js/config.js`.
- After a change, `update()` in `js/ui/update.js` recalculates and redraws everything.
- Imports have no circles. Code in `model`, `storage` and `actions` reaches the screen only through `js/hooks.js`.
- The calculations read what you set from `js/settings.js`, which the page connects to the input fields. That is why they can be tested without a browser.
- `npm install` once, then `npm test` runs the tests in `test/`, and `npm run format` formats the code. The page itself needs neither. GitHub runs the tests on every pull request.
- GitHub Pages lets browsers keep files for 10 minutes. After a change, reload with Shift held down, or old and new files can mix.
