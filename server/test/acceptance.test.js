// End-to-end API checks for the MVP acceptance criteria in BUSINESS_REQUIREMENTS.md §24
// that are not covered by a single focused test elsewhere: ownership of edits and deletes,
// and that draft, private, deleted and hidden recipes never leak into search, listings or feeds.
import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';

const app = createApp();
const suffix = Date.now().toString().slice(-8);
const users = [];
const marker = `zzaccept${suffix}`;

async function createUser(label) {
  const response = await request(app).post('/api/v1/auth/register').send({
    email: `accept-${label}-${suffix}@example.com`,
    username: `accept_${label}_${suffix}`,
    password: 'correct horse battery staple',
    displayName: `Accept ${label}`,
  });
  assert.equal(response.status, 201);
  users.push(response.body.data.user.id);
  return { id: response.body.data.user.id, token: response.body.data.accessToken };
}

async function createRecipe(author, label, data) {
  return prisma.recipe.create({
    data: {
      authorId: author.id,
      title: `Món ${marker} ${label}`,
      slug: `${marker}-${label}`,
      status: 'PUBLISHED',
      visibility: 'PUBLIC',
      publishedAt: new Date(),
      ingredients: { create: [{ displayName: `Nguyên liệu ${marker}`, sortOrder: 0 }] },
      steps: { create: [{ instruction: 'Nấu chín.', stepNumber: 1 }] },
      ...data,
    },
  });
}

after(async () => {
  await prisma.report.deleteMany({ where: { OR: [{ reporterId: { in: users } }, { resolvedBy: { in: users } }] } });
  await prisma.comment.deleteMany({ where: { authorId: { in: users } } });
  await prisma.bookmark.deleteMany({ where: { userId: { in: users } } });
  await prisma.collection.deleteMany({ where: { ownerId: { in: users } } });
  await prisma.auditLog.deleteMany({ where: { actorId: { in: users } } });
  await prisma.recipe.deleteMany({ where: { authorId: { in: users } } });
  await prisma.user.deleteMany({ where: { id: { in: users } } });
  await prisma.$disconnect();
});

test('§24 users only edit and delete their own content', async () => {
  const author = await createUser('owner');
  const other = await createUser('other');
  const recipe = await createRecipe(author, 'owned');

  const foreignEdit = await request(app).patch(`/api/v1/recipes/${recipe.id}`).set('Authorization', `Bearer ${other.token}`).send({ title: 'Bị sửa trái phép' });
  assert.equal(foreignEdit.status, 403);
  const foreignDelete = await request(app).delete(`/api/v1/recipes/${recipe.id}`).set('Authorization', `Bearer ${other.token}`);
  assert.equal(foreignDelete.status, 403);
  const unchanged = await prisma.recipe.findUnique({ where: { id: recipe.id } });
  assert.equal(unchanged.title, recipe.title);
  assert.equal(unchanged.deletedAt, null);

  const comment = await request(app).post(`/api/v1/recipes/${recipe.id}/comments`).set('Authorization', `Bearer ${author.token}`).send({ content: 'Bình luận của tác giả' });
  assert.equal(comment.status, 201);
  const foreignCommentDelete = await request(app).delete(`/api/v1/comments/${comment.body.data.comment.id}`).set('Authorization', `Bearer ${other.token}`);
  assert.equal(foreignCommentDelete.status, 403);

  const collection = await request(app).post('/api/v1/collections').set('Authorization', `Bearer ${author.token}`).send({ name: `Bộ ${suffix}` });
  assert.equal(collection.status, 201);
  const foreignCollectionEdit = await request(app).patch(`/api/v1/collections/${collection.body.data.collection.id}`).set('Authorization', `Bearer ${other.token}`).send({ name: 'Đổi tên' });
  assert.ok([403, 404].includes(foreignCollectionEdit.status), `unexpected status ${foreignCollectionEdit.status}`);
  const foreignCollectionDelete = await request(app).delete(`/api/v1/collections/${collection.body.data.collection.id}`).set('Authorization', `Bearer ${other.token}`);
  assert.ok([403, 404].includes(foreignCollectionDelete.status), `unexpected status ${foreignCollectionDelete.status}`);

  const ownEdit = await request(app).patch(`/api/v1/recipes/${recipe.id}`).set('Authorization', `Bearer ${author.token}`).send({ title: `Món ${marker} owned đã sửa` });
  assert.equal(ownEdit.status, 200);
  const ownDelete = await request(app).delete(`/api/v1/recipes/${recipe.id}`).set('Authorization', `Bearer ${author.token}`);
  assert.ok([200, 204].includes(ownDelete.status));
  const softDeleted = await prisma.recipe.findUnique({ where: { id: recipe.id } });
  assert.ok(softDeleted.deletedAt, 'own delete is a soft delete');
});

test('§24 draft, private, deleted and hidden recipes stay out of search, listings and feeds', async () => {
  const author = await createUser('visauthor');
  const follower = await createUser('visfollower');
  const visible = await createRecipe(author, 'public');
  const privateRecipe = await createRecipe(author, 'private', { visibility: 'PRIVATE' });
  const deleted = await createRecipe(author, 'deleted', { deletedAt: new Date() });
  const hidden = await createRecipe(author, 'hidden', { hiddenAt: new Date(), hiddenReason: 'Vi phạm' });
  const draftResponse = await request(app).post('/api/v1/recipes').set('Authorization', `Bearer ${author.token}`).send({
    title: `Món ${marker} draft`,
    ingredients: [{ displayName: `Nguyên liệu ${marker}` }],
    steps: [{ instruction: 'Nấu chín.' }],
  });
  assert.equal(draftResponse.status, 201);
  const draft = draftResponse.body.data.recipe;
  assert.equal(draft.status, 'DRAFT');
  const leaked = [privateRecipe.id, deleted.id, hidden.id, draft.id];

  const follow = await request(app).post(`/api/v1/users/${author.id}/follow`).set('Authorization', `Bearer ${follower.token}`);
  assert.equal(follow.status, 204);

  const searches = [
    await request(app).get(`/api/v1/recipes?q=${marker}&limit=50`),
    await request(app).get(`/api/v1/recipes?ingredient=${encodeURIComponent(`Nguyên liệu ${marker}`)}&limit=50`),
    await request(app).get('/api/v1/recipes?sort=newest&limit=50'),
    await request(app).get(`/api/v1/recipes?q=${marker}&limit=50`).set('Authorization', `Bearer ${follower.token}`),
  ];
  for (const response of searches) {
    assert.equal(response.status, 200);
    const ids = response.body.data.map((item) => item.id);
    for (const id of leaked) assert.equal(ids.includes(id), false, `recipe ${id} leaked into ${response.req.path}`);
  }
  assert.equal(searches[0].body.data.some((item) => item.id === visible.id), true, 'public recipe is searchable');
  assert.equal(searches[1].body.data.some((item) => item.id === visible.id), true, 'public recipe matches its ingredient');

  const feedIds = [];
  for (let page = 1; page <= 5; page += 1) {
    const feed = await request(app).get(`/api/v1/me/feed?page=${page}&limit=50`).set('Authorization', `Bearer ${follower.token}`);
    assert.equal(feed.status, 200);
    assert.ok(feed.body.meta.page === page && feed.body.meta.limit === 50);
    feedIds.push(...feed.body.data.filter((event) => event.recipe).map((event) => event.recipe.id));
    if (page >= feed.body.meta.totalPages) break;
  }
  assert.equal(feedIds.includes(visible.id), true, 'followed author recipe appears in feed');
  for (const id of leaked) assert.equal(feedIds.includes(id), false, `recipe ${id} leaked into the feed`);

  for (const slug of [privateRecipe.slug, deleted.slug, hidden.slug, draft.slug]) {
    const guest = await request(app).get(`/api/v1/recipes/${slug}`);
    assert.equal(guest.status, 404, `${slug} is not public`);
    const otherUser = await request(app).get(`/api/v1/recipes/${slug}`).set('Authorization', `Bearer ${follower.token}`);
    assert.equal(otherUser.status, 404, `${slug} is not visible to another member`);
  }
  const ownDraft = await request(app).get(`/api/v1/recipes/${draft.slug}`).set('Authorization', `Bearer ${author.token}`);
  assert.equal(ownDraft.status, 200, 'author can still open their draft');
});

test('§24 passwords are stored hashed, never in plain text', async () => {
  const user = await createUser('hash');
  const stored = await prisma.user.findUnique({ where: { id: user.id }, select: { passwordHash: true } });
  assert.notEqual(stored.passwordHash, 'correct horse battery staple');
  assert.match(stored.passwordHash, /^\$2[aby]\$/);
});

test('recipe form payloads with empty step durations are accepted on create and edit', async () => {
  const author = await createUser('duration');
  // The web form sends null for an empty duration (and for other blank numeric fields).
  const created = await request(app).post('/api/v1/recipes').set('Authorization', `Bearer ${author.token}`).send({
    title: `Món ${marker} duration`,
    prepTimeMinutes: null,
    servings: null,
    ingredients: [{ displayName: 'Rau ngót', quantity: '', unit: '' }],
    steps: [{ instruction: 'Rửa rau.', durationMinutes: null }, { instruction: 'Nấu chín.', durationMinutes: 5 }],
  });
  assert.equal(created.status, 201, JSON.stringify(created.body.error));
  assert.equal(created.body.data.recipe.steps[0].durationMinutes, null);
  assert.equal(created.body.data.recipe.steps[1].durationMinutes, 5);

  const edited = await request(app).patch(`/api/v1/recipes/${created.body.data.recipe.id}`).set('Authorization', `Bearer ${author.token}`).send({
    steps: [{ instruction: 'Rửa rau thật sạch.', durationMinutes: null }],
  });
  assert.equal(edited.status, 200, JSON.stringify(edited.body.error));

  const negative = await request(app).post('/api/v1/recipes').set('Authorization', `Bearer ${author.token}`).send({
    title: `Món ${marker} negative`,
    ingredients: [{ displayName: 'Rau' }],
    steps: [{ instruction: 'Nấu.', durationMinutes: -1 }],
  });
  assert.equal(negative.status, 422);
  assert.ok(negative.body.error.details['steps.0.durationMinutes']);
});
