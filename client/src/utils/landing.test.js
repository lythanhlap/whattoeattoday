import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createIntroSound } from '../features/intro/sound.js';
import { portraitLayout, searchShift } from '../features/intro/layout.js';
import { introSearch, recipePath, recipes } from '../features/intro/recipes.js';
import { activeStepIndex, pickHeroRecipes, stickyProgress, timeLeft, timeLeftLabel } from './landing.js';

test('portrait scenes fit between mobile header and playback controls', () => {
  for (const [height, header, footer, content] of [[480, 46, 405, 200], [568, 52, 520, 215], [844, 66, 784, 260]]) {
    const { top, room, center, diameter } = portraitLayout(height, header, footer, content);
    assert.ok(top + content <= footer - 10);
    assert.ok(room >= content);
    assert.ok(center - diameter / 2 >= header);
    assert.ok(center + diameter / 2 <= top);
  }
  assert.ok(portraitLayout(380, 50, 300, 270).room < 270);
});

test('keyboard moves only obscured search controls, keeping the input visible', () => {
  assert.equal(searchShift(610, 715, 0, 844), 0);
  assert.equal(searchShift(610, 715, 100, 360), -267);
  assert.equal(searchShift(610, 715, 0, 85), -602);
});

test('stickyProgress runs from 0 to 1 across the scroll travel', () => {
  assert.equal(stickyProgress(100, 3000, 1000), 0);
  assert.equal(stickyProgress(0, 3000, 1000), 0);
  assert.equal(stickyProgress(-1000, 3000, 1000), 0.5);
  assert.equal(stickyProgress(-2000, 3000, 1000), 1);
  assert.equal(stickyProgress(-5000, 3000, 1000), 1);
});

test('stickyProgress handles sections no taller than the viewport', () => {
  assert.equal(stickyProgress(10, 800, 1000), 0);
  assert.equal(stickyProgress(-10, 800, 1000), 1);
});

test('activeStepIndex maps progress onto steps', () => {
  assert.equal(activeStepIndex(0, 3), 0);
  assert.equal(activeStepIndex(0.34, 3), 1);
  assert.equal(activeStepIndex(0.99, 3), 2);
  assert.equal(activeStepIndex(1, 3), 2);
  assert.equal(activeStepIndex(Number.NaN, 3), 0);
  assert.equal(activeStepIndex(0.5, 0), 0);
});

test('timeLeft splits the remaining time and rejects past or invalid dates', () => {
  const now = Date.parse('2026-12-10T00:00:00Z');
  assert.deepEqual(timeLeft('2026-12-12T03:05:00Z', now), { days: 2, hours: 3, minutes: 5 });
  assert.equal(timeLeft('2026-12-09T00:00:00Z', now), null);
  assert.equal(timeLeft('not a date', now), null);
});

test('timeLeftLabel keeps short challenges readable', () => {
  assert.equal(timeLeftLabel({ days: 2, hours: 3, minutes: 5 }), '2 ngày 3 giờ còn lại');
  assert.equal(timeLeftLabel({ days: 0, hours: 3, minutes: 5 }), '3 giờ 5 phút còn lại');
  assert.equal(timeLeftLabel({ days: 0, hours: 0, minutes: 5 }), '5 phút còn lại');
  assert.equal(timeLeftLabel({ days: 0, hours: 0, minutes: 0 }), 'Dưới 1 phút còn lại');
  assert.equal(timeLeftLabel(null), '');
});

test('pickHeroRecipes keeps unique recipes with a cover image', () => {
  const withCover = (id) => ({ id, coverImage: { secureUrl: `https://img/${id}.jpg` } });
  const recipes = [withCover(1), { id: 2 }, withCover(1), withCover(3), withCover(4), withCover(5), withCover(6)];
  assert.deepEqual(pickHeroRecipes(recipes, 4).map((recipe) => recipe.id), [1, 3, 4, 5]);
  assert.deepEqual(pickHeroRecipes(null), []);
});

test('intro search matches all illustrated dishes by name, slug or alias', () => {
  for (const dish of recipes) {
    for (const term of [dish.title, dish.slug, ...dish.aliases]) {
      assert.equal(introSearch(term).dish, dish);
    }
  }
  for (const [term, slug, count] of [
    ['PHỞ   BÒ', 'pho-bo', 6], ['phobo', 'pho-bo', 6],
    ['  BUN CHA HA NOI ', 'bun-cha', 5], ['com tam suon', 'com-tam-suon-nuong', 5],
  ]) {
    const { dish } = introSearch(term);
    assert.equal(recipePath(dish), '/cong-thuc/' + slug);
    assert.equal(dish.steps.length, count);
    assert.ok(dish.highlights.every((i) => dish.ingredients[i]));
  }
});

test('intro links directly to bánh xèo and passes other queries to search', () => {
  assert.equal(introSearch('banh xeo').route, '/cong-thuc/banh-xeo');
  assert.equal(introSearch('  ').route, '/cong-thuc');
  assert.equal(introSearch(' Bún   chả & nem ').route, '/cong-thuc?q=' + encodeURIComponent('Bún chả & nem'));
});

function audioFixture(initialState = 'running') {
  const starts = [];
  const statuses = [];
  const browser = {
    document: { hidden: false },
    AudioContext: class {
      state = initialState;
      currentTime = 0;
      resume() {
        if (!browser.activated) return new Promise(() => {});
        this.state = 'running';
        return Promise.resolve();
      }
      async close() { this.state = 'closed'; }
      async decodeAudioData() { return {}; }
      createBufferSource() {
        return {
          connect: (node) => node,
          start: (_, offset) => starts.push(offset),
          stop() {},
        };
      }
      createGain() {
        return {
          connect() {},
          gain: {
            setValueAtTime() {}, linearRampToValueAtTime() {},
            cancelScheduledValues() {}, setTargetAtTime() {},
          },
        };
      }
    },
    async fetch() {
      browser.requests++;
      return { ok: !browser.failed, arrayBuffer: async () => new ArrayBuffer(1) };
    },
    requests: 0,
  };
  const mount = () => createIntroSound((state) => statuses.push(state), browser);
  return { browser, starts, statuses, mount };
}

const settleAudio = () => new Promise((resolve) => setTimeout(resolve, 0));

test('each visit starts music even if the last visit was muted', async () => {
  const { mount, starts, statuses } = audioFixture();
  const first = mount();
  await settleAudio();
  assert.deepEqual(starts, [0, 42]);
  first.toggle();
  first.unlock();
  assert.equal(statuses.at(-1), 'muted');
  first.dispose();
  const next = mount();
  await settleAudio();
  assert.deepEqual(starts, [0, 42, 0, 42]);
  next.dispose();
});

for (const gesture of ['unlock', 'toggle']) {
  test(`pending autoplay starts on first ${gesture} without duplicate audio`, async () => {
    const { browser, mount, starts, statuses } = audioFixture('suspended');
    const sound = mount();
    await settleAudio();
    assert.equal(statuses.at(-1), 'waiting');
    assert.deepEqual(starts, []);
    browser.activated = true;
    sound[gesture]();
    sound.unlock();
    await settleAudio();
    assert.equal(statuses.at(-1), 'playing');
    assert.deepEqual(starts, [0, 42]);
    assert.equal(browser.requests, 1);
    sound.dispose();
  });
}

test('hidden intro waits for visibility and lets the visitor retry failed audio', async () => {
  const { browser, mount, statuses, starts } = audioFixture();
  browser.document.hidden = true;
  browser.failed = true;
  const sound = mount();
  await settleAudio();
  assert.equal(browser.requests, 0);
  sound.setPaused(false);
  await settleAudio();
  assert.equal(statuses.at(-1), 'error');
  browser.failed = false;
  sound.toggle();
  await settleAudio();
  assert.deepEqual(starts, [0, 42]);
  sound.dispose();
});
