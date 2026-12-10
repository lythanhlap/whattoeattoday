import assert from 'node:assert/strict';
import { test } from 'node:test';
import { distributionShare, formatStars, starFill } from './rating.js';

test('formatStars shows one decimal', () => {
  assert.equal(formatStars(4.666), '4.7');
  assert.equal(formatStars(5), '5.0');
  assert.equal(formatStars(undefined), '0.0');
});

test('starFill fills whole, partial and empty stars', () => {
  assert.equal(starFill(3.5, 3), 1);
  assert.equal(starFill(3.5, 4), 0.5);
  assert.equal(starFill(3.5, 5), 0);
  assert.equal(starFill(0, 1), 0);
});

test('distributionShare is a rounded percentage and safe with no ratings', () => {
  assert.equal(distributionShare({ 5: 2, 4: 1 }, 5, 3), 67);
  assert.equal(distributionShare({ 5: 2 }, 1, 3), 0);
  assert.equal(distributionShare({}, 5, 0), 0);
});
