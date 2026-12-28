// Local browser check. Run from the repository root with Playwright Chromium installed.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');

const user = { id: 'test-viewer', username: 'test-viewer', role: 'MEMBER' };
const recipe = {
  id: 'test-recipe', slug: 'recette-privee', title: 'Recette privée de test',
  authorId: user.id, author: user, visibility: 'PRIVATE', status: 'DRAFT',
  ingredients: [], steps: [], servings: 2,
};
const recipeRequests = [];
const guestResponse = Promise.withResolvers();
const refreshResponse = Promise.withResolvers();
const vite = await createServer({
  root: resolve('client'),
  define: { 'import.meta.env.VITE_API_BASE_URL': JSON.stringify('/api/v1') },
  server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
});

let browser;
try {
  await vite.listen();
  browser = await chromium.launch();
  const page = await browser.newPage({ locale: 'vi-VN', viewport: { width: 1280, height: 800 } });
  page.setDefaultTimeout(30000);
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    const success = (data) => route.fulfill({ json: { data, meta: {}, error: null } });
    if (pathname.endsWith('/auth/refresh')) return success({ user, accessToken: 'mock-access' });
    if (pathname.endsWith('/auth/logout')) return route.fulfill({ status: 204 });
    if (pathname.endsWith(`/recipes/${recipe.slug}`)) {
      const authenticated = request.headers().authorization === 'Bearer mock-access';
      recipeRequests.push(authenticated);
      if (authenticated) return success({ recipe });
      await guestResponse.promise;
      return route.fulfill({ status: 404, json: { data: null, meta: {}, error: { code: 'RECIPE_NOT_FOUND' } } });
    }
    if (pathname.endsWith('/view')) return success({ recorded: false });
    return success([]);
  });

  await page.goto(new URL(`/cong-thuc/${recipe.slug}`, vite.resolvedUrls.local[0]).href, { waitUntil: 'domcontentloaded' });
  const privateHeading = page.getByRole('heading', { name: recipe.title });
  await privateHeading.waitFor();
  assert.ok(recipeRequests.length && recipeRequests.every(Boolean), 'Initial requests wait for the viewer session.');
  const authenticatedRequests = recipeRequests.length;

  await page.locator('.user-chip').click();
  await page.getByRole('menuitem', { name: 'Đăng xuất' }).click();
  await privateHeading.waitFor({ state: 'detached' });
  await page.waitForFunction((title) => !document.title.includes(title), recipe.title);
  guestResponse.resolve();
  await page.getByRole('heading', { name: 'Không tìm thấy công thức' }).waitFor();
  const guestRequests = recipeRequests.slice(authenticatedRequests);
  assert.ok(guestRequests.length && guestRequests.every((authenticated) => !authenticated), 'Signing out reloads the recipe as a guest.');
  console.log('Recipe viewer privacy check passed');

  const loginPage = await browser.newPage({ locale: 'vi-VN' });
  const loginUser = { id: 'new-viewer', username: 'new-viewer', role: 'MEMBER' };
  const authResponses = [];
  await loginPage.route('**/api/v1/**', async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname.endsWith('/auth/refresh')) {
      await refreshResponse.promise;
      authResponses.push('refresh');
      return route.fulfill({ json: { data: { user, accessToken: 'mock-access' } } });
    }
    if (pathname.endsWith('/auth/login')) {
      authResponses.push('login');
      return route.fulfill({ json: { data: { user: loginUser, accessToken: 'mock-new-access' } } });
    }
    return route.fulfill({ json: { data: [] } });
  });
  const refreshStarted = loginPage.waitForRequest('**/api/v1/auth/refresh');
  await loginPage.goto(new URL('/dang-nhap', vite.resolvedUrls.local[0]).href, { waitUntil: 'domcontentloaded' });
  await refreshStarted;
  await loginPage.locator('[name="identifier"]').fill(loginUser.username);
  await loginPage.locator('[name="password"]').fill('test-only-input');
  await loginPage.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await loginPage.getByRole('button', { name: 'Đang đăng nhập...' }).waitFor();
  refreshResponse.resolve();
  await loginPage.locator('.user-chip-name').filter({ hasText: loginUser.username }).waitFor();
  assert.deepEqual(authResponses, ['refresh', 'login']);
  console.log('Authentication request order check passed');
} finally {
  guestResponse.resolve();
  refreshResponse.resolve();
  await browser?.close();
  await vite.close();
}
