import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, parseCommentsSettings } from "../src/core/settings-model";
import { parseDocument, serializeDocument } from "../src/core/store";
import type { CommentMap, ParsedDoc } from "../src/core/types";
import { buildSidebarState } from "../src/vscode/sidebar/state";

const FILE = { uri: "file:///tmp/note.md", name: "note.md" };
const TS = "2026-12-15T10:00:00.000Z";

function doc(prose: string, comments: CommentMap): ParsedDoc {
  return parseDocument(serializeDocument({ prose, comments }, true));
}

function settings(patch: Record<string, unknown> = {}) {
  return parseCommentsSettings({ ...DEFAULT_SETTINGS, ...patch }).settings;
}

describe("buildSidebarState", () => {
  it("returns an empty state without a document", () => {
    const state = buildSidebarState({ file: null, showResolved: false, settings: settings() });
    expect(state.file).toBeNull();
    expect(state.comments).toEqual([]);
    expect(state.totalOpen).toBe(0);
    expect(state.totalResolved).toBe(0);
  });

  it("filters resolved threads and counts both groups", () => {
    const parsed = doc("Alpha beta gamma.", {
      a1: {
        anchor: { exact: "beta", pos: 6 },
        status: "open",
        thread: [{ author: "evgenii", ts: TS, text: "Open thread" }],
      },
      b2: {
        anchor: { exact: "gamma", pos: 11 },
        status: "resolved",
        thread: [{ author: "evgenii", ts: TS, text: "Resolved thread" }],
      },
    });

    const hidden = buildSidebarState({ file: FILE, parsed, showResolved: false, settings: settings() });
    expect(hidden.comments.map((c) => c.id)).toEqual(["a1"]);
    expect(hidden.totalOpen).toBe(1);
    expect(hidden.totalResolved).toBe(1);

    const shown = buildSidebarState({ file: FILE, parsed, showResolved: true, settings: settings() });
    expect(shown.comments.map((c) => c.id)).toEqual(["a1", "b2"]);
  });

  it("classifies resolved, ambiguous, orphaned and note anchors", () => {
    const parsed = doc("one two one. Tail.", {
      n1: { anchor: { exact: "", scope: "note" }, status: "open", thread: [{ author: "a", ts: TS, text: "note" }] },
      r1: { anchor: { exact: "Tail", pos: 13 }, status: "open", thread: [{ author: "a", ts: TS, text: "ok" }] },
      o1: { anchor: { exact: "missing", pos: 0 }, status: "open", thread: [{ author: "a", ts: TS, text: "gone" }] },
      a1: { anchor: { exact: "one", pos: 0 }, status: "open", thread: [{ author: "a", ts: TS, text: "dup" }] },
    });

    const state = buildSidebarState({ file: FILE, parsed, showResolved: false, settings: settings() });
    const byId = Object.fromEntries(state.comments.map((c) => [c.id, c]));
    expect(byId.n1.resolution).toBe("note");
    expect(byId.n1.quote).toBeNull();
    expect(byId.r1.resolution).toBe("resolved");
    expect(byId.o1.resolution).toBe("orphaned");
    expect(byId.a1.resolution).toBe("ambiguous");
    // Note comments first in document order, orphaned last.
    expect(state.comments.map((c) => c.id)).toEqual(["n1", "a1", "r1", "o1"]);
  });

  it("computes canAccept for suggestions", () => {
    const parsed = doc("Replace this phrase here.", {
      s1: {
        anchor: { exact: "this phrase", pos: 8 },
        status: "open",
        suggestion: { replacement: "that phrase", author: "Claude", ts: TS },
        thread: [{ author: "Claude", ts: TS, text: "Clearer." }],
      },
      s2: {
        anchor: { exact: "this phrase", pos: 8 },
        status: "open",
        suggestion: { replacement: "", author: "Claude", ts: TS },
        thread: [],
      },
    });
    const state = buildSidebarState({ file: FILE, parsed, showResolved: false, settings: settings() });
    const byId = Object.fromEntries(state.comments.map((c) => [c.id, c]));
    expect(byId.s1.suggestion?.replacement).toBe("that phrase");
    expect(byId.s1.canAccept).toBe(true);
    expect(byId.s2.canAccept).toBe(false);
  });

  it("hides timestamps according to timestampDisplay", () => {
    const parsed = doc("Alpha.", {
      a1: { anchor: { exact: "Alpha", pos: 0 }, status: "open", thread: [{ author: "a", ts: TS, text: "x" }] },
    });
    const hidden = buildSidebarState({
      file: FILE,
      parsed,
      showResolved: false,
      settings: settings({ timestampDisplay: "hidden" }),
    });
    expect(hidden.comments[0].entries[0].tsDisplay).toBeNull();
    expect(hidden.comments[0].entries[0].tsTitle).toBeTruthy();
  });

  it("surfaces parse errors and keeps the document untouched", () => {
    const parsed: ParsedDoc = {
      prose: "Broken\n",
      comments: {},
      error: "Unexpected token",
    };
    const state = buildSidebarState({ file: FILE, parsed, showResolved: false, settings: settings() });
    expect(state.error).toBe("Unexpected token");
    expect(state.comments).toEqual([]);
  });

  it("passes the draft through and exposes submitShortcut", () => {
    const parsed = doc("Alpha.", {});
    const state = buildSidebarState({
      file: FILE,
      parsed,
      showResolved: false,
      draft: { kind: "comment", quote: "Alpha" },
      settings: settings({ submitShortcut: "mod-enter" }),
    });
    expect(state.draft).toEqual({ kind: "comment", quote: "Alpha" });
    expect(state.settings.submitShortcut).toBe("mod-enter");
  });
});
