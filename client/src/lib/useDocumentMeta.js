import { useEffect } from 'react';
import { localizeText, useLocale } from './locale.js';

const SITE_NAME = 'Bếp Nhà';
const DEFAULT_TITLE = 'Bếp Nhà — Cộng đồng công thức nấu ăn';
const DEFAULT_DESCRIPTION = 'Bếp Nhà — cộng đồng chia sẻ công thức nấu ăn: tìm món ngon, lưu công thức và chia sẻ bữa cơm nhà.';

export function setMetaTag(attribute, key, content, head = document.head) {
  let tag = head.querySelector(`meta[${attribute}="${key}"]`);
  if (!content) {
    if (tag) tag.remove();
    return;
  }
  if (!tag) {
    tag = head.ownerDocument.createElement('meta');
    tag.setAttribute(attribute, key);
    head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

export function setCanonical(href, head = document.head) {
  let link = head.querySelector('link[rel="canonical"]');
  if (!href) {
    if (link) link.remove();
    return;
  }
  if (!link) {
    link = head.ownerDocument.createElement('link');
    link.setAttribute('rel', 'canonical');
    head.appendChild(link);
  }
  link.setAttribute('href', href);
}

// Builds clean self-referencing canonical and reciprocal hreflang URLs for VI (default) and EN (?lang=en).
export function buildLocalizedUrls(rawUrl, locale = 'vi') {
  if (!rawUrl) return null;
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }

  const normalizedPath = parsed.pathname === '/' ? '/' : parsed.pathname.replace(/\/+$/, '');
  const viUrl = `${parsed.origin}${normalizedPath}`;
  const enUrl = `${viUrl}?lang=en`;
  const canonicalUrl = locale === 'en' ? enUrl : viUrl;

  return {
    viUrl,
    enUrl,
    canonicalUrl,
    alternates: [
      { hreflang: 'vi', href: viUrl },
      { hreflang: 'en', href: enUrl },
      { hreflang: 'x-default', href: viUrl },
    ],
  };
}

export function setHreflangLinks(alternates, head = document.head) {
  const existing = typeof head.querySelectorAll === 'function'
    ? Array.from(head.querySelectorAll('link[rel="alternate"][hreflang]'))
    : (head.nodes || []).filter(
      (node) => node.tagName === 'link'
        && node.getAttribute('rel') === 'alternate'
        && Boolean(node.getAttribute('hreflang')),
    );

  if (!alternates || alternates.length === 0) {
    existing.forEach((node) => node.remove());
    return;
  }

  const expectedLangs = new Set(alternates.map((item) => item.hreflang));
  existing.forEach((node) => {
    if (!expectedLangs.has(node.getAttribute('hreflang'))) node.remove();
  });

  for (const { hreflang, href } of alternates) {
    let link = existing.find((node) => node.getAttribute('hreflang') === hreflang);
    if (!link) {
      link = head.ownerDocument.createElement('link');
      link.setAttribute('rel', 'alternate');
      link.setAttribute('hreflang', hreflang);
      head.appendChild(link);
    }
    link.setAttribute('href', href);
  }
}

export function useDocumentMeta({
  title,
  description,
  keywords,
  url,
  image,
  imageAlt,
  type = 'website',
  jsonLd,
  noindex = false,
} = {}) {
  const { locale } = useLocale();
  const localizedTitle = localizeText(title || DEFAULT_TITLE);
  const localizedDescription = localizeText(description || DEFAULT_DESCRIPTION);
  const localizedKeywords = keywords ? localizeText(keywords) : undefined;
  const localizedImageAlt = image && imageAlt ? localizeText(imageAlt) : (image ? localizedTitle : undefined);

  const rawBaseUrl = url || (typeof window !== 'undefined'
    ? `${window.location.origin}${window.location.pathname}`
    : undefined);
  const localizedUrls = !noindex && rawBaseUrl ? buildLocalizedUrls(rawBaseUrl, locale) : null;
  const canonicalUrl = localizedUrls?.canonicalUrl;
  const serializedJsonLd = jsonLd ? JSON.stringify(jsonLd) : '';

  useEffect(() => {
    if (localizedTitle) document.title = localizedTitle;
    setMetaTag('name', 'description', localizedDescription);
    setMetaTag('name', 'keywords', localizedKeywords);
    setMetaTag('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large');

    setMetaTag('property', 'og:site_name', SITE_NAME);
    setMetaTag('property', 'og:title', localizedTitle);
    setMetaTag('property', 'og:description', localizedDescription);
    setMetaTag('property', 'og:locale', locale === 'vi' ? 'vi_VN' : 'en_US');
    setMetaTag('property', 'og:locale:alternate', locale === 'vi' ? 'en_US' : 'vi_VN');
    setMetaTag('property', 'og:type', type);
    setMetaTag('property', 'og:url', canonicalUrl);
    setMetaTag('property', 'og:image', image);
    setMetaTag('property', 'og:image:alt', localizedImageAlt);

    setMetaTag('name', 'twitter:card', image ? 'summary_large_image' : 'summary');
    setMetaTag('name', 'twitter:title', localizedTitle);
    setMetaTag('name', 'twitter:description', localizedDescription);
    setMetaTag('name', 'twitter:image', image);
    setMetaTag('name', 'twitter:image:alt', localizedImageAlt);

    setCanonical(canonicalUrl);
    setHreflangLinks(localizedUrls?.alternates || []);

    let script = null;
    if (serializedJsonLd && !noindex) {
      script = document.createElement('script');
      script.type = 'application/ld+json';
      script.textContent = serializedJsonLd;
      document.head.appendChild(script);
    }

    return () => {
      document.title = localizeText(DEFAULT_TITLE);
      if (script) script.remove();
    };
  }, [
    canonicalUrl,
    image,
    locale,
    localizedDescription,
    localizedImageAlt,
    localizedKeywords,
    localizedTitle,
    localizedUrls,
    noindex,
    serializedJsonLd,
    type,
  ]);
}
