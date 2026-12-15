/**
 * `vscode` module stand-in for vitest (aliased in vitest.config.ts).
 * Implements the surface used by the extension adapters: configuration,
 * workspace events, applyEdit, decorations, commands, webview providers.
 */

export class Position {
  constructor(
    public readonly line: number,
    public readonly character: number
  ) {}
}

export class Range {
  constructor(
    public readonly start: Position,
    public readonly end: Position
  ) {}
}

export class Selection {
  constructor(
    public readonly anchor: Position,
    public readonly active: Position
  ) {}

  get start(): Position {
    return this.anchor.line < this.active.line ||
      (this.anchor.line === this.active.line && this.anchor.character <= this.active.character)
      ? this.anchor
      : this.active;
  }

  get end(): Position {
    return this.start === this.anchor ? this.active : this.anchor;
  }

  get isEmpty(): boolean {
    return this.start.line === this.end.line && this.start.character === this.end.character;
  }
}

export class FoldingRange {
  constructor(
    public readonly start: number,
    public readonly end: number,
    public readonly kind?: number
  ) {}
}

export const FoldingRangeKind = { Comment: 1, Imports: 2, Region: 3 };

export const TextEditorRevealType = { Default: 0, InCenter: 1, InCenterIfOutsideViewport: 2, AtTop: 3 };

export interface RecordedEdit {
  uri: unknown;
  range: Range;
  newText: string;
}

export class WorkspaceEdit {
  readonly edits: RecordedEdit[] = [];

  replace(uri: unknown, range: Range, newText: string): void {
    this.edits.push({ uri, range, newText });
  }
}

export class Uri {
  private constructor(
    private readonly value: string,
    private readonly isFile: boolean
  ) {}

  static file(path: string): Uri {
    return new Uri(path, true);
  }

  static joinPath(base: Uri, ...parts: string[]): Uri {
    return new Uri([base.value, ...parts].join("/").replace(/\/+/g, "/"), base.isFile);
  }

  static parse(value: string): Uri {
    return new Uri(value.replace(/^file:\/\//, ""), value.startsWith("file://"));
  }

  get fsPath(): string {
    return this.value;
  }

  toString(): string {
    return this.isFile ? `file://${this.value}` : this.value;
  }
}

export const ViewColumn = { Active: -1, Beside: -2, One: 1, Two: 2, Three: 3 } as const;

interface DisposableLike {
  dispose(): void;
}

function disposable(): DisposableLike {
  return { dispose: () => undefined };
}

export class EventEmitter<T> {
  private listeners: ((event: T) => void)[] = [];

  readonly event = (listener: (event: T) => void): DisposableLike => {
    this.listeners.push(listener);
    return disposable();
  };

  fire(event: T): void {
    for (const listener of this.listeners) listener(event);
  }

  dispose(): void {
    this.listeners = [];
  }
}

export interface WebviewLike {
  options: unknown;
  html: string;
  cspSource: string;
  asWebviewUri(uri: Uri): Uri;
  onDidReceiveMessage(callback: (message: unknown) => void): DisposableLike;
  postMessage(message: unknown): Promise<boolean>;
}

export interface WebviewViewLike {
  webview: WebviewLike;
  onDidDispose(callback: () => void): DisposableLike;
  show(preserveFocus?: boolean): void;
}

type Listener = (arg: unknown) => void;

export const state = {
  applyEdit: (_edit: WorkspaceEdit): Thenable<boolean> => Promise.resolve(true),
  config: {} as Record<string, unknown>,
  configListeners: [] as Listener[],
  activeEditorListeners: [] as Listener[],
  visibleEditorsListeners: [] as Listener[],
  changeDocumentListeners: [] as Listener[],
  closeDocumentListeners: [] as Listener[],
  openTextDocumentListeners: [] as Listener[],
  activeTextEditor: undefined as unknown,
  visibleTextEditors: [] as unknown[],
  textDocuments: [] as unknown[],
  commands: new Map<string, (...args: unknown[]) => unknown>(),
  executedCommands: [] as { command: string; args: unknown[] }[],
  webviewProviders: new Map<string, { resolveWebviewView(view: unknown): void }>(),
  customEditorProviders: new Map<
    string,
    { resolveCustomTextEditor(document: unknown, panel: unknown): void }
  >(),
  foldingProviders: [] as { provideFoldingRanges(doc: unknown): unknown }[],
  openedExternal: [] as string[],
  workspaceFolders: undefined as unknown,
  warnings: [] as string[],
  infos: [] as string[],
  errors: [] as string[],
  quickPickResult: undefined as unknown,
  modalConfirm: true,
  openedDocuments: [] as unknown[],
  decorations: [] as { options: unknown; dispose(): void }[],
  writtenFiles: [] as { path: string; content: string }[],
  reset(): void {
    this.applyEdit = () => Promise.resolve(true);
    this.config = {};
    this.configListeners = [];
    this.activeEditorListeners = [];
    this.visibleEditorsListeners = [];
    this.changeDocumentListeners = [];
    this.closeDocumentListeners = [];
    this.openTextDocumentListeners = [];
    this.activeTextEditor = undefined;
    this.visibleTextEditors = [];
    this.textDocuments = [];
    this.commands.clear();
    this.executedCommands = [];
    this.webviewProviders.clear();
    this.customEditorProviders.clear();
    this.foldingProviders = [];
    this.openedExternal = [];
    this.workspaceFolders = undefined;
    this.warnings = [];
    this.infos = [];
    this.errors = [];
    this.quickPickResult = undefined;
    this.modalConfirm = true;
    this.openedDocuments = [];
    this.decorations = [];
    this.writtenFiles = [];
  },
};

export const workspace = {
  get textDocuments(): unknown[] {
    return state.textDocuments;
  },
  applyEdit: (edit: WorkspaceEdit): Thenable<boolean> => state.applyEdit(edit),
  getConfiguration: (_section?: string) => ({
    get: (key: string): unknown => state.config[key],
  }),
  onDidChangeConfiguration: (listener: Listener): DisposableLike => {
    state.configListeners.push(listener);
    return disposable();
  },
  onDidChangeTextDocument: (listener: Listener): DisposableLike => {
    state.changeDocumentListeners.push(listener);
    return disposable();
  },
  onDidCloseTextDocument: (listener: Listener): DisposableLike => {
    state.closeDocumentListeners.push(listener);
    return disposable();
  },
  onDidOpenTextDocument: (listener: Listener): DisposableLike => {
    state.openTextDocumentListeners.push(listener);
    return disposable();
  },
  get workspaceFolders(): unknown {
    return state.workspaceFolders;
  },
  getWorkspaceFolder: (_uri: unknown): undefined => undefined,
  openTextDocument: async (uri: Uri): Promise<unknown> => {
    const target = uri.toString();
    const found = state.textDocuments.find(
      (document) => (document as { uri: { toString(): string } }).uri.toString() === target
    );
    if (found) return found;
    throw new Error(`no such document: ${target}`);
  },
  fs: {
    createDirectory: async (): Promise<void> => undefined,
    writeFile: async (uri: Uri, content: Uint8Array): Promise<void> => {
      state.writtenFiles.push({ path: uri.fsPath, content: Buffer.from(content).toString("utf8") });
    },
  },
};

export const window = {
  get activeTextEditor(): unknown {
    return state.activeTextEditor;
  },
  get visibleTextEditors(): unknown[] {
    return state.visibleTextEditors;
  },
  onDidChangeActiveTextEditor: (listener: Listener): DisposableLike => {
    state.activeEditorListeners.push(listener);
    return disposable();
  },
  onDidChangeVisibleTextEditors: (listener: Listener): DisposableLike => {
    state.visibleEditorsListeners.push(listener);
    return disposable();
  },
  createTextEditorDecorationType: (options: unknown): DisposableLike & { options: unknown } => {
    const entry = { options, dispose: () => undefined };
    state.decorations.push(entry);
    return entry;
  },
  registerWebviewViewProvider: (
    id: string,
    provider: { resolveWebviewView(view: unknown): void }
  ): DisposableLike => {
    state.webviewProviders.set(id, provider);
    return disposable();
  },
  registerCustomEditorProvider: (
    id: string,
    provider: { resolveCustomTextEditor(document: unknown, panel: unknown): void }
  ): DisposableLike => {
    state.customEditorProviders.set(id, provider);
    return disposable();
  },
  showWarningMessage: (message: string, ...rest: unknown[]): Promise<string | undefined> => {
    state.warnings.push(message);
    const options = rest.length > 0 && typeof rest[0] === "object" ? (rest[0] as { modal?: boolean }) : undefined;
    const items = rest.filter((item): item is string => typeof item === "string");
    if (options?.modal) return Promise.resolve(state.modalConfirm ? items[0] : undefined);
    return Promise.resolve(undefined);
  },
  showInformationMessage: (message: string): Promise<undefined> => {
    state.infos.push(message);
    return Promise.resolve(undefined);
  },
  showErrorMessage: (message: string): Promise<undefined> => {
    state.errors.push(message);
    return Promise.resolve(undefined);
  },
  showQuickPick: (): Promise<unknown> => Promise.resolve(state.quickPickResult),
  showTextDocument: async (document: unknown): Promise<unknown> => {
    state.openedDocuments.push(document);
    return state.visibleTextEditors.find(
      (editor) => (editor as { document?: unknown }).document === document
    );
  },
};

export const env = {
  openExternal: async (uri: Uri): Promise<boolean> => {
    state.openedExternal.push(uri.toString());
    return true;
  },
};

export const languages = {
  registerFoldingRangeProvider: (
    _selector: unknown,
    provider: { provideFoldingRanges(doc: unknown): unknown }
  ): DisposableLike => {
    state.foldingProviders.push(provider);
    return disposable();
  },
};

export const commands = {
  registerCommand: (id: string, handler: (...args: unknown[]) => unknown): DisposableLike => {
    state.commands.set(id, handler);
    return disposable();
  },
  executeCommand: async (id: string, ...args: unknown[]): Promise<unknown> => {
    state.executedCommands.push({ command: id, args });
    const handler = state.commands.get(id);
    return handler ? handler(...args) : undefined;
  },
};

export function resetVscodeMock(): void {
  state.reset();
}
