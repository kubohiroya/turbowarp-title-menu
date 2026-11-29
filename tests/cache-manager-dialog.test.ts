import {describe, expect, it, vi} from 'vitest';

import {cacheAssetRowId, type CacheAssetRow} from '../src/cache-asset-model';
import {createCacheManagerDialog, type CacheManagerDialogOptions} from '../src/cache-manager-dialog';
import {cacheManagerLocales} from '../src/locales';

import {descendants, fakeDocument, type FakeElement} from './fake-dom';

const one = 'https://example.com/p/one';
const two = 'https://example.com/p/two';
const row = (bucket: string, key: string, extra: Partial<CacheAssetRow> = {}): CacheAssetRow => ({
  id: cacheAssetRowId(bucket, key),
  key,
  bucket,
  shared: bucket === 'shared',
  names: [],
  kinds: [],
  urls: [],
  urlRedacted: false,
  refs: [],
  bytes: 100,
  originalBytes: 300,
  lastAccess: 1,
  uses: 1,
  ...extra
});
const cat = 'a'.repeat(64);
const pop = 'b'.repeat(64);
const rows: CacheAssetRow[] = [
  row(one, cat, {names: ['cat.svg'], kinds: ['costume'], projectTitle: 'One', bytes: 1000, uses: 2, lastAccess: 3}),
  row(two, cat, {names: ['wall'], kinds: ['backdrop'], bytes: 1000, uses: 2, lastAccess: 2}),
  row(one, pop, {names: ['pop'], kinds: ['sound'], projectTitle: 'One', bytes: 200, lastAccess: 1})
];

function find(root: FakeElement, attribute: string, value?: string): FakeElement[] {
  return descendants(root).filter((element) =>
    value === undefined ? element.getAttribute(attribute) !== null : element.getAttribute(attribute) === value
  );
}
const shownRows = (root: FakeElement) => find(root, 'data-cache-row').map((element) => element.getAttribute('data-cache-row'));
const text = (root: FakeElement) => descendants(root).map((element) => element.textContent).join('\n');

function open(overrides: Partial<CacheManagerDialogOptions> = {}) {
  const document = fakeDocument();
  const onRelease = vi.fn(async (claims: readonly {bucket: string; key: string}[]) => ({released: claims.length, freed: 1200}));
  const listAssets = vi.fn(async () => rows);
  const dialog = createCacheManagerDialog({
    document,
    locales: cacheManagerLocales,
    listAssets,
    onRelease,
    formatSize: (bytes) => `${bytes} B`,
    ...overrides
  });
  return {dialog, root: dialog.element as unknown as FakeElement, onRelease, listAssets};
}

describe('cache manager dialog', () => {
  it.each(['en', 'ja'])('shows compressed and original sizes separately in %s without adding shared rows twice', async locale => {
    const {dialog, root} = open();
    await dialog.show(locale);
    expect(find(root, 'data-cache-compressed-size', rows[0]!.id)[0]!.textContent).toContain('1000 B');
    expect(find(root, 'data-cache-original-size', rows[0]!.id)[0]!.textContent).toContain('300 B');
    expect(find(root, 'data-cache-original-size')).toHaveLength(3);
    expect(find(root, 'data-cache-summary')[0]!.textContent).toContain('1200 B');
    expect(text(root)).toContain(locale === 'ja' ? '元の容量' : 'Original');
  });

  it.each(['en', 'ja'])('explains each embedding format and offline limits before applying in %s', async locale => {
    const embed = vi.fn(async () => ({embedded: 0, skipped: []}));
    const {dialog, root} = open({embedding: {currentBucket: () => one, embed}});
    await dialog.show(locale);
    find(root, 'data-cache-select', rows[0]!.id)[0]!.dispatch('change');
    expect(find(root, 'data-cache-embed-compatibility', 'embedded-file')[0]!.textContent).toContain('SB3');
    expect(find(root, 'data-cache-embed-offline')[0]!.textContent).toContain(locale === 'ja' ? 'オフライン動作を保証' : 'does not guarantee offline');
    const format = find(root, 'data-cache-embed-format')[0]!;
    format.value = 'embedded-data';
    format.dispatch('change');
    expect(find(root, 'data-cache-embed-compatibility', 'embedded-data')[0]!.textContent).toContain(locale === 'ja' ? '標準TurboWarp' : 'Standard TurboWarp');
    expect(embed).not.toHaveBeenCalled();
  });

  it.each(['en', 'ja'])('reports missing, corrupt and unavailable cache copies with the verified fallback in %s', async locale => {
    const embed = vi.fn(async () => ({embedded: 1, skipped: [], diagnostics: [
      {key: cat, reason: 'missing' as const, source: 'project' as const},
      {key: pop, reason: 'corrupt' as const, source: 'project' as const},
      {key: 'c'.repeat(64), reason: 'unavailable' as const, source: 'none' as const}
    ]}));
    const {dialog, root} = open({embedding: {currentBucket: () => one, embed}});
    await dialog.show(locale);
    find(root, 'data-cache-select', rows[0]!.id)[0]!.dispatch('change');
    find(root, 'data-cache-embed')[0]!.click();
    await vi.waitFor(() => expect(text(root)).toContain(locale === 'ja' ? 'キャッシュが消失' : 'cached copy missing'));
    expect(text(root)).toContain(locale === 'ja' ? 'キャッシュが破損' : 'cached copy corrupt');
    expect(text(root)).toContain(locale === 'ja' ? 'ストレージを読み取れません' : 'cache storage unavailable');
    expect(text(root)).toContain(locale === 'ja' ? 'SHA-256を照合した作品内コピー' : 'project copy after verifying its SHA-256');
    expect(text(root)).toContain(locale === 'ja' ? 'この対象は埋め込んでいません' : 'nothing embedded for these entries');
  });

  it('lists every use, newest first, with totals that count a shared copy once', async () => {
    const {dialog, root} = open();
    await dialog.show('en');
    expect(dialog.phase).toBe('ready');
    expect(shownRows(root)).toEqual(rows.map((item) => item.id));
    expect(find(root, 'data-cache-summary')[0]!.textContent).toBe('2 cached copies, 1200 B (3 uses). Showing 3 of 3.');
    expect(text(root)).toContain('used by 2 projects');
  });

  it('searches, filters and sorts', async () => {
    const {dialog, root} = open();
    await dialog.show('en');
    const search = find(root, 'data-cache-search')[0]!;
    search.value = 'wall';
    search.dispatch('input');
    expect(shownRows(root)).toEqual([rows[1]!.id]);
    search.value = '';
    search.dispatch('input');
    const kind = find(root, 'data-cache-kind')[0]!;
    kind.value = 'sound';
    kind.dispatch('change');
    expect(shownRows(root)).toEqual([rows[2]!.id]);
    kind.value = '';
    kind.dispatch('change');
    find(root, 'data-cache-sort', 'size')[0]!.click();
    expect(shownRows(root)).toEqual([rows[0]!.id, rows[1]!.id, rows[2]!.id]);
    find(root, 'data-cache-sort', 'size')[0]!.click();
    expect(shownRows(root)).toEqual([rows[2]!.id, rows[0]!.id, rows[1]!.id]);
    expect(find(root, 'aria-sort', 'ascending')).toHaveLength(1);
  });

  it('selects what is shown or the whole cache, says which, and releases after confirming', async () => {
    const {dialog, root, onRelease, listAssets} = open();
    await dialog.show('en');
    const search = find(root, 'data-cache-search')[0]!;
    search.value = 'One';
    search.dispatch('input');
    find(root, 'data-cache-select-shown')[0]!.click();
    expect([...dialog.selected]).toEqual([rows[0]!.id, rows[2]!.id]);
    // The copy of cat.svg is also used by project two, so only pop is freed.
    expect(find(root, 'data-cache-selection')[0]!.textContent).toBe(
      '2 selected. Frees about 200 B; 1 copies stay because another project uses them.'
    );
    find(root, 'data-cache-select-all')[0]!.click();
    expect(dialog.selected.size).toBe(3);
    find(root, 'data-cache-clear')[0]!.click();
    expect(dialog.selected.size).toBe(0);

    find(root, 'data-cache-select', rows[2]!.id)[0]!.dispatch('change');
    find(root, 'data-cache-release')[0]!.click();
    expect(onRelease).not.toHaveBeenCalled();
    find(root, 'data-cache-confirm')[0]!.click();
    await vi.waitFor(() => expect(listAssets).toHaveBeenCalledTimes(2));
    expect(onRelease).toHaveBeenCalledWith([{bucket: one, key: pop}]);
    expect(text(root)).toContain('Released 1 of 1 and freed 1200 B.');
    expect(dialog.selected.size).toBe(0);
  });

  it('says when a release found uses already gone', async () => {
    const {dialog, root} = open({onRelease: async () => ({released: 1, freed: 0})});
    await dialog.show('en');
    find(root, 'data-cache-select-all')[0]!.click();
    find(root, 'data-cache-release')[0]!.click();
    find(root, 'data-cache-confirm')[0]!.click();
    await vi.waitFor(() => expect(text(root)).toContain('2 had already been released elsewhere.'));
  });

  it('never shows a failed listing as an empty cache, and tells empty from no matches', async () => {
    const failing = open({listAssets: async () => Promise.reject(new Error('storage blocked'))});
    await failing.dialog.show('en');
    expect(failing.dialog.phase).toBe('error');
    expect(text(failing.root)).toContain('storage blocked');
    expect(text(failing.root)).not.toContain('Nothing is cached');

    const empty = open({listAssets: async () => []});
    await empty.dialog.show('ja');
    expect(text(empty.root)).toContain('キャッシュは空です');
  });

  it('shows only the newest listing when two overlap', async () => {
    let finishSlow: (value: readonly CacheAssetRow[]) => void = () => {};
    const listAssets = vi
      .fn<() => Promise<readonly CacheAssetRow[]>>()
      .mockImplementationOnce(() => new Promise((resolve) => (finishSlow = resolve)))
      .mockImplementation(async () => [rows[2]!]);
    const {dialog, root} = open({listAssets});
    const first = dialog.show('en');
    await dialog.refresh();
    finishSlow(rows);
    await first;
    expect(shownRows(root)).toEqual([rows[2]!.id]);
  });

  it('follows the host theme and closes on Escape', async () => {
    const {dialog, root} = open({colorScheme: 'dark'});
    expect(root.getAttribute('data-color-scheme')).toBe('dark');
    dialog.setColorScheme('light');
    expect(root.getAttribute('data-color-scheme')).toBe('light');
    await dialog.show('en');
    root.keyDown('Escape');
    expect(root.style.display).toBe('none');
  });

  it('embeds only selected uses of the open project and says which other projects need opening', async () => {
    let settle: (value: {released: number; freed: number; kept: number}) => void = () => {};
    const embed = vi.fn(async () => ({
      embedded: 1,
      skipped: [{key: pop, reason: 'changed' as const}],
      released: new Promise<{released: number; freed: number; kept: number}>((resolve) => (settle = resolve))
    }));
    const {dialog, root, listAssets} = open({embedding: {currentBucket: () => one, embed}});
    await dialog.show('en');
    find(root, 'data-cache-select-all')[0]!.click();
    expect(find(root, 'data-cache-embed')[0]!.textContent).toBe('Embed 2 in this project');
    expect(find(root, 'data-cache-embed-others')[0]!.textContent).toContain('1 selected belong to other projects');
    const format = find(root, 'data-cache-embed-format')[0]!;
    (format as unknown as {value: string}).value = 'embedded-data';
    format.dispatch('change');
    find(root, 'data-cache-embed-release')[0]!.click();
    await vi.waitFor(() => expect(text(root)).toContain('Embedded 1 of 2 into the open project.'));
    expect(embed).toHaveBeenCalledWith([cat, pop], {format: 'embedded-data', release: true, signal: expect.any(AbortSignal)});
    expect(text(root)).toContain('1 could not be embedded: the project data no longer matches the digest.');
    expect(text(root)).toContain('released once the project is saved');
    const listings = listAssets.mock.calls.length;
    settle({released: 1, freed: 1000, kept: 0});
    await vi.waitFor(() => expect(text(root)).toContain('The project was saved: released 1 and freed 1000 B. 0 were kept.'));
    expect(listAssets.mock.calls.length).toBe(listings + 1);
  });

  it('offers no embedding without an open project to embed into', async () => {
    const plain = open();
    await plain.dialog.show('en');
    find(plain.root, 'data-cache-select-all')[0]!.click();
    expect(find(plain.root, 'data-cache-embed')).toEqual([]);

    const unsaved = open({embedding: {currentBucket: () => undefined, embed: vi.fn()}});
    await unsaved.dialog.show('ja');
    find(unsaved.root, 'data-cache-select-all')[0]!.click();
    expect(find(unsaved.root, 'data-cache-embed')).toEqual([]);
    expect(find(unsaved.root, 'data-cache-embed-others')[0]!.textContent).toContain('3件は別の作品');
  });

  it('cancels an in-flight embedding when closed and ignores its late result after reopening', async () => {
    let finish!: (value: {embedded: number; skipped: []}) => void;
    const pending = new Promise<{embedded: number; skipped: []}>(resolve => { finish = resolve; });
    let signal: AbortSignal | undefined;
    const embed = vi.fn(async (_keys: readonly string[], options: {signal?: AbortSignal}) => {
      signal = options.signal;
      return pending;
    });
    const {dialog, root, listAssets} = open({embedding: {currentBucket: () => one, embed}});
    await dialog.show('en');
    find(root, 'data-cache-select', rows[0]!.id)[0]!.dispatch('change');
    find(root, 'data-cache-embed')[0]!.click();
    expect(signal?.aborted).toBe(false);
    dialog.hide();
    expect(signal?.aborted).toBe(true);
    await dialog.show('en');
    finish({embedded: 1, skipped: []});
    await vi.waitFor(() => expect(embed.mock.settledResults[0]?.type).toBe('fulfilled'));
    expect(listAssets).toHaveBeenCalledTimes(2);
    expect(text(root)).not.toContain('Embedded 1');
  });

  it.each(['success', 'failure'] as const)('ignores an old deletion %s after reopening', async outcome => {
    let finish!: () => void;
    const onError = vi.fn();
    const onRelease = vi.fn(() => new Promise<{released: number; freed: number}>((resolve, reject) => {
      finish = () => outcome === 'success' ? resolve({released: 1, freed: 1000}) : reject(new Error('Old deletion failed'));
    }));
    const {dialog, root, listAssets} = open({onRelease, onError});
    await dialog.show('en');
    find(root, 'data-cache-select', rows[0]!.id)[0]!.dispatch('change');
    find(root, 'data-cache-release')[0]!.click();
    find(root, 'data-cache-confirm')[0]!.click();
    dialog.hide();
    await dialog.show('en');
    find(root, 'data-cache-clear')[0]!.click();
    find(root, 'data-cache-select', rows[2]!.id)[0]!.dispatch('change');
    finish();
    await vi.waitFor(() => expect(onRelease.mock.settledResults[0]?.type).toBe(outcome === 'success' ? 'fulfilled' : 'rejected'));
    expect([...dialog.selected]).toEqual([rows[2]!.id]);
    expect(listAssets).toHaveBeenCalledTimes(2);
    expect(onError).not.toHaveBeenCalled();
    expect(text(root)).not.toContain('Released 1');
    expect(text(root)).not.toContain('Old deletion failed');
  });

  it.each(['success', 'failure'] as const)('ignores an old save notification %s after reopening', async outcome => {
    let finish!: () => void;
    const released = new Promise<{released: number; freed: number; kept: number}>((resolve, reject) => {
      finish = () => outcome === 'success' ? resolve({released: 1, freed: 1000, kept: 0}) : reject(new Error('Old save release failed'));
    });
    const onError = vi.fn();
    const embed = vi.fn(async () => ({embedded: 1, skipped: [], released}));
    const {dialog, root, listAssets} = open({embedding: {currentBucket: () => one, embed}, onError});
    await dialog.show('en');
    find(root, 'data-cache-select', rows[0]!.id)[0]!.dispatch('change');
    find(root, 'data-cache-embed-release')[0]!.click();
    await vi.waitFor(() => expect(text(root)).toContain('released once the project is saved'));
    dialog.hide();
    await dialog.show('en');
    find(root, 'data-cache-select', rows[2]!.id)[0]!.dispatch('change');
    const listings = listAssets.mock.calls.length;
    finish();
    await released.catch(() => undefined);
    expect(listAssets).toHaveBeenCalledTimes(listings);
    expect([...dialog.selected]).toEqual([rows[2]!.id]);
    expect(onError).not.toHaveBeenCalled();
    expect(text(root)).not.toContain('The project was saved');
    expect(text(root)).not.toContain('Old save release failed');
  });
});
