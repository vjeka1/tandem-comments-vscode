import * as crypto from "node:crypto";
import * as path from "node:path";
import * as vscode from "vscode";
import type { PreviewHostMessage, PreviewUpdate } from "./types";

export interface PreviewHost {
  /** Current rendered state for a document (prose HTML, highlights, error, style). */
  getPreviewUpdate(document: vscode.TextDocument, webview: vscode.Webview): PreviewUpdate;
  /** Webview intents: addComment, suggestEdit, revealThread, openLink. */
  handlePreviewIntent(
    document: vscode.TextDocument,
    message: unknown,
    post: (message: PreviewHostMessage) => void
  ): void | Promise<void>;
}

interface PreviewEntry {
  panel: vscode.WebviewPanel;
  document: vscode.TextDocument;
}

const UPDATE_DEBOUNCE_MS = 120;

/**
 * Custom editor (`tandemComments.preview`, priority "option") that renders the
 * document's prose and supports quote-anchored commenting from the rendered
 * view. One provider instance tracks all open preview panels by document uri.
 */
export class PreviewEditorProvider implements vscode.CustomTextEditorProvider, vscode.Disposable {
  static readonly viewType = "tandemComments.preview";

  private readonly panels = new Map<string, Set<PreviewEntry>>();
  private readonly disposables: vscode.Disposable[] = [];

  constructor(
    private readonly extensionUri: vscode.Uri,
    private readonly host: PreviewHost
  ) {}

  resolveCustomTextEditor(document: vscode.TextDocument, webviewPanel: vscode.WebviewPanel): void {
    const dist = vscode.Uri.joinPath(this.extensionUri, "dist");
    const resourceRoots = [dist];
    for (const folder of vscode.workspace.workspaceFolders ?? []) resourceRoots.push(folder.uri);
    resourceRoots.push(vscode.Uri.file(path.dirname(document.uri.fsPath)));
    webviewPanel.webview.options = { enableScripts: true, localResourceRoots: resourceRoots };
    webviewPanel.webview.html = this.renderHtml(webviewPanel.webview, dist);

    const uri = document.uri.toString();
    const entry: PreviewEntry = { panel: webviewPanel, document };
    let entries = this.panels.get(uri);
    if (!entries) {
      entries = new Set();
      this.panels.set(uri, entries);
    }
    entries.add(entry);

    let timer: ReturnType<typeof setTimeout> | undefined;
    let dirty = false;
    const post = (message: PreviewHostMessage): void => {
      void webviewPanel.webview.postMessage(message);
    };
    const sendUpdate = (): void => {
      dirty = false;
      post({ type: "update", state: this.host.getPreviewUpdate(document, webviewPanel.webview) });
    };
    const scheduleUpdate = (): void => {
      if (!webviewPanel.visible) {
        dirty = true;
        return;
      }
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = undefined;
        sendUpdate();
      }, UPDATE_DEBOUNCE_MS);
    };

    const subscriptions: vscode.Disposable[] = [];
    subscriptions.push(
      webviewPanel.webview.onDidReceiveMessage((message: unknown) => {
        const type =
          typeof message === "object" && message !== null
            ? (message as { type?: unknown }).type
            : undefined;
        if (type === "ready") {
          sendUpdate();
          return;
        }
        void this.host.handlePreviewIntent(document, message, post);
      }),
      vscode.workspace.onDidChangeTextDocument((event) => {
        if (event.document.uri.toString() === uri) scheduleUpdate();
      }),
      webviewPanel.onDidChangeViewState((event) => {
        if (event.webviewPanel.visible) {
          if (dirty || !timer) sendUpdate();
        }
      }),
      webviewPanel.onDidDispose(() => {
        if (timer) clearTimeout(timer);
        for (const subscription of subscriptions) subscription.dispose();
        entries.delete(entry);
        if (entries.size === 0) this.panels.delete(uri);
      })
    );
    this.disposables.push(...subscriptions);
  }

  /** Sends `reveal` to visible preview panels of a document; returns true if any received it. */
  postReveal(uri: string, commentId: string): boolean {
    let delivered = false;
    for (const entry of this.panels.get(uri) ?? []) {
      if (!entry.panel.visible) continue;
      void entry.panel.webview.postMessage({ type: "reveal", id: commentId });
      delivered = true;
    }
    return delivered;
  }

  hasVisiblePreview(uri: string): boolean {
    for (const entry of this.panels.get(uri) ?? []) {
      if (entry.panel.visible) return true;
    }
    return false;
  }

  /** Re-renders every open preview (e.g. after a highlight style setting changed). */
  refresh(): void {
    for (const entries of this.panels.values()) {
      for (const entry of entries) {
        void entry.panel.webview.postMessage({
          type: "update",
          state: this.host.getPreviewUpdate(entry.document, entry.panel.webview),
        });
      }
    }
  }

  private renderHtml(webview: vscode.Webview, dist: vscode.Uri): string {
    const nonce = crypto.randomBytes(16).toString("base64");
    const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(dist, "preview.js"));
    const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(dist, "preview.css"));
    const csp = [
      "default-src 'none'",
      `style-src ${webview.cspSource}`,
      `img-src ${webview.cspSource} data: https:`,
      `script-src 'nonce-${nonce}'`,
    ].join("; ");
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="${csp}" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="stylesheet" href="${styleUri.toString()}" />
  <title>Tandem Comments Preview</title>
</head>
<body>
  <div id="preview-root">
    <header class="preview-header">
      <span class="preview-title">Tandem Comments Preview</span>
      <span id="preview-file" class="preview-file"></span>
    </header>
    <div id="preview-error" class="preview-error" hidden></div>
    <article id="content" class="markdown-body"></article>
    <div id="selection-toolbar" class="selection-toolbar" hidden>
      <button id="btn-comment" type="button">Comment</button>
      <button id="btn-suggest" type="button">Suggest edit</button>
    </div>
    <div id="toast" class="toast" hidden></div>
  </div>
  <script nonce="${nonce}" src="${scriptUri.toString()}"></script>
</body>
</html>`;
  }

  dispose(): void {
    for (const disposable of this.disposables) disposable.dispose();
    this.disposables.length = 0;
    this.panels.clear();
  }
}
