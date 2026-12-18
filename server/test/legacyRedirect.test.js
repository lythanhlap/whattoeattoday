import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { isLegacyOrigin, redirectLegacyRequest } from '../src/config/legacyRedirect.js';

const target = 'https://whattoeattoday-app.onrender.com';

test('only the two legacy services run the redirect server', () => {
  for (const name of ['bepnha-production', 'bepnha-vn']) {
    assert.equal(isLegacyOrigin('https://' + name + '.onrender.com'), true);
  }
  assert.equal(isLegacyOrigin(target), false);
  assert.equal(isLegacyOrigin(undefined), false);
});

test('redirects preserve the path and query on a fixed origin', async () => {
  for (const path of ['/', '/trang-chu?lang=vi&q=ca%20kho', '//example.org/path']) {
    await request(redirectLegacyRequest).get(path).set('Host', 'example.org')
      .expect(308).expect('Location', target + path);
  }
  await request(redirectLegacyRequest).head('/').expect(308).expect('Location', target + '/');
});

test('legacy health checks stay local and writes are never replayed', async () => {
  await request(redirectLegacyRequest).get('/api/v1/health').expect(200);
  await request(redirectLegacyRequest).post('/api/v1/recipes').expect(405);
});
