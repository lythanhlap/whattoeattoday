import { useEffect } from 'react';
import { localizeText, useLocale } from './locale.js';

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

const DEFAULT_TITLE = 'Bếp Nhà — Cộng đồng công thức nấu ăn';
const DEFAULT_DESCRIPTION = 'Bếp Nhà — cộng đồng chia sẻ công thức nấu ăn: tìm món ngon, lưu công thức và chia sẻ bữa cơm nhà.';

export function useDocumentMeta({ title, description, url, image, type = 'website', jsonLd, noindex = false } = {}) {
  const { locale } = useLocale();
  const localizedTitle = localizeText(title || DEFAULT_TITLE);
  const localizedDescription = localizeText(description || DEFAULT_DESCRIPTION);
  const resolvedUrl = url || (!noindex && typeof window !== 'undefined'
    ? `${window.location.origin}${window.location.pathname}`
    : undefined);

  useEffect(() => {
    if (localizedTitle) document.title = localizedTitle;
    setMetaTag('name', 'description', localizedDescription);
    setMetaTag('property', 'og:title', localizedTitle);
    setMetaTag('property', 'og:description', localizedDescription);
    setMetaTag('property', 'og:locale', locale === 'vi' ? 'vi_VN' : 'en_US');
    setMetaTag('property', 'og:type', type);
    setMetaTag('property', 'og:url', noindex ? undefined : resolvedUrl);
    setMetaTag('property', 'og:image', image);
    setMetaTag('name', 'twitter:card', image ? 'summary_large_image' : 'summary');
    setMetaTag('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow');
    setCanonical(noindex ? undefined : resolvedUrl);

    let script = null;
    if (jsonLd) {
      script = document.createElement('script');
      script.type = 'application/ld+json';
      script.textContent = JSON.stringify(jsonLd);
      document.head.appendChild(script);
    }

    return () => {
      document.title = localizeText(DEFAULT_TITLE);
      if (script) script.remove();
    };
  }, [image, jsonLd, locale, localizedDescription, localizedTitle, noindex, resolvedUrl, type]);
}
