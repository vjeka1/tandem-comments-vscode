import { describe, expect, it } from "vitest";
import { parseDocument, serializeDocument } from "../src/core/store";
import type { CommentMap } from "../src/core/types";
import { buildPreviewHighlights } from "../src/vscode/preview/mapping";

const TS = "2026-12-15T10:00:00.000Z";

function entry(exact: string, extra: Partial<CommentMap[string]> = {}): CommentMap[string] {
  return {
    anchor: { exact, pos: 0 },
    status: "open",
    thread: [{ author: "a", ts: TS, text: "note" }],
    ...extra,
  };
}

describe("buildPreviewHighlights", () => {
  const prose =
    "Alpha one. **Bold** two. repeat repeat. Tail end.\n";

  it("returns open uniquely resolved anchors in document order", () => {
    const comments: CommentMap = {
      tail: entry("Tail end"),
      bold: entry("**Bold**"),
      alpha: entry("Alpha one"),
    };
    const highlights = buildPreviewHighlights(prose, comments);
    expect(highlights).toEqual([
      { commentId: "alpha", needle: "Alphaone" },
      { commentId: "bold", needle: "Bold" },
      { commentId: "tail", needle: "Tailend" },
    ]);
  });

  it("skips note comments, resolved, orphaned, ambiguous and non-unique entries", () => {
    const comments: CommentMap = {
      note: { anchor: { exact: "", scope: "note" }, status: "open", thread: [] },
      resolved: entry("Alpha one", { status: "resolved" }),
      orphaned: entry("missing quote"),
      ambiguous: entry("repeat"),
      ok: entry("Bold"),
    };
    const highlights = buildPreviewHighlights(prose, comments);
    expect(highlights).toEqual([{ commentId: "ok", needle: "Bold" }]);
  });

  it("includes open suggestions and skips accepted history", () => {
    const comments: CommentMap = {
      s1: {
        anchor: { exact: "Alpha one", pos: 0 },
        status: "open",
        thread: [],
        suggestion: { replacement: "Alpha", author: "Claude", ts: TS },
      },
      s2: {
        anchor: { exact: "Tail end", pos: 0 },
        status: "resolved",
        thread: [],
        suggestion: { replacement: "End", author: "Claude", ts: TS, result: "accepted" },
      },
    };
    expect(buildPreviewHighlights(prose, comments)).toEqual([
      { commentId: "s1", needle: "Alphaone" },
    ]);
  });

  it("works with a document whose block was serialized and parsed", () => {
    const raw = serializeDocument(
      { prose, comments: { a1: entry("Bold") } },
      true
    );
    const parsed = parseDocument(raw);
    expect(parsed.error).toBeUndefined();
    expect(buildPreviewHighlights(parsed.prose, parsed.comments)).toEqual([
      { commentId: "a1", needle: "Bold" },
    ]);
  });
});
