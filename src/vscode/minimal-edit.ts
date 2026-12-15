/**
 * Minimal single-span text edit between two versions of a document.
 *
 * Used to turn a full re-serialization of a markdown file into one small
 * `WorkspaceEdit` range, so VS Code keeps cursor/selection mapping and a single
 * undo step. Offsets are UTF-16 code units (the same units VS Code uses for
 * `TextDocument.positionAt` / `offsetAt`).
 */

export interface TextEditSpan {
  /** Inclusive start offset in the old text. */
  from: number;
  /** Exclusive end offset in the old text. */
  to: number;
  /** Replacement text inserted at [from, to). */
  insert: string;
}

function isHighSurrogate(code: number): boolean {
  return code >= 0xd800 && code <= 0xdbff;
}

function isLowSurrogate(code: number): boolean {
  return code >= 0xdc00 && code <= 0xdfff;
}

export function minimalEdit(oldText: string, newText: string): TextEditSpan | null {
  if (oldText === newText) return null;

  // Longest common prefix.
  const maxPrefix = Math.min(oldText.length, newText.length);
  let start = 0;
  while (start < maxPrefix && oldText.charCodeAt(start) === newText.charCodeAt(start)) start++;
  // Never split a surrogate pair at the prefix boundary.
  if (
    start > 0 &&
    start < oldText.length &&
    isLowSurrogate(oldText.charCodeAt(start)) &&
    isHighSurrogate(oldText.charCodeAt(start - 1))
  ) {
    start--;
  }

  // Longest common suffix (bounded by the prefix boundary).
  let endOld = oldText.length;
  let endNew = newText.length;
  while (
    endOld > start &&
    endNew > start &&
    oldText.charCodeAt(endOld - 1) === newText.charCodeAt(endNew - 1)
  ) {
    endOld--;
    endNew--;
  }
  // Never split a surrogate pair at the suffix boundary.
  if (
    endOld > start &&
    endOld < oldText.length &&
    endNew > start &&
    endNew < newText.length &&
    isLowSurrogate(oldText.charCodeAt(endOld)) &&
    isHighSurrogate(oldText.charCodeAt(endOld - 1)) &&
    isLowSurrogate(newText.charCodeAt(endNew)) &&
    isHighSurrogate(newText.charCodeAt(endNew - 1))
  ) {
    endOld++;
    endNew++;
  }

  return { from: start, to: endOld, insert: newText.slice(start, endNew) };
}
