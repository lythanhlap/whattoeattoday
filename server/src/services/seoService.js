import { prisma } from '../lib/prisma.js';
import { env } from '../config/env.js';

const SITEMAP_PAGE_SIZE = 40000;
const SITEMAP_CACHE_TTL_MS = env.nodeEnv === 'test' ? 0 : 5 * 60 * 1000;
let sitemapCache = { expiresAt: 0, entries: [] };

function escapeXml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function buildBilingualUrlEntries({ viUrl, lastmod, changefreq, priority }) {
  const enUrl = `${viUrl}?lang=en`;
  const alternates = [
    { hreflang: 'vi', href: viUrl },
    { hreflang: 'en', href: enUrl },
    { hreflang: 'x-default', href: viUrl },
  ];
  return [
    { loc: viUrl, lastmod, changefreq, priority, alternates },
    { loc: enUrl, lastmod, changefreq, priority, alternates },
  ];
}

function urlset(entries) {
  const lines = entries.map((entry) => {
    const links = (entry.alternates || [])
      .map((alt) => `<xhtml:link rel="alternate" hreflang="${escapeXml(alt.hreflang)}" href="${escapeXml(alt.href)}"/>`)
      .join('');
    return `  <url><loc>${escapeXml(entry.loc)}</loc>${links}<lastmod>${entry.lastmod}</lastmod><changefreq>${entry.changefreq}</changefreq><priority>${entry.priority}</priority></url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${lines.join('\n')}\n</urlset>\n`;
}

async function loadEntries() {
  if (sitemapCache.expiresAt > Date.now()) return sitemapCache.entries;
  const base = env.publicSiteUrl.replace(/\/$/, '');
  const [recipes, challenges] = await prisma.$transaction([
    prisma.recipe.findMany({
      where: {
        status: 'PUBLISHED', visibility: 'PUBLIC', deletedAt: null, hiddenAt: null,
        author: { status: 'ACTIVE', deletedAt: null },
      },
      select: { slug: true, updatedAt: true },
      orderBy: { publishedAt: 'desc' },
    }),
    prisma.challenge.findMany({
      where: { status: { notIn: ['DRAFT', 'ARCHIVED'] } },
      select: { id: true, updatedAt: true },
      orderBy: { startsAt: 'desc' },
    }),
  ]);

  const today = new Date().toISOString().slice(0, 10);
  const staticUrls = ['/', '/trang-chu', '/gioi-thieu/cong-dong', '/cong-thuc', '/thu-thach', '/tu-lanh', '/quy-tac-cong-dong'];
  const entries = [
    ...staticUrls.flatMap((path) => buildBilingualUrlEntries({
      viUrl: `${base}${path}`,
      lastmod: today,
      changefreq: 'daily',
      priority: path === '/' ? '1.0' : '0.8',
    })),
    ...recipes.flatMap((recipe) => buildBilingualUrlEntries({
      viUrl: `${base}/cong-thuc/${encodeURIComponent(recipe.slug)}`,
      lastmod: recipe.updatedAt.toISOString().slice(0, 10),
      changefreq: 'weekly',
      priority: '0.7',
    })),
    ...challenges.flatMap((challenge) => buildBilingualUrlEntries({
      viUrl: `${base}/thu-thach/${challenge.id}`,
      lastmod: challenge.updatedAt.toISOString().slice(0, 10),
      changefreq: 'weekly',
      priority: '0.6',
    })),
  ];
  sitemapCache = { expiresAt: Date.now() + SITEMAP_CACHE_TTL_MS, entries };
  return entries;
}

export async function buildSitemap() {
  const entries = await loadEntries();
  if (entries.length <= SITEMAP_PAGE_SIZE) return urlset(entries);
  const base = env.publicSiteUrl.replace(/\/$/, '');
  const today = new Date().toISOString().slice(0, 10);
  const pages = Math.ceil(entries.length / SITEMAP_PAGE_SIZE);
  const children = Array.from({ length: pages }, (_, index) => `  <sitemap><loc>${escapeXml(`${base}/sitemap-${index + 1}.xml`)}</loc><lastmod>${today}</lastmod></sitemap>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${children}\n</sitemapindex>\n`;
}

export async function buildSitemapPage(page) {
  const entries = await loadEntries();
  const totalPages = Math.max(1, Math.ceil(entries.length / SITEMAP_PAGE_SIZE));
  if (!Number.isInteger(page) || page < 1 || page > totalPages) return null;
  return urlset(entries.slice((page - 1) * SITEMAP_PAGE_SIZE, page * SITEMAP_PAGE_SIZE));
}

export function clearSitemapCache() {
  sitemapCache = { expiresAt: 0, entries: [] };
}

export function buildRobots() {
  const base = env.publicSiteUrl.replace(/\/$/, '');
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /moderation',
    'Disallow: /bien-tap',
    'Disallow: /tai-khoan',
    'Disallow: /feed',
    'Disallow: /thong-bao',
    'Disallow: /dang-nhap',
    'Disallow: /dang-ky',
    'Disallow: /cong-thuc-moi',
    'Disallow: /cong-thuc/*/chinh-sua',
    'Disallow: /cong-thuc/*/nau',
    'Disallow: /api/',
    `Sitemap: ${base}/sitemap.xml`,
    '',
  ].join('\n');
}
