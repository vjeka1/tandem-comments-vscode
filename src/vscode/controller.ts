import * as path from "node:path";
import * as vscode from "vscode";
import {
  buildExportNote,
  formatTs,
  renderExportFileName,
} from "../core/export";
import { settingsEffects } from "../core/settings-model";
import {
  addComment,
  addReply,
  addSuggestion,
  declineSuggestion,
  editThreadEntry,
  generateId,
  isNoteAnchor,
  makeAnchor,
  noteAnchor,
  parseDocument,
  removeComment,
  removeThreadEntry,
  resolveAll,
  resolveAnchor,
  setStatus,
  type SuggestionFailureReason,
} from "../core/store";
import type { Anchor, ParsedDoc, ThreadEntry } from "../core/types";
import { HighlightDecorations, highlightCss } from "./decorations";
import { DocumentService } from "./document-service";
import { BlockFoldingProvider, autoFoldBlock } from "./folding";
import { suggestionFailureMessage } from "./messages";
import { buildPreviewHighlights, mapSelectionToSource } from "./preview/mapping";
import { PreviewEditorProvider, type PreviewHost } from "./preview/provider";
import { renderPreview } from "./preview/render";
import type { PreviewHostMessage, PreviewSelection, PreviewUpdate } from "./preview/types";
import { SettingsStore } from "./settings";
import { CommentsSidebarProvider, type SidebarHost } from "./sidebar/provider";
import { buildSidebarState, type DraftKind, type SidebarState } from "./sidebar/state";

interface Draft {
  kind: DraftKind;
  /** Target document, as a uri string. */
  uri: string;
  anchor: Anchor;
  quote: string | null;
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function asInt(value: unknown): number | undefined {
  return typeof value === "number" && Number.isInteger(value) ? value : undefined;
}

function parsePreviewSelection(value: unknown): PreviewSelection | undefined {
  const record = asRecord(value);
  if (!record) return undefined;
  const text = asString(record.text);
  if (text === undefined) return undefined;
  return {
    text,
    before: asString(record.before) ?? "",
    after: asString(record.after) ?? "",
  };
}

/**
 * Orchestrates the extension: tracks the markdown document shown in the
 * sidebar, owns the draft state, serializes webview intents and commands into
 * DocumentService mutations, and refreshes decorations + sidebar afterwards.
 */
export class CommentsController implements SidebarHost, PreviewHost, vscode.Disposable {
  readonly decorations: HighlightDecorations;
  readonly folding = new BlockFoldingProvider();
  readonly documents: DocumentService;
  readonly sidebar: CommentsSidebarProvider;
  readonly previews: PreviewEditorProvider;

  private lastUri: vscode.Uri | undefined;
  private showResolved: boolean;
  private draft: Draft | undefined;
  private focusId: string | undefined;
  private refreshTimer: ReturnType<typeof setTimeout> | undefined;
  private lastSettings = this.settingsStore.settings;
  private readonly disposables: vscode.Disposable[] = [];

  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly settingsStore: SettingsStore
  ) {
    this.documents = new DocumentService(() => this.settingsStore.settings.schemaHint);
    this.decorations = new HighlightDecorations(() => this.settingsStore.settings);
    this.showResolved = settingsStore.settings.showResolvedByDefault;
    this.sidebar = new CommentsSidebarProvider(context.extensionUri, this);
    this.previews = new PreviewEditorProvider(context.extensionUri, this);
    const active = vscode.window.activeTextEditor?.document;
    if (active && active.languageId === "markdown") this.lastUri = active.uri;
  }

  register(): void {
    const context = this.context;
    context.subscriptions.push(
      vscode.window.registerWebviewViewProvider(CommentsSidebarProvider.viewType, this.sidebar, {
        webviewOptions: { retainContextWhenHidden: true },
      }),
      vscode.languages.registerFoldingRangeProvider({ language: "markdown" }, this.folding),
      vscode.window.registerCustomEditorProvider(PreviewEditorProvider.viewType, this.previews, {
        webviewOptions: { retainContextWhenHidden: true },
        supportsMultipleEditorsPerDocument: false,
      }),
      vscode.commands.registerCommand("tandemComments.addComment", () => this.commandAddComment()),
      vscode.commands.registerCommand("tandemComments.addNoteComment", () => this.startNoteDraft()),
      vscode.commands.registerCommand("tandemComments.suggestEdit", () => this.commandSuggestEdit()),
      vscode.commands.registerCommand("tandemComments.openSidebar", () => this.commandOpenSidebar()),
      vscode.commands.registerCommand("tandemComments.toggleResolved", () => this.commandToggleResolved()),
      vscode.commands.registerCommand("tandemComments.removeResolved", () => this.commandRemoveResolved()),
      vscode.commands.registerCommand("tandemComments.exportComments", () => this.commandExportComments()),
      vscode.commands.registerCommand("tandemComments.reanchorFromSelection", () =>
        this.commandReanchorFromSelection()
      ),
      vscode.commands.registerCommand("tandemComments.openPreview", () => this.commandOpenPreview()),
      vscode.window.onDidChangeActiveTextEditor((editor) => this.onActiveEditorChanged(editor)),
      vscode.window.onDidChangeVisibleTextEditors(() => this.decorations.updateVisible()),
      vscode.workspace.onDidChangeTextDocument((event) => this.onDocumentChanged(event.document)),
      vscode.workspace.onDidCloseTextDocument((document) => this.onDocumentClosed(document)),
      this.settingsStore.onDidChange(() => this.onSettingsChanged())
    );
    const active = vscode.window.activeTextEditor;
    if (active) {
      this.decorations.update(active);
      autoFoldBlock(active, this.settingsStore.autoFoldBlock);
    }
  }

  // ---------------------------------------------------------------------------
  // State / document tracking

  private displayDocument(): vscode.TextDocument | undefined {
    const active = vscode.window.activeTextEditor?.document;
    if (active && active.languageId === "markdown") return active;
    if (!this.lastUri) return undefined;
    const uri = this.lastUri.toString();
    return vscode.workspace.textDocuments.find(
      (document) => document.uri.toString() === uri && document.languageId === "markdown"
    );
  }

  /** Document the sidebar actions apply to. */
  private actionDocument(): vscode.TextDocument | undefined {
    const active = vscode.window.activeTextEditor;
    if (active && active.document.languageId === "markdown") return active.document;
    return this.displayDocument();
  }

  private visibleEditorFor(document: vscode.TextDocument): vscode.TextEditor | undefined {
    const uri = document.uri.toString();
    return vscode.window.visibleTextEditors.find(
      (editor) => editor.document.uri.toString() === uri
    );
  }

  getState(): SidebarState {
    const document = this.displayDocument();
    const settings = this.settingsStore.settings;
    const parsed = document ? parseDocument(document.getText()) : undefined;
    const draft =
      this.draft && document && this.draft.uri === document.uri.toString()
        ? { kind: this.draft.kind, quote: this.draft.quote }
        : undefined;
    return buildSidebarState({
      file: document
        ? { uri: document.uri.toString(), name: path.basename(document.uri.fsPath) }
        : null,
      parsed,
      showResolved: this.showResolved,
      draft,
      focusId: this.focusId,
      settings,
    });
  }

  private onActiveEditorChanged(editor: vscode.TextEditor | undefined): void {
    if (!editor || editor.document.languageId !== "markdown") return;
    const uri = editor.document.uri.toString();
    if (this.lastUri?.toString() !== uri) {
      this.lastUri = editor.document.uri;
      if (this.draft && this.draft.uri !== uri) this.draft = undefined;
    }
    this.decorations.update(editor);
    autoFoldBlock(editor, this.settingsStore.autoFoldBlock);
    this.sidebar.postState();
  }

  private onDocumentChanged(document: vscode.TextDocument): void {
    if (document.languageId !== "markdown") return;
    if (this.refreshTimer) clearTimeout(this.refreshTimer);
    this.refreshTimer = setTimeout(() => {
      this.refreshTimer = undefined;
      this.refreshNow();
    }, 80);
  }

  private onDocumentClosed(document: vscode.TextDocument): void {
    const uri = document.uri.toString();
    if (this.draft?.uri === uri) this.draft = undefined;
    if (this.lastUri?.toString() === uri) {
      const active = vscode.window.activeTextEditor?.document;
      this.lastUri =
        active && active.languageId === "markdown" && active.uri.toString() !== uri
          ? active.uri
          : undefined;
    }
    this.sidebar.postState();
  }

  private onSettingsChanged(): void {
    const previous = this.lastSettings;
    const next = this.settingsStore.settings;
    this.lastSettings = next;
    const effects = settingsEffects(previous, next);
    if (effects.resetResolvedVisibility) this.showResolved = next.showResolvedByDefault;
    if (effects.refreshHighlights) this.decorations.refreshStyle();
    this.previews.refresh();
    this.sidebar.postState();
  }

  private refreshNow(): void {
    this.decorations.updateVisible();
    this.sidebar.postState();
  }

  private nowTs(): string {
    return new Date().toISOString();
  }

  private async confirm(title: string, detail: string, confirmLabel: string): Promise<boolean> {
    if (!this.settingsStore.settings.confirmDestructiveActions) return true;
    const picked = await vscode.window.showWarningMessage(title, { modal: true, detail }, confirmLabel);
    return picked === confirmLabel;
  }

  private async mutateDocument(
    document: vscode.TextDocument,
    mutate: (parsed: ParsedDoc) => void
  ): Promise<boolean> {
    const result = await this.documents.mutate(document, mutate);
    if (!result.ok) {
      void vscode.window.showWarningMessage(result.message);
      return false;
    }
    this.refreshNow();
    return true;
  }

  // ---------------------------------------------------------------------------
  // Drafts and commands

  private async startDraft(kind: DraftKind, document: vscode.TextDocument, anchor: Anchor): Promise<void> {
    this.focusId = undefined;
    this.draft = {
      kind,
      uri: document.uri.toString(),
      anchor,
      quote: anchor.scope === "note" ? null : anchor.exact,
    };
    await this.sidebar.ensureVisible();
    this.sidebar.postState();
  }

  startNoteDraft(): void {
    const document = this.actionDocument();
    if (!document) {
      void vscode.window.showWarningMessage("No active Markdown file.");
      return;
    }
    void this.startDraft("note", document, noteAnchor());
  }

  private selectionAnchor(editor: vscode.TextEditor, missingSelectionMessage: string): Anchor | null {
    if (editor.selection.isEmpty) {
      void vscode.window.showWarningMessage(missingSelectionMessage);
      return null;
    }
    const parsed = parseDocument(editor.document.getText());
    if (parsed.error) {
      void vscode.window.showWarningMessage(
        `The tandem-comments block is invalid — please fix the JSON: ${parsed.error}`
      );
      return null;
    }
    const from = editor.document.offsetAt(editor.selection.start);
    const to = editor.document.offsetAt(editor.selection.end);
    if (to > parsed.prose.length) {
      void vscode.window.showWarningMessage(
        "Only prose can be commented or suggested (not the comment block)."
      );
      return null;
    }
    return makeAnchor(parsed.prose, from, to);
  }

  private commandAddComment(): void {
    const editor = vscode.window.activeTextEditor;
    if (!editor || editor.document.languageId !== "markdown") {
      void vscode.window.showWarningMessage("No active Markdown file.");
      return;
    }
    if (editor.selection.isEmpty) {
      this.startNoteDraft();
      return;
    }
    const anchor = this.selectionAnchor(editor, "Select some text first.");
    if (!anchor) return;
    void this.startDraft("comment", editor.document, anchor);
  }

  private commandSuggestEdit(): void {
    const editor = vscode.window.activeTextEditor;
    if (!editor || editor.document.languageId !== "markdown") {
      void vscode.window.showWarningMessage("No active Markdown file.");
      return;
    }
    const anchor = this.selectionAnchor(editor, "Select some text first.");
    if (!anchor) return;
    void this.startDraft("suggestion", editor.document, anchor);
  }

  private async commandOpenSidebar(): Promise<void> {
    await this.sidebar.ensureVisible();
    this.sidebar.postState();
  }

  private async commandToggleResolved(): Promise<void> {
    await this.sidebar.ensureVisible();
    this.toggleResolved();
  }

  private toggleResolved(): void {
    this.showResolved = !this.showResolved;
    this.sidebar.postState();
  }

  private async submitDraft(message: Record<string, unknown>): Promise<void> {
    const draft = this.draft;
    if (!draft) return;
    const document = vscode.workspace.textDocuments.find(
      (candidate) => candidate.uri.toString() === draft.uri
    );
    if (!document) {
      this.draft = undefined;
      void vscode.window.showWarningMessage("The document is no longer open.");
      this.sidebar.postState();
      return;
    }
    const text = asString(message.text)?.trim() ?? "";
    const replacement = asString(message.replacement) ?? "";
    if (draft.kind === "suggestion") {
      if (replacement.length === 0) {
        void vscode.window.showWarningMessage("Enter replacement text first.");
        return;
      }
    } else if (!text) {
      void vscode.window.showWarningMessage("Comment cannot be empty.");
      return;
    }
    const parsed = this.documents.read(document);
    if (parsed.error) {
      void vscode.window.showWarningMessage(
        `The tandem-comments block is invalid — please fix the JSON: ${parsed.error}`
      );
      return;
    }
    if (!isNoteAnchor(draft.anchor)) {
      const resolution = resolveAnchor(parsed.prose, draft.anchor);
      if (resolution.kind !== "resolved" || resolution.ambiguous) {
        void vscode.window.showWarningMessage(
          "The selected passage is no longer available. Re-select the text and try again."
        );
        return;
      }
    }
    const author = this.settingsStore.author;
    const timestamp = this.nowTs();
    const result = await this.documents.mutate(document, (parsedDoc) => {
      const id = generateId(parsedDoc.comments);
      if (draft.kind === "suggestion") {
        addSuggestion(parsedDoc.comments, id, draft.anchor, author, timestamp, replacement, text || undefined);
      } else {
        addComment(parsedDoc.comments, id, draft.anchor, author, timestamp, text);
      }
    });
    if (!result.ok) {
      void vscode.window.showWarningMessage(result.message);
      this.sidebar.postState();
      return;
    }
    this.draft = undefined;
    this.refreshNow();
  }

  private async commandRemoveResolved(): Promise<void> {
    const document = this.actionDocument();
    if (!document) {
      void vscode.window.showWarningMessage("No active Markdown file.");
      return;
    }
    if (
      !(await this.confirm(
        "Remove resolved threads?",
        "This will permanently remove every resolved review thread from the active note.",
        "Remove threads"
      ))
    ) {
      return;
    }
    let count = 0;
    const result = await this.documents.mutate(document, (parsed) => {
      for (const [id, comment] of Object.entries(parsed.comments)) {
        if (comment.status === "resolved") {
          delete parsed.comments[id];
          count++;
        }
      }
    });
    if (!result.ok) {
      void vscode.window.showWarningMessage(result.message);
      return;
    }
    this.refreshNow();
    void vscode.window.showInformationMessage(
      count > 0
        ? `${count} resolved thread${count === 1 ? "" : "s"} removed.`
        : "No resolved threads in this file."
    );
  }

  private async commandReanchorFromSelection(): Promise<void> {
    const document = this.actionDocument();
    if (!document) {
      void vscode.window.showWarningMessage("No active Markdown file.");
      return;
    }
    if (!this.visibleEditorFor(document)) {
      void vscode.window.showWarningMessage("The file is not open in a Markdown editor.");
      return;
    }
    const parsed = this.documents.read(document);
    if (parsed.error) {
      void vscode.window.showWarningMessage(
        `The tandem-comments block is invalid — please fix the JSON: ${parsed.error}`
      );
      return;
    }
    const candidates = resolveAll(parsed.prose, parsed.comments).filter(
      (resolved) =>
        resolved.comment.status === "open" &&
        (resolved.resolution.kind === "orphaned" ||
          (resolved.resolution.kind === "resolved" && resolved.resolution.ambiguous))
    );
    if (candidates.length === 0) {
      void vscode.window.showInformationMessage("No orphaned or ambiguous threads in this file.");
      return;
    }
    const picked = await vscode.window.showQuickPick(
      candidates.map((resolved) => ({
        label: resolved.id,
        description: resolved.comment.anchor.exact.slice(0, 60) || "(note)",
        detail: resolved.comment.thread[0]?.text ?? "",
      })),
      { placeHolder: "Select the thread to re-anchor to the current selection" }
    );
    if (!picked) return;
    await this.reanchor(picked.label);
  }

  // ---------------------------------------------------------------------------
  // Webview intents

  async handleMessage(message: unknown): Promise<void> {
    const msg = asRecord(message);
    if (!msg) return;
    const type = asString(msg.type);
    switch (type) {
      case "ready":
        this.sidebar.postState();
        return;
      case "startNoteDraft":
        this.startNoteDraft();
        return;
      case "submitDraft":
        await this.submitDraft(msg);
        return;
      case "cancelDraft":
        this.draft = undefined;
        this.sidebar.postState();
        return;
      case "toggleResolved":
        this.toggleResolved();
        return;
      case "removeResolved":
        await this.commandRemoveResolved();
        return;
      case "exportComments":
        await this.commandExportComments();
        return;
      case "reply":
        await this.handleReply(msg);
        return;
      case "editEntry":
        await this.handleEditEntry(msg);
        return;
      case "deleteEntry":
        await this.handleDeleteEntry(msg);
        return;
      case "resolve":
        await this.handleResolve(msg);
        return;
      case "reopen":
        await this.handleReopen(msg);
        return;
      case "deleteComment":
        await this.handleDeleteComment(msg);
        return;
      case "acceptSuggestion":
        await this.handleAcceptSuggestion(msg);
        return;
      case "declineSuggestion":
        await this.handleDeclineSuggestion(msg);
        return;
      case "reanchor":
        await this.reanchor(asString(msg.id));
        return;
      case "reveal":
        await this.reveal(asString(msg.id));
        return;
      default:
        return;
    }
  }

  private async handleReply(msg: Record<string, unknown>): Promise<void> {
    const id = asString(msg.id);
    const text = asString(msg.text)?.trim();
    if (!id || !text) return;
    const document = this.actionDocument();
    if (!document) return;
    const author = this.settingsStore.author;
    const timestamp = this.nowTs();
    await this.mutateDocument(document, (parsed) =>
      addReply(parsed.comments, id, author, timestamp, text)
    );
  }

  private async handleEditEntry(msg: Record<string, unknown>): Promise<void> {
    const id = asString(msg.id);
    const index = asInt(msg.index);
    const expectedRecord = asRecord(msg.expected);
    const text = asString(msg.text)?.trim();
    if (!id || index === undefined || !expectedRecord || !text) return;
    const expected: ThreadEntry = {
      author: asString(expectedRecord.author) ?? "",
      ts: asString(expectedRecord.ts) ?? "",
      text: asString(expectedRecord.text) ?? "",
    };
    const document = this.actionDocument();
    if (!document) return;
    let failure: "missing" | "conflict" | null = null;
    const ok = await this.mutateDocument(document, (parsed) => {
      const result = editThreadEntry(parsed.comments, id, index, expected, text);
      if (!result.ok) failure = result.reason;
    });
    if (ok && failure === "conflict") {
      void vscode.window.showWarningMessage(
        "This comment changed while you were editing it. Your edit was not saved."
      );
    } else if (ok && failure === "missing") {
      void vscode.window.showWarningMessage(
        "This comment no longer exists. Your edit was not saved."
      );
    }
  }

  private async handleDeleteEntry(msg: Record<string, unknown>): Promise<void> {
    const id = asString(msg.id);
    const index = asInt(msg.index);
    if (!id || index === undefined) return;
    const document = this.actionDocument();
    if (!document) return;
    const parsed = this.documents.read(document);
    if (parsed.error) {
      void vscode.window.showWarningMessage(
        `The tandem-comments block is invalid — please fix the JSON: ${parsed.error}`
      );
      return;
    }
    const comment = parsed.comments[id];
    if (!comment || !comment.thread[index]) return;
    const detail =
      index === 0
        ? "This will permanently remove the comment thread from the note."
        : "This will permanently remove this reply from the comment thread.";
    if (!(await this.confirm("Delete Comment?", detail, "Delete"))) return;
    await this.mutateDocument(document, (doc) => removeThreadEntry(doc.comments, id, index));
  }

  private async handleResolve(msg: Record<string, unknown>): Promise<void> {
    const id = asString(msg.id);
    if (!id) return;
    const document = this.actionDocument();
    if (!document) return;
    const remove = this.settingsStore.settings.resolveBehavior === "remove";
    if (
      remove &&
      !(await this.confirm(
        "Resolve comment?",
        "This will permanently remove the comment thread from the note.",
        "Resolve"
      ))
    ) {
      return;
    }
    await this.mutateDocument(document, (parsed) => {
      if (remove) removeComment(parsed.comments, id);
      else setStatus(parsed.comments, id, "resolved");
    });
  }

  private async handleReopen(msg: Record<string, unknown>): Promise<void> {
    const id = asString(msg.id);
    if (!id) return;
    const document = this.actionDocument();
    if (!document) return;
    await this.mutateDocument(document, (parsed) => setStatus(parsed.comments, id, "open"));
  }

  private async handleDeleteComment(msg: Record<string, unknown>): Promise<void> {
    const id = asString(msg.id);
    if (!id) return;
    const document = this.actionDocument();
    if (!document) return;
    if (
      !(await this.confirm(
        "Delete Comment?",
        "This will permanently remove the comment thread from the note.",
        "Delete"
      ))
    ) {
      return;
    }
    await this.mutateDocument(document, (parsed) => removeComment(parsed.comments, id));
  }

  private async handleAcceptSuggestion(msg: Record<string, unknown>): Promise<void> {
    const id = asString(msg.id);
    if (!id) return;
    const document = this.actionDocument();
    if (!document) {
      void vscode.window.showWarningMessage("No active Markdown file.");
      return;
    }
    const result = await this.documents.applySuggestion(
      document,
      id,
      this.settingsStore.settings.resolveBehavior
    );
    if (!result.ok) {
      void vscode.window.showWarningMessage(result.message);
      return;
    }
    this.refreshNow();
  }

  private async handleDeclineSuggestion(msg: Record<string, unknown>): Promise<void> {
    const id = asString(msg.id);
    if (!id) return;
    const document = this.actionDocument();
    if (!document) return;
    const behavior = this.settingsStore.settings.resolveBehavior;
    if (
      behavior === "remove" &&
      !(await this.confirm(
        "Decline suggestion?",
        "This will permanently remove the suggestion and its discussion from the note.",
        "Decline"
      ))
    ) {
      return;
    }
    let failureReason: SuggestionFailureReason | null = null;
    const ok = await this.mutateDocument(document, (parsed) => {
      const result = declineSuggestion(parsed.comments, id, behavior);
      if (!result.ok) failureReason = result.reason;
    });
    if (ok && failureReason) {
      void vscode.window.showWarningMessage(suggestionFailureMessage(failureReason));
    }
  }

  private async reanchor(id: string | undefined): Promise<void> {
    if (!id) return;
    const document = this.actionDocument();
    if (!document) return;
    const editor = this.visibleEditorFor(document);
    if (!editor) {
      void vscode.window.showWarningMessage("The file is not open in a Markdown editor.");
      return;
    }
    const anchor = this.selectionAnchor(editor, "Select the new text passage in the editor first.");
    if (!anchor) return;
    await this.mutateDocument(document, (parsed) => {
      const comment = parsed.comments[id];
      if (comment) comment.anchor = anchor;
    });
  }

  private async reveal(id: string | undefined): Promise<void> {
    if (!id) return;
    const document = this.actionDocument();
    if (!document) return;
    if (this.previews.postReveal(document.uri.toString(), id)) return;
    const parsed = parseDocument(document.getText());
    if (parsed.error) return;
    const comment = parsed.comments[id];
    if (!comment) return;
    const resolution = resolveAnchor(parsed.prose, comment.anchor);
    if (resolution.kind === "note") {
      await vscode.window.showTextDocument(document, { preview: false });
      return;
    }
    if (resolution.kind === "orphaned") {
      void vscode.window.showWarningMessage("Thread is orphaned — text passage not found.");
      return;
    }
    const range = new vscode.Range(
      document.positionAt(resolution.start),
      document.positionAt(resolution.end)
    );
    const editor = await vscode.window.showTextDocument(document, {
      selection: range,
      preview: false,
    });
    editor.revealRange(range, vscode.TextEditorRevealType.InCenterIfOutsideViewport);
  }

  // ---------------------------------------------------------------------------
  // Export

  private async commandExportComments(): Promise<void> {
    const document = this.actionDocument();
    if (!document) {
      void vscode.window.showWarningMessage("No active Markdown file.");
      return;
    }
    const parsed = parseDocument(document.getText());
    if (parsed.error) {
      void vscode.window.showWarningMessage(
        `The tandem-comments block is invalid — please fix the JSON: ${parsed.error}`
      );
      return;
    }
    const settings = this.settingsStore.settings;
    const now = new Date();
    const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
      now.getDate()
    ).padStart(2, "0")}`;
    const baseName = path.basename(document.uri.fsPath, path.extname(document.uri.fsPath));
    const content = buildExportNote(baseName, resolveAll(parsed.prose, parsed.comments), {
      scope: settings.exportScope,
      date,
      formatTs,
    });
    if (!content) {
      void vscode.window.showInformationMessage("No review threads to export.");
      return;
    }
    const name = renderExportFileName(settings.exportNameTemplate, baseName, date);
    const sourceDir = path.dirname(document.uri.fsPath);
    const workspaceRoot = vscode.workspace.getWorkspaceFolder(document.uri)?.uri.fsPath;
    let targetDir = sourceDir;
    if (settings.exportDestination === "folder") {
      const folder = settings.exportFolder.trim();
      if (!folder) {
        void vscode.window.showWarningMessage(
          "Choose an export folder in the Tandem Comments settings."
        );
        return;
      }
      targetDir = path.isAbsolute(folder) ? folder : path.join(workspaceRoot ?? sourceDir, folder);
    }
    const targetPath = path.join(targetDir, name + ".md");
    if (path.resolve(targetPath) === path.resolve(document.uri.fsPath)) {
      void vscode.window.showWarningMessage(
        "Export name matches the source file — change the template in settings."
      );
      return;
    }
    try {
      await vscode.workspace.fs.createDirectory(vscode.Uri.file(targetDir));
      await vscode.workspace.fs.writeFile(
        vscode.Uri.file(targetPath),
        Buffer.from(content, "utf8")
      );
      void vscode.window.showInformationMessage(`Review threads exported to ${targetPath}`);
    } catch (error) {
      void vscode.window.showErrorMessage(
        `Export failed: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  // ---------------------------------------------------------------------------
  // Markdown preview with comments (M3, custom editor `tandemComments.preview`)

  private async commandOpenPreview(): Promise<void> {
    const document = this.actionDocument();
    if (!document) {
      void vscode.window.showWarningMessage("No active Markdown file.");
      return;
    }
    await vscode.commands.executeCommand(
      "vscode.openWith",
      document.uri,
      PreviewEditorProvider.viewType,
      vscode.ViewColumn.Beside
    );
  }

  getPreviewUpdate(document: vscode.TextDocument, webview: vscode.Webview): PreviewUpdate {
    const raw = document.getText();
    const parsed = parseDocument(raw);
    const settings = this.settingsStore.settings;
    const documentDir = path.dirname(document.uri.fsPath);
    const toImageUrl = (src: string): string | null => {
      const value = src.trim();
      if (!value) return null;
      if (/^data:/i.test(value)) return value;
      if (/^https:\/\//i.test(value)) return value;
      if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return null; // http:, file:, javascript:, …
      const clean = decodeURIComponent(value.split("#")[0].split("?")[0]);
      if (!clean) return null;
      const absolute = path.isAbsolute(clean) ? clean : path.resolve(documentDir, clean);
      return webview.asWebviewUri(vscode.Uri.file(absolute)).toString();
    };
    return {
      html: renderPreview(parsed.error ? raw : parsed.prose, { toImageUrl }),
      error: parsed.error,
      highlights: parsed.error ? [] : buildPreviewHighlights(parsed.prose, parsed.comments),
      highlightColor: highlightCss(settings.highlightColor, settings.highlightOpacity),
      fileName: path.basename(document.uri.fsPath),
    };
  }

  async handlePreviewIntent(
    document: vscode.TextDocument,
    message: unknown,
    post: (message: PreviewHostMessage) => void
  ): Promise<void> {
    const msg = asRecord(message);
    if (!msg) return;
    const type = asString(msg.type);
    switch (type) {
      case "addComment":
      case "suggestEdit": {
        const selection = parsePreviewSelection(msg.selection);
        if (!selection) return;
        await this.addFromPreview(
          document,
          type === "suggestEdit" ? "suggestion" : "comment",
          selection,
          post
        );
        return;
      }
      case "revealThread": {
        const id = asString(msg.id);
        if (id) await this.focusSidebarThread(id);
        return;
      }
      case "openLink": {
        const href = asString(msg.href);
        if (href !== undefined) await this.openPreviewLink(href, document);
        return;
      }
      default:
        return;
    }
  }

  private async addFromPreview(
    document: vscode.TextDocument,
    kind: "comment" | "suggestion",
    selection: PreviewSelection,
    post: (message: PreviewHostMessage) => void
  ): Promise<void> {
    const parsed = parseDocument(document.getText());
    if (parsed.error) {
      post({
        type: "notice",
        level: "error",
        text: `The tandem-comments block is invalid — please fix the JSON: ${parsed.error}`,
      });
      return;
    }
    const mapped = mapSelectionToSource(parsed.prose, selection);
    if (!mapped.ok) {
      const text =
        mapped.reason === "empty"
          ? "Select some text in the preview first."
          : mapped.reason === "ambiguous"
            ? "The selection appears more than once in the source — select a longer passage."
            : "Could not locate the selection in the Markdown source. Select a longer passage inside one paragraph.";
      post({ type: "notice", level: "error", text });
      return;
    }
    const anchor = makeAnchor(parsed.prose, mapped.start, mapped.end);
    await this.startDraft(kind, document, anchor);
    post({ type: "notice", level: "info", text: "Draft opened in the Tandem Comments sidebar." });
  }

  private async focusSidebarThread(id: string): Promise<void> {
    this.focusId = id;
    await this.sidebar.ensureVisible();
    this.sidebar.postState();
  }

  private async openPreviewLink(href: string, document: vscode.TextDocument): Promise<void> {
    const value = href.trim();
    if (!value || value.startsWith("#")) return;
    if (/^(https?:|mailto:)/i.test(value)) {
      await vscode.env.openExternal(vscode.Uri.parse(value));
      return;
    }
    if (/^[a-z][a-z0-9+.-]*:/i.test(value)) {
      void vscode.window.showWarningMessage("Blocked unsupported link scheme.");
      return;
    }
    const clean = decodeURIComponent(value.split("#")[0].split("?")[0]);
    if (!clean) return;
    const target = vscode.Uri.file(path.resolve(path.dirname(document.uri.fsPath), clean));
    try {
      const linked = await vscode.workspace.openTextDocument(target);
      await vscode.window.showTextDocument(linked, { preview: false });
    } catch {
      void vscode.window.showWarningMessage(`Could not open link: ${value}`);
    }
  }

  dispose(): void {
    if (this.refreshTimer) clearTimeout(this.refreshTimer);
    for (const disposable of this.disposables) disposable.dispose();
    this.disposables.length = 0;
    this.sidebar.dispose();
    this.previews.dispose();
    this.decorations.dispose();
  }
}
