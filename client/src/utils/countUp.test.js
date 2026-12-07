import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countUpValue, easeOutCubic } from './countUp.js';

test('easeOutCubic clamps and eases out', () => {
  assert.equal(easeOutCubic(-1), 0);
  assert.equal(easeOutCubic(0), 0);
  assert.equal(easeOutCubic(1), 1);
  assert.equal(easeOutCubic(2), 1);
  assert.ok(easeOutCubic(0.5) > 0.5, 'more than half done at the midpoint');
});

test('countUpValue climbs from zero to the target', () => {
  assert.equal(countUpValue(159, 0, 1000), 0);
  assert.equal(countUpValue(159, 1000, 1000), 159);
  assert.equal(countUpValue(159, 5000, 1000), 159);
  const mid = countUpValue(159, 500, 1000);
  assert.ok(Number.isInteger(mid) && mid > 0 && mid < 159);
});

test('countUpValue never goes backwards', () => {
  let previous = 0;
  for (let elapsed = 0; elapsed <= 1000; elapsed += 50) {
    const value = countUpValue(37, elapsed, 1000);
    assert.ok(value >= previous);
    previous = value;
  }
});

test('countUpValue passes placeholders and bad durations through', () => {
  assert.equal(countUpValue('—', 200, 1000), '—');
  assert.equal(countUpValue(Number.NaN, 200, 1000), Number.NaN);
  assert.equal(countUpValue(12, 200, 0), 12);
});
