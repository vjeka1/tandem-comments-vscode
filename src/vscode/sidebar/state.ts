import { formatTs } from "../../core/export";
import { sortSidebarComments } from "../../core/sidebar-preferences";
import { isNoteAnchor, resolveAll } from "../../core/store";
import type { CommentsSettings, SubmitShortcut } from "../../core/settings-model";
import { formatSidebarTimestamp } from "../../core/timestamp";
import type { ParsedDoc, ResolvedComment } from "../../core/types";

export type DraftKind = "comment" | "suggestion" | "note";

/** What the webview needs to render the open draft (the anchor itself stays in the extension host). */
export interface SidebarDraftView {
  kind: DraftKind;
  quote: string | null;
}

export interface SidebarEntryView {
  index: number;
  author: string;
  ts: string;
  text: string;
  /** Timestamp formatted according to `timestampDisplay`; null when hidden. */
  tsDisplay: string | null;
  /** Full timestamp for tooltips. */
  tsTitle: string;
}

export interface SidebarSuggestionView {
  replacement: string;
  author: string;
  ts: string;
  tsDisplay: string | null;
  tsTitle: string;
  result?: "accepted" | "declined";
}

export type SidebarResolution = "resolved" | "ambiguous" | "note" | "orphaned";

export interface SidebarCommentView {
  id: string;
  quote: string | null;
  resolution: SidebarResolution;
  status: "open" | "resolved";
  entries: SidebarEntryView[];
  suggestion?: SidebarSuggestionView;
  /** Accept is only offered for uniquely resolvable open suggestions with a non-empty replacement. */
  canAccept: boolean;
}

export interface SidebarState {
  file: { uri: string; name: string } | null;
  /** Thread card to scroll into view and flash (click on a preview highlight). */
  focusId?: string;
  /** Parse error of the tandem-comments block, if any. Mutations are disabled while set. */
  error?: string;
  showResolved: boolean;
  comments: SidebarCommentView[];
  totalOpen: number;
  totalResolved: number;
  draft?: SidebarDraftView;
  settings: {
    submitShortcut: SubmitShortcut;
  };
}

export interface BuildSidebarStateInput {
  file: { uri: string; name: string } | null;
  /** Parsed document; undefined when there is no active markdown document. */
  parsed?: ParsedDoc;
  showResolved: boolean;
  draft?: SidebarDraftView;
  focusId?: string;
  settings: CommentsSettings;
}

function toEntryViews(r: ResolvedComment, settings: CommentsSettings): SidebarEntryView[] {
  return r.comment.thread.map((entry, index) => ({
    index,
    author: entry.author,
    ts: entry.ts,
    text: entry.text,
    tsDisplay: formatSidebarTimestamp(entry.ts, settings.timestampDisplay),
    tsTitle: formatTs(entry.ts),
  }));
}

function toView(r: ResolvedComment, settings: CommentsSettings): SidebarCommentView {
  const { comment } = r;
  const resolution: SidebarResolution =
    r.resolution.kind === "resolved"
      ? r.resolution.ambiguous
        ? "ambiguous"
        : "resolved"
      : r.resolution.kind;
  const suggestion = comment.suggestion;
  const suggestionView: SidebarSuggestionView | undefined = suggestion
    ? {
        replacement: typeof suggestion.replacement === "string" ? suggestion.replacement : "",
        author: suggestion.author,
        ts: suggestion.ts,
        tsDisplay: formatSidebarTimestamp(suggestion.ts, settings.timestampDisplay),
        tsTitle: formatTs(suggestion.ts),
        result:
          suggestion.result === "accepted" || suggestion.result === "declined"
            ? suggestion.result
            : undefined,
      }
    : undefined;
  const canAccept =
    comment.status === "open" &&
    !!suggestionView &&
    !suggestionView.result &&
    resolution === "resolved" &&
    suggestionView.replacement.length > 0;

  return {
    id: r.id,
    quote: isNoteAnchor(comment.anchor) ? null : comment.anchor.exact,
    resolution,
    status: comment.status,
    entries: toEntryViews(r, settings),
    suggestion: suggestionView,
    canAccept,
  };
}

/**
 * Pure projection of a parsed document into the sidebar view state.
 * All filtering, sorting and timestamp formatting is done here so the webview
 * only renders; this function is unit-tested without VS Code.
 */
export function buildSidebarState(input: BuildSidebarStateInput): SidebarState {
  const { file, parsed, showResolved, draft, focusId, settings } = input;
  const base: SidebarState = {
    file,
    focusId,
    showResolved,
    comments: [],
    totalOpen: 0,
    totalResolved: 0,
    draft,
    settings: { submitShortcut: settings.submitShortcut },
  };

  if (!parsed) return base;
  if (parsed.error) return { ...base, error: parsed.error };

  const all = resolveAll(parsed.prose, parsed.comments);
  const totalOpen = all.filter((r) => r.comment.status === "open").length;
  const totalResolved = all.filter((r) => r.comment.status === "resolved").length;
  const visible = showResolved ? all : all.filter((r) => r.comment.status === "open");
  const sorted = sortSidebarComments(visible, settings.sidebarSortOrder);

  return {
    ...base,
    comments: sorted.map((r) => toView(r, settings)),
    totalOpen,
    totalResolved,
  };
}
