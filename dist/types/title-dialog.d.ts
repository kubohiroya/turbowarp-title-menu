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
/**
 * The title screen a project shows on its own stage.
 *
 * Unlike the manager dialogs (`dialog-frame.ts`), this one keeps the project's title-screen look
 * rather than the editor's modal: it is part of the work being presented, shown in the player and
 * in a packaged project as much as in an editor. It still follows the shared close rules: the ×
 * is drawn, not a letter, its name is the translated close label, and Esc does what × does.
 */
export declare function createTitleDialog(options: TitleDialogOptions): TitleDialog;
