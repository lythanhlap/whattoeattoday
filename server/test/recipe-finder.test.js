import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';

const app = createApp();
const suffix = Date.now().toString().slice(-8);
// Ingredient words no other fixture uses, so results only contain this file's recipes.
const ZQ = `zqcai${suffix}`;
const ZX = `zxmam${suffix}`;
const userIds = [];
const recipeIds = [];
let author;
let bannedAuthor;
let category;
let emptyCategory;

async function createUser(label) {
  const response = await request(app).post('/api/v1/auth/register').send({
    email: `finder-${label}-${suffix}@example.com`,
    username: `finder_${label}_${suffix}`,
    password: 'correct horse battery staple',
    displayName: `Finder ${label}`,
  });
  assert.equal(response.status, 201);
  userIds.push(response.body.data.user.id);
  return { id: response.body.data.user.id };
}

async function createRecipe(owner, title, ingredients, overrides = {}) {
  const recipe = await prisma.recipe.create({
    data: {
      authorId: owner.id,
      title,
      slug: `finder-${recipeIds.length}-${suffix}`,
      status: 'PUBLISHED',
      visibility: 'PUBLIC',
      publishedAt: new Date(),
      categoryId: category.id,
      totalTimeMinutes: 20,
      ingredients: {
        create: ingredients.map((ingredient, index) => (
          typeof ingredient === 'string'
            ? { displayName: ingredient, sortOrder: index }
            : { ...ingredient, sortOrder: index }
        )),
      },
      ...overrides,
    },
  });
  recipeIds.push(recipe.id);
  return recipe;
}

function pantry(query) {
  return request(app).get('/api/v1/recipes/pantry').query(query);
}

function pantryMeals(query) {
  return request(app).get('/api/v1/recipes/pantry/meals').query(query);
}

before(async () => {
  author = await createUser('author');
  bannedAuthor = await createUser('banned');
  category = await prisma.category.create({ data: { name: `Finder ${suffix}`, slug: `finder-${suffix}` } });
  emptyCategory = await prisma.category.create({ data: { name: `Finder trống ${suffix}`, slug: `finder-empty-${suffix}` } });
});

after(async () => {
  await prisma.recipe.deleteMany({ where: { id: { in: recipeIds } } });
  await prisma.category.deleteMany({ where: { id: { in: [category?.id, emptyCategory?.id].filter(Boolean) } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  await prisma.$disconnect();
});

test('pantry search ranks recipes by missing ingredients and lists what matched', async () => {
  const complete = await createRecipe(author, `Canh đủ ${suffix}`, [`Rau ${ZQ} xanh`, `Cá ${ZX}`, 'Muối', 'Nước mắm']);
  const missingOne = await createRecipe(author, `Canh thiếu một ${suffix}`, [`Rau ${ZQ}`, 'Thịt bằm']);
  const missingTwo = await createRecipe(author, `Canh thiếu hai ${suffix}`, [`Rau ${ZQ}`, 'Thịt bằm', 'Nấm rơm', { displayName: 'Rau mùi', isOptional: true }]);
  await createRecipe(author, `Không liên quan ${suffix}`, ['Bột mì']);

  const response = await pantry({ items: `${ZQ},${ZX}` });

  assert.equal(response.status, 200);
  assert.deepEqual(response.body.data.map((recipe) => recipe.id), [complete.id, missingOne.id, missingTwo.id]);
  assert.equal(response.body.meta.total, 3);
  assert.deepEqual(response.body.meta.items, [ZQ, ZX]);

  const [first, second, third] = response.body.data;
  assert.deepEqual(first.pantryMatch, { matchedCount: 2, missingCount: 0, matched: [`Rau ${ZQ} xanh`, `Cá ${ZX}`], missing: [] });
  assert.deepEqual(second.pantryMatch.missing, ['Thịt bằm']);
  assert.deepEqual(third.pantryMatch.missing, ['Thịt bằm', 'Nấm rơm'], 'optional ingredients are never missing');
  assert.equal(first.author.status, undefined, 'author status is not exposed');
});

test('pantry meals rank up to three distinct mains and return public cooking options by role', async () => {
  const ingredient = `ca chua ${suffix}`;
  const steps = { create: [{ stepNumber: 1, instruction: 'Prepare the recipe.' }] };
  const best = await createRecipe(author, 'Best main', [ingredient, 'Muối'], { slug: 'thit-kho-trung', steps });
  const second = await createRecipe(author, 'Second main', [ingredient, 'Dưa leo'], { slug: 'ca-kho-to', steps });
  await createRecipe(author, 'Third main', [ingredient, 'Nấm hương', 'Gừng'], { slug: 'ga-kho-gung', steps });
  await createRecipe(author, 'Fourth main', [ingredient, 'Nấm rơm', 'Tôm', 'Đậu bắp'], { slug: 'tom-rim', steps });
  const vegetable = await createRecipe(author, 'Vegetable', ['Dưa leo'], { slug: 'rau-muong-xao-toi', steps });
  const soup = await createRecipe(author, 'Soup', [ingredient, 'dưa leo'], { slug: 'canh-chua-chay', steps });
  await createRecipe(author, 'Private main', [ingredient], { slug: 'ca-hap-xi-dau', steps, visibility: 'PRIVATE' });
  await createRecipe(author, 'Hidden soup', [ingredient], { slug: 'canh-chua-ca-loc', steps, hiddenAt: new Date() });
  await createRecipe(author, 'Unlisted vegetable', [ingredient], { slug: 'nom-hoa-chuoi', steps, visibility: 'UNLISTED' });
  await createRecipe(author, 'No steps', [ingredient], { slug: 'dau-hu-kho-nam' });

  const response = await pantryMeals({ items: ingredient });
  assert.equal(response.status, 200);
  assert.equal(response.headers['cache-control'], 'no-store');
  const { meals, options } = response.body.data;
  assert.equal(meals.length, 3);
  assert.equal(new Set(meals.map((meal) => meal.main)).size, 3);
  assert.deepEqual(meals[0], { main: best.id, vegetable: vegetable.id, soup: soup.id });
  assert.equal(meals[1].main, second.id);
  assert.equal(options.main.length, 4);
  assert.deepEqual(options.vegetable.map(({ id }) => id), [vegetable.id]);
  assert.deepEqual(options.soup.map(({ id }) => id), [soup.id]);
  assert.deepEqual(options.vegetable[0].pantryMatch.missing, ['Dưa leo']);
  assert.equal(options.main[0].author, undefined);

  const capped = await pantryMeals({ items: ingredient, maxMissing: 1 });
  assert.deepEqual(capped.body.data.meals.map((meal) => meal.main), [best.id, second.id]);
  const noStaples = await pantryMeals({ items: ingredient, maxMissing: 1, staples: 'false' });
  assert.deepEqual(noStaples.body.data.meals.map((meal) => meal.main), [second.id]);
  const ready = await pantryMeals({ items: `${ingredient},Dưa leo`, maxMissing: 0 });
  assert.ok(ready.body.data.meals.some((meal) => meal.main === best.id));

  const noFullMeal = await pantryMeals({ items: `${ingredient},Muối`, staples: 'false', maxMissing: 0 });
  assert.deepEqual(noFullMeal.body.data.meals, []);
  const noMatch = await pantryMeals({ items: `khongco${suffix}` });
  assert.deepEqual(noMatch.body.data, { meals: [], options: {} });

  for (const query of [{}, { items: ingredient, staples: 'no' }, { items: ingredient, maxMissing: 51 }]) {
    const invalid = await pantryMeals(query);
    assert.equal(invalid.status, 422);
    assert.equal(invalid.body.error.code, 'VALIDATION_ERROR');
  }
  await prisma.recipe.update({ where: { id: soup.id }, data: { hiddenAt: new Date() } });
  const pair = await pantryMeals({ items: `${ingredient},Dưa leo`, maxMissing: 0 });
  assert.deepEqual(pair.body.data.meals[0], { main: second.id, vegetable: vegetable.id });
});

test('pantry search treats staples as on hand unless turned off, and supports maxMissing', async () => {
  const withStaples = await createRecipe(author, `Rau luộc ${suffix}`, [`Rau ${ZX} non`, 'Muối', 'Đường']);

  const assumed = await pantry({ items: ZX, maxMissing: 0 });
  assert.equal(assumed.status, 200);
  assert.ok(assumed.body.data.some((recipe) => recipe.id === withStaples.id));
  assert.ok(assumed.body.data.every((recipe) => recipe.pantryMatch.missingCount === 0));

  const strict = await pantry({ items: ZX, staples: 'false', maxMissing: 0 });
  assert.equal(strict.status, 200);
  assert.ok(!strict.body.data.some((recipe) => recipe.id === withStaples.id));

  const counted = await pantry({ items: ZX, staples: 'false' });
  const recipe = counted.body.data.find((item) => item.id === withStaples.id);
  assert.deepEqual(recipe.pantryMatch.missing, ['Muối', 'Đường']);
});

test('pantry search ignores accents and case, and treats pattern characters literally', async () => {
  const accented = await createRecipe(author, `Trứng chiên ${suffix}`, [`Trứng ${ZQ}ă`]);

  const plain = await pantry({ items: `TRUNG ${ZQ.toUpperCase()}A` });
  assert.equal(plain.status, 200);
  assert.deepEqual(plain.body.data.map((item) => item.id), [accented.id]);

  const wildcard = await pantry({ items: '%%' });
  assert.equal(wildcard.status, 200);
  assert.equal(wildcard.body.meta.total, 0);
});

test('pantry search matches whole words across punctuation and keeps pattern characters literal', async () => {
  const chili = await createRecipe(author, `Ớt tươi ${suffix}`, ['Tỏi,(ớt xanh)']);
  const flour = await createRecipe(author, `Bột ${suffix}`, ['Bột idli pha sẵn']);
  const literal = await createRecipe(author, `Ký tự ${suffix}`, [`${ZQ}(_%%.*) gia vị`]);

  const response = await pantry({ items: 'OT', limit: 24 });
  assert.equal(response.status, 200);
  assert.deepEqual(response.body.data.find((item) => item.id === chili.id)?.pantryMatch.matched, ['Tỏi,(ớt xanh)']);
  assert.equal(response.body.data.some((item) => item.id === flour.id), false);

  const exact = await pantry({ items: `${ZQ}(_%%.*)` });
  assert.equal(exact.status, 200);
  assert.deepEqual(exact.body.data.map((item) => item.id), [literal.id]);

  const phrase = await pantry({ items: 'Ớt xanh' });
  assert.equal(phrase.status, 200);
  assert.deepEqual(phrase.body.data.find((item) => item.id === chili.id)?.pantryMatch.matched, ['Tỏi,(ớt xanh)']);
});

test('generic chili leaves bell pepper missing even when other ingredients match', async () => {
  const tomato = `Cà chua ${ZQ}`;
  const bellPepper = 'Ớt chuông xanh';
  const soup = await createRecipe(author, `Súp lạnh ${suffix}`, [tomato, bellPepper]);
  const mixed = await createRecipe(author, `Ớt trộn ${suffix}`, [tomato, 'Ớt chuông xanh, ớt đỏ']);

  const chili = await pantry({ items: `${ZQ},OT` });
  assert.equal(chili.status, 200);
  assert.deepEqual(chili.body.data.find(({ id }) => id === soup.id)?.pantryMatch, {
    matchedCount: 1, missingCount: 1, matched: [tomato], missing: [bellPepper],
  });
  assert.deepEqual(chili.body.data.find(({ id }) => id === mixed.id)?.pantryMatch.missing, []);

  const ready = await pantry({ items: `${ZQ},ớt`, maxMissing: 0 });
  assert.equal(ready.status, 200);
  assert.equal(ready.body.data.some(({ id }) => id === soup.id), false);

  const bell = await pantry({ items: `${ZQ},ot chuong`, maxMissing: 0 });
  assert.equal(bell.status, 200);
  assert.deepEqual(bell.body.data.find(({ id }) => id === soup.id)?.pantryMatch.matched, [tomato, bellPepper]);
});

test('pantry search never returns non-public recipes', async () => {
  const marker = `zhidden${suffix}`;
  const visible = await createRecipe(author, `Hiện ${suffix}`, [marker]);
  await createRecipe(author, `Riêng tư ${suffix}`, [marker], { visibility: 'PRIVATE' });
  await createRecipe(author, `Không công khai ${suffix}`, [marker], { visibility: 'UNLISTED' });
  await createRecipe(author, `Nháp ${suffix}`, [marker], { status: 'DRAFT', publishedAt: null });
  await createRecipe(author, `Bị ẩn ${suffix}`, [marker], { hiddenAt: new Date() });
  await createRecipe(author, `Đã xóa ${suffix}`, [marker], { deletedAt: new Date() });
  await createRecipe(bannedAuthor, `Tác giả bị khóa ${suffix}`, [marker]);
  await prisma.user.update({ where: { id: bannedAuthor.id }, data: { status: 'SUSPENDED' } });

  const response = await pantry({ items: marker });
  assert.equal(response.status, 200);
  assert.deepEqual(response.body.data.map((item) => item.id), [visible.id]);
});

test('pantry search validates its input', async () => {
  const missing = await pantry({});
  assert.equal(missing.status, 422);
  assert.equal(missing.body.error.code, 'VALIDATION_ERROR');
  assert.ok(missing.body.error.details.items);

  const tooMany = await pantry({ items: Array.from({ length: 16 }, (_, index) => `mon${index}`).join(',') });
  assert.equal(tooMany.status, 422);

  const tooShort = await pantry({ items: 'a' });
  assert.equal(tooShort.status, 422);

  const badLimit = await pantry({ items: 'trứng', limit: 99 });
  assert.equal(badLimit.status, 422);

  const badStaples = await pantry({ items: 'trứng', staples: 'yes' });
  assert.equal(badStaples.status, 422);

  const duplicates = await pantry({ items: 'Trứng, trứng ,TRỨNG' });
  assert.equal(duplicates.status, 200);
  assert.deepEqual(duplicates.body.meta.items, ['Trứng']);
});

test('random pick respects filters and exclusions and only returns public recipes', async () => {
  const quick = await createRecipe(author, `Nhanh ${suffix}`, ['Trứng'], { totalTimeMinutes: 10 });
  await createRecipe(author, `Lâu ${suffix}`, ['Trứng'], { totalTimeMinutes: 90 });
  await createRecipe(author, `Nhanh riêng tư ${suffix}`, ['Trứng'], { totalTimeMinutes: 5, visibility: 'PRIVATE' });

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const response = await request(app).get('/api/v1/recipes/random').query({ categoryId: category.id, maxTime: 15 });
    assert.equal(response.status, 200);
    assert.equal(response.body.data.recipe.id, quick.id);
    assert.equal(response.body.meta.candidates, 1);
    assert.equal(response.headers['cache-control'], 'no-store');
  }

  const excluded = await request(app).get('/api/v1/recipes/random').query({ categoryId: category.id, maxTime: 15, exclude: quick.id });
  assert.equal(excluded.status, 200);
  assert.equal(excluded.body.data.recipe, null);
  assert.equal(excluded.body.meta.candidates, 0);

  const empty = await request(app).get('/api/v1/recipes/random').query({ categoryId: emptyCategory.id });
  assert.equal(empty.status, 200);
  assert.equal(empty.body.data.recipe, null);
});

test('random pick validates its input', async () => {
  for (const query of [{ maxTime: 0 }, { maxTime: 'abc' }, { categoryId: 'not-a-uuid' }, { diet: 'keto' }, { exclude: 'abc' }]) {
    const response = await request(app).get('/api/v1/recipes/random').query(query);
    assert.equal(response.status, 422, JSON.stringify(query));
    assert.equal(response.body.error.code, 'VALIDATION_ERROR');
  }
});
