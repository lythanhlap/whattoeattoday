import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  getIntlLocale,
  localizeText,
  localizeUnit,
  localizeUnitForLocale,
  localizeValue,
  readLocaleFromSearch,
  setActiveLocaleForTest,
  translateTextForLocale,
} from './locale.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const srcRoot = path.resolve(here, '..');

// Proper nouns and international terms that legitimately remain identical in Vietnamese and English.
const IDENTICAL_TERMS = new Set([
  'Bếp Nhà',
  'Cooksnap',
  'Feed',
  'Spam',
  'Email',
  'Username',
  'Banner URL',
  'Breadcrumb',
  'https://…',
]);

// Sample Vietnamese dish names used strictly as spinning reel placeholders in TonightPicker.
const DISH_NAME_EXAMPLES = new Set([
  'Phở bò',
  'Bánh xèo',
  'Canh chua',
  'Gỏi cuốn',
]);

function walkSourceFiles(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkSourceFiles(full));
    } else if (
      /\.(js|jsx)$/.test(entry.name)
      && !entry.name.endsWith('.test.js')
      && path.resolve(full) !== path.resolve(here, 'locale.js')
    ) {
      files.push(full);
    }
  }
  return files;
}

test('translates all __translateUiText literals across client/src into English', () => {
  const files = walkSourceFiles(srcRoot);
  const callRegex = /__translateUiText\(\s*(['"])((?:\\.|(?!\1)[\s\S])*)\1\s*\)/g;
  const untranslated = [];

  for (const file of files) {
    const source = fs.readFileSync(file, 'utf8');
    for (const match of source.matchAll(callRegex)) {
      const raw = match[2]
        .replace(/\\n/g, '\n')
        .replace(/\\"/g, '"')
        .replace(/\\'/g, "'");
      const trimmed = raw.replace(/\s+/g, ' ').trim();
      if (!trimmed || !/[\p{L}]/u.test(trimmed) || IDENTICAL_TERMS.has(trimmed)) continue;
      const en = translateTextForLocale(raw, 'en').replace(/\s+/g, ' ').trim();
      if (en === trimmed) {
        untranslated.push(`${path.relative(srcRoot, file)}: "${trimmed}"`);
      }
    }
  }

  assert.deepEqual(untranslated, []);
});

test('has no unwrapped hardcoded Vietnamese text nodes in JSX files', () => {
  const jsxFiles = walkSourceFiles(srcRoot).filter((file) => file.endsWith('.jsx'));
  const viDiacritic = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]/;
  const unwrapped = [];

  for (const file of jsxFiles) {
    const source = fs.readFileSync(file, 'utf8');
    // Match raw JSX text directly between closing > of an opening/closing tag and < or {
    for (const match of source.matchAll(/(?<![=\s])>([^<>{};]+)(?=[<{])/g)) {
      const text = match[1].replace(/\s+/g, ' ').trim();
      if (!text || text === 'Bếp Nhà') continue;
      if (viDiacritic.test(text)) {
        unwrapped.push(`${path.relative(srcRoot, file)}: >${text}<`);
      }
    }
  }

  assert.deepEqual(unwrapped, []);
});

test('translates all Vietnamese string literals in client/src into English', () => {
  const files = walkSourceFiles(srcRoot);
  // Any string containing Vietnamese diacritics must have an English translation unless it is a dish name or URL/DOM id.
  const literalRegex = /(['"])((?:\\.|(?!\1)[^\\\r\n])*)\1/g;
  const viDiacritic = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]/;
  const untranslated = [];

  for (const file of files) {
    const source = fs.readFileSync(file, 'utf8');
    for (const match of source.matchAll(literalRegex)) {
      const raw = match[2]
        .replace(/\\n/g, '\n')
        .replace(/\\"/g, '"')
        .replace(/\\'/g, "'");
      const trimmed = raw.replace(/\s+/g, ' ').trim();
      if (
        !trimmed
        || !viDiacritic.test(trimmed)
        || IDENTICAL_TERMS.has(trimmed)
        || DISH_NAME_EXAMPLES.has(trimmed)
      ) {
        continue;
      }
      const en = translateTextForLocale(raw, 'en').replace(/\s+/g, ' ').trim();
      if (en === trimmed) {
        untranslated.push(`${path.relative(srcRoot, file)}: "${trimmed}"`);
      }
    }
  }

  assert.deepEqual(untranslated, []);
});

test('handles singular and plural count phrases and units in English and Vietnamese', () => {
  assert.equal(translateTextForLocale('1 công thức', 'en'), '1 recipe');
  assert.equal(translateTextForLocale('25 công thức', 'en'), '25 recipes');
  assert.equal(translateTextForLocale('1 lượt xem', 'en'), '1 view');
  assert.equal(translateTextForLocale('0 lượt xem', 'en'), '0 views');
  assert.equal(translateTextForLocale('1 lượt lưu', 'en'), '1 save');
  assert.equal(translateTextForLocale('12 lượt lưu', 'en'), '12 saves');
  assert.equal(translateTextForLocale('1 ảnh đã nấu', 'en'), '1 Cooksnap');
  assert.equal(translateTextForLocale('4 ảnh đã nấu', 'en'), '4 Cooksnaps');
  assert.equal(translateTextForLocale('1 phần', 'en'), '1 serving');
  assert.equal(translateTextForLocale('6 phần', 'en'), '6 servings');
  assert.equal(translateTextForLocale('1 bài dự thi', 'en'), '1 entry');
  assert.equal(translateTextForLocale('3 bài dự thi', 'en'), '3 entries');

  assert.equal(localizeUnitForLocale(1, 'công thức', 'en'), 'recipe');
  assert.equal(localizeUnitForLocale(25, 'công thức', 'en'), 'recipes');
  assert.equal(localizeUnitForLocale(25, 'công thức', 'vi'), 'công thức');
  assert.equal(localizeUnitForLocale(1, 'khẩu phần', 'en'), 'serving');
  assert.equal(localizeUnitForLocale(4, 'khẩu phần', 'en'), 'servings');
  assert.equal(localizeUnitForLocale(1, 'Thử thách', 'en'), 'Challenge');
  assert.equal(localizeUnitForLocale(3, 'Thử thách', 'en'), 'Challenges');
  assert.equal(localizeUnitForLocale(1, 'Công thức', 'en'), 'Recipe');
  assert.equal(localizeUnitForLocale(159, 'Công thức', 'en'), 'Recipes');
});

test('translates seed taxonomy, pantry quick-add items, page titles, and timestamps', () => {
  for (const category of [
    'Món nước', 'Món mặn', 'Bánh & ăn vặt', 'Món chay',
    'Bữa sáng', 'Tráng miệng & đồ uống', 'Món Âu', 'Món Ấn Độ',
  ]) {
    assert.notEqual(translateTextForLocale(category, 'en'), category, `Category untranslated: ${category}`);
  }

  for (const tag of [
    'Món chay', 'Thuần chay', 'Eat clean', 'Dưới 30 phút', 'Không sữa', 'Không gluten',
    'Món Hà Nội', 'Món Huế', 'Món Nam Bộ', 'Món miền Tây', 'Món Âu', 'Món Ý', 'Món Pháp', 'Món Ấn Độ',
  ]) {
    assert.notEqual(translateTextForLocale(tag, 'en'), tag, `Tag untranslated: ${tag}`);
  }

  assert.equal(translateTextForLocale('Phở bò — Chế độ nấu | Bếp Nhà', 'en'), 'Phở bò — Cooking mode | Bếp Nhà');
  assert.equal(translateTextForLocale('Đăng December 15, 2026', 'en'), 'Published December 15, 2026');
  assert.equal(translateTextForLocale('Vừa', 'en'), 'Medium');
  assert.equal(translateTextForLocale('In', 'en'), 'Print');
  assert.equal(translateTextForLocale('Tham gia', 'en'), 'Join');
  assert.equal(translateTextForLocale('vừa xong', 'en'), 'just now');
  assert.equal(translateTextForLocale('1 phút trước', 'en'), '1 minute ago');
  assert.equal(translateTextForLocale('5 phút trước', 'en'), '5 minutes ago');
  assert.equal(translateTextForLocale('2 giờ trước', 'en'), '2 hours ago');
});

test('translates system notifications to English and backend API errors to Vietnamese', () => {
  assert.equal(
    translateTextForLocale('Lan đã bình luận công thức "Phở bò".', 'en'),
    'Lan commented on "Phở bò".',
  );
  assert.equal(
    translateTextForLocale('Minh đã nấu thử công thức "Bún chả".', 'en'),
    'Minh shared a Cooksnap for "Bún chả".',
  );
  assert.equal(
    translateTextForLocale('Invalid email/username or password', 'vi'),
    'Email, tên đăng nhập hoặc mật khẩu không đúng.',
  );
  assert.equal(
    translateTextForLocale('Email or username is already in use', 'vi'),
    'Email hoặc tên đăng nhập đã được sử dụng.',
  );
  assert.equal(
    translateTextForLocale('Cannot follow yourself', 'vi'),
    'Bạn không thể tự theo dõi chính mình.',
  );
  assert.equal(
    translateTextForLocale('Failed to fetch', 'vi'),
    'Không thể kết nối tới máy chủ. Vui lòng thử lại.',
  );
});

test('active locale helpers switch between vi-VN and en-US cleanly', () => {
  setActiveLocaleForTest('en');
  assert.equal(getIntlLocale(), 'en-US');
  assert.equal(localizeText('Tham gia'), 'Join');
  assert.deepEqual(localizeValue(['Món mặn', 42]), ['Savory dishes', 42]);
  assert.equal(localizeUnit(1, 'lượt xem'), 'view');

  setActiveLocaleForTest('vi');
  assert.equal(getIntlLocale(), 'vi-VN');
  assert.equal(localizeText('Tham gia'), 'Tham gia');
  assert.equal(localizeText('Current password is incorrect'), 'Mật khẩu hiện tại không đúng.');
});

test('readLocaleFromSearch parses explicit ?lang= query parameters for bilingual SEO links', () => {
  assert.equal(readLocaleFromSearch('?lang=en'), 'en');
  assert.equal(readLocaleFromSearch('?lang=en-US&foo=1'), 'en');
  assert.equal(readLocaleFromSearch('?lang=vi'), 'vi');
  assert.equal(readLocaleFromSearch('?lang=vi-VN'), 'vi');
  assert.equal(readLocaleFromSearch('?lang=fr'), null);
  assert.equal(readLocaleFromSearch(''), null);
});
