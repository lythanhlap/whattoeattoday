import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import request from 'supertest';
import { errorHandler, notFoundHandler } from '../src/middlewares/errorHandler.js';

test('server failures log route metadata and return a generic error envelope', async (t) => {
  const consoleError = t.mock.method(console, 'error', () => {});
  const app = express();
  app.get('/example/:id', (_request, _response, next) => {
    next(Object.assign(new Error('fixture error'), { code: 'P2002', details: { input: 'fixture data' } }));
  });
  app.use(errorHandler);

  const response = await request(app).get('/example/fixture-id?q=fixture-query');
  assert.equal(response.status, 500);
  assert.deepEqual(response.body, {
    data: null, meta: {}, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Internal server error' },
  });
  assert.deepEqual(consoleError.mock.calls.map(({ arguments: args }) => args), [
    ['[server-error]', { method: 'GET', route: '/example/:id', statusCode: 500, code: 'P2002' }],
  ]);
});

test('the not-found response uses a fixed message for unknown URLs', async () => {
  const app = express();
  app.use(notFoundHandler, errorHandler);

  const response = await request(app).get('/missing?q=fixture-query');
  assert.equal(response.status, 404);
  assert.deepEqual(response.body.error, { code: 'ROUTE_NOT_FOUND', message: 'Route not found' });
});
