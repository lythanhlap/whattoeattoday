// BUSINESS_REQUIREMENTS §11 "Thay đổi khẩu phần": numeric quantities scale with the
// servings factor, non-numeric values such as "vừa đủ" stay as they are.
import test from 'node:test';
import assert from 'node:assert/strict';
import { formatQuantity, scaleQuantity } from './quantity.js';

test('scaleQuantity multiplies whole and decimal quantities', () => {
  assert.equal(scaleQuantity('700', 2), '1400');
  assert.equal(scaleQuantity('1.5', 2), '3');
  assert.equal(scaleQuantity('0,5', 3), '1,5');
});

test('scaleQuantity handles fractions', () => {
  assert.equal(scaleQuantity('1/2', 2), '1');
  assert.equal(scaleQuantity('3 / 4', 2), '1,5');
});

test('scaleQuantity keeps non-numeric and empty quantities unchanged', () => {
  assert.equal(scaleQuantity('vừa đủ', 2), 'vừa đủ');
  assert.equal(scaleQuantity('tùy khẩu vị', 3), 'tùy khẩu vị');
  assert.equal(scaleQuantity('1/0', 2), '1/0');
  assert.equal(scaleQuantity(null, 2), null);
  assert.equal(scaleQuantity(undefined, 2), undefined);
});

test('scaleQuantity returns the original value when servings are unchanged', () => {
  assert.equal(scaleQuantity('700', 1), '700');
});

test('formatQuantity rounds to two decimals with a comma separator', () => {
  assert.equal(formatQuantity(1 / 3), '0,33');
  assert.equal(formatQuantity(2), '2');
});
