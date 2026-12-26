import { prisma } from '../lib/prisma.js';

export function isSuspensionExpired(user, now = new Date()) {
  return Boolean(user?.status === 'SUSPENDED' && user.suspendedUntil && new Date(user.suspendedUntil) <= now);
}

/**
 * Temporary suspensions expire without a background scheduler. The next
 * authenticated request or login reactivates the account atomically.
 */
export async function reactivateIfExpired(user, client = prisma) {
  if (user?.deletedAt || !isSuspensionExpired(user)) return user;
  await client.user.updateMany({
    where: { id: user.id, status: 'SUSPENDED', deletedAt: null, suspendedUntil: user.suspendedUntil },
    data: { status: 'ACTIVE', suspendedUntil: null, suspensionReason: null },
  });
  const current = await client.user.findUnique({
    where: { id: user.id },
    select: { role: true, status: true, deletedAt: true, suspendedUntil: true, suspensionReason: true },
  });
  return current ? { ...user, ...current } : null;
}
