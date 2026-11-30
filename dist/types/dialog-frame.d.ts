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
export declare const dialogFrameAttribute = "data-turbowarp-title-menu-dialog";
/** The GUI's modal, with each GUI token's default written beside it. */
export declare const dialogFrameStyleSheet = "\n[data-turbowarp-title-menu-dialog]{position:absolute;inset:0;z-index:2147483646;align-items:center;justify-content:center;padding:1rem;box-sizing:border-box;background:var(--ui-modal-overlay,rgba(0,0,0,.4));font-family:\"Helvetica Neue\",Helvetica,Arial,sans-serif;font-size:.875rem}\n[data-turbowarp-title-menu-dialog][data-viewport=true]{position:fixed}\n[data-turbowarp-title-menu-dialog] *{box-sizing:border-box}\n[data-turbowarp-title-menu-dialog] [data-dialog-panel]{--tm-dialog-width:36rem;display:flex;flex-direction:column;width:min(var(--tm-dialog-width),100%);max-height:100%;overflow:hidden;border:4px solid var(--ui-white-transparent,hsla(0,100%,100%,.25));border-radius:.5rem;color:var(--ui-modal-foreground,#575e75);background:var(--ui-modal-background,#fff)}\n[data-turbowarp-title-menu-dialog][data-size=large] [data-dialog-panel]{--tm-dialog-width:60rem}\n[data-turbowarp-title-menu-dialog] [data-dialog-header]{position:relative;display:flex;flex:none;align-items:center;justify-content:center;height:3.125rem;padding:0 3.5rem;color:var(--ui-modal-header-foreground,#fff);background:var(--ui-modal-header-background,var(--looks-secondary,#855cd6))}\n[data-turbowarp-title-menu-dialog] [data-dialog-title]{margin:0;overflow:hidden;font-size:1rem;font-weight:normal;letter-spacing:.4px;text-overflow:ellipsis;white-space:nowrap}\n[data-turbowarp-title-menu-dialog] [data-dialog-header] [data-dialog-close]{position:absolute;right:1rem;display:grid;place-items:center;width:1.75rem;height:1.75rem;margin:0;padding:0;border:0;border-radius:50%;color:inherit;background:var(--ui-black-transparent,hsla(0,0%,0%,.15));box-shadow:0 0 0 2px var(--ui-black-transparent,hsla(0,0%,0%,.15));cursor:pointer;transition:transform .15s ease-out,box-shadow .15s ease-out}\n[data-turbowarp-title-menu-dialog] [data-dialog-header] [data-dialog-close]::before{content:\"\";width:.875rem;height:.875rem;background-color:currentColor;-webkit-mask:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath fill='none' stroke='black' stroke-width='2.4' stroke-linecap='round' d='M4.5 4.5l7 7M11.5 4.5l-7 7'/%3E%3C/svg%3E\") center/contain no-repeat;mask:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath fill='none' stroke='black' stroke-width='2.4' stroke-linecap='round' d='M4.5 4.5l7 7M11.5 4.5l-7 7'/%3E%3C/svg%3E\") center/contain no-repeat}\n[data-turbowarp-title-menu-dialog] [data-dialog-header] [data-dialog-close]:hover{transform:scale(1.1);box-shadow:0 0 0 4px var(--ui-black-transparent,hsla(0,0%,0%,.15))}\n[data-turbowarp-title-menu-dialog] [data-dialog-header] [data-dialog-close]:focus-visible{outline:2px solid currentColor;outline-offset:2px}\n[data-turbowarp-title-menu-dialog] [data-dialog-body]{display:flex;flex:1 1 auto;flex-direction:column;gap:.625rem;min-height:0;overflow:auto;padding:1.5rem 2.25rem}\n[data-turbowarp-title-menu-dialog] [data-dialog-actions]{display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:.5rem}\n";
export declare function createDialogFrame(options: DialogFrameOptions): DialogFrame;
/** Marks a button as one of the frame's actions. */
export declare function markDialogAction(button: HTMLElement, action: 'cancel' | 'confirm' | 'delete'): HTMLElement;
/** Colours for content inside the frame, from the same GUI tokens with the same defaults. */
export declare const dialogTone: Readonly<{
    accent: "var(--looks-secondary,#855cd6)";
    danger: "var(--error-primary,#d9363e)";
    error: "var(--error-primary,#d9363e)";
    muted: "var(--text-primary-transparent,hsla(225,15%,40%,.75))";
    line: "var(--ui-black-transparent,hsla(0,0%,0%,.15))";
    field: "var(--input-background,var(--ui-white,#fff))";
    surface: "var(--ui-secondary,hsla(215,100%,95%,1))";
}>;
export type DialogButtonTone = 'primary' | 'plain' | 'danger' | 'active';
/** A button in the GUI's modal button style; the main action takes the accent, a delete the error colour. */
export declare function dialogButtonStyle(tone: DialogButtonTone): string;
