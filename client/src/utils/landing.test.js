import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activeStepIndex, pickHeroRecipes, stickyProgress, timeLeft, timeLeftLabel } from './landing.js';

test('stickyProgress runs from 0 to 1 across the scroll travel', () => {
  assert.equal(stickyProgress(100, 3000, 1000), 0);
  assert.equal(stickyProgress(0, 3000, 1000), 0);
  assert.equal(stickyProgress(-1000, 3000, 1000), 0.5);
  assert.equal(stickyProgress(-2000, 3000, 1000), 1);
  assert.equal(stickyProgress(-5000, 3000, 1000), 1);
});

test('stickyProgress handles sections no taller than the viewport', () => {
  assert.equal(stickyProgress(10, 800, 1000), 0);
  assert.equal(stickyProgress(-10, 800, 1000), 1);
});

test('activeStepIndex maps progress onto steps', () => {
  assert.equal(activeStepIndex(0, 3), 0);
  assert.equal(activeStepIndex(0.34, 3), 1);
  assert.equal(activeStepIndex(0.99, 3), 2);
  assert.equal(activeStepIndex(1, 3), 2);
  assert.equal(activeStepIndex(Number.NaN, 3), 0);
  assert.equal(activeStepIndex(0.5, 0), 0);
});

test('timeLeft splits the remaining time and rejects past or invalid dates', () => {
  const now = Date.parse('2026-12-10T00:00:00Z');
  assert.deepEqual(timeLeft('2026-12-12T03:05:00Z', now), { days: 2, hours: 3, minutes: 5 });
  assert.equal(timeLeft('2026-12-09T00:00:00Z', now), null);
  assert.equal(timeLeft('not a date', now), null);
});

test('timeLeftLabel keeps short challenges readable', () => {
  assert.equal(timeLeftLabel({ days: 2, hours: 3, minutes: 5 }), '2 ngày 3 giờ còn lại');
  assert.equal(timeLeftLabel({ days: 0, hours: 3, minutes: 5 }), '3 giờ 5 phút còn lại');
  assert.equal(timeLeftLabel({ days: 0, hours: 0, minutes: 5 }), '5 phút còn lại');
  assert.equal(timeLeftLabel({ days: 0, hours: 0, minutes: 0 }), 'Dưới 1 phút còn lại');
  assert.equal(timeLeftLabel(null), '');
});

test('pickHeroRecipes keeps unique recipes with a cover image', () => {
  const withCover = (id) => ({ id, coverImage: { secureUrl: `https://img/${id}.jpg` } });
  const recipes = [withCover(1), { id: 2 }, withCover(1), withCover(3), withCover(4), withCover(5), withCover(6)];
  assert.deepEqual(pickHeroRecipes(recipes, 4).map((recipe) => recipe.id), [1, 3, 4, 5]);
  assert.deepEqual(pickHeroRecipes(null), []);
});
