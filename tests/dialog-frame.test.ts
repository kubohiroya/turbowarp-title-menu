import {describe, expect, it, vi} from 'vitest';

import {createCacheManagerDialog} from '../src/cache-manager-dialog';
import {cacheAssetRowId} from '../src/cache-asset-model';
import {dialogFrameAttribute, dialogFrameStyleSheet} from '../src/dialog-frame';
import {createDslFilesDialog} from '../src/dsl-files-dialog';
import {createExtensionCacheDialog} from '../src/extension-cache-dialog';
import {cacheManagerLocales, dslFilesLocales, extensionCacheLocales, titleLocales} from '../src/locales';
import {createTitleDialog} from '../src/title-dialog';

import {descendants, fakeDocument, fakeElement, rowFor, type FakeElement} from './fake-dom';

const find = (root: FakeElement, attribute: string) =>
  descendants(root).filter((element) => element.getAttribute(attribute) !== null);
const only = (root: FakeElement, attribute: string) => {
  const found = find(root, attribute);
  expect(found).toHaveLength(1);
  return found[0]!;
};

function dsl(locale: 'en' | 'ja') {
  const dialog = createDslFilesDialog({
    document: fakeDocument(),
    mount: fakeElement('div') as unknown as HTMLElement,
    locales: dslFilesLocales,
    initialLocale: locale,
    list: async () => [{id: 'a', name: 'a.yaml', byteLength: 1, savedAt: '2026-01-01', updatedAt: '2026-01-01'}],
    onOpen: () => {},
    onAdd: () => {},
    onRename: () => {},
    onRemove: () => {}
  });
  return {dialog, root: dialog.element as unknown as FakeElement, close: dslFilesLocales[locale].close, title: dslFilesLocales[locale].title};
}

function extensionCache(locale: 'en' | 'ja') {
  const dialog = createExtensionCacheDialog({
    document: fakeDocument(),
    mount: fakeElement('div') as unknown as HTMLElement,
    locales: extensionCacheLocales,
    initialLocale: locale,
    listProjects: async () => [{bucket: 'https://example.com/p', shared: false, title: 'P', entries: 1, bytes: 1}],
    listDigests: async () => [],
    totals: async () => ({entries: 1, bytes: 1}),
    onReleaseProject: async () => ({released: 1, freed: 1}),
    onReleaseDigest: async () => ({released: 1, freed: 1})
  });
  return {
    dialog,
    root: dialog.element as unknown as FakeElement,
    close: extensionCacheLocales[locale].close,
    title: extensionCacheLocales[locale].title
  };
}

function cacheManager(locale: 'en' | 'ja') {
  const dialog = createCacheManagerDialog({
    document: fakeDocument(),
    locales: cacheManagerLocales,
    initialLocale: locale,
    listAssets: async () => [
      {
        id: cacheAssetRowId('shared', 'a'.repeat(64)),
        key: 'a'.repeat(64),
        bucket: 'shared',
        shared: true,
        names: ['cat'],
        kinds: ['costume'],
        urls: [],
        urlRedacted: false,
        refs: [],
        bytes: 1,
        originalBytes: 1,
        lastAccess: 1,
        uses: 1
      }
    ],
    onRelease: async () => ({released: 1, freed: 1})
  });
  return {
    dialog,
    root: dialog.element as unknown as FakeElement,
    close: cacheManagerLocales[locale].close,
    title: cacheManagerLocales[locale].title
  };
}

describe.each([
  ['DSL files', dsl],
  ['extension cache', extensionCache],
  ['cache manager', cacheManager]
] as const)('%s dialog frame', (_name, create) => {
  it.each(['en', 'ja'] as const)('names itself by its title and closes from a textless × in %s', async (locale) => {
    const {dialog, root, close, title} = create(locale);
    await dialog.show(locale);

    expect(root.getAttribute(dialogFrameAttribute)).toBe('true');
    expect(root.getAttribute('role')).toBe('dialog');
    expect(root.getAttribute('aria-modal')).toBe('true');
    const heading = only(root, 'data-dialog-title');
    expect(heading.textContent).toBe(title);
    expect(root.getAttribute('aria-labelledby')).toBe(heading.getAttribute('id'));

    const closeButton = only(root, 'data-dialog-close');
    expect(closeButton.textContent).toBe('');
    expect(closeButton.getAttribute('aria-label')).toBe(close);
    expect(closeButton.getAttribute('title')).toBe(close);
    // The × sits in the header, beside the title: there is no second close control.
    expect(closeButton.parentNode).toBe(heading.parentNode);
    expect(descendants(root).filter((element) => element.tagName === 'button' && element.textContent === close)).toEqual([]);

    closeButton.click();
    expect(root.style['display']).toBe('none');
  });

  it('closes on Esc and not on a backdrop click', async () => {
    const {dialog, root} = create('en');
    await dialog.show('en');
    root.click();
    expect(root.style['display']).toBe('flex');
    root.keyDown('Escape');
    expect(root.style['display']).toBe('none');
  });
});

describe('dialog frame style sheet', () => {
  it('takes the GUI modal shape with a default for every token', () => {
    expect(dialogFrameStyleSheet).toContain('var(--ui-modal-header-background,var(--looks-secondary,#855cd6))');
    expect(dialogFrameStyleSheet).toContain('border:4px solid var(--ui-white-transparent,hsla(0,100%,100%,.25))');
    expect(dialogFrameStyleSheet).toContain('border-radius:.5rem');
    expect(dialogFrameStyleSheet).toContain('padding:1.5rem 2.25rem');
    expect(dialogFrameStyleSheet).toContain('border-radius:50%');
    expect(dialogFrameStyleSheet).toContain('justify-content:flex-end');
    // Every token carries its default, so a plain TurboWarp stage without GUI tokens still renders.
    // (The frame's own width variable is set beside it.)
    expect(dialogFrameStyleSheet.match(/var\(--(?!tm-dialog-width)[\w-]+\)/g)).toBeNull();
  });
});

describe('dialog actions', () => {
  it('puts cancel on the left of delete when a DSL file is removed', async () => {
    const {dialog, root} = dsl('en');
    await dialog.show('en');
    descendants(rowFor(root, 'a')!).find((element) => element.textContent === dslFilesLocales.en.remove)!.click();
    expect(find(rowFor(root, 'a')!, 'data-dialog-action').map((element) => element.getAttribute('data-dialog-action'))).toEqual([
      'cancel',
      'delete'
    ]);
  });

  it('puts cancel on the left of confirm when a DSL file is renamed, and Esc leaves only the rename', async () => {
    const {dialog, root} = dsl('en');
    await dialog.show('en');
    descendants(rowFor(root, 'a')!).find((element) => element.textContent === dslFilesLocales.en.rename)!.click();
    expect(find(rowFor(root, 'a')!, 'data-dialog-action').map((element) => element.getAttribute('data-dialog-action'))).toEqual([
      'cancel',
      'confirm'
    ]);
    only(root, 'data-rename-input').keyDown('Escape');
    expect(find(root, 'data-rename-input')).toEqual([]);
    expect(root.style['display']).toBe('flex');
  });

  it('puts cancel on the left of release in the cache manager', async () => {
    const {dialog, root} = cacheManager('en');
    await dialog.show('en');
    only(root, 'data-cache-select').dispatch('change');
    only(root, 'data-cache-release').click();
    expect(find(root, 'data-dialog-action').map((element) => element.getAttribute('data-dialog-action'))).toEqual([
      'cancel',
      'delete'
    ]);
  });

  it('puts cancel on the left of release in the extension cache', async () => {
    const {dialog, root} = extensionCache('en');
    await dialog.show('en');
    descendants(root).find((element) => element.textContent === extensionCacheLocales.en.release)!.click();
    expect(find(root, 'data-dialog-action').map((element) => element.getAttribute('data-dialog-action'))).toEqual([
      'cancel',
      'delete'
    ]);
  });
});

describe('title dialog', () => {
  it.each(['en', 'ja'] as const)('draws its × instead of a letter and names it in %s', (locale) => {
    const onClose = vi.fn();
    const dialog = createTitleDialog({
      document: fakeDocument(),
      mount: fakeElement('div') as unknown as HTMLElement,
      locales: titleLocales,
      initialLocale: locale,
      onClose
    });
    const root = dialog.element as unknown as FakeElement;
    dialog.show(locale);
    const close = descendants(root).find((element) => element.getAttribute('aria-label') === titleLocales[locale].close)!;
    expect(close.tagName).toBe('button');
    expect(close.textContent).toBe('');
    expect(close.children[0]!.getAttribute('aria-hidden')).toBe('true');

    root.keyDown('Escape');
    expect(root.style['display']).toBe('none');
    expect(onClose).toHaveBeenCalledTimes(1);
    // Esc while hidden does nothing.
    root.keyDown('Escape');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
