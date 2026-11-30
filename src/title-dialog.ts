import {ensureRelativeMount, invokeSafely, requireDocument, requireElement} from './dom.js';

export type TitleMenuLocale = string;

export interface TitleDialogLocaleText {
  title: string;
  author?: string;
  license?: string;
  website: string;
  close: string;
  language?: string;
}

export interface TitleDialogOptions {
  document?: Document;
  mount?: HTMLElement;
  locales: Record<string, TitleDialogLocaleText>;
  initialLocale?: TitleMenuLocale;
  websiteUrl?: string;
  onWebsite?: () => unknown | Promise<unknown>;
  onClose?: () => unknown | Promise<unknown>;
  onLocaleChange?: (locale: TitleMenuLocale) => unknown | Promise<unknown>;
  onError?: (error: unknown) => void;
}

export interface TitleDialog {
  readonly element: HTMLElement;
  readonly locale: TitleMenuLocale;
  show(locale?: TitleMenuLocale): TitleMenuLocale;
  hide(): void;
  setLocale(locale: TitleMenuLocale): TitleMenuLocale;
  dispose(): void;
}

function requireLocaleText(locales: Record<string, TitleDialogLocaleText>, locale: string): TitleDialogLocaleText {
  const text = locales[locale] ?? locales.en ?? Object.values(locales)[0];
  if (!text) throw new TypeError('locales must contain at least one locale');
  for (const key of ['title', 'website', 'close'] as const) {
    if (typeof text[key] !== 'string' || text[key].length === 0) {
      throw new TypeError(`locales.${locale}.${key} must be a non-empty string`);
    }
  }
  return text;
}

function openWebsite(url: string): void {
  const opener = globalThis.open;
  if (typeof opener === 'function') {
    opener(url, '_blank', 'noopener,noreferrer');
  } else if (globalThis.location) {
    globalThis.location.href = url;
  }
}

const closeIcon =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath fill='none' stroke='black' stroke-width='2.4' stroke-linecap='round' d='M4.5 4.5l7 7M11.5 4.5l-7 7'/%3E%3C/svg%3E\")";

/**
 * The title screen a project shows on its own stage.
 *
 * Unlike the manager dialogs (`dialog-frame.ts`), this one keeps the project's title-screen look
 * rather than the editor's modal: it is part of the work being presented, shown in the player and
 * in a packaged project as much as in an editor. It still follows the shared close rules: the ×
 * is drawn, not a letter, its name is the translated close label, and Esc does what × does.
 */
export function createTitleDialog(options: TitleDialogOptions): TitleDialog {
  const document = requireDocument(options.document ?? globalThis.document);
  const mount = requireElement(options.mount ?? document.body, 'mount');
  const locales = options.locales;
  if (!locales || typeof locales !== 'object') throw new TypeError('locales must be an object');

  const root = document.createElement('section');
  const panel = document.createElement('div');
  const language = document.createElement('button');
  const close = document.createElement('button');
  const heading = document.createElement('h1');
  const meta = document.createElement('p');
  const website = document.createElement('button');
  root.setAttribute('data-turbowarp-title-dialog', 'true');
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.style.cssText =
    'position:absolute;inset:0;z-index:2147483647;display:none;align-items:center;justify-content:center;box-sizing:border-box;background:rgba(0,0,0,.35);font-family:sans-serif;';
  panel.style.cssText =
    'position:relative;box-sizing:border-box;width:min(88%,420px);padding:36px 28px 28px;text-align:center;background:#f4fffb;border:1px solid #007d66;border-radius:12px;box-shadow:0 8px 32px rgba(0,0,0,.3);color:#006b58;';
  language.style.cssText =
    'position:absolute;top:14px;left:16px;border:0;background:transparent;color:#007d66;font-size:14px;cursor:pointer;';
  close.style.cssText =
    'position:absolute;top:12px;right:12px;display:grid;place-items:center;width:32px;height:32px;padding:0;border:0;border-radius:50%;background:#007d66;color:#fff;cursor:pointer;';
  heading.style.cssText = 'margin:0 24px 8px;font-size:30px;font-weight:600;line-height:1.15;';
  meta.style.cssText = 'margin:0 0 22px;font-size:14px;line-height:1.4;';
  website.style.cssText =
    'display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:8px 18px;border:0;border-radius:10px;background:#007d66;color:#fff;font-size:16px;cursor:pointer;';
  language.type = 'button';
  close.type = 'button';
  website.type = 'button';
  const closeGlyph = document.createElement('span');
  closeGlyph.setAttribute('aria-hidden', 'true');
  closeGlyph.style.cssText = `display:block;width:14px;height:14px;background-color:currentColor;-webkit-mask:${closeIcon} center/contain no-repeat;mask:${closeIcon} center/contain no-repeat;`;
  close.appendChild(closeGlyph);

  panel.append(language, close, heading, meta, website);
  root.appendChild(panel);
  const restoreMount = ensureRelativeMount(mount);
  mount.appendChild(root);

  let locale = options.initialLocale ?? (locales.ja ? 'ja' : Object.keys(locales)[0] ?? 'en');
  let disposed = false;

  const render = (): void => {
    const text = requireLocaleText(locales, locale);
    heading.textContent = text.title;
    meta.textContent = [text.author, text.license].filter(Boolean).join(' / ');
    meta.hidden = meta.textContent.length === 0;
    website.textContent = text.website;
    website.setAttribute('aria-label', text.website);
    close.setAttribute('aria-label', text.close);
    close.setAttribute('title', text.close);
    language.textContent = text.language ?? locale;
    language.setAttribute('aria-label', text.language ?? locale);
  };

  const handleWebsite = (): void => {
    if (options.onWebsite) invokeSafely(options.onWebsite, options.onError);
    else if (options.websiteUrl) openWebsite(options.websiteUrl);
  };
  const handleClose = (): void => {
    hide();
    if (options.onClose) invokeSafely(options.onClose, options.onError);
  };
  const handleLanguage = (): void => {
    const keys = Object.keys(locales);
    locale = keys[(Math.max(keys.indexOf(locale), 0) + 1) % keys.length] ?? locale;
    render();
    if (options.onLocaleChange) invokeSafely(() => options.onLocaleChange?.(locale), options.onError);
  };

  website.addEventListener('click', handleWebsite);
  close.addEventListener('click', handleClose);
  language.addEventListener('click', handleLanguage);
  const handleKeyDown = (event: Event): void => {
    if ((event as KeyboardEvent).key !== 'Escape' || root.style.display === 'none') return;
    event.preventDefault();
    event.stopPropagation();
    handleClose();
  };
  root.addEventListener('keydown', handleKeyDown);

  function show(nextLocale = locale): TitleMenuLocale {
    if (disposed) throw new TypeError('title dialog is disposed');
    locale = nextLocale;
    render();
    root.style.display = 'flex';
    return locale;
  }

  function hide(): void {
    if (!disposed) root.style.display = 'none';
  }

  function setLocale(nextLocale: TitleMenuLocale): TitleMenuLocale {
    if (disposed) throw new TypeError('title dialog is disposed');
    locale = nextLocale;
    render();
    return locale;
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    website.removeEventListener('click', handleWebsite);
    close.removeEventListener('click', handleClose);
    language.removeEventListener('click', handleLanguage);
    root.removeEventListener('keydown', handleKeyDown);
    root.remove();
    restoreMount();
  }

  render();
  return Object.freeze({
    element: root,
    get locale() {
      return locale;
    },
    show,
    hide,
    setLocale,
    dispose
  });
}
