/**
 * The frame every Title Menu manager dialog shares.
 *
 * It takes the shape of the Scratch GUI's modal, so a dialog opened from TurboWarp Plus Editor
 * sits beside the editor's own dialogs without looking foreign: a header bar in the modal header
 * colour with the title centred and a round × at the end, a translucent 4px border, .5rem corners,
 * and a body padded 1.5rem 2.25rem. Colours come from the GUI's theme tokens, each with a default,
 * so the same dialog still looks right on a plain TurboWarp stage where no token is set.
 *
 * Rules the frame enforces, so each dialog does not have to:
 * - The × in the header is the only close control. It shows no text; its name is the translated
 *   close label.
 * - Esc does what × does. Clicking the backdrop does nothing.
 * - Actions sit right-aligned with cancel on the left and the main action on the right, each
 *   marked with `data-dialog-action` (cancel / confirm / delete).
 *
 * Plain DOM, no framework: the same file runs in a single-file TurboWarp extension.
 */

export type DialogFrameSize = 'medium' | 'large';

export interface DialogFrameOptions {
  document: Document;
  /** The dialog's own marker attribute, kept on the root for hosts and tests. */
  rootAttribute: string;
  size?: DialogFrameSize;
  /** Covers the viewport instead of the mount. */
  viewport?: boolean;
  onRequestClose(): void;
}

export interface DialogFrame {
  readonly root: HTMLElement;
  readonly panel: HTMLElement;
  readonly heading: HTMLElement;
  readonly closeButton: HTMLButtonElement;
  readonly body: HTMLElement;
  /** Sets the title and the ×'s accessible name. */
  setText(title: string, closeLabel: string): void;
  /** Moves keyboard focus into the dialog, so Esc reaches it as soon as it is shown. */
  focus(): void;
}

export const dialogFrameAttribute = 'data-turbowarp-title-menu-dialog';

const frame = `[${dialogFrameAttribute}]`;
const closeIcon =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath fill='none' stroke='black' stroke-width='2.4' stroke-linecap='round' d='M4.5 4.5l7 7M11.5 4.5l-7 7'/%3E%3C/svg%3E\")";

/** The GUI's modal, with each GUI token's default written beside it. */
export const dialogFrameStyleSheet = `
${frame}{position:absolute;inset:0;z-index:2147483646;align-items:center;justify-content:center;padding:1rem;box-sizing:border-box;background:var(--ui-modal-overlay,rgba(0,0,0,.4));font-family:"Helvetica Neue",Helvetica,Arial,sans-serif;font-size:.875rem}
${frame}[data-viewport=true]{position:fixed}
${frame} *{box-sizing:border-box}
${frame} [data-dialog-panel]{--tm-dialog-width:36rem;display:flex;flex-direction:column;width:min(var(--tm-dialog-width),100%);max-height:100%;overflow:hidden;border:4px solid var(--ui-white-transparent,hsla(0,100%,100%,.25));border-radius:.5rem;color:var(--ui-modal-foreground,#575e75);background:var(--ui-modal-background,#fff)}
${frame}[data-size=large] [data-dialog-panel]{--tm-dialog-width:60rem}
${frame} [data-dialog-header]{position:relative;display:flex;flex:none;align-items:center;justify-content:center;height:3.125rem;padding:0 3.5rem;color:var(--ui-modal-header-foreground,#fff);background:var(--ui-modal-header-background,var(--looks-secondary,#855cd6))}
${frame} [data-dialog-title]{margin:0;overflow:hidden;font-size:1rem;font-weight:normal;letter-spacing:.4px;text-overflow:ellipsis;white-space:nowrap}
${frame} [data-dialog-header] [data-dialog-close]{position:absolute;right:1rem;display:grid;place-items:center;width:1.75rem;height:1.75rem;margin:0;padding:0;border:0;border-radius:50%;color:inherit;background:var(--ui-black-transparent,hsla(0,0%,0%,.15));box-shadow:0 0 0 2px var(--ui-black-transparent,hsla(0,0%,0%,.15));cursor:pointer;transition:transform .15s ease-out,box-shadow .15s ease-out}
${frame} [data-dialog-header] [data-dialog-close]::before{content:"";width:.875rem;height:.875rem;background-color:currentColor;-webkit-mask:${closeIcon} center/contain no-repeat;mask:${closeIcon} center/contain no-repeat}
${frame} [data-dialog-header] [data-dialog-close]:hover{transform:scale(1.1);box-shadow:0 0 0 4px var(--ui-black-transparent,hsla(0,0%,0%,.15))}
${frame} [data-dialog-header] [data-dialog-close]:focus-visible{outline:2px solid currentColor;outline-offset:2px}
${frame} [data-dialog-body]{display:flex;flex:1 1 auto;flex-direction:column;gap:.625rem;min-height:0;overflow:auto;padding:1.5rem 2.25rem}
${frame} [data-dialog-actions]{display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:.5rem}
`;

let nextTitleId = 0;

export function createDialogFrame(options: DialogFrameOptions): DialogFrame {
  const {document} = options;
  const root = document.createElement('section');
  const style = document.createElement('style');
  const panel = document.createElement('div');
  const header = document.createElement('header');
  const heading = document.createElement('h2');
  const closeButton = document.createElement('button');
  const body = document.createElement('div');
  const titleId = `turbowarp-title-menu-dialog-title-${++nextTitleId}`;

  root.setAttribute(dialogFrameAttribute, 'true');
  root.setAttribute(options.rootAttribute, 'true');
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', titleId);
  root.setAttribute('data-size', options.size ?? 'medium');
  root.setAttribute('data-viewport', options.viewport ? 'true' : 'false');
  // Visibility is the one property a dialog toggles, so it stays apart from the style sheet.
  root.style.display = 'none';
  style.textContent = dialogFrameStyleSheet;
  panel.setAttribute('data-dialog-panel', 'true');
  header.setAttribute('data-dialog-header', 'true');
  heading.setAttribute('data-dialog-title', 'true');
  heading.setAttribute('id', titleId);
  closeButton.type = 'button';
  closeButton.setAttribute('data-dialog-close', 'true');
  body.setAttribute('data-dialog-body', 'true');

  header.append(heading, closeButton);
  panel.append(header, body);
  root.append(style, panel);

  closeButton.addEventListener('click', () => options.onRequestClose());
  root.addEventListener('keydown', (event: Event) => {
    if ((event as KeyboardEvent).key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    options.onRequestClose();
  });

  return Object.freeze({
    root,
    panel,
    heading,
    closeButton,
    body,
    setText(title: string, closeLabel: string) {
      heading.textContent = title;
      closeButton.setAttribute('aria-label', closeLabel);
      closeButton.setAttribute('title', closeLabel);
    },
    focus() {
      const active = document.activeElement;
      if (active && root.contains(active)) return;
      if (typeof closeButton.focus === 'function') closeButton.focus({preventScroll: true});
    }
  });
}

/** Marks a button as one of the frame's actions. */
export function markDialogAction(button: HTMLElement, action: 'cancel' | 'confirm' | 'delete'): HTMLElement {
  button.setAttribute('data-dialog-action', action);
  return button;
}

/** Colours for content inside the frame, from the same GUI tokens with the same defaults. */
export const dialogTone = Object.freeze({
  accent: 'var(--looks-secondary,#855cd6)',
  danger: 'var(--error-primary,#d9363e)',
  error: 'var(--error-primary,#d9363e)',
  muted: 'var(--text-primary-transparent,hsla(225,15%,40%,.75))',
  line: 'var(--ui-black-transparent,hsla(0,0%,0%,.15))',
  field: 'var(--input-background,var(--ui-white,#fff))',
  surface: 'var(--ui-secondary,hsla(215,100%,95%,1))'
});

export type DialogButtonTone = 'primary' | 'plain' | 'danger' | 'active';

/** A button in the GUI's modal button style; the main action takes the accent, a delete the error colour. */
export function dialogButtonStyle(tone: DialogButtonTone): string {
  const palette = {
    primary: `background:${dialogTone.accent};color:#fff;border:1px solid ${dialogTone.accent};`,
    plain: `background:${dialogTone.field};color:inherit;border:1px solid ${dialogTone.line};`,
    danger: `background:${dialogTone.danger};color:#fff;border:1px solid ${dialogTone.danger};`,
    active: `background:${dialogTone.surface};color:inherit;border:1px solid ${dialogTone.accent};`
  }[tone];
  return `${palette}padding:.375rem .75rem;border-radius:.25rem;font:inherit;font-size:13px;font-weight:600;cursor:pointer;`;
}
