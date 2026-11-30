// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {build} from 'vite';
import {chromium, expect} from '@playwright/test';

const built = await build({configFile: false, logLevel: 'silent', build: {
  write: false, minify: false,
  lib: {entry: fileURLToPath(new URL('../src/composition.ts', import.meta.url)), name: 'CacheLibrary', formats: ['iife']}
}});
const output = (Array.isArray(built) ? built : [built]).flatMap(result => 'output' in result ? result.output : []);
const script = output.find(chunk => chunk.type === 'chunk');
assert.ok(script && script.type === 'chunk');

for (const mounted of ['body', 'stage'] as const) {
  test(`cache controls stay clickable with a zero-height body, mounted on ${mounted}`, async t => {
    const browser = await chromium.launch({headless: true});
    t.after(() => browser.close());
    const page = await browser.newPage({viewport: {width: 1200, height: 800}});
    page.setDefaultTimeout(5000);
    await page.setContent('<!doctype html><style>body{margin:0} #app{position:absolute;inset:0} #stage{position:absolute;left:100px;top:50px;width:900px;height:700px}</style><div id="app"><section id="stage"></section></div>');
    assert.equal(await page.locator('body').evaluate(element => element.getBoundingClientRect().height), 0);
    await page.addScriptTag({content: script.code});
    await page.evaluate(async mounted => {
      const library = (globalThis as unknown as {CacheLibrary: typeof import('../src/composition.js')}).CacheLibrary;
      const dialog = library.createCacheManagerDialog({
        mount: mounted === 'stage' ? document.getElementById('stage')! : document.body,
        locales: library.cacheManagerLocales,
        listAssets: async () => [0, 1, 2, 3].map(index => ({
          id: String(index), key: String(index).repeat(64), bucket: 'https://projects.test/story',
          shared: false, projectTitle: 'Story', names: [`Costume ${index}`], kinds: ['costume'],
          urls: [`https://assets.test/${index}.svg`], urlRedacted: false, refs: [`costume:${index}`],
          bytes: index + 10, originalBytes: index + 20, lastAccess: index + 1, uses: 1
        })),
        onRelease: async () => ({released: 0, freed: 0}),
        embedding: {currentBucket: () => 'https://projects.test/story', embed: async () => ({embedded: 0, skipped: []})}
      });
      await dialog.show('en');
    }, mounted);
    const manager = page.locator('[data-turbowarp-title-menu-cache-manager]');
    const bounds = await manager.boundingBox();
    assert.ok(bounds && bounds.height >= 700);
    assert.equal(await page.locator('body').evaluate(element => getComputedStyle(element).position), 'static');
    await manager.locator('[data-cache-sort="name"]').click();
    await expect(manager.locator('th[aria-sort="ascending"]')).toHaveCount(1);
    const first = manager.locator('[data-cache-select]').first();
    await first.focus();
    await first.press('Space');
    await expect(first).toBeChecked();
    await expect(first).toBeFocused();
    await expect(manager.locator('[data-cache-original-size]').first()).toContainText('Original:');
    await expect(manager.locator('[data-cache-embed-compatibility]')).toContainText('standard SB3');
    await manager.locator('[data-cache-embed-format]').selectOption('embedded-data');
    await expect(manager.locator('[data-cache-embed-compatibility]')).toContainText('Standard TurboWarp cannot read');
    await expect(manager.locator('[data-cache-embed-offline]')).toContainText('does not guarantee offline');
    await manager.locator('[data-cache-select-shown]').click();
    await expect(manager.locator('[data-cache-select]:checked')).toHaveCount(4);
    await manager.locator('[data-cache-clear]').click();
    const search = manager.locator('[data-cache-search]');
    await search.fill('Costume 2');
    await expect(manager.locator('[data-cache-row]')).toHaveCount(1);
    const reload = manager.getByRole('button', {name: 'Reload', exact: true});
    // With no selection, the final focusable control is the last visible row checkbox.
    await manager.locator('[data-cache-select]').last().focus();
    await page.keyboard.press('Tab');
    await expect(manager.getByRole('button', {name: 'Close', exact: true})).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(manager.locator('[data-cache-select]').last()).toBeFocused();
    await reload.click();
    await manager.getByRole('button', {name: 'Close', exact: true}).click();
    await expect(manager).toBeHidden();
  });
}

test('cache manager takes the GUI modal frame and falls back to defaults without GUI tokens', async t => {
  const browser = await chromium.launch({headless: true});
  t.after(() => browser.close());
  const page = await browser.newPage({viewport: {width: 1200, height: 800}});
  page.setDefaultTimeout(5000);
  await page.setContent('<!doctype html><body></body>');
  await page.addScriptTag({content: script.code});
  await page.evaluate(async () => {
    const library = (globalThis as unknown as {CacheLibrary: typeof import('../src/composition.js')}).CacheLibrary;
    const dialog = library.createCacheManagerDialog({
      locales: library.cacheManagerLocales,
      colorScheme: 'light',
      listAssets: async () => [],
      onRelease: async () => ({released: 0, freed: 0})
    });
    await dialog.show('ja');
  });
  const manager = page.locator('[data-turbowarp-title-menu-cache-manager]');
  const panel = manager.locator('[data-dialog-panel]');
  const header = manager.locator('[data-dialog-header]');
  const close = header.getByRole('button', {name: '閉じる', exact: true});
  assert.deepEqual(await panel.evaluate(element => {
    const style = getComputedStyle(element);
    return [style.borderTopWidth, style.borderTopLeftRadius, style.backgroundColor];
  }), ['4px', '8px', 'rgb(255, 255, 255)']);
  assert.deepEqual(await header.evaluate(element => {
    const style = getComputedStyle(element);
    return [style.backgroundColor, style.color, style.justifyContent];
  }), ['rgb(133, 92, 214)', 'rgb(255, 255, 255)', 'center']);
  assert.equal(await close.evaluate(element => getComputedStyle(element).borderRadius), '50%');
  assert.equal(await close.textContent(), '');
  assert.equal(await manager.locator('[data-dialog-body]').evaluate(element => getComputedStyle(element).padding), '24px 36px');
  await expect(close).toBeFocused();
  if (process.env.TM_SCREENSHOT) await page.screenshot({path: process.env.TM_SCREENSHOT});
  // The backdrop does not close; Esc does.
  await page.mouse.click(5, 5);
  await expect(manager).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(manager).toBeVisible();
  await close.focus();
  await page.keyboard.press('Escape');
  await expect(manager).toBeHidden();
});
