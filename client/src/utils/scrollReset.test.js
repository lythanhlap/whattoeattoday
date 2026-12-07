import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shouldResetScroll } from './scrollReset.js';

test('opening another page starts at the top', () => {
  assert.equal(shouldResetScroll({ previousPathname: '/', pathname: '/cong-thuc/pho-bo', hash: '', navigationType: 'PUSH' }), true);
  assert.equal(shouldResetScroll({ previousPathname: '/cong-thuc', pathname: '/cong-thuc/pho-bo', hash: '', navigationType: 'REPLACE' }), true);
});

test('query changes, hash links, back/forward and the first render keep the position', () => {
  assert.equal(shouldResetScroll({ previousPathname: '/cong-thuc', pathname: '/cong-thuc', hash: '', navigationType: 'PUSH' }), false);
  assert.equal(shouldResetScroll({ previousPathname: '/tu-lanh', pathname: '/', hash: '#hom-nay-nau-gi', navigationType: 'PUSH' }), false);
  assert.equal(shouldResetScroll({ previousPathname: '/cong-thuc/pho-bo', pathname: '/', hash: '', navigationType: 'POP' }), false);
  assert.equal(shouldResetScroll({ previousPathname: undefined, pathname: '/', hash: '', navigationType: 'POP' }), false);
});
