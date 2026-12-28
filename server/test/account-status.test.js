import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test, { after } from 'node:test';
import { assertTestDatabase } from '../src/config/testDatabase.js';
import { prisma } from '../src/lib/prisma.js';
import { reactivateIfExpired } from '../src/services/accountStatusService.js';

assertTestDatabase(process.env.DATABASE_URL);
after(() => prisma.$disconnect());

async function createExpiredAccount(t) {
  const suffix = randomUUID().replaceAll('-', '');
  const user = await prisma.user.create({
    data: {
      email: `account-status-${suffix}@example.com`,
      username: `status_${suffix.slice(0, 20)}`,
      passwordHash: 'unused test fixture',
      status: 'SUSPENDED',
      suspendedUntil: new Date(Date.now() - 60_000),
      suspensionReason: 'Expired temporary suspension',
    },
  });
  t.after(() => prisma.user.delete({ where: { id: user.id } }));
  return user;
}

test('an expired temporary suspension reactivates the account and clears its metadata', async t => {
  const user = await createExpiredAccount(t);

  const current = await reactivateIfExpired(user);

  assert.equal(current.status, 'ACTIVE');
  assert.equal(current.suspendedUntil, null);
  assert.equal(current.suspensionReason, null);
});

test('account reactivation preserves a newer permanent suspension', async t => {
  const user = await createExpiredAccount(t);
  await prisma.user.update({
    where: { id: user.id },
    data: { suspendedUntil: null, suspensionReason: 'Permanent suspension' },
  });

  const current = await reactivateIfExpired(user);

  assert.equal(current.status, 'SUSPENDED');
  assert.equal(current.suspendedUntil, null);
  assert.equal(current.suspensionReason, 'Permanent suspension');
});

test('account reactivation preserves a newer account deletion', async t => {
  const user = await createExpiredAccount(t);
  const deletedAt = new Date();
  await prisma.user.update({ where: { id: user.id }, data: { status: 'DELETED', deletedAt } });

  const current = await reactivateIfExpired(user);

  assert.equal(current.status, 'DELETED');
  assert.deepEqual(current.deletedAt, deletedAt);
});
