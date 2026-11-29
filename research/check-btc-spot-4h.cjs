// OKX BTC-USDT spot. TV screenshot dated 2026-11-29 21:11 NZDT.
// Closed targets are digitized from the displayed, ±50-clipped waveform.
// The last OHLC uses the captured price and the high/low established by 08:11 UTC.
const assert = require('node:assert/strict');
const reference = require('../dist/chart-reference.json');
const filters = require('../dist/filters.js');
const { swingSeries } = require('../dist/trend.js');
const profile = filters.btcSpotFourHour;
const bars = reference.btcSpot4hReplay;
const targets = reference['4H-wave'];
const indices = new Map(bars.map(([time], i) => [time, i]));
const studies = filters(bars, profile);
const tags = swingSeries(bars, studies, profile).tags;

function error(series, samples=targets) {
  let total = 0;
  for (const [time, , target] of samples) {
    const index = indices.get(time);
    assert.equal(bars[index][6], 1);
    const plotted = Math.max(-50, Math.min(50, series[index].wave));
    total += Math.abs(plotted - target);
  }
  return total / samples.length;
}

const baseline = error(filters(bars));
const calibrated = error(studies);
assert(calibrated < baseline && calibrated < 5);
assert.equal(bars.at(-1)[6], 0);
assert.equal(Math.round(studies.at(-1).wave), -27);

// The two screenshots are updates of the same candle, not consecutive bars.
const later = reference.btcSpot4hLateBar;
assert.equal(later[0], bars.at(-1)[0]);
assert.equal(later[6], 0);
const lateStudies = filters([...bars.slice(0,-1), later], profile);
assert.equal(Math.round(lateStudies.at(-1).wave), -35);
assert.deepEqual(lateStudies.slice(0,-1), studies.slice(0,-1));
const laterError = error(lateStudies, reference['4H-late-wave']);
assert(laterError < 4.64 && calibrated < 4.64);
console.log('Later screenshot: ' + lateStudies.at(-1).wave.toFixed(2) + ', closed MAE ' + laterError.toFixed(2));

const first = targets[0][0];
const marked = tags.flatMap((tag, i) => tag && bars[i][0] >= first ? [[bars[i][0], tag]] : []);
const bottomTimes = ['2026-11-13T04:00:00Z', '2026-11-21T04:00:00Z'].map(s => Date.parse(s));
assert.deepEqual(marked, bottomTimes.map(t => [t, '潜在底部']));
for (const time of bottomTimes) {
  const prefix = bars.slice(0, indices.get(time) + 1);
  assert.equal(swingSeries(prefix, filters(prefix, profile), profile).tags.at(-1), '潜在底部');
  const unclosed = [...prefix.slice(0, -1), [...prefix.at(-1).slice(0,6), 0]];
  assert.equal(swingSeries(unclosed, filters(unclosed, profile), profile).tags.at(-1), '');
}

// No visible TV potential top in this capture. Verify symmetry with mirrored OHLC.
const mirror = price => 200000 - price;
const reflected = bars.map(([time, o, h, l, c, v, done]) =>
  [time, mirror(o), mirror(l), mirror(h), mirror(c), v, done]);
const mirroredTags = swingSeries(reflected, filters(reflected, profile), profile).tags;
for (const time of bottomTimes) assert.equal(mirroredTags[indices.get(time)], '潜在顶部');

console.log(targets.length + ' closed bars: MAE ' + baseline.toFixed(2) + ' -> ' + calibrated.toFixed(2));
console.log('Forming bar: ' + studies.at(-1).wave.toFixed(2) + '. Both reference bottoms matched.');

// All bars in the annotated window are accounted for. A null target means
// that no colored block was present. Heights refer to the clipped display.
const lastCapture = reference.btcSpot4hCircledBar;
assert.equal(lastCapture[0], bars.at(-1)[0]);
const circledBars = [...bars.slice(0, -1), lastCapture];
const circledStudies = filters(circledBars, profile);
assert.equal(Math.round(circledStudies.at(-1).wave), -35);
assert.deepEqual(circledStudies.slice(0, -1), studies.slice(0, -1));
const runs = [];
let totalHeightError = 0, coloredCount = 0;
for (const [time, , target] of reference['4H-circled-wave']) {
  const i = indices.get(time);
  const raw = circledStudies[i].wave;
  const side = Math.abs(raw) >= 40 ? Math.sign(raw) : 0;
  assert.equal(side, Math.sign(target ?? 0), new Date(time).toISOString());
  if (!side) continue;
  assert(Math.abs(raw) < 60, 'Expected first-level red or green');
  const heightError = Math.abs(Math.max(-50, Math.min(50, raw)) - target);
  assert(heightError < 2.5, 'Block height ' + new Date(time).toISOString());
  totalHeightError += heightError;
  coloredCount++;
  const last = runs.at(-1);
  if (last && last.end === i - 1 && last.side === side) {
    last.end = i;
    last.count++;
  } else runs.push({ side, end: i, count: 1 });
}
assert.deepEqual(runs.map(r => r.side * r.count), [1, -5, 2, -4]);
console.log('Circled runs +1/-5/+2/-4; mean block height error ' + (totalHeightError / coloredCount).toFixed(2));
