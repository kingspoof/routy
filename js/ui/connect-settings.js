/* Connects the settings to their input fields, with limits and defaults for empty or odd input. */
import { $ } from '../dom.js';
import { settings } from '../settings.js';

const number = (id) => +$(id).value || 0;
const positive = (id) => Math.max(0, number(id));

const FIELDS = {
  start: () => $('start').value,
  flatSpeed: () => Math.max(1, number('speed') || 26),
  downhillMax: () => Math.max(settings.flatSpeed, number('down') || settings.flatSpeed),
  watts: () => Math.max(50, number('watt') || 180),
  weight: () => Math.max(40, number('kg') || 90),
  faster: () => number('fast') / 100,
  slower: () => number('slow') / 100,

  carbsAtStart: () => positive('carb0'),
  carbsPerHour: () => positive('carbG'),
  carbsMax: () => positive('carbMax'),
  bottles: () => positive('bottle'),
  waterPerHour: () => positive('drink'),

  country: () => $('cc').value,
  favourites: () => $('pref').value,
  ignore247: () => $('no247').checked,
  within: () => Math.min(1000, number('off') || 300),
  widest: () => Math.max(300, Math.min(5000, number('wide') * 1000)),
  shopEvery: () => Math.max(1, number('shopH') || 3),
  waterEvery: () => Math.max(0.5, number('waterH') || 1.5),
};

export function connectSettings() {
  for (const [name, get] of Object.entries(FIELDS)) Object.defineProperty(settings, name, { get });
}
