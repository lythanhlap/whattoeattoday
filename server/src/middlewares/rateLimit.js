import { createClient } from 'redis';
import { env } from '../config/env.js';

let redisClientPromise;
const memoryBuckets = new Map();
const maxMemoryBuckets = 50_000;
const memorySweepIntervalMs = 60_000;
let nextMemorySweep = 0;

const consumeRedisBucket = `
  local count = redis.call('INCR', KEYS[1])
  local ttl = redis.call('PTTL', KEYS[1])
  if ttl < 0 then
    redis.call('PEXPIRE', KEYS[1], ARGV[1])
    ttl = tonumber(ARGV[1])
  end
  return {count, ttl}
`;

async function getRedisClient() {
  if (!env.redisUrl) return null;
  if (!redisClientPromise) {
    const client = createClient({ url: env.redisUrl, socket: { connectTimeout: 500, reconnectStrategy: false } });
    client.on('error', () => {});
    redisClientPromise = client.connect().then(() => { client.unref?.(); return client; }).catch(() => null);
  }
  return redisClientPromise;
}

function limitedError(retryAfterMs) {
  return Object.assign(new Error('Too many requests'), {
    statusCode: 429,
    code: 'RATE_LIMITED',
    details: { retryAfterSeconds: Math.max(1, Math.ceil(retryAfterMs / 1000)) },
  });
}

function consumeMemoryBucket(bucketKey, windowMs, limit, now = Date.now()) {
  if (now >= nextMemorySweep) {
    for (const [key, bucket] of memoryBuckets) {
      if (now >= bucket.expiresAt) memoryBuckets.delete(key);
    }
    nextMemorySweep = now + memorySweepIntervalMs;
  }

  const bucket = memoryBuckets.get(bucketKey);
  if (bucket && now < bucket.expiresAt) {
    if (bucket.count >= limit) return limitedError(bucket.expiresAt - now);
    bucket.count += 1;
  } else {
    if (!bucket && memoryBuckets.size >= maxMemoryBuckets) return limitedError(nextMemorySweep - now);
    memoryBuckets.set(bucketKey, { expiresAt: now + windowMs, count: 1 });
  }
  return undefined;
}

export function rateLimit({ scope, windowMs = 60_000, max = 30, key = (request) => request.ip }) {
  if (!scope) throw new Error('Rate limiting requires a stable scope');
  return async (request, _response, next) => {
    // Test files register dozens of users in one process; keep production limits intact.
    const limit = env.nodeEnv === 'test' ? Math.max(max, 10_000) : max;
    // Scoping by pid keeps parallel test processes from sharing Redis counters.
    const processScope = env.nodeEnv === 'test' ? `${process.pid}:` : '';
    const bucketKey = `rate:v2:${processScope}${scope}:${key(request)}`;
    try {
      const redis = await getRedisClient();
      if (redis) {
        const [count, ttl] = await redis.eval(consumeRedisBucket, { keys: [bucketKey], arguments: [String(windowMs)] });
        return next(count > limit ? limitedError(ttl) : undefined);
      }
    } catch { /* Fall through to local limiter when Redis is unavailable. */ }
    return next(consumeMemoryBucket(bucketKey, windowMs, limit));
  };
}

function parseRedisInfo(info) {
  return Object.fromEntries(String(info).split('\r\n').filter((line) => line && !line.startsWith('#')).map((line) => {
    const index = line.indexOf(':');
    return index > 0 ? [line.slice(0, index), line.slice(index + 1)] : null;
  }).filter(Boolean));
}

async function getEvictionPolicy(redis) {
  try {
    const result = await redis.configGet('maxmemory-policy');
    if (Array.isArray(result)) return result[1] || null;
    return result?.['maxmemory-policy'] || null;
  } catch {
    return null;
  }
}

export async function getRedisStatus() {
  const redis = await getRedisClient();
  if (!redis) return { configured: Boolean(env.redisUrl), connected: false, mode: 'memory-fallback' };
  try {
    const [pong, memoryInfo, serverInfo, evictionPolicy] = await Promise.all([
      redis.ping(),
      redis.info('memory'),
      redis.info('server'),
      getEvictionPolicy(redis),
    ]);
    const memory = parseRedisInfo(memoryInfo);
    const server = parseRedisInfo(serverInfo);
    return {
      configured: true,
      connected: pong === 'PONG',
      mode: 'redis',
      evictionPolicy,
      maxmemoryPolicy: evictionPolicy,
      usedMemory: memory.used_memory_human || null,
      maxMemory: memory.maxmemory_human || null,
      connectedClients: memory.connected_clients ? Number(memory.connected_clients) : null,
      uptimeSeconds: server.uptime_in_seconds ? Number(server.uptime_in_seconds) : null,
      redisVersion: server.redis_version || null,
    };
  } catch {
    return { configured: true, connected: false, mode: 'memory-fallback' };
  }
}
