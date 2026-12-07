import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { evaluateBadges, longestWeeklyStreak, weekIndex } from '../src/utils/badges.js';

const app = createApp();
const suffix = Date.now().toString().slice(-8);
const userIds = [];
const recipeIds = [];
const challengeIds = [];
let chef;
let taster;
let otherTaster;

async function createUser(label) {
  const response = await request(app).post('/api/v1/auth/register').send({
    email: `rate-${label}-${suffix}@example.com`,
    username: `rate_${label}_${suffix}`,
    password: 'correct horse battery staple',
    displayName: `Rate ${label}`,
  });
  assert.equal(response.status, 201);
  const user = { id: response.body.data.user.id, username: `rate_${label}_${suffix}`, token: response.body.data.accessToken };
  userIds.push(user.id);
  return user;
}

async function createRecipe(owner, overrides = {}) {
  const recipe = await prisma.recipe.create({
    data: {
      authorId: owner.id,
      title: `Món chấm điểm ${recipeIds.length} ${suffix}`,
      slug: `rate-${recipeIds.length}-${suffix}`,
      status: 'PUBLISHED',
      visibility: 'PUBLIC',
      publishedAt: new Date(),
      ingredients: { create: [{ displayName: 'Trứng', sortOrder: 0 }] },
      ...overrides,
    },
  });
  recipeIds.push(recipe.id);
  return recipe;
}

function rate(user, recipeId, stars) {
  return request(app).put(`/api/v1/recipes/${recipeId}/rating`).set('Authorization', `Bearer ${user.token}`).send({ stars });
}

function badgesOf(user) {
  return request(app).get(`/api/v1/users/${user.username}/badges`);
}

function badge(response, code) {
  return response.body.data.badges.find((item) => item.code === code);
}

before(async () => {
  chef = await createUser('chef');
  taster = await createUser('taster');
  otherTaster = await createUser('other');
});

after(async () => {
  await prisma.challengeEntry.deleteMany({ where: { challengeId: { in: challengeIds } } });
  await prisma.challenge.deleteMany({ where: { id: { in: challengeIds } } });
  await prisma.cooksnap.deleteMany({ where: { recipeId: { in: recipeIds } } });
  await prisma.recipeRating.deleteMany({ where: { recipeId: { in: recipeIds } } });
  await prisma.recipe.deleteMany({ where: { id: { in: recipeIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  await prisma.$disconnect();
});

// ------------------------------------------------------------- ratings --

test('members rate a recipe, can change their mind, and aggregates stay in step', async () => {
  const recipe = await createRecipe(chef);

  const first = await rate(taster, recipe.id, 5);
  assert.equal(first.status, 200);
  assert.deepEqual(first.body.data.rating, { recipeId: recipe.id, average: 5, count: 1, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 1 }, myStars: 5 });

  await rate(otherTaster, recipe.id, 4);
  const changed = await rate(taster, recipe.id, 2);
  assert.equal(changed.status, 200);
  assert.equal(changed.body.data.rating.count, 2, 'changing a rating does not add a new one');
  assert.equal(changed.body.data.rating.average, 3);
  assert.equal(changed.body.data.rating.myStars, 2);

  const stored = await prisma.recipe.findUnique({ where: { id: recipe.id }, select: { ratingCount: true, ratingAverage: true } });
  assert.deepEqual(stored, { ratingCount: 2, ratingAverage: 3 });

  const anonymous = await request(app).get(`/api/v1/recipes/${recipe.id}/rating`);
  assert.equal(anonymous.status, 200);
  assert.equal(anonymous.body.data.rating.myStars, null);
  assert.equal(anonymous.body.data.rating.distribution[4], 1);

  const removed = await request(app).delete(`/api/v1/recipes/${recipe.id}/rating`).set('Authorization', `Bearer ${taster.token}`);
  assert.equal(removed.status, 200);
  assert.equal(removed.body.data.rating.count, 1);
  assert.equal(removed.body.data.rating.average, 4);
  assert.equal(removed.body.data.rating.myStars, null);

  const again = await request(app).delete(`/api/v1/recipes/${recipe.id}/rating`).set('Authorization', `Bearer ${taster.token}`);
  assert.equal(again.status, 404);
});

test('concurrent ratings keep the counters exact', async () => {
  const recipe = await createRecipe(chef);
  const voters = await Promise.all(['c1', 'c2', 'c3', 'c4'].map(createUser));
  const responses = await Promise.all(voters.map((voter, index) => rate(voter, recipe.id, index + 2)));
  responses.forEach((response) => assert.equal(response.status, 200));
  const stored = await prisma.recipe.findUnique({ where: { id: recipe.id }, select: { ratingCount: true, ratingAverage: true } });
  assert.deepEqual(stored, { ratingCount: 4, ratingAverage: 3.5 });
});

test('ratings require sign-in, valid stars, a public recipe and someone else as author', async () => {
  const recipe = await createRecipe(chef);

  const anonymous = await request(app).put(`/api/v1/recipes/${recipe.id}/rating`).send({ stars: 4 });
  assert.equal(anonymous.status, 401);

  for (const stars of [0, 6, 3.5, '4', null]) {
    const response = await rate(taster, recipe.id, stars);
    assert.equal(response.status, 422, `stars=${stars}`);
  }

  const own = await rate(chef, recipe.id, 5);
  assert.equal(own.status, 403);
  assert.equal(own.body.error.code, 'CANNOT_RATE_OWN_RECIPE');

  for (const overrides of [{ visibility: 'PRIVATE' }, { visibility: 'UNLISTED' }, { hiddenAt: new Date() }, { status: 'DRAFT', publishedAt: null }]) {
    const hidden = await createRecipe(chef, overrides);
    const response = await rate(taster, hidden.id, 4);
    assert.equal(response.status, 404, JSON.stringify(overrides));
    const summary = await request(app).get(`/api/v1/recipes/${hidden.id}/rating`);
    assert.equal(summary.status, 404);
  }

  const badId = await request(app).get('/api/v1/recipes/not-a-uuid/rating');
  assert.equal(badId.status, 422);
});

test('recipes can be listed best rated first', async () => {
  const response = await request(app).get('/api/v1/recipes').query({ sort: 'rating', limit: 50 });
  assert.equal(response.status, 200);
  const averages = response.body.data.map((recipe) => recipe.ratingAverage);
  assert.deepEqual(averages, [...averages].sort((a, b) => b - a));
  assert.ok(response.body.data.every((recipe) => typeof recipe.ratingCount === 'number'));
});

// -------------------------------------------------------------- badges --

test('badge rules compute progress and weekly streaks', () => {
  const monday = new Date('2026-12-07T01:00:00Z');
  const lateSunday = new Date('2026-12-13T16:00:00Z'); // Sunday 13th 23:00 in Vietnam
  const nextMonday = new Date('2026-12-13T17:30:00Z'); // Monday 14th 00:30 in Vietnam
  assert.equal(weekIndex(lateSunday), weekIndex(monday));
  assert.equal(weekIndex(nextMonday), weekIndex(monday) + 1);

  const weeks = [0, 7, 14, 28, 35].map((days) => new Date(monday.getTime() + days * 86_400_000));
  assert.equal(longestWeeklyStreak(weeks), 3);
  assert.equal(longestWeeklyStreak([monday, monday]), 1);
  assert.equal(longestWeeklyStreak([]), 0);

  const result = evaluateBadges({ publicRecipes: 12, cooksnaps: 3 });
  const byCode = Object.fromEntries(result.badges.map((item) => [item.code, item]));
  assert.equal(byCode['first-recipe'].earned, true);
  assert.deepEqual(byCode['recipe-author'].progress, { current: 10, target: 10 });
  assert.deepEqual(byCode['cooksnap-fan'].progress, { current: 3, target: 20 });
  assert.equal(byCode.critic.earned, false);
  assert.equal(result.earnedCount, 3);
  assert.equal(result.total, result.badges.length);
});

test('badges reflect public activity only', async () => {
  const fresh = await badgesOf(otherTaster);
  assert.equal(fresh.status, 200);
  assert.equal(badge(fresh, 'first-recipe').earned, false);

  await createRecipe(otherTaster, { visibility: 'PRIVATE' });
  const privateOnly = await badgesOf(otherTaster);
  assert.equal(badge(privateOnly, 'first-recipe').earned, false, 'private recipes do not count');

  const published = await createRecipe(otherTaster);
  const recipeFromChef = await createRecipe(chef);
  for (const weeksAgo of [0, 1, 2, 3]) {
    await prisma.cooksnap.create({
      data: {
        recipeId: recipeFromChef.id,
        authorId: otherTaster.id,
        imageUrl: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
        createdAt: new Date(Date.now() - weeksAgo * 7 * 86_400_000),
      },
    });
  }
  await prisma.cooksnap.create({
    data: { recipeId: recipeFromChef.id, authorId: otherTaster.id, imageUrl: 'https://res.cloudinary.com/demo/image/upload/x.jpg', deletedAt: new Date() },
  });

  const challenge = await prisma.challenge.create({
    data: { createdById: chef.id, title: `Thử thách ${suffix}`, startsAt: new Date(Date.now() - 86_400_000), endsAt: new Date(Date.now() + 86_400_000), status: 'ACTIVE' },
  });
  challengeIds.push(challenge.id);
  await prisma.challengeEntry.create({ data: { challengeId: challenge.id, recipeId: published.id, submittedById: otherTaster.id } });

  const active = await badgesOf(otherTaster);
  assert.equal(badge(active, 'first-recipe').earned, true);
  assert.deepEqual(badge(active, 'cooksnap-fan').progress, { current: 4, target: 20 }, 'deleted cooksnaps do not count');
  assert.equal(badge(active, 'weekly-streak').earned, true);
  assert.equal(badge(active, 'challenger').earned, true);
});

test('five-star badge needs enough good ratings', async () => {
  const star = await createRecipe(chef);
  const voters = await Promise.all(['v1', 'v2', 'v3'].map(createUser));
  await rate(voters[0], star.id, 5);
  await rate(voters[1], star.id, 5);
  const notYet = await badgesOf(chef);
  assert.equal(badge(notYet, 'five-star-chef').earned, false);
  await rate(voters[2], star.id, 4);
  const earned = await badgesOf(chef);
  assert.equal(badge(earned, 'five-star-chef').earned, true);
});

test('badges are not served for missing or suspended members', async () => {
  const missing = await request(app).get('/api/v1/users/khong_ton_tai_badges/badges');
  assert.equal(missing.status, 404);

  const suspended = await createUser('suspended');
  await prisma.user.update({ where: { id: suspended.id }, data: { status: 'SUSPENDED' } });
  const response = await badgesOf(suspended);
  assert.equal(response.status, 404);
});
