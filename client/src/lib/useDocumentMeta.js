import { useEffect } from 'react';
import { localizeText, useLocale } from './locale.js';

function setMetaTag(attribute, key, content) {
  if (!content) return;
  let tag = document.head.querySelector(`meta[${attribute}="${key}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attribute, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function setCanonical(href) {
  if (!href) return;
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'canonical';
    document.head.appendChild(link);
  }
  link.href = href;
}

export function useDocumentMeta({ title, description, url, image, type = 'website', jsonLd, noindex = false }) {
  const { locale } = useLocale();
  const localizedTitle = localizeText(title);
  const localizedDescription = localizeText(description);

  useEffect(() => {
    const previousTitle = document.title;
    if (localizedTitle) document.title = localizedTitle;
    setMetaTag('name', 'description', localizedDescription);
    setMetaTag('property', 'og:title', localizedTitle);
    setMetaTag('property', 'og:description', localizedDescription);
    setMetaTag('property', 'og:type', type);
    setMetaTag('property', 'og:url', url);
    setMetaTag('property', 'og:image', image);
    setMetaTag('name', 'twitter:card', image ? 'summary_large_image' : 'summary');
    setMetaTag('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow');
    setCanonical(url);

    let script = null;
    if (jsonLd) {
      script = document.createElement('script');
      script.type = 'application/ld+json';
      script.textContent = JSON.stringify(jsonLd);
      document.head.appendChild(script);
    }

    return () => {
      document.title = previousTitle;
      if (script) script.remove();
    };
  }, [image, jsonLd, locale, localizedDescription, localizedTitle, noindex, type, url]);
}
