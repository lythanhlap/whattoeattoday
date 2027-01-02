import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildBreadcrumbJsonLd, buildRecipeJsonLd, buildWebPageJsonLd, buildWebsiteJsonLd } from './seo.js';

test('buildWebsiteJsonLd emits Organization and bilingual WebSite with SearchAction', () => {
  const vi = buildWebsiteJsonLd({
    origin: 'https://bepnha.vn/',
    locale: 'vi',
    description: 'Khám phá công thức món Việt, món chay, eat clean và chia sẻ món ngon của riêng bạn.',
  });
  assert.equal(vi['@context'], 'https://schema.org');
  assert.equal(vi['@graph'].length, 2);
  assert.equal(vi['@graph'][1].url, 'https://bepnha.vn/');
  assert.deepEqual(vi['@graph'][1].inLanguage, ['vi', 'en']);
  assert.equal(vi['@graph'][1].potentialAction.target.urlTemplate, 'https://bepnha.vn/cong-thuc?q={search_term_string}');

  const en = buildWebsiteJsonLd({
    origin: 'https://bepnha.vn',
    locale: 'en',
    description: 'Khám phá công thức món Việt, món chay, eat clean và chia sẻ món ngon của riêng bạn.',
  });
  assert.equal(en['@graph'][1].url, 'https://bepnha.vn/?lang=en');
  assert.match(en['@graph'][1].description, /Discover Vietnamese/);
  assert.equal(en['@graph'][1].potentialAction.target.urlTemplate, 'https://bepnha.vn/cong-thuc?q={search_term_string}&lang=en');
});

test('buildRecipeJsonLd localizes yield, category, tags, steps, gallery images, and aggregateRating', () => {
  const recipe = {
    slug: 'pho-bo',
    title: 'Phở bò',
    description: 'Nước dùng đậm đà ninh xương ống bò.',
    publishedAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-02T00:00:00Z',
    servings: 4,
    prepTimeMinutes: 20,
    cookTimeMinutes: 180,
    totalTimeMinutes: 200,
    ratingAverage: 4.84,
    ratingCount: 12,
    coverImage: { secureUrl: 'https://img/pho-bo.jpg' },
    galleryImages: [
      { mediaAsset: { secureUrl: 'https://img/pho-bo.jpg' } },
      { mediaAsset: { secureUrl: 'https://img/pho-bo-2.jpg' } },
    ],
    category: { name: 'Món nước' },
    tags: [{ tag: { name: 'Món Hà Nội' } }, { tag: { name: 'Món chay' } }],
    ingredients: [{ quantity: '500', unit: 'g', displayName: 'Bắp bò' }],
    steps: [{ stepNumber: 1, instruction: 'Ninh xương bò.' }],
  };

  const enGraph = buildRecipeJsonLd({ recipe, origin: 'https://bepnha.vn', authorName: 'Bếp Nhà', locale: 'en' });
  const [enRecipe, enBreadcrumb] = enGraph['@graph'];
  assert.equal(enRecipe['@type'], 'Recipe');
  assert.equal(enRecipe.inLanguage, 'en');
  assert.equal(enRecipe.url, 'https://bepnha.vn/cong-thuc/pho-bo?lang=en');
  assert.equal(enRecipe.recipeYield, '4 servings');
  assert.equal(enRecipe.recipeCategory, 'Soups and noodles');
  assert.match(enRecipe.keywords, /Vegetarian/);
  assert.deepEqual(enRecipe.image, ['https://img/pho-bo.jpg', 'https://img/pho-bo-2.jpg']);
  assert.deepEqual(enRecipe.aggregateRating, {
    '@type': 'AggregateRating',
    ratingValue: 4.8,
    ratingCount: 12,
    bestRating: 5,
    worstRating: 1,
  });
  assert.equal(enRecipe.recipeInstructions[0].name, 'Step 1');
  assert.equal(enBreadcrumb['@type'], 'BreadcrumbList');
  assert.equal(enBreadcrumb.itemListElement[0].name, 'Home');
  assert.equal(enBreadcrumb.itemListElement[1].name, 'Recipes');

  const viGraph = buildRecipeJsonLd({
    recipe: { ...recipe, servings: 1, ratingCount: 0, ratingAverage: 0 },
    origin: 'https://bepnha.vn',
    authorName: 'Bếp Nhà',
    locale: 'vi',
  });
  const [viRecipe] = viGraph['@graph'];
  assert.equal(viRecipe.inLanguage, 'vi');
  assert.equal(viRecipe.url, 'https://bepnha.vn/cong-thuc/pho-bo');
  assert.equal(viRecipe.recipeYield, '1 phần');
  assert.equal(viRecipe.aggregateRating, undefined);
  assert.equal(viRecipe.recipeInstructions[0].name, 'Bước 1');
});

test('buildWebPageJsonLd and buildBreadcrumbJsonLd localize paths and labels', () => {
  const page = buildWebPageJsonLd({
    origin: 'https://bepnha.vn',
    path: '/gioi-thieu',
    type: 'AboutPage',
    name: 'Giới thiệu Bếp Nhà | Bếp Nhà',
    description: 'Bếp Nhà giúp bạn tìm món, nấu theo từng bước và chia sẻ món đã nấu cùng cộng đồng.',
    locale: 'en',
    breadcrumbs: [
      { name: 'Trang chủ', path: '/' },
      { name: 'Giới thiệu', path: '/gioi-thieu' },
    ],
  });
  assert.equal(page['@graph'][0]['@type'], 'AboutPage');
  assert.equal(page['@graph'][0].name, 'About Bếp Nhà | Bếp Nhà');
  assert.equal(page['@graph'][0].url, 'https://bepnha.vn/gioi-thieu?lang=en');
  assert.equal(page['@graph'][1].itemListElement[1].name, 'About');
  assert.equal(buildBreadcrumbJsonLd([], 'https://bepnha.vn', 'vi'), null);
});
