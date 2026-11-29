// TV BTCUSDT.P, OKX, 4h. Screenshot labels use candle opening time (UTC+13).
const assert = require('node:assert/strict');
const filter = require('../dist/filters.js');
const { swingSeries } = require('../dist/trend.js');
const bars = require('../dist/perp-seed.json')['BTC-P_4H'];
const profile = filter.btcPerpFourHour;
const tag = '潜在底部';
const expected = ['2026-11-13', '2026-11-21'].map(d => Date.parse(d + 'T04:00:00Z'));
const studies = filter(bars, profile);
const swings = swingSeries(bars, studies, profile);
const start = Date.parse('2026-11-05T00:00:00Z');
assert.deepEqual(swings.tags.flatMap((label, i) =>
  label === tag && bars[i][0] >= start ? [bars[i][0]] : []), expected);
assert.deepEqual(bars.find(r => r[0] === expected[1]).slice(1, 5), [56700, 58636.2, 55100, 57959.6]);

for (const time of expected) {
  const end = bars.findIndex(r => r[0] === time) + 1;
  const prefix = bars.slice(0, end);
  assert.equal(swingSeries(prefix, studies.slice(0, end), profile).tags[end - 1], tag);
  const forming = [...prefix.slice(0, -1), [...prefix.at(-1).slice(0, 6), 0]];
  assert.notEqual(swingSeries(forming, filter(forming, profile), profile).tags[end - 1], tag);
}
console.log('Both perpetual bottom labels match on the reference candles and require a closed bar.');
