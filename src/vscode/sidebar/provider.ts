import * as crypto from "node:crypto";
import * as vscode from "vscode";
import type { SidebarState } from "./state";

export interface SidebarHost {
  getState(): SidebarState;
  handleMessage(message: unknown): void | Promise<void>;
}

/**
 * Webview view in the activity bar sidebar. Extension → webview: a single
 * `{ type: "state", state }` message (full state, webview is stateless).
 * Webview → extension: intent messages handled by the controller.
 */
export class CommentsSidebarProvider implements vscode.WebviewViewProvider, vscode.Disposable {
  static readonly viewType = "tandemComments.sidebar";

  private view: vscode.WebviewView | undefined;
  private readonly disposables: vscode.Disposable[] = [];

  constructor(
    private readonly extensionUri: vscode.Uri,
    private readonly host: SidebarHost
  ) {}

  resolveWebviewView(view: vscode.WebviewView): void {
    this.view = view;
    const dist = vscode.Uri.joinPath(this.extensionUri, "dist");
    view.webview.options = {
      enableScripts: true,
      localResourceRoots: [dist],
    };
    view.webview.html = this.renderHtml(view.webview, dist);
    view.webview.onDidReceiveMessage(
      (message: unknown) => {
        void this.host.handleMessage(message);
      },
      undefined,
      this.disposables
    );
    view.onDidDispose(
      () => {
        if (this.view === view) this.view = undefined;
      },
      undefined,
      this.disposables
    );
  }

  private renderHtml(webview: vscode.Webview, dist: vscode.Uri): string {
    const nonce = crypto.randomBytes(16).toString("base64");
    const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(dist, "webview.js"));
    const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(dist, "webview.css"));
    const csp = [
      "default-src 'none'",
      `style-src ${webview.cspSource}`,
      `script-src 'nonce-${nonce}'`,
      `img-src ${webview.cspSource}`,
    ].join("; ");
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="${csp}" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="stylesheet" href="${styleUri.toString()}" />
  <title>Tandem Comments</title>
</head>
<body>
  <div id="app"></div>
  <script nonce="${nonce}" src="${scriptUri.toString()}"></script>
</body>
</html>`;
  }

  /** Pushes the current state to the webview; safe to call before the view exists. */
  postState(): void {
    if (!this.view) return;
    void this.view.webview.postMessage({ type: "state", state: this.host.getState() });
  }

  /** Shows the sidebar (focusing the view if it has not been created yet). */
  async ensureVisible(): Promise<void> {
    if (this.view) {
      this.view.show(true);
      return;
    }
    await vscode.commands.executeCommand(`${CommentsSidebarProvider.viewType}.focus`);
  }

  dispose(): void {
    for (const disposable of this.disposables) disposable.dispose();
    this.disposables.length = 0;
    this.view = undefined;
  }
}
