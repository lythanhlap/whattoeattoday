import { prisma } from '../lib/prisma.js';
import { getRedisStatus } from '../middlewares/rateLimit.js';

export function getHealth(_request, response) {
  response.status(200).json({
    data: { status: 'ok' },
    meta: {},
    error: null,
  });
}

export async function getReadiness(_request, response) {
  let dbReady = false;
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbReady = true;
  } catch {
    dbReady = false;
  }

  const redisStatus = await getRedisStatus();
  const redisReady = !redisStatus.configured || Boolean(redisStatus.connected);

  if (!dbReady || !redisReady) {
    return response.status(503).json({
      data: null,
      meta: {
        checks: {
          database: dbReady ? 'ok' : 'unavailable',
          redis: !redisStatus.configured ? 'disabled' : (redisReady ? 'ok' : 'unavailable'),
        },
      },
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'Service is not ready',
      },
    });
  }

  return response.status(200).json({
    data: {
      status: 'ready',
      checks: {
        database: 'ok',
        redis: redisStatus.configured ? 'ok' : 'disabled',
      },
    },
    meta: {},
    error: null,
  });
}

export async function getRedisHealth(_request, response) { response.json({ data: await getRedisStatus(), meta: {}, error: null }); }
