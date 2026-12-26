import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { pantryMealCatalog, selectPantryMeals } from './pantryMealSelection.js';
import { findRecipesByIdsInOrder } from './recipeService.js';

// Basic seasonings most kitchens already have. Matched by exact (accent-
// insensitive) ingredient name so "nước" never swallows "nước cốt dừa".
export const PANTRY_STAPLES = [
  'muối', 'đường', 'dầu ăn', 'nước mắm', 'tiêu', 'hạt tiêu', 'tiêu xay', 'bột ngọt',
  'hạt nêm', 'nước', 'nước lọc', 'nước sôi', 'xì dầu', 'nước tương', 'giấm',
];

const publicRecipeWhere = Prisma.sql`
  r.status = 'PUBLISHED'
  AND r.visibility = 'PUBLIC'
  AND r."deletedAt" IS NULL
  AND r."hiddenAt" IS NULL
  AND u.status = 'ACTIVE'
  AND u."deletedAt" IS NULL
`;

// Escape the normalized search term before placing it inside the two word boundaries.
const REGEX_ESCAPED_MATCH = String.raw`\\\1`;

function pantryScores({ items, includeStaples, recipeScope = Prisma.empty }) {
  const staples = includeStaples ? PANTRY_STAPLES : [];
  return Prisma.sql`
    WITH ingredient_patterns AS MATERIALIZED (
      SELECT '(^|[^[:alnum:]])' ||
        regexp_replace(term, '([[:punct:]])', ${REGEX_ESCAPED_MATCH}, 'g') ||
        -- Generic chili matches fresh chili names and skips the bell pepper compound.
        CASE WHEN term = 'ot' THEN '(?![[:space:]-]+chuong($|[^[:alnum:]]))' ELSE '' END ||
        '($|[^[:alnum:]])' AS pattern
      FROM (
        SELECT lower(immutable_unaccent(term)) AS term
        FROM unnest(${items}::text[]) AS terms(term)
      ) AS normalized_terms
    ),
    ingredient_hits AS (
      SELECT ri."recipeId",
        ri."displayName",
        ri."sortOrder",
        ri."isOptional",
        EXISTS (
          SELECT 1 FROM ingredient_patterns
          WHERE immutable_unaccent(ri."displayName") ~* ingredient_patterns.pattern
        ) AS has_item,
        EXISTS (
          SELECT 1 FROM unnest(${staples}::text[]) AS s(name)
          WHERE lower(immutable_unaccent(trim(ri."displayName"))) = lower(immutable_unaccent(s.name))
        ) AS is_staple
      FROM recipe_ingredients ri
      JOIN recipes r ON r.id = ri."recipeId"
      JOIN users u ON u.id = r."authorId"
      WHERE ${publicRecipeWhere} ${recipeScope}
    ),
    scored AS (
      SELECT h."recipeId" AS id,
        COUNT(*) FILTER (WHERE h.has_item)::int AS matched_count,
        COUNT(*) FILTER (WHERE NOT h."isOptional" AND NOT h.has_item AND NOT h.is_staple)::int AS missing_count,
        COALESCE(array_agg(h."displayName" ORDER BY h."sortOrder") FILTER (WHERE h.has_item), '{}') AS matched,
        COALESCE(array_agg(h."displayName" ORDER BY h."sortOrder") FILTER (WHERE NOT h."isOptional" AND NOT h.has_item AND NOT h.is_staple), '{}') AS missing
      FROM ingredient_hits h
      GROUP BY h."recipeId"
    )
  `;
}

function pantryMatch(row) {
  return { matchedCount: row.matched_count, missingCount: row.missing_count, matched: row.matched, missing: row.missing };
}

export async function findRecipesByPantry({ items, includeStaples = true, maxMissing, page = 1, limit = 12 }) {
  const take = limit;
  const skip = (page - 1) * take;
  const rows = await prisma.$queryRaw(Prisma.sql`
    ${pantryScores({ items, includeStaples })}
    SELECT s.id, s.matched_count, s.missing_count, s.matched, s.missing, COUNT(*) OVER()::int AS total
    FROM scored s
    JOIN recipes r ON r.id = s.id
    WHERE s.matched_count > 0
      AND (${maxMissing ?? null}::int IS NULL OR s.missing_count <= ${maxMissing ?? null}::int)
    ORDER BY s.missing_count ASC, s.matched_count DESC, r."saveCount" DESC, r."publishedAt" DESC NULLS LAST, r.id ASC
    LIMIT ${take} OFFSET ${skip}
  `);

  const total = rows[0]?.total ?? 0;
  const recipes = await findRecipesByIdsInOrder(rows.map((row) => row.id));
  const matchById = new Map(rows.map((row) => [row.id, pantryMatch(row)]));

  return {
    items: recipes.map((recipe) => ({ ...recipe, pantryMatch: matchById.get(recipe.id) })),
    meta: { page, limit: take, total, totalPages: Math.ceil(total / take), items, includeStaples },
  };
}

export async function findPantryMeals({ items, includeStaples, maxMissing }) {
  const slugs = Object.values(pantryMealCatalog).flat();
  const scores = await prisma.$queryRaw(Prisma.sql`
    ${pantryScores({ items, includeStaples, recipeScope: Prisma.sql`AND r.slug = ANY(${slugs}::text[])` })}
    SELECT id, matched_count, missing_count, matched, missing FROM scored
  `);
  const matches = new Map(scores.map((row) => [row.id, pantryMatch(row)]));
  const recipes = await prisma.recipe.findMany({
    where: {
      id: { in: [...matches.keys()] },
      status: 'PUBLISHED',
      visibility: 'PUBLIC',
      deletedAt: null,
      hiddenAt: null,
      author: { status: 'ACTIVE', deletedAt: null },
      steps: { some: {} },
    },
    select: { id: true, slug: true, title: true, coverImage: { select: { secureUrl: true } } },
  });
  const bySlug = new Map(recipes.map((recipe) => [recipe.slug, { ...recipe, pantryMatch: matches.get(recipe.id) }]));
  const options = Object.fromEntries(Object.entries(pantryMealCatalog).map(([role, catalog]) => [
    role, catalog.map((slug) => bySlug.get(slug)).filter(Boolean),
  ]));
  const meals = selectPantryMeals(options, maxMissing);
  return { meals, options: meals.length ? options : {} };
}

export async function pickRandomRecipe({ maxTime, categoryId, diet, exclude = [] }) {
  const excluded = exclude.length ? exclude : null;
  const rows = await prisma.$queryRaw(Prisma.sql`
    SELECT r.id, COUNT(*) OVER()::int AS candidates
    FROM recipes r
    JOIN users u ON u.id = r."authorId"
    WHERE ${publicRecipeWhere}
      AND (${maxTime ?? null}::int IS NULL OR coalesce(r."totalTimeMinutes", r."cookTimeMinutes", 2147483647) <= ${maxTime ?? null}::int)
      AND (${categoryId ?? null}::uuid IS NULL OR r."categoryId" = ${categoryId ?? null}::uuid)
      AND (${diet ?? null}::text IS NULL
        OR EXISTS (
          SELECT 1 FROM recipe_tags rt JOIN tags t ON t.id = rt."tagId"
          WHERE rt."recipeId" = r.id AND t.slug = ${diet ?? null}
        )
        OR EXISTS (SELECT 1 FROM categories c WHERE c.id = r."categoryId" AND c.slug = ${diet ?? null}))
      AND (${excluded}::uuid[] IS NULL OR NOT (r.id = ANY(${excluded}::uuid[])))
    ORDER BY random()
    LIMIT 1
  `);

  if (!rows.length) return { recipe: null, candidates: 0 };
  const [recipe] = await findRecipesByIdsInOrder([rows[0].id]);
  return { recipe: recipe ?? null, candidates: rows[0].candidates };
}
