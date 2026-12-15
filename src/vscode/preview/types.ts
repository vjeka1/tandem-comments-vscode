/** Shared types for the Tandem Comments preview custom editor (M3). */

export interface PreviewSelection {
  /** Rendered text the user selected. */
  text: string;
  /** Up to ~100 rendered characters before the selection (for disambiguation). */
  before: string;
  /** Up to ~100 rendered characters after the selection (for disambiguation). */
  after: string;
}

export interface PreviewHighlight {
  commentId: string;
  /** Normalized visible quote (`withoutWhitespace(visibleText(anchor.exact))`). */
  needle: string;
}

/** Full preview state sent from the extension host to the preview webview. */
export interface PreviewUpdate {
  html: string;
  /** Parse error of the tandem-comments block (preview still renders the prose). */
  error?: string;
  highlights: PreviewHighlight[];
  /** CSS color for highlight backgrounds, derived from highlightColor + highlightOpacity. */
  highlightColor: string;
  fileName: string;
}

export type PreviewNoticeLevel = "info" | "error";

export type PreviewMessage =
  | { type: "ready" }
  | { type: "addComment"; selection: PreviewSelection }
  | { type: "suggestEdit"; selection: PreviewSelection }
  | { type: "revealThread"; id: string }
  | { type: "openLink"; href: string };

export type PreviewHostMessage =
  | { type: "update"; state: PreviewUpdate }
  | { type: "reveal"; id: string }
  | { type: "notice"; level: PreviewNoticeLevel; text: string };
