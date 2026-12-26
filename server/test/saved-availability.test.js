import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';

const app = createApp();
const suffix = Date.now().toString().slice(-8);
const userIds = [];
const recipeIds = [];

async function createUser(label) {
  const response = await request(app).post('/api/v1/auth/register').send({
    email: `avail-${label}-${suffix}@example.com`,
    username: `avail_${label}_${suffix}`,
    password: 'correct horse battery staple',
    displayName: `Avail ${label}`,
  });
  assert.equal(response.status, 201);
  userIds.push(response.body.data.user.id);
  return { id: response.body.data.user.id, token: response.body.data.accessToken };
}

async function createRecipe(owner, label) {
  const recipe = await prisma.recipe.create({
    data: {
      authorId: owner.id,
      title: `Món lưu ${label} ${suffix}`,
      slug: `avail-${label}-${suffix}`,
      status: 'PUBLISHED',
      visibility: 'PUBLIC',
      publishedAt: new Date(),
    },
  });
  recipeIds.push(recipe.id);
  return recipe;
}

after(async () => {
  await prisma.bookmark.deleteMany({ where: { recipeId: { in: recipeIds } } });
  await prisma.recipe.deleteMany({ where: { id: { in: recipeIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  await prisma.$disconnect();
});

test('unavailable saved recipes remain removable without exposing their contents', async () => {
  const author = await createUser('author');
  const suspended = await createUser('suspended');
  const member = await createUser('member');
  const auth = (req) => req.set('Authorization', `Bearer ${member.token}`);

  const kept = await createRecipe(author, 'kept');
  await prisma.recipe.update({ where: { id: kept.id }, data: { reviewNote: 'Ghi chú dành cho tác giả' } });
  const hidden = await createRecipe(author, 'hidden');
  const deleted = await createRecipe(author, 'deleted');
  const privateRecipe = await createRecipe(author, 'private');
  const orphaned = await createRecipe(suspended, 'orphaned');

  const collection = await auth(request(app).post('/api/v1/collections')).send({ name: `Kho ${suffix}`, visibility: 'PUBLIC' });
  assert.equal(collection.status, 201);
  const collectionId = collection.body.data.collection.id;
  for (const recipe of [kept, hidden, deleted, privateRecipe, orphaned]) {
    const saved = await auth(request(app).post(`/api/v1/recipes/${recipe.id}/bookmark`)).send({ collectionId });
    assert.equal(saved.status, 201);
  }

  await prisma.recipe.update({ where: { id: hidden.id }, data: { hiddenAt: new Date() } });
  await prisma.recipe.update({ where: { id: deleted.id }, data: { deletedAt: new Date() } });
  await prisma.recipe.update({ where: { id: privateRecipe.id }, data: {
    visibility: 'PRIVATE', title: 'Tên món đã chỉnh sửa riêng tư', description: 'Mô tả riêng tư',
  } });
  await prisma.user.update({ where: { id: suspended.id }, data: { status: 'SUSPENDED' } });

  const bookmarks = await auth(request(app).get('/api/v1/me/bookmarks'));
  assert.equal(bookmarks.status, 200);
  const flags = Object.fromEntries(bookmarks.body.data.map((item) => [item.recipeId, item.recipe.available]));
  assert.deepEqual(
    [flags[kept.id], flags[hidden.id], flags[deleted.id], flags[privateRecipe.id], flags[orphaned.id]],
    [true, false, false, false, false],
  );
  const unavailableRecipes = [hidden, deleted, privateRecipe, orphaned];
  for (const recipe of unavailableRecipes) {
    assert.deepEqual(bookmarks.body.data.find((bookmark) => bookmark.recipeId === recipe.id).recipe, { id: recipe.id, available: false });
  }

  // The owner still sees every saved recipe, each one flagged.
  const ownerView = await auth(request(app).get(`/api/v1/collections/${collectionId}`));
  assert.equal(ownerView.status, 200);
  const ownerFlags = Object.fromEntries(ownerView.body.data.collection.bookmarks.map((item) => [item.recipeId, item.recipe.available]));
  assert.deepEqual(ownerFlags, { [kept.id]: true, [hidden.id]: false, [deleted.id]: false, [privateRecipe.id]: false, [orphaned.id]: false });
  const ownerBookmarks = ownerView.body.data.collection.bookmarks;
  assert.equal('deletedAt' in ownerBookmarks.find((bookmark) => bookmark.recipeId === kept.id).recipe.author, false);
  for (const recipe of unavailableRecipes) {
    assert.deepEqual(ownerBookmarks.find((bookmark) => bookmark.recipeId === recipe.id).recipe, { id: recipe.id, available: false });
  }
  assert.equal(ownerView.body.data.collection.bookmarks.some((item) => 'reviewNote' in item.recipe), false);

  // A guest only sees the public one.
  const guestView = await request(app).get(`/api/v1/collections/${collectionId}`);
  assert.equal(guestView.status, 200);
  assert.deepEqual(guestView.body.data.collection.bookmarks.map((item) => item.recipeId), [kept.id]);
  assert.equal(guestView.body.data.collection.bookmarks[0].recipe.available, true);
  assert.equal(Object.hasOwn(guestView.body.data.collection.bookmarks[0].recipe, 'reviewNote'), false);

  await auth(request(app).delete(`/api/v1/recipes/${privateRecipe.id}/bookmark`)).expect(204);
});
