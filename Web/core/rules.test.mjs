import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultFilters, selectOffers } from './offer-filters.ts';
import { groupBookings } from './schedule-groups.ts';

const offers = Object.freeze([
  { pitch: { formats: [6, 7] }, favorite: true, total: 105 },
  { pitch: { formats: [7] }, favorite: false, total: 80 },
  { pitch: { formats: [11] }, favorite: true, total: 105 },
]);

test('Favorites respect secondary pitch formats and the exact price ceiling', () => {
  const criteria = { ...defaultFilters(), size: 7, max: 105 };
  assert.deepEqual(selectOffers(offers, criteria, true), [offers[0]]);
  assert.deepEqual(selectOffers(offers, { ...criteria, max: 104 }, true), []);
});

test('Sorting by price preserves the original proximity order for the next search', () => {
  const byPrice = selectOffers(offers, { ...defaultFilters(), price: true }, false);
  assert.deepEqual(byPrice, [offers[1], offers[0], offers[2]]);
  assert.deepEqual(selectOffers(offers, defaultFilters(), false), offers);
});

test('Filter defaults are independent for different users', () => {
  const previous = defaultFilters();
  previous.max = 1;
  assert.equal(defaultFilters().max, null);
});

test('The schedule splits at the start minute in Tunis and retains canceled games in history', () => {
  const day = '2026-12-20';
  const now = { day, minutes: 1080 };
  const games = [
    { day: '2026-12-19', start: 1200 },
    { day, start: 1080 },
    { day, start: 1110 },
    { day, start: 1140, canceled: true },
    { day: '2026-12-21', start: 420 },
  ];
  const [future, history] = groupBookings(games, now);
  assert.deepEqual(future.entries, [games[2], games[4]]);
  assert.deepEqual(history.entries, [games[3], games[1], games[0]]);
});
