import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_PANTRY_ITEMS, addPantryItems, pantryCoverage, parsePantryParam, removePantryItem } from './pantry.js';

test('addPantryItems splits on commas, trims and skips duplicates case-insensitively', () => {
  const { items } = addPantryItems(['Trứng'], '  cà   chua , TRỨNG,, hành ');
  assert.deepEqual(items, ['Trứng', 'cà chua', 'hành']);
});

test('addPantryItems reports entries the API would reject', () => {
  const { items, rejected } = addPantryItems([], `a,${'x'.repeat(51)},tỏi`);
  assert.deepEqual(items, ['tỏi']);
  assert.deepEqual(rejected.tooShort, ['a']);
  assert.equal(rejected.tooLong.length, 1);
});

test('addPantryItems stops at the item limit', () => {
  const many = Array.from({ length: MAX_PANTRY_ITEMS + 3 }, (_, index) => `mon${index}`).join(',');
  const { items, rejected } = addPantryItems([], many);
  assert.equal(items.length, MAX_PANTRY_ITEMS);
  assert.equal(rejected.overLimit.length, 3);
});

test('parsePantryParam and removePantryItem round-trip URL values', () => {
  const items = parsePantryParam('trứng,cà chua');
  assert.deepEqual(items, ['trứng', 'cà chua']);
  assert.deepEqual(removePantryItem(items, 'TRỨNG'), ['cà chua']);
  assert.deepEqual(parsePantryParam(null), []);
});

test('pantryCoverage is the share of needed ingredients on hand', () => {
  assert.equal(pantryCoverage({ matchedCount: 3, missingCount: 1 }), 75);
  assert.equal(pantryCoverage({ matchedCount: 2, missingCount: 0 }), 100);
  assert.equal(pantryCoverage({ matchedCount: 0, missingCount: 0 }), 0);
  assert.equal(pantryCoverage(undefined), 0);
});
