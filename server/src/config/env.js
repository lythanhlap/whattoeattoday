import 'dotenv/config';
import { assertTestDatabase } from './testDatabase.js';

const INSECURE_SECRETS = new Set([
  'development-access-secret',
  'development-refresh-secret',
  'replace-with-a-long-random-access-secret',
  'replace-with-a-long-random-refresh-secret',
]);

export function parseTrustProxy(value) {
  if (value === undefined || value === null || value === '' || value === 'false') return false;
  if (value === 'true') return true;
  const numeric = Number(value);
  return Number.isInteger(numeric) && numeric >= 0 ? numeric : value;
}

export function assertProductionEnv(rawEnv = process.env) {
  const missing = [];
  if (!rawEnv.DATABASE_URL?.trim()) missing.push('DATABASE_URL');
  if (!rawEnv.CORS_ORIGIN?.trim()) missing.push('CORS_ORIGIN');
  if (!rawEnv.JWT_ACCESS_SECRET?.trim()) missing.push('JWT_ACCESS_SECRET');
  if (!rawEnv.JWT_REFRESH_SECRET?.trim()) missing.push('JWT_REFRESH_SECRET');
  if (missing.length > 0) {
    throw new Error(`Missing required production environment variables: ${missing.join(', ')}`);
  }

  if (rawEnv.CORS_ORIGIN.trim() === '*') {
    throw new Error('CORS_ORIGIN cannot be wildcard (*) in production when credentials are enabled');
  }

  const accessSecret = rawEnv.JWT_ACCESS_SECRET.trim();
  const refreshSecret = rawEnv.JWT_REFRESH_SECRET.trim();
  if (
    INSECURE_SECRETS.has(accessSecret)
    || INSECURE_SECRETS.has(refreshSecret)
    || accessSecret.length < 32
    || refreshSecret.length < 32
  ) {
    throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be strong (>= 32 chars) non-default secrets in production');
  }

  if (accessSecret === refreshSecret) {
    throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be distinct in production');
  }
}

if (process.env.NODE_ENV === 'test') assertTestDatabase(process.env.DATABASE_URL);
if (process.env.NODE_ENV === 'production') assertProductionEnv(process.env);

function readLimit(raw, fallback, name) {
  if (raw === undefined) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0 || value > 1000000) throw new Error(`Invalid ${name} limit`);
  return value;
}

const cookingLimit = (raw, fallback) => readLimit(raw, fallback, 'cooking');

export const env = {
  cookingOpenAI: process.env.COOKING_OPENAI_ENABLED === 'true',
  cookingRealtime: process.env.COOKING_REALTIME_ENABLED === 'true',
  openAIDailyLimit: cookingLimit(process.env.COOKING_OPENAI_DAILY_LIMIT, 0),
  cookingSessionLimit: cookingLimit(process.env.COOKING_SESSION_LIMIT, 20),
  cookingDailyLimit: cookingLimit(process.env.COOKING_DAILY_LIMIT, 1000),
  cookingMetrics: process.env.COOKING_METRICS_ENABLED === 'true',
  cookingCommands: process.env.COOKING_COMMANDS_ENABLED !== 'false',
  cookingVoice: process.env.COOKING_VOICE_ENABLED === 'true',
  cookingAssistant: process.env.COOKING_ASSISTANT_ENABLED === 'true',
  openAIKey: process.env.OPENAI_API_KEY?.trim(),
  appEnv: process.env.APP_ENV,
  pantryImageUnlimited: process.env.PANTRY_IMAGE_UNLIMITED === 'true',
  pantryImageAnalysis: process.env.PANTRY_IMAGE_ANALYSIS_ENABLED === 'true',
  pantryImageDailyLimit: readLimit(process.env.PANTRY_IMAGE_DAILY_LIMIT, 30, 'pantry image'),
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 3000),
  trustProxy: parseTrustProxy(process.env.TRUST_PROXY),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  publicSiteUrl: process.env.PUBLIC_SITE_URL || process.env.CORS_ORIGIN || 'http://localhost:5173',
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || 'development-access-secret',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'development-refresh-secret',
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d',
  authCookieName: process.env.AUTH_COOKIE_NAME || 'recipe_refresh_token',
  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY || '',
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET || '',
  cloudinaryMaxFileSize: Number(process.env.CLOUDINARY_MAX_FILE_SIZE || 5 * 1024 * 1024),
  redisUrl: process.env.REDIS_URL || '',
};
