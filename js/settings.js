/* What you set in the input fields, in the units the calculations need. On the page every value is read live
   from its field (see ui/connect-settings.js). Tests set the values directly. */
export const settings = {
  start: '', // date and time, '' means now
  flatSpeed: 26, // km/h
  downhillMax: 40, // km/h
  watts: 180, // uphill
  weight: 90, // kg, everything together
  faster: 0.1, // share of the riding time you might save
  slower: 0.1, // share of the riding time you might lose

  carbsAtStart: 400, // g
  carbsPerHour: 70, // g
  carbsMax: 500, // g, the most you can carry
  bottles: 2, // L
  waterPerHour: 0.6, // L

  country: 'de',
  favourites: '', // shops, best first, separated by commas
  ignore247: false,
  within: 300, // m from the route
  widest: 3000, // m from the route, when nothing closer turns up
  shopEvery: 3, // hours
  waterEvery: 1.5, // hours
};
