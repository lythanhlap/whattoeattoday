import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildLocalizedUrls, setCanonical, setHreflangLinks, setMetaTag } from './useDocumentMeta.js';

function createFakeHead() {
  const nodes = [];
  const head = {
    nodes,
    ownerDocument: {
      createElement(tagName) {
        const attrs = new Map();
        const node = {
          tagName: tagName.toLowerCase(),
          setAttribute(key, value) { attrs.set(key, String(value)); },
          getAttribute(key) { return attrs.get(key) ?? null; },
          remove() {
            const index = nodes.indexOf(node);
            if (index >= 0) nodes.splice(index, 1);
          },
        };
        return node;
      },
    },
    appendChild(node) { nodes.push(node); },
    querySelector(selector) {
      const match = /^(\w+)\[(\w+)="([^"]+)"\]$/.exec(selector);
      if (!match) return null;
      const [, tagName, attr, expected] = match;
      return nodes.find(
        (node) => node.tagName === tagName && node.getAttribute(attr) === expected,
      ) || null;
    },
  };
  return head;
}

test('setMetaTag updates existing tags and removes stale tags when content is empty', () => {
  const head = createFakeHead();
  setMetaTag('property', 'og:image', 'https://img/pho-bo.jpg', head);
  assert.equal(head.querySelector('meta[property="og:image"]')?.getAttribute('content'), 'https://img/pho-bo.jpg');

  setMetaTag('property', 'og:image', 'https://img/bun-cha.jpg', head);
  assert.equal(head.nodes.length, 1);
  assert.equal(head.querySelector('meta[property="og:image"]')?.getAttribute('content'), 'https://img/bun-cha.jpg');

  setMetaTag('property', 'og:image', undefined, head);
  assert.equal(head.querySelector('meta[property="og:image"]'), null);
  assert.equal(head.nodes.length, 0);
});

test('setCanonical updates canonical link and removes it on noindex or empty href', () => {
  const head = createFakeHead();
  setCanonical('http://localhost:5173/cong-thuc/pho-bo', head);
  assert.equal(head.querySelector('link[rel="canonical"]')?.getAttribute('href'), 'http://localhost:5173/cong-thuc/pho-bo');

  setCanonical('http://localhost:5173/gioi-thieu', head);
  assert.equal(head.nodes.length, 1);
  assert.equal(head.querySelector('link[rel="canonical"]')?.getAttribute('href'), 'http://localhost:5173/gioi-thieu');

  setCanonical(undefined, head);
  assert.equal(head.querySelector('link[rel="canonical"]'), null);
  assert.equal(head.nodes.length, 0);
});

test('buildLocalizedUrls produces clean self-referencing canonicals and reciprocal hreflang links', () => {
  const vi = buildLocalizedUrls('https://bepnha.vn/cong-thuc/pho-bo?utm_source=fb#top', 'vi');
  assert.equal(vi.canonicalUrl, 'https://bepnha.vn/cong-thuc/pho-bo');
  assert.deepEqual(vi.alternates, [
    { hreflang: 'vi', href: 'https://bepnha.vn/cong-thuc/pho-bo' },
    { hreflang: 'en', href: 'https://bepnha.vn/cong-thuc/pho-bo?lang=en' },
    { hreflang: 'x-default', href: 'https://bepnha.vn/cong-thuc/pho-bo' },
  ]);

  const en = buildLocalizedUrls('https://bepnha.vn/gioi-thieu/?lang=en', 'en');
  assert.equal(en.canonicalUrl, 'https://bepnha.vn/gioi-thieu?lang=en');
  assert.equal(en.viUrl, 'https://bepnha.vn/gioi-thieu');
  assert.equal(en.enUrl, 'https://bepnha.vn/gioi-thieu?lang=en');

  const root = buildLocalizedUrls('https://bepnha.vn/', 'en');
  assert.equal(root.viUrl, 'https://bepnha.vn/');
  assert.equal(root.canonicalUrl, 'https://bepnha.vn/?lang=en');
});

test('setHreflangLinks creates, updates, and clears alternate language links', () => {
  const head = createFakeHead();
  const first = buildLocalizedUrls('https://bepnha.vn/gioi-thieu', 'vi').alternates;
  setHreflangLinks(first, head);
  assert.equal(head.nodes.length, 3);
  assert.equal(head.nodes.find((n) => n.getAttribute('hreflang') === 'en')?.getAttribute('href'), 'https://bepnha.vn/gioi-thieu?lang=en');

  const second = buildLocalizedUrls('https://bepnha.vn/tu-lanh', 'en').alternates;
  setHreflangLinks(second, head);
  assert.equal(head.nodes.length, 3);
  assert.equal(head.nodes.find((n) => n.getAttribute('hreflang') === 'vi')?.getAttribute('href'), 'https://bepnha.vn/tu-lanh');

  setHreflangLinks([], head);
  assert.equal(head.nodes.length, 0);
});
