import { createDialogFrame, dialogButtonStyle, dialogTone, markDialogAction } from './dialog-frame.js';
import { isRecord, requireDocument, requireElement } from './dom.js';
import { defaultDslSort } from './dsl-store.js';
const defaultSortDirections = Object.freeze({
    name: 'asc',
    updatedAt: 'desc',
    byteLength: 'desc'
});
function requireLocales(value) {
    if (!isRecord(value) || Object.keys(value).length === 0) {
        throw new TypeError('locales must contain at least one locale');
    }
    return value;
}
function textFor(locales, locale) {
    const text = locales[locale] ?? locales['en'] ?? Object.values(locales)[0];
    if (text === undefined)
        throw new TypeError('locales must contain at least one locale');
    return text;
}
function defaultFormatSize(byteLength) {
    if (byteLength < 1024)
        return `${byteLength} B`;
    if (byteLength < 1024 * 1024)
        return `${(byteLength / 1024).toFixed(1)} KB`;
    return `${(byteLength / (1024 * 1024)).toFixed(1)} MB`;
}
function defaultFormatDate(isoDate) {
    const parsed = new Date(isoDate);
    if (Number.isNaN(parsed.getTime()))
        return isoDate;
    const pad = (value) => String(value).padStart(2, '0');
    return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())} ${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`;
}
function defaultDescribeError(error) {
    if (error instanceof Error && error.message.length > 0)
        return error.message;
    return String(error);
}
export function createDslFilesDialog(options) {
    if (!isRecord(options))
        throw new TypeError('DSL files dialog options must be an object');
    const document = requireDocument(options.document ?? globalThis.document);
    const mount = requireElement(options.mount ?? document.body, 'mount');
    const locales = requireLocales(options.locales);
    const describeError = options.describeError ?? defaultDescribeError;
    const formatSize = options.formatSize ?? defaultFormatSize;
    const formatDate = options.formatDate ?? defaultFormatDate;
    let locale = options.initialLocale ?? 'en';
    let sort = options.initialSort ?? defaultDslSort;
    let summaries = [];
    let renamingId = null;
    let confirmingRemovalId = null;
    let status = '';
    let disposed = false;
    const frame = createDialogFrame({
        document,
        rootAttribute: 'data-turbowarp-title-menu-dsl-files',
        onRequestClose: () => hide()
    });
    const root = frame.root;
    const body = frame.body;
    const toolbar = document.createElement('div');
    const addButton = document.createElement('button');
    const sortBar = document.createElement('div');
    const listElement = document.createElement('div');
    const statusElement = document.createElement('p');
    toolbar.style.cssText = 'display:flex;gap:8px;align-items:center;flex-wrap:wrap;';
    sortBar.style.cssText = 'display:flex;gap:6px;align-items:center;flex-wrap:wrap;';
    listElement.style.cssText = 'flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:6px;';
    statusElement.style.cssText = `margin:0;min-height:18px;font-size:13px;color:${dialogTone.error};`;
    statusElement.setAttribute('role', 'alert');
    toolbar.appendChild(addButton);
    toolbar.appendChild(sortBar);
    body.appendChild(toolbar);
    body.appendChild(listElement);
    body.appendChild(statusElement);
    const previousMountPosition = mount.style.position;
    if (previousMountPosition === '' || previousMountPosition === 'static') {
        mount.style.position = 'relative';
    }
    mount.appendChild(root);
    function styleButton(button, tone) {
        button.style.cssText = dialogButtonStyle(tone);
    }
    function run(operation) {
        try {
            Promise.resolve(operation()).catch(handleFailure);
        }
        catch (error) {
            handleFailure(error);
        }
    }
    function handleFailure(error) {
        status = describeError(error);
        options.onError?.(error);
        render();
    }
    /** Every mutation goes through here so the list and the status line stay in step. */
    function mutate(operation) {
        run(async () => {
            status = '';
            try {
                await operation();
            }
            catch (error) {
                status = describeError(error);
                options.onError?.(error);
                render();
                return;
            }
            await reload();
        });
    }
    async function reload() {
        if (disposed)
            return;
        summaries = await options.list(sort);
        render();
    }
    function selectSort(field) {
        if (sort.field === field) {
            sort = { field, direction: sort.direction === 'asc' ? 'desc' : 'asc' };
        }
        else {
            sort = { field, direction: defaultSortDirections[field] };
        }
        renamingId = null;
        confirmingRemovalId = null;
        mutate(() => undefined);
    }
    function createButton(label, tone, onClick) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        styleButton(button, tone);
        button.addEventListener('click', onClick);
        return button;
    }
    function renderSortBar(text) {
        const arrow = sort.direction === 'asc' ? ' ▲' : ' ▼';
        const fields = [
            ['name', text.sortByName],
            ['updatedAt', text.sortByDate],
            ['byteLength', text.sortBySize]
        ];
        for (const [field, label] of fields) {
            const active = sort.field === field;
            const button = createButton(active ? `${label}${arrow}` : label, active ? 'active' : 'plain', () => selectSort(field));
            button.setAttribute('data-sort-field', field);
            if (active)
                button.setAttribute('aria-pressed', 'true');
            sortBar.appendChild(button);
        }
    }
    function renderRow(summary, text) {
        const row = document.createElement('div');
        row.setAttribute('data-dsl-file-id', summary.id);
        row.style.cssText = `display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:8px;border:1px solid ${dialogTone.line};border-radius:8px;`;
        if (renamingId === summary.id) {
            const input = document.createElement('input');
            input.type = 'text';
            input.value = summary.name;
            input.setAttribute('data-rename-input', summary.id);
            input.style.cssText = `flex:1;min-width:0;padding:5px 8px;border:1px solid ${dialogTone.accent};border-radius:6px;font-size:14px;color:inherit;background:${dialogTone.field};`;
            const commit = () => {
                const nextName = input.value;
                renamingId = null;
                mutate(() => options.onRename(summary.id, nextName));
            };
            input.addEventListener('keydown', (event) => {
                const key = event.key;
                if (key === 'Enter')
                    commit();
                if (key === 'Escape') {
                    // Esc leaves the rename, not the dialog.
                    event.stopPropagation();
                    renamingId = null;
                    render();
                }
            });
            row.appendChild(input);
            row.appendChild(markDialogAction(createButton(text.cancel, 'plain', () => {
                renamingId = null;
                render();
            }), 'cancel'));
            row.appendChild(markDialogAction(createButton(text.confirm, 'primary', commit), 'confirm'));
            return row;
        }
        const name = document.createElement('span');
        name.textContent = summary.name;
        name.style.cssText = 'flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px;';
        const date = document.createElement('span');
        date.textContent = formatDate(summary.updatedAt);
        date.style.cssText = `font-size:12px;color:${dialogTone.muted};white-space:nowrap;`;
        const size = document.createElement('span');
        size.textContent = formatSize(summary.byteLength);
        size.style.cssText = `font-size:12px;color:${dialogTone.muted};white-space:nowrap;min-width:64px;text-align:right;`;
        row.appendChild(name);
        row.appendChild(date);
        row.appendChild(size);
        if (confirmingRemovalId === summary.id) {
            row.appendChild(markDialogAction(createButton(text.cancel, 'plain', () => {
                confirmingRemovalId = null;
                render();
            }), 'cancel'));
            row.appendChild(markDialogAction(createButton(text.confirmRemove, 'danger', () => {
                confirmingRemovalId = null;
                mutate(() => options.onRemove(summary.id));
            }), 'delete'));
            return row;
        }
        row.appendChild(createButton(text.open, 'primary', () => {
            mutate(() => options.onOpen(summary.id));
        }));
        row.appendChild(createButton(text.rename, 'plain', () => {
            renamingId = summary.id;
            confirmingRemovalId = null;
            render();
        }));
        row.appendChild(createButton(text.remove, 'plain', () => {
            confirmingRemovalId = summary.id;
            renamingId = null;
            render();
        }));
        return row;
    }
    function render() {
        if (disposed)
            return;
        const text = textFor(locales, locale);
        frame.setText(text.title, text.close);
        addButton.textContent = text.add;
        statusElement.textContent = status;
        sortBar.replaceChildren();
        renderSortBar(text);
        listElement.replaceChildren();
        if (summaries.length === 0) {
            const empty = document.createElement('p');
            empty.textContent = text.empty;
            empty.style.cssText = `margin:8px 0;font-size:14px;color:${dialogTone.muted};`;
            listElement.appendChild(empty);
        }
        else {
            for (const summary of summaries)
                listElement.appendChild(renderRow(summary, text));
        }
    }
    styleButton(addButton, 'primary');
    addButton.type = 'button';
    addButton.addEventListener('click', () => {
        mutate(() => options.onAdd());
    });
    function hide() {
        if (disposed)
            return;
        renamingId = null;
        confirmingRemovalId = null;
        root.style.display = 'none';
    }
    function ensureActive() {
        if (disposed)
            throw new TypeError('DSL files dialog is disposed');
    }
    render();
    return Object.freeze({
        element: root,
        get locale() {
            return locale;
        },
        get sort() {
            return sort;
        },
        async show(nextLocale) {
            ensureActive();
            if (nextLocale !== undefined)
                locale = nextLocale;
            status = '';
            root.style.display = 'flex';
            frame.focus();
            await reload();
            return locale;
        },
        hide,
        async refresh() {
            ensureActive();
            await reload();
        },
        setLocale(nextLocale) {
            ensureActive();
            locale = nextLocale;
            render();
            return locale;
        },
        dispose() {
            if (disposed)
                return;
            disposed = true;
            root.remove();
            if (previousMountPosition === '' || previousMountPosition === 'static') {
                mount.style.position = previousMountPosition;
            }
        }
    });
}
