import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_PANTRY_ITEMS, addPantryItems, pantryCoverage, parsePantryParam, removePantryItem, reviewPantryPhotoItems } from './pantry.js';

test('confirmed photo ingredients merge with the latest pantry and count only new names toward capacity', () => {
  const existing = Array.from({ length: MAX_PANTRY_ITEMS - 1 }, (_, index) => `Món ${index}`);
  const initial = reviewPantryPhotoItems(existing, [' MÓN 0 ', ' Cà   chua ', 'Tỏi']);
  assert.deepEqual(initial, { items: [...existing, 'Cà chua'], overflow: true, available: 1, added: 1, invalid: [false, false, false] });
  const edited = reviewPantryPhotoItems(existing, ['MÓN 0', 'Cà chua', 'cà chua']);
  assert.equal(edited.overflow, false);
  assert.equal(edited.added, 1);
  assert.deepEqual(edited.items, [...existing, 'Cà chua']);
});

test('photo edits flag blank, overlong and comma-separated entries before confirmation', () => {
  const review = reviewPantryPhotoItems(['Trứng'], [' ', 'a', 'a'.repeat(51), 'hành, tỏi', 'Cà rốt']);
  assert.deepEqual(review.invalid, [true, true, true, true, false]);
  assert.deepEqual(review.items, ['Trứng', 'Cà rốt']);
});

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
