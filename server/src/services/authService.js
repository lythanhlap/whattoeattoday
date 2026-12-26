import bcrypt from 'bcryptjs';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { env } from '../config/env.js';
import {
  createAccessToken,
  createRefreshToken,
  getRefreshExpiryDate,
  hashToken,
  verifyRefreshToken,
} from '../utils/auth.js';
import { currentUserSelect, toUserDto } from '../utils/userDto.js';
import { reactivateIfExpired } from './accountStatusService.js';

const INVALID_CREDENTIALS = 'Invalid email/username or password';
// Use the same bcrypt cost as real accounts when a lookup finds no user.
const DUMMY_PASSWORD_HASH = '$2b$12$l4VaO9DVKvOKCv.fyQm/h.baLp9BnWNKYHDCepr7/QM.TIOYVVUUy';

function authError() {
  const error = new Error(INVALID_CREDENTIALS);
  error.statusCode = 401;
  error.code = 'INVALID_CREDENTIALS';
  return error;
}

function assertActiveUser(user) {
  if (!user || user.deletedAt || user.status !== 'ACTIVE') {
    throw authError();
  }
}

async function persistRefreshToken(userId, refreshToken, metadata, transaction, sessionId) {
  return transaction.refreshToken.create({
    data: {
      userId,
      sessionId,
      tokenHash: hashToken(refreshToken),
      expiresAt: getRefreshExpiryDate(refreshToken),
      userAgent: metadata.userAgent,
      ipAddress: metadata.ipAddress,
    },
  });
}

async function lockSessionOwner(transaction, userId) {
  await transaction.$queryRaw(Prisma.sql`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`);
}

function revokeSessions(transaction, userId, sessionId) {
  return transaction.refreshToken.updateMany({
    where: { userId, sessionId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function register(input, metadata) {
  const passwordHash = await bcrypt.hash(input.password, 12);

  try {
    const user = await prisma.$transaction(async (transaction) => {
      const createdUser = await transaction.user.create({
        data: {
          email: input.email,
          username: input.username,
          passwordHash,
          status: 'ACTIVE',
          profile: {
            create: { displayName: input.displayName },
          },
        },
        select: currentUserSelect,
      });

      const refreshToken = createRefreshToken(createdUser);
      await persistRefreshToken(createdUser.id, refreshToken, metadata, transaction);

      return { user: createdUser, refreshToken };
    });

    return {
      user: toUserDto(user.user),
      accessToken: createAccessToken(user.user),
      refreshToken: user.refreshToken,
    };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      const conflict = new Error('Email or username is already in use');
      conflict.statusCode = 409;
      conflict.code = 'IDENTIFIER_ALREADY_EXISTS';
      throw conflict;
    }
    throw error;
  }
}

export async function login(input, metadata) {
  let user = await prisma.user.findFirst({
    where: {
      OR: [{ email: input.identifier }, { username: input.identifier }],
    },
    select: { ...currentUserSelect, passwordHash: true, deletedAt: true, suspendedUntil: true },
  });

  const passwordMatches = await bcrypt.compare(input.password, user?.passwordHash || DUMMY_PASSWORD_HASH);
  if (!user || !passwordMatches) throw authError();
  user = await reactivateIfExpired(user);
  assertActiveUser(user);

  const refreshToken = createRefreshToken(user);
  const accessToken = createAccessToken(user);

  await prisma.$transaction(async (transaction) => {
    const updated = await transaction.user.updateMany({
      where: { id: user.id, deletedAt: null, status: user.status, passwordHash: user.passwordHash },
      data: { lastLoginAt: new Date() },
    });
    if (!updated.count) throw authError();
    await persistRefreshToken(user.id, refreshToken, metadata, transaction);
  });

  return { user: toUserDto(user), accessToken, refreshToken };
}

export async function refresh(rawToken, metadata) {
  let payload;
  try {
    payload = verifyRefreshToken(rawToken);
  } catch {
    throw authError();
  }

  const result = await prisma.$transaction(async (transaction) => {
    await lockSessionOwner(transaction, payload.sub);
    const stored = await transaction.refreshToken.findUnique({
      where: { tokenHash: hashToken(rawToken) },
      include: { user: { select: { ...currentUserSelect, deletedAt: true, suspendedUntil: true } } },
    });
    const now = new Date();
    if (!stored || stored.userId !== payload.sub || stored.expiresAt <= now) return null;
    if (stored.revokedAt) {
      if (stored.lastUsedAt) await revokeSessions(transaction, stored.userId, stored.sessionId);
      return null;
    }

    const user = await reactivateIfExpired(stored.user, transaction);
    assertActiveUser(user);
    await transaction.refreshToken.update({ where: { id: stored.id }, data: { revokedAt: now, lastUsedAt: now } });
    const refreshToken = createRefreshToken(user);
    await persistRefreshToken(user.id, refreshToken, metadata, transaction, stored.sessionId);
    return { user: toUserDto(user), accessToken: createAccessToken(user), refreshToken };
  });
  if (!result) throw authError();
  return result;
}

export async function logout(rawToken) {
  if (!rawToken) return;
  await prisma.$transaction(async (transaction) => {
    const stored = await transaction.refreshToken.findUnique({
      where: { tokenHash: hashToken(rawToken) },
      select: { userId: true, sessionId: true, expiresAt: true },
    });
    if (!stored || stored.expiresAt <= new Date()) return;
    await lockSessionOwner(transaction, stored.userId);
    await revokeSessions(transaction, stored.userId, stored.sessionId);
  });
}

export async function logoutAll(userId) {
  const { count } = await prisma.$transaction(async (transaction) => {
    await lockSessionOwner(transaction, userId);
    return revokeSessions(transaction, userId);
  });
  return { revokedSessions: count };
}

export async function getCurrentUser(userId) {
  let user = await prisma.user.findUnique({ where: { id: userId }, select: { ...currentUserSelect, deletedAt: true, suspendedUntil: true } });
  user = await reactivateIfExpired(user);
  assertActiveUser(user);
  return toUserDto(user);
}

export function getAuthCookieOptions() {
  return {
    httpOnly: true,
    secure: env.nodeEnv === 'production',
    sameSite: 'lax',
    path: '/api/v1/auth',
  };
}

export function getRefreshCookieOptions() {
  return {
    ...getAuthCookieOptions(),
    maxAge: 30 * 24 * 60 * 60 * 1000,
  };
}
