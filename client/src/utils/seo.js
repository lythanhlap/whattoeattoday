import { localizeUnitForLocale, translateTextForLocale } from '../lib/locale.js';

function cleanOrigin(origin) {
  return String(origin || '').replace(/\/+$/, '');
}

function localizedHref(origin, path, locale) {
  const base = cleanOrigin(origin);
  const normalized = path === '/' ? '/' : `/${String(path || '').replace(/^\/+/, '').replace(/\/+$/, '')}`;
  const full = `${base}${normalized}`;
  return locale === 'en' ? `${full}?lang=en` : full;
}

export function buildBreadcrumbJsonLd(items, origin, locale = 'vi') {
  if (!Array.isArray(items) || items.length === 0) return null;
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: translateTextForLocale(item.name, locale),
      item: item.path ? localizedHref(origin, item.path, locale) : undefined,
    })),
  };
}

export function buildWebsiteJsonLd({ origin, locale = 'vi', description }) {
  const base = cleanOrigin(origin);
  const siteUrl = localizedHref(base, '/', locale);
  const searchTarget = locale === 'en'
    ? `${base}/cong-thuc?q={search_term_string}&lang=en`
    : `${base}/cong-thuc?q={search_term_string}`;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${base}/#organization`,
        name: 'Bếp Nhà',
        url: base,
        logo: `${base}/favicon.svg`,
      },
      {
        '@type': 'WebSite',
        '@id': `${base}/#website`,
        name: 'Bếp Nhà',
        url: siteUrl,
        description: translateTextForLocale(description, locale),
        inLanguage: ['vi', 'en'],
        publisher: { '@id': `${base}/#organization` },
        potentialAction: {
          '@type': 'SearchAction',
          target: {
            '@type': 'EntryPoint',
            urlTemplate: searchTarget,
          },
          'query-input': 'required name=search_term_string',
        },
      },
    ],
  };
}

export function buildWebPageJsonLd({ origin, path, type = 'WebPage', name, description, locale = 'vi', breadcrumbs }) {
  const base = cleanOrigin(origin);
  const pageUrl = localizedHref(base, path, locale);
  const graph = [
    {
      '@type': type,
      name: translateTextForLocale(name, locale),
      description: description ? translateTextForLocale(description, locale) : undefined,
      url: pageUrl,
      inLanguage: locale,
      isPartOf: { '@id': `${base}/#website` },
    },
  ];
  const breadcrumbList = buildBreadcrumbJsonLd(breadcrumbs, base, locale);
  if (breadcrumbList) graph.push(breadcrumbList);

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

export function buildRecipeJsonLd({ recipe, origin, authorName, locale = 'vi', ratingSummary }) {
  if (!recipe) return null;
  const base = cleanOrigin(origin);
  const path = `/cong-thuc/${encodeURIComponent(recipe.slug)}`;
  const recipeUrl = localizedHref(base, path, locale);

  const imageUrls = [];
  if (recipe.coverImage?.secureUrl) imageUrls.push(recipe.coverImage.secureUrl);
  if (Array.isArray(recipe.galleryImages)) {
    for (const item of recipe.galleryImages) {
      const url = item?.mediaAsset?.secureUrl || item?.secureUrl;
      if (url && !imageUrls.includes(url)) imageUrls.push(url);
    }
  }

  const categoryName = recipe.category?.name
    ? translateTextForLocale(recipe.category.name, locale)
    : undefined;
  const tagNames = (recipe.tags || [])
    .map((item) => item?.tag?.name)
    .filter(Boolean)
    .map((name) => translateTextForLocale(name, locale));

  const ratingCount = Number(ratingSummary?.count ?? recipe.ratingCount ?? 0);
  const ratingAverage = Number(ratingSummary?.average ?? recipe.ratingAverage ?? 0);
  const aggregateRating = ratingCount > 0 && ratingAverage > 0
    ? {
        '@type': 'AggregateRating',
        ratingValue: Number(ratingAverage.toFixed(1)),
        ratingCount,
        bestRating: 5,
        worstRating: 1,
      }
    : undefined;

  const recipeYield = recipe.servings
    ? `${recipe.servings} ${localizeUnitForLocale(recipe.servings, 'phần', locale)}`
    : undefined;

  const recipeSchema = {
    '@type': 'Recipe',
    name: recipe.title,
    description: recipe.description || undefined,
    url: recipeUrl,
    mainEntityOfPage: recipeUrl,
    inLanguage: locale,
    image: imageUrls.length ? imageUrls : undefined,
    author: { '@type': 'Person', name: authorName },
    datePublished: recipe.publishedAt || undefined,
    dateModified: recipe.updatedAt || undefined,
    recipeYield,
    prepTime: recipe.prepTimeMinutes != null ? `PT${recipe.prepTimeMinutes}M` : undefined,
    cookTime: recipe.cookTimeMinutes != null ? `PT${recipe.cookTimeMinutes}M` : undefined,
    totalTime: recipe.totalTimeMinutes != null ? `PT${recipe.totalTimeMinutes}M` : undefined,
    recipeCategory: categoryName,
    keywords: tagNames.length ? tagNames.join(', ') : undefined,
    aggregateRating,
    recipeIngredient: recipe.ingredients?.map((item) => [item.quantity, item.unit, item.displayName].filter(Boolean).join(' ')) || [],
    recipeInstructions: recipe.steps?.map((step, index) => ({
      '@type': 'HowToStep',
      position: step.stepNumber || index + 1,
      name: translateTextForLocale(`Bước ${step.stepNumber || index + 1}`, locale),
      text: step.instruction,
    })) || [],
  };

  const breadcrumbs = buildBreadcrumbJsonLd([
    { name: 'Trang chủ', path: '/' },
    { name: 'Công thức', path: '/cong-thuc' },
    { name: recipe.title, path },
  ], base, locale);

  return {
    '@context': 'https://schema.org',
    '@graph': [recipeSchema, breadcrumbs].filter(Boolean),
  };
}
