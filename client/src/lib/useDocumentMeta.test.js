import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setCanonical, setMetaTag } from './useDocumentMeta.js';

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
