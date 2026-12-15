import { withoutWhitespace, visibleText } from "../../core/markdown-text";
import { resolveAll } from "../../core/store";
import type { CommentMap } from "../../core/types";
import type { PreviewHighlight, PreviewSelection } from "./types";

/**
 * Pure mapping between the rendered preview text and the markdown source.
 * Mirrors the visible-text semantics of upstream `visibleText` but keeps a
 * per-character offset map, so a selection in rendered text can be translated
 * back into a prose range for `makeAnchor`.
 */

export interface VisibleTextWithOffsets {
  text: string;
  /** offsets[i] = index in the original markdown for visible character i. */
  offsets: number[];
}

interface IndexedMatch {
  indices?: Array<[number, number] | undefined>;
}

function replaceKeepingOffsets(
  input: VisibleTextWithOffsets,
  pattern: RegExp,
  groupIndex: number
): VisibleTextWithOffsets {
  const regex = new RegExp(pattern.source, pattern.flags.includes("d") ? pattern.flags : `${pattern.flags}d`);
  let text = "";
  const offsets: number[] = [];
  let last = 0;
  for (const match of input.text.matchAll(regex)) {
    const indices = (match as unknown as IndexedMatch).indices;
    if (!indices) continue;
    const whole = indices[0];
    if (!whole) continue;
    const group = indices[groupIndex];
    text += input.text.slice(last, whole[0]);
    offsets.push(...input.offsets.slice(last, whole[0]));
    if (group) {
      text += input.text.slice(group[0], group[1]);
      offsets.push(...input.offsets.slice(group[0], group[1]));
    }
    last = whole[1];
  }
  text += input.text.slice(last);
  offsets.push(...input.offsets.slice(last));
  return { text, offsets };
}

/**
 * Same replacement sequence as `visibleText` from core/markdown-text.ts, with
 * an offset map. Invariant (tested): `.text === visibleText(md)`.
 */
export function visibleTextWithOffsets(md: string): VisibleTextWithOffsets {
  let current: VisibleTextWithOffsets = {
    text: md,
    offsets: Array.from({ length: md.length }, (_, index) => index),
  };
  current = replaceKeepingOffsets(current, /\[\[([^\]|]+)\|([^\]]+)\]\]/g, 2);
  current = replaceKeepingOffsets(current, /\[\[([^\]]+)\]\]/g, 1);
  current = replaceKeepingOffsets(current, /!?\[([^\]]*)\]\([^)]*\)/g, 1);
  current = replaceKeepingOffsets(current, /(\*\*|__)(.+?)\1/g, 2);
  current = replaceKeepingOffsets(current, /(\*|_)(.+?)\1/g, 2);
  current = replaceKeepingOffsets(current, /~~(.+?)~~/g, 1);
  current = replaceKeepingOffsets(current, /==(.+?)==/g, 1);
  current = replaceKeepingOffsets(current, /`([^`]+)`/g, 1);
  return current;
}

export type SelectionMappingResult =
  | { ok: true; start: number; end: number }
  | { ok: false; reason: "empty" | "not-found" | "ambiguous" };

function commonSuffixLength(a: string, b: string): number {
  let count = 0;
  const max = Math.min(a.length, b.length);
  while (count < max && a.charCodeAt(a.length - 1 - count) === b.charCodeAt(b.length - 1 - count)) {
    count++;
  }
  return count;
}

function commonPrefixLength(a: string, b: string): number {
  let count = 0;
  const max = Math.min(a.length, b.length);
  while (count < max && a.charCodeAt(count) === b.charCodeAt(count)) count++;
  return count;
}

const BALANCE_MARKERS = ["**", "__", "~~", "==", "`", "*", "_"] as const;

function countOccurrences(haystack: string, needle: string): number {
  let count = 0;
  let index = haystack.indexOf(needle);
  while (index !== -1) {
    count++;
    index = haystack.indexOf(needle, index + needle.length);
  }
  return count;
}

/**
 * A selection inside `**bold**` maps to the inner characters only; that slice
 * would contain an unbalanced `**`. Expand the raw range to the surrounding
 * marker pair so anchors/suggestions do not cut markdown formatting in half.
 */
function expandBalancedMarkers(prose: string, start: number, end: number): { start: number; end: number } {
  for (const marker of BALANCE_MARKERS) {
    for (let guard = 0; guard < 8; guard++) {
      const slice = prose.slice(start, end);
      if (countOccurrences(slice, marker) % 2 === 0) break;
      if (start >= marker.length && prose.slice(start - marker.length, start) === marker) {
        start -= marker.length;
        continue;
      }
      if (prose.slice(end, end + marker.length) === marker) {
        end += marker.length;
        continue;
      }
      break;
    }
  }
  return { start, end };
}

/**
 * Maps a rendered-text selection (text + surrounding rendered context) to a
 * range in the markdown prose. Whitespace is ignored on both sides; duplicate
 * matches are disambiguated by the surrounding context; inline marker pairs are
 * re-balanced afterwards.
 */
export function mapSelectionToSource(prose: string, selection: PreviewSelection): SelectionMappingResult {
  const needle = withoutWhitespace(selection.text).text;
  if (!needle) return { ok: false, reason: "empty" };

  const visible = visibleTextWithOffsets(prose);
  const normalized = withoutWhitespace(visible.text);
  const occurrences: number[] = [];
  for (
    let index = normalized.text.indexOf(needle);
    index >= 0;
    index = normalized.text.indexOf(needle, index + 1)
  ) {
    occurrences.push(index);
  }
  if (occurrences.length === 0) return { ok: false, reason: "not-found" };

  let chosen = occurrences[0];
  if (occurrences.length > 1) {
    const before = withoutWhitespace(selection.before).text;
    const after = withoutWhitespace(selection.after).text;
    let bestScore = -1;
    let bestCount = 0;
    for (const index of occurrences) {
      const score =
        commonSuffixLength(before, normalized.text.slice(0, index)) +
        commonPrefixLength(after, normalized.text.slice(index + needle.length));
      if (score > bestScore) {
        bestScore = score;
        bestCount = 1;
        chosen = index;
      } else if (score === bestScore) {
        bestCount++;
      }
    }
    if (bestScore <= 0 || bestCount !== 1) return { ok: false, reason: "ambiguous" };
  }

  const first = normalized.offsets[chosen];
  const last = normalized.offsets[chosen + needle.length - 1];
  if (first === undefined || last === undefined) return { ok: false, reason: "not-found" };
  const rawStart = visible.offsets[first];
  const rawEnd = visible.offsets[last] + 1;
  if (rawStart === undefined || rawEnd === undefined || rawEnd <= rawStart) {
    return { ok: false, reason: "not-found" };
  }
  const balanced = expandBalancedMarkers(prose, rawStart, rawEnd);
  return { ok: true, start: balanced.start, end: balanced.end };
}

/**
 * Highlights for the preview, in document order. Only open, uniquely
 * resolvable anchors (not note comments, not orphaned/ambiguous) are included.
 * `needle` is the normalized rendered text to search for client-side.
 */
export function buildPreviewHighlights(prose: string, comments: CommentMap): PreviewHighlight[] {
  const resolved = resolveAll(prose, comments)
    .flatMap((entry) => {
      if (
        entry.comment.status !== "open" ||
        entry.resolution.kind !== "resolved" ||
        entry.resolution.ambiguous
      ) {
        return [];
      }
      return [{ id: entry.id, start: entry.resolution.start, exact: entry.comment.anchor.exact }];
    })
    .sort((a, b) => a.start - b.start);

  const highlights: PreviewHighlight[] = [];
  for (const entry of resolved) {
    const needle = withoutWhitespace(visibleText(entry.exact)).text;
    if (!needle) continue;
    highlights.push({ commentId: entry.id, needle });
  }
  return highlights;
}
