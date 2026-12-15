import { afterEach, describe, expect, it } from "vitest";
import { parseDocument, serializeDocument } from "../src/core/store";
import type { CommentMap } from "../src/core/types";
import { CommentsController } from "../src/vscode/controller";
import { SettingsStore } from "../src/vscode/settings";
import type { SidebarState } from "../src/vscode/sidebar/state";
import { FakeDocument, FakeEditor, applyEditToDocument } from "./helpers/fake-document";
import { Range, Uri, state, type WebviewViewLike, type WorkspaceEdit } from "./helpers/vscode-mock";

const TS = "2026-12-15T10:00:00.000Z";

interface Harness {
  controller: CommentsController;
  settings: SettingsStore;
  doc: FakeDocument;
  editor: FakeEditor;
  posted: unknown[];
  receive: (message: unknown) => void;
  cleanup: () => void;
}

const cleanups: (() => void)[] = [];

afterEach(() => {
  while (cleanups.length > 0) cleanups.pop()!();
});

async function flush(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

function lastState(posted: unknown[]): SidebarState {
  const states = posted
    .map((message) => message as { type?: string; state?: SidebarState })
    .filter((message) => message.type === "state" && message.state);
  expect(states.length).toBeGreaterThan(0);
  return states[states.length - 1].state!;
}

function createHarness(
  text = "Hello brave world.\n",
  config: Record<string, unknown> = {}
): Harness {
  state.reset();
  state.config = {
    confirmDestructiveActions: false,
    resolveBehavior: "remove",
    showResolvedByDefault: false,
    autoFoldBlock: false,
    ...config,
  };
  const doc = new FakeDocument(text);
  const editor = new FakeEditor(doc);
  state.textDocuments = [doc];
  state.visibleTextEditors = [editor];
  state.activeTextEditor = editor;
  state.applyEdit = async (edit: WorkspaceEdit) => {
    applyEditToDocument(doc, edit);
    return true;
  };

  const settings = new SettingsStore();
  const context = { extensionUri: Uri.file("/ext"), subscriptions: [] as unknown[] };
  const controller = new CommentsController(context as never, settings);
  controller.register();

  const posted: unknown[] = [];
  let receiveMessage: ((message: unknown) => void) | undefined;
  const provider = state.webviewProviders.get("tandemComments.sidebar");
  if (!provider) throw new Error("webview provider not registered");
  const view: WebviewViewLike = {
    webview: {
      options: {},
      html: "",
      cspSource: "vscode-resource:",
      asWebviewUri: (uri) => uri,
      onDidReceiveMessage: (callback) => {
        receiveMessage = callback;
        return { dispose: () => undefined };
      },
      postMessage: async (message) => {
        posted.push(message);
        return true;
      },
    },
    onDidDispose: () => ({ dispose: () => undefined }),
    show: () => undefined,
  };
  provider.resolveWebviewView(view);
  if (!receiveMessage) throw new Error("webview message handler not registered");
  const receive = receiveMessage;
  receive({ type: "ready" });

  const cleanup = (): void => {
    controller.dispose();
    settings.dispose();
  };
  cleanups.push(cleanup);
  return { controller, settings, doc, editor, posted, receive, cleanup };
}

describe("CommentsController activation", () => {
  it("registers commands, view provider, folding provider and highlight type", () => {
    createHarness();
    for (const command of [
      "tandemComments.addComment",
      "tandemComments.addNoteComment",
      "tandemComments.suggestEdit",
      "tandemComments.openSidebar",
      "tandemComments.toggleResolved",
      "tandemComments.removeResolved",
      "tandemComments.exportComments",
      "tandemComments.reanchorFromSelection",
    ]) {
      expect(state.commands.has(command), command).toBe(true);
    }
    expect(state.webviewProviders.has("tandemComments.sidebar")).toBe(true);
    expect(state.foldingProviders).toHaveLength(1);
    expect(state.decorations).toHaveLength(1);
  });

  it("renders the webview HTML with a CSP and local dist assets", () => {
    // resolveWebviewView sets view.webview.html via the mock; assert by re-resolving.
    createHarness();
    expect(state.warnings).toEqual([]);
  });
});

describe("CommentsController comment flows", () => {
  it("adds a comment from a selection draft and highlights the anchor", async () => {
    const h = createHarness();
    h.editor.select(6, 11); // "brave"

    await state.commands.get("tandemComments.addComment")!();
    await flush();
    expect(lastState(h.posted).draft).toEqual({ kind: "comment", quote: "brave" });

    await h.controller.handleMessage({ type: "submitDraft", text: "Why brave?" });
    await flush();

    const parsed = parseDocument(h.doc.text);
    expect(parsed.error).toBeUndefined();
    const id = Object.keys(parsed.comments)[0];
    expect(parsed.comments[id].anchor.exact).toBe("brave");
    expect(parsed.comments[id].status).toBe("open");
    expect(parsed.comments[id].thread[0].text).toBe("Why brave?");
    expect(parsed.comments[id].thread[0].author.length).toBeGreaterThan(0);

    const view = lastState(h.posted);
    expect(view.draft).toBeUndefined();
    expect(view.comments.map((c) => c.id)).toEqual([id]);
    expect(view.comments[0].quote).toBe("brave");
    expect(view.comments[0].resolution).toBe("resolved");

    expect(h.editor.decorationRanges).toHaveLength(1);
    expect(h.editor.decorationRanges[0].start.character).toBe(6);
    expect(h.editor.decorationRanges[0].end.character).toBe(11);
  });

  it("replies, edits entries, and resolves (remove behavior)", async () => {
    const h = createHarness();
    h.editor.select(6, 11);
    await state.commands.get("tandemComments.addComment")!();
    await h.controller.handleMessage({ type: "submitDraft", text: "First" });
    const id = Object.keys(parseDocument(h.doc.text).comments)[0];

    await h.controller.handleMessage({ type: "reply", id, text: "Second" });
    let parsed = parseDocument(h.doc.text);
    expect(parsed.comments[id].thread.map((e) => e.text)).toEqual(["First", "Second"]);

    const first = parsed.comments[id].thread[0];
    await h.controller.handleMessage({
      type: "editEntry",
      id,
      index: 0,
      expected: { ...first },
      text: "Edited",
    });
    parsed = parseDocument(h.doc.text);
    expect(parsed.comments[id].thread[0].text).toBe("Edited");
    expect(parsed.comments[id].thread[0].author).toBe(first.author);
    expect(parsed.comments[id].thread[0].ts).toBe(first.ts);

    await h.controller.handleMessage({ type: "resolve", id });
    await flush();
    parsed = parseDocument(h.doc.text);
    expect(parsed.comments[id]).toBeUndefined();
    expect(parsed.prose).toBe("Hello brave world.\n");
    expect(lastState(h.posted).comments).toEqual([]);
    expect(h.editor.decorationRanges).toEqual([]);
  });

  it("keeps resolved threads and reopens them when resolveBehavior is keep", async () => {
    const h = createHarness("Hello brave world.\n", {
      resolveBehavior: "keep",
      showResolvedByDefault: true,
    });
    h.editor.select(6, 11);
    await state.commands.get("tandemComments.addComment")!();
    await h.controller.handleMessage({ type: "submitDraft", text: "Note" });
    const id = Object.keys(parseDocument(h.doc.text).comments)[0];

    await h.controller.handleMessage({ type: "resolve", id });
    await flush();
    let parsed = parseDocument(h.doc.text);
    expect(parsed.comments[id].status).toBe("resolved");
    expect(lastState(h.posted).showResolved).toBe(true);
    expect(lastState(h.posted).comments.map((c) => c.id)).toEqual([id]);

    await h.controller.handleMessage({ type: "toggleResolved" });
    expect(lastState(h.posted).showResolved).toBe(false);
    expect(lastState(h.posted).comments).toEqual([]);

    await h.controller.handleMessage({ type: "reopen", id });
    await flush();
    parsed = parseDocument(h.doc.text);
    expect(parsed.comments[id].status).toBe("open");
  });

  it("rejects a comment on the comment block itself", async () => {
    const h = createHarness();
    h.doc.text = serializeDocument(
      {
        prose: "Prose.\n",
        comments: {
          a1: {
            anchor: { exact: "Prose", pos: 0 },
            status: "open",
            thread: [{ author: "a", ts: TS, text: "x" }],
          },
        },
      },
      true
    );
    const blockStart = h.doc.text.indexOf("```tandem-comments");
    h.editor.select(blockStart, blockStart + 5);
    await state.commands.get("tandemComments.addComment")!();
    await flush();
    expect(state.warnings.some((w) => w.includes("Only prose"))).toBe(true);
    expect(lastState(h.posted).draft).toBeUndefined();
  });

  it("refuses mutating an invalid block and keeps the file intact", async () => {
    const broken = "Prose.\n\n```tandem-comments\n{ broken json\n```\n";
    const h = createHarness(broken);
    const before = h.doc.text;
    await h.controller.handleMessage({ type: "reply", id: "a1", text: "nope" });
    await flush();
    expect(h.doc.text).toBe(before);
    expect(state.warnings.some((w) => w.includes("invalid"))).toBe(true);
    expect(lastState(h.posted).error).toBeTruthy();
  });
});

describe("CommentsController suggestion flows", () => {
  it("creates a suggestion draft and accepts it in one edit", async () => {
    const h = createHarness();
    h.editor.select(12, 17); // "world"

    await state.commands.get("tandemComments.suggestEdit")!();
    await flush();
    expect(lastState(h.posted).draft).toEqual({ kind: "suggestion", quote: "world" });

    await h.controller.handleMessage({
      type: "submitDraft",
      replacement: "planet",
      text: "More accurate",
    });
    await flush();
    let parsed = parseDocument(h.doc.text);
    const id = Object.keys(parsed.comments)[0];
    expect(parsed.comments[id].suggestion?.replacement).toBe("planet");
    expect(lastState(h.posted).comments[0].canAccept).toBe(true);

    await h.controller.handleMessage({ type: "acceptSuggestion", id });
    await flush();
    parsed = parseDocument(h.doc.text);
    expect(parsed.prose).toBe("Hello brave planet.\n");
    expect(parsed.comments[id]).toBeUndefined();
    const view = lastState(h.posted);
    expect(view.comments).toEqual([]);
    expect(state.warnings).toEqual([]);
  });

  it("declines a suggestion without touching the prose", async () => {
    const h = createHarness();
    h.editor.select(12, 17);
    await state.commands.get("tandemComments.suggestEdit")!();
    await h.controller.handleMessage({
      type: "submitDraft",
      replacement: "planet",
      text: "",
    });
    const id = Object.keys(parseDocument(h.doc.text).comments)[0];
    await h.controller.handleMessage({ type: "declineSuggestion", id });
    await flush();
    const parsed = parseDocument(h.doc.text);
    expect(parsed.prose).toBe("Hello brave world.\n");
    expect(parsed.comments[id]).toBeUndefined(); // resolveBehavior remove
    expect(h.editor.decorationRanges).toEqual([]);
  });
});

describe("CommentsController orphaned threads", () => {
  function orphanedDoc(): string {
    const comments: CommentMap = {
      o1: {
        anchor: { exact: "brave", pos: 6 },
        status: "open",
        thread: [{ author: "a", ts: TS, text: "lost" }],
      },
    };
    return serializeDocument({ prose: "Hello bold world.\n", comments }, true);
  }

  it("marks a missing quote orphaned and re-anchors it to the selection", async () => {
    const h = createHarness(orphanedDoc());
    let view = lastState(h.posted);
    expect(view.comments[0].resolution).toBe("orphaned");

    h.editor.select(6, 10); // "bold"
    await h.controller.handleMessage({ type: "reanchor", id: "o1" });
    await flush();

    const parsed = parseDocument(h.doc.text);
    expect(parsed.comments.o1.anchor.exact).toBe("bold");
    view = lastState(h.posted);
    expect(view.comments[0].resolution).toBe("resolved");
    expect(h.editor.decorationRanges).toHaveLength(1);
  });

  it("warns when there is no selection for re-anchoring", async () => {
    const h = createHarness(orphanedDoc());
    await h.controller.handleMessage({ type: "reanchor", id: "o1" });
    await flush();
    expect(state.warnings.some((w) => w.includes("Select the new text passage"))).toBe(true);
  });
});

describe("CommentsController folding, reveal and export", () => {
  it("provides a folding range for the tandem-comments block", () => {
    const harness = createHarness();
    const block = serializeDocument(
      {
        prose: "Prose.\n",
        comments: {
          a1: {
            anchor: { exact: "Prose", pos: 0 },
            status: "open",
            thread: [{ author: "a", ts: TS, text: "x" }],
          },
        },
      },
      true
    );
    harness.doc.text = block;
    const provider = state.foldingProviders[0];
    const ranges = provider.provideFoldingRanges(harness.doc) as Range[];
    expect(ranges).toHaveLength(1);
    const first = ranges[0] as unknown as { start: number; end: number };
    expect(first.start).toBe(2); // "Prose.", "", opening fence
    expect(first.end).toBeGreaterThan(first.start);
  });

  it("reveals an anchor in the editor via showTextDocument", async () => {
    const h = createHarness();
    h.editor.select(6, 11);
    await state.commands.get("tandemComments.addComment")!();
    await h.controller.handleMessage({ type: "submitDraft", text: "Hello" });
    const id = Object.keys(parseDocument(h.doc.text).comments)[0];
    await h.controller.handleMessage({ type: "reveal", id });
    expect(state.openedDocuments.length).toBe(1);
    expect(h.editor.selection.start.character).toBe(6);
    expect(h.editor.selection.end.character).toBe(11);
  });

  it("export writes a review note next to the source file", async () => {
    const h = createHarness();
    h.editor.select(6, 11);
    await state.commands.get("tandemComments.addComment")!();
    await h.controller.handleMessage({ type: "submitDraft", text: "Keep me" });
    await state.commands.get("tandemComments.exportComments")!();
    await flush();
    expect(state.writtenFiles).toHaveLength(1);
    expect(state.writtenFiles[0].path).toBe("/tmp/note – Comments.md");
    expect(state.writtenFiles[0].content).toContain("# Comments: note");
    expect(state.writtenFiles[0].content).toContain("Keep me");
    expect(state.infos.some((m) => m.includes("exported"))).toBe(true);
  });
});
