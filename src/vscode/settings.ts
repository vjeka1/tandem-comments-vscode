import * as vscode from "vscode";
import { detectOsUsername, resolveAuthorName } from "../core/author";
import type { CommentsSettings } from "../core/settings-model";
import {
  parseExtensionSettings,
  readConfigObject,
  type ExtensionSettings,
} from "./config-model";

/** Live view of `tandemComments.*` settings with change notifications. */
export class SettingsStore implements vscode.Disposable {
  private current: ExtensionSettings;
  private readonly emitter = new vscode.EventEmitter<void>();
  readonly onDidChange = this.emitter.event;
  private readonly subscription: vscode.Disposable;

  constructor() {
    this.current = this.read();
    this.subscription = vscode.workspace.onDidChangeConfiguration((event) => {
      if (!event.affectsConfiguration("tandemComments")) return;
      this.current = this.read();
      this.emitter.fire();
    });
  }

  private read(): ExtensionSettings {
    const config = vscode.workspace.getConfiguration("tandemComments");
    return parseExtensionSettings(readConfigObject((key) => config.get(key)));
  }

  get settings(): CommentsSettings {
    return this.current.comments;
  }

  get autoFoldBlock(): boolean {
    return this.current.autoFoldBlock;
  }

  get authorNameOverride(): string {
    return this.current.authorNameOverride;
  }

  /** Author label for new entries: config override → OS username → "Me". */
  get author(): string {
    return resolveAuthorName(this.current.authorNameOverride, detectOsUsername());
  }

  dispose(): void {
    this.subscription.dispose();
    this.emitter.dispose();
  }
}
