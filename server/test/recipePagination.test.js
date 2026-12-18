import assert from 'node:assert/strict';
import test from 'node:test';
import { prisma } from '../src/lib/prisma.js';
import { listRecipes } from '../src/services/recipeService.js';

test('recipe pages break ties on a unique key even when a batch shares one timestamp', async (t) => {
  function stub(target, key, replacement) {
    const original = target[key];
    target[key] = replacement;
    t.after(() => { target[key] = original; });
  }
  const requests = [];
  stub(prisma.recipe, 'findMany', (query) => {
    requests.push(query);
    return [];
  });
  stub(prisma.recipe, 'count', () => 0);
  stub(prisma, '$transaction', (queries) => Promise.all(queries));
  const searches = [];
  stub(prisma, '$queryRaw', (query) => {
    if (query.sql.includes('ORDER BY')) searches.push(query.sql);
    return [];
  });

  for (const sort of ['newest', 'popular', 'rating', 'cooksnaps']) {
    await listRecipes({ sort, page: 2 });
    await listRecipes({ sort, page: 2, q: 'pho' });
    assert.equal(requests.at(-1).skip, 20);
    assert.deepEqual(requests.at(-1).orderBy.slice(-2), [{ createdAt: 'desc' }, { id: 'desc' }]);
    assert.match(searches.at(-1), /r\.id DESC\s+LIMIT/);
  }
  assert.equal(searches.length, 4);
});
