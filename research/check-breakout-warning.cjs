const assert = require('node:assert/strict');
const filters = require('../dist/filters.js');
const seed = require('../dist/snapshot.json').BTC_4H;
const hour = 3600000;
// OKX BTC-USDT 4H tail for the 30 November reference. Volume is unused.
const tail = [[1795881600000,59495.8,59708.7,59229.1,59342.7,null,1],
  [1795896000000,59342.7,59459.9,59164.2,59374.2,null,1],
  [1795910400000,59374.2,59434.3,59133.7,59295.2,null,1],
  [1795924800000,59295.2,59649.9,59259.9,59382.6,null,1],
  [1795939200000,59382.6,59382.6,58240.2,59084.6,null,1],
  [1795953600000,59091.7,60192.2,58700.1,59982.7,null,1],
  [1795968000000,59983.9,60999.2,59822.7,60462.2,null,1],
  [1795982400000,60463.6,60550.0,58772.8,60009.0,null,1],
  [1795996800000,60009.0,60652.9,59642.5,60435.8,null,1],
  [1796011200000,60435.7,60635.7,60211.7,60275.9,null,0]];
const bars = [...seed.filter(b => b[0] < tail[0][0]).map(b => [...b.slice(0, 6), 1]), ...tail];
const warnings = input => filters(input, filters.btcSpotFourHour).map(row => row.warning);
const flags = warnings(bars);
const start = Date.parse('2026-09-12T00:00Z');
const runs = [];
for (let i = 0; i < bars.length; i++) {
  if (bars[i][0] < start || !flags[i]) continue;
  if (!flags[i - 1]) runs.push([bars[i][0], bars[i][0]]);
  else runs.at(-1)[1] = bars[i][0];
}
// Edges estimated from the four grey spans on the user's zoomed-out chart.
const expected = [
  ['2026-09-26T04:00Z', '2026-09-28T00:00Z'],
  ['2026-09-29T16:00Z', '2026-10-01T20:00Z'],
  ['2026-10-11T20:00Z', '2026-10-12T16:00Z'],
  ['2026-11-29T12:00Z', '2026-11-30T04:00Z'],
];
assert.equal(runs.length, expected.length);
runs.forEach((run, idx) => run.forEach((time, side) => {
  assert(Math.abs(time - Date.parse(expected[idx][side])) <= 8 * hour);
}));
assert.equal(bars.at(-1)[6], 0);
assert.equal(flags.at(-1), true);
const open = bars.at(-1);
const intrabarBreak = [open[0], open[1], open[2] * 1.2, open[3], open[2] * 1.2, 0, 0];
const prefix = bars.slice(0, -1);
assert.deepEqual(warnings([...prefix, intrabarBreak]), flags);
const closed = [...intrabarBreak.slice(0, 6), 1];
const afterBreak = warnings([...prefix, closed]);
assert.equal(afterBreak.at(-1), false);
assert.deepEqual(afterBreak.slice(0, -1), flags.slice(0, -1));
console.log('Four warning windows matched within two candles. Intrabar carry and confirmed breakout passed.');
