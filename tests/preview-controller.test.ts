import { afterEach, describe, expect, it } from "vitest";
import { makeAnchor, parseDocument, serializeDocument } from "../src/core/store";
import { CommentsController } from "../src/vscode/controller";
import type { PreviewUpdate } from "../src/vscode/preview/types";
import { SettingsStore } from "../src/vscode/settings";
import type { SidebarState } from "../src/vscode/sidebar/state";
import { FakeDocument, FakeEditor, applyEditToDocument } from "./helpers/fake-document";
import {
  Uri,
  ViewColumn,
  state,
  type WorkspaceEdit,
} from "./helpers/vscode-mock";

const TS = "2026-12-15T10:00:00.000Z";

interface FakePreviewPanel {
  webview: {
    options: unknown;
    html: string;
    cspSource: string;
    asWebviewUri(uri: Uri): Uri;
    onDidReceiveMessage(cb: (message: unknown) => void): { dispose(): void };
    postMessage(message: unknown): Promise<boolean>;
  };
  visible: boolean;
  posted: unknown[];
  receive(message: unknown): void;
  fireViewState(): void;
  fireDispose(): void;
}

function createPreviewPanel(): FakePreviewPanel {
  let receiveCallback: ((message: unknown) => void) | undefined;
  let viewStateCallback: ((event: unknown) => void) | undefined;
  let disposeCallback: (() => void) | undefined;
  const posted: unknown[] = [];
  const panel: FakePreviewPanel = {
    webview: {
      options: {},
      html: "",
      cspSource: "vscode-resource:",
      asWebviewUri: (uri) => uri,
      onDidReceiveMessage: (cb) => {
        receiveCallback = cb;
        return { dispose: () => undefined };
      },
      postMessage: async (message) => {
        posted.push(message);
        return true;
      },
    },
    visible: true,
    posted,
    receive: (message) => receiveCallback?.(message),
    fireViewState: () => viewStateCallback?.({ webviewPanel: panel }),
    fireDispose: () => disposeCallback?.(),
  };
  // Provider registers extra methods on the panel object.
  Object.assign(panel, {
    onDidDispose: (cb: () => void) => {
      disposeCallback = cb;
      return { dispose: () => undefined };
    },
    onDidChangeViewState: (cb: (event: unknown) => void) => {
      viewStateCallback = cb;
      return { dispose: () => undefined };
    },
  });
  return panel;
}

function lastUpdate(panel: FakePreviewPanel): PreviewUpdate {
  const updates = panel.posted
    .map((m) => m as { type?: string; state?: PreviewUpdate })
    .filter((m) => m.type === "update");
  expect(updates.length).toBeGreaterThan(0);
  return updates[updates.length - 1].state!;
}

function notices(panel: FakePreviewPanel): { level?: string; text?: string }[] {
  return panel.posted
    .map((m) => m as { type?: string; level?: string; text?: string })
    .filter((m) => m.type === "notice");
}

interface Harness {
  controller: CommentsController;
  settings: SettingsStore;
  doc: FakeDocument;
  editor: FakeEditor;
  panel: FakePreviewPanel;
  sidebarPosted: unknown[];
  sidebarReceive: (message: unknown) => void;
  lastSidebarState: () => SidebarState;
  cleanup: () => void;
}

const cleanups: (() => void)[] = [];

afterEach(() => {
  while (cleanups.length > 0) cleanups.pop()!();
});

async function flush(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

function sidebarStateOf(posted: unknown[]): SidebarState {
  const states = posted
    .map((m) => m as { type?: string; state?: SidebarState })
    .filter((m) => m.type === "state" && m.state);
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

  // Sidebar webview view (so drafts and focus state can be observed).
  const sidebarPosted: unknown[] = [];
  let sidebarReceive: ((message: unknown) => void) | undefined;
  const sidebarProvider = state.webviewProviders.get("tandemComments.sidebar")!;
  sidebarProvider.resolveWebviewView({
    webview: {
      options: {},
      html: "",
      cspSource: "vscode-resource:",
      asWebviewUri: (uri: Uri) => uri,
      onDidReceiveMessage: (cb: (message: unknown) => void) => {
        sidebarReceive = cb;
        return { dispose: () => undefined };
      },
      postMessage: async (message: unknown) => {
        sidebarPosted.push(message);
        return true;
      },
    },
    onDidDispose: () => ({ dispose: () => undefined }),
    show: () => undefined,
  });
  sidebarReceive?.({ type: "ready" });

  // Preview custom editor panel.
  const panel = createPreviewPanel();
  const previewProvider = state.customEditorProviders.get("tandemComments.preview");
  if (!previewProvider) throw new Error("preview provider not registered");
  previewProvider.resolveCustomTextEditor(doc, panel);

  const cleanup = (): void => {
    controller.dispose();
    settings.dispose();
  };
  cleanups.push(cleanup);
  return {
    controller,
    settings,
    doc,
    editor,
    panel,
    sidebarPosted,
    sidebarReceive: (message) => sidebarReceive?.(message),
    lastSidebarState: () => sidebarStateOf(sidebarPosted),
    cleanup,
  };
}

describe("Preview registration and rendering", () => {
  it("registers the custom editor provider and opens preview beside the editor", async () => {
    const h = createHarness();
    expect(state.customEditorProviders.has("tandemComments.preview")).toBe(true);
    await state.commands.get("tandemComments.openPreview")!();
    const openWith = state.executedCommands.find((entry) => entry.command === "vscode.openWith");
    expect(openWith).toBeDefined();
    expect(openWith!.args[0]).toBe(h.doc.uri);
    expect(openWith!.args[1]).toBe("tandemComments.preview");
    expect(openWith!.args[2]).toBe(ViewColumn.Beside);
  });

  it("serves CSP-protected HTML and sends the rendered prose on ready", () => {
    const h = createHarness();
    const html = h.panel.webview.html;
    expect(html).toContain("Content-Security-Policy");
    expect(html).toContain("nonce-");
    expect(html).toContain("preview.js");
    expect(html).toContain("preview.css");
    expect(html).toContain("Tandem Comments Preview");

    h.panel.receive({ type: "ready" });
    const update = lastUpdate(h.panel);
    expect(update.fileName).toBe("note.md");
    expect(update.error).toBeUndefined();
    expect(update.html).toContain("<p>Hello brave world.</p>");
    expect(update.html).not.toContain("tandem-comments");
    expect(update.highlights).toEqual([]);
    expect(update.highlightColor).toBe("rgba(255, 213, 74, 0.3)");
  });

  it("renders prose only and sends normalized highlight needles", () => {
    const prose = "Hello *brave* world.\n";
    const raw = serializeDocument(
      {
        prose,
        comments: {
          a1: {
            anchor: makeAnchor(prose, 6, 13),
            status: "open",
            thread: [{ author: "a", ts: TS, text: "Why?" }],
          },
        },
      },
      true
    );
    const h = createHarness(raw);
    h.panel.receive({ type: "ready" });
    const update = lastUpdate(h.panel);
    expect(update.html).not.toContain("tandem-comments");
    expect(update.html).not.toContain("Why?");
    expect(update.highlights).toEqual([{ commentId: "a1", needle: "brave" }]);
    expect(update.html).toContain("<em>brave</em>");
  });

  it("surfaces an invalid comment block while still rendering the text", () => {
    const broken = "Hello.\n\n```tandem-comments\n{ broken\n```\n";
    const h = createHarness(broken);
    h.panel.receive({ type: "ready" });
    const update = lastUpdate(h.panel);
    expect(update.error).toBeTruthy();
    expect(update.highlights).toEqual([]);
    expect(update.html).toContain("Hello.");
  });
});

describe("Preview selection intents", () => {
  it("maps a rendered selection to the source anchor and opens a comment draft", async () => {
    const h = createHarness();
    h.panel.receive({ type: "ready" });
    h.panel.receive({
      type: "addComment",
      selection: { text: "brave", before: "Hello ", after: " world." },
    });
    await flush();

    expect(h.lastSidebarState().draft).toEqual({ kind: "comment", quote: "brave" });
    expect(notices(h.panel).some((n) => n.level === "info")).toBe(true);

    await h.controller.handleMessage({ type: "submitDraft", text: "Why brave?" });
    const parsed = parseDocument(h.doc.text);
    const id = Object.keys(parsed.comments)[0];
    expect(parsed.comments[id].anchor.exact).toBe("brave");
  });

  it("opens a suggestion draft from the preview", async () => {
    const h = createHarness();
    h.panel.receive({
      type: "suggestEdit",
      selection: { text: "world", before: "brave ", after: "." },
    });
    await flush();
    expect(h.lastSidebarState().draft).toEqual({ kind: "suggestion", quote: "world" });
  });

  it("balances inline markers for preview selections", async () => {
    const h = createHarness("This is **very** important.\n");
    h.panel.receive({
      type: "addComment",
      selection: { text: "very important", before: "This is ", after: "." },
    });
    await flush();
    expect(h.lastSidebarState().draft).toEqual({
      kind: "comment",
      quote: "**very** important",
    });
  });

  it("posts an error notice and creates no draft when the passage is missing", async () => {
    const h = createHarness();
    h.panel.receive({
      type: "addComment",
      selection: { text: "not in the document", before: "", after: "" },
    });
    await flush();
    expect(h.lastSidebarState().draft).toBeUndefined();
    expect(notices(h.panel).some((n) => n.level === "error" && /Could not locate/.test(n.text ?? ""))).toBe(true);
  });

  it("reports ambiguous selections instead of guessing", async () => {
    const h = createHarness("repeat repeat.\n");
    h.panel.receive({
      type: "addComment",
      selection: { text: "repeat", before: "", after: "" },
    });
    await flush();
    expect(h.lastSidebarState().draft).toBeUndefined();
    expect(notices(h.panel).some((n) => /more than once/.test(n.text ?? ""))).toBe(true);
  });

  it("focuses the sidebar thread when a preview highlight is clicked", async () => {
    const h = createHarness();
    h.panel.receive({ type: "revealThread", id: "a1" });
    await flush();
    expect(h.lastSidebarState().focusId).toBe("a1");
  });
});

describe("Preview links and live updates", () => {
  it("opens external links, resolves relative documents, blocks unsafe schemes", async () => {
    const h = createHarness();
    const target = new FakeDocument("# Target\n", "/tmp/target.md");
    state.textDocuments.push(target);

    h.panel.receive({ type: "openLink", href: "https://example.com/x" });
    await flush();
    expect(state.openedExternal).toEqual(["https://example.com/x"]);

    h.panel.receive({ type: "openLink", href: "target.md" });
    await flush();
    expect(state.openedDocuments).toContain(target);

    const warningsBefore = state.warnings.length;
    h.panel.receive({ type: "openLink", href: "javascript:alert(1)" });
    await flush();
    expect(state.openedExternal).toEqual(["https://example.com/x"]);
    expect(state.warnings.length).toBe(warningsBefore + 1);
    expect(state.warnings[state.warnings.length - 1]).toContain("Blocked unsupported link scheme");

    h.panel.receive({ type: "openLink", href: "#heading" });
    await flush();
    expect(state.warnings.length).toBe(warningsBefore + 1);
  });

  it("re-renders the preview after debounced document changes", async () => {
    const h = createHarness();
    h.panel.receive({ type: "ready" });
    const before = h.panel.posted.length;
    h.doc.text = "Changed paragraph.\n";
    for (const listener of state.changeDocumentListeners) listener({ document: h.doc });
    await new Promise((resolve) => setTimeout(resolve, 180));
    expect(h.panel.posted.length).toBeGreaterThan(before);
    expect(lastUpdate(h.panel).html).toContain("Changed paragraph.");
  });

  it("defers updates while the panel is hidden and refreshes when visible again", async () => {
    const h = createHarness();
    h.panel.receive({ type: "ready" });
    h.panel.visible = false;
    const before = h.panel.posted.length;
    h.doc.text = "Hidden change.\n";
    for (const listener of state.changeDocumentListeners) listener({ document: h.doc });
    await new Promise((resolve) => setTimeout(resolve, 180));
    expect(h.panel.posted.length).toBe(before);

    h.panel.visible = true;
    h.panel.fireViewState();
    expect(h.panel.posted.length).toBeGreaterThan(before);
    expect(lastUpdate(h.panel).html).toContain("Hidden change.");
  });

  it("reveals in a visible preview instead of switching to the source editor", async () => {
    const prose = "Hello brave world.\n";
    const raw = serializeDocument(
      {
        prose,
        comments: {
          a1: {
            anchor: makeAnchor(prose, 6, 11),
            status: "open",
            thread: [{ author: "a", ts: TS, text: "x" }],
          },
        },
      },
      true
    );
    const h = createHarness(raw);
    await h.controller.handleMessage({ type: "reveal", id: "a1" });
    await flush();
    expect(h.panel.posted.some((m) => (m as { type?: string; id?: string }).type === "reveal" && (m as { id?: string }).id === "a1")).toBe(true);
    expect(state.openedDocuments).toHaveLength(0);

    h.panel.visible = false;
    await h.controller.handleMessage({ type: "reveal", id: "a1" });
    await flush();
    expect(state.openedDocuments.length).toBeGreaterThan(0);
  });

  it("refreshes open previews when the highlight style setting changes", () => {
    const h = createHarness();
    h.panel.receive({ type: "ready" });
    state.config.highlightColor = "#112233";
    for (const listener of state.configListeners) {
      listener({ affectsConfiguration: () => true });
    }
    expect(lastUpdate(h.panel).highlightColor).toBe("rgba(17, 34, 51, 0.3)");
  });
});
