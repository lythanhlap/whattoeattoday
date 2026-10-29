import { prisma } from '../lib/prisma.js';

const publicRecipe = {
  status: 'PUBLISHED',
  visibility: 'PUBLIC',
  deletedAt: null,
  hiddenAt: null,
  author: { status: 'ACTIVE', deletedAt: null },
};

export async function createTargetReport(reporterId, targetType, targetId, input) {
  if (!['COMMENT', 'COOKSNAP'].includes(targetType)) {
    const error = new Error('Unsupported report target');
    error.statusCode = 422;
    error.code = 'VALIDATION_ERROR';
    throw error;
  }

  const where = {
    id: targetId,
    status: 'ACTIVE',
    deletedAt: null,
    author: { status: 'ACTIVE', deletedAt: null },
    recipe: publicRecipe,
  };
  const target = targetType === 'COMMENT'
    ? await prisma.comment.findFirst({ where, select: { id: true } })
    : await prisma.cooksnap.findFirst({ where, select: { id: true } });
  if (!target) {
    const error = new Error('Target not found');
    error.statusCode = 404;
    error.code = 'REPORT_TARGET_NOT_FOUND';
    throw error;
  }

  return prisma.report.create({
    data: {
      reporterId,
      ...(targetType === 'COMMENT' ? { commentId: targetId } : { cooksnapId: targetId }),
      reason: input.reason,
      description: input.description?.trim() || null,
    },
    select: { id: true, reason: true, status: true, createdAt: true },
  });
}
