import * as vscode from "vscode";
import { CommentsController } from "./controller";
import { SettingsStore } from "./settings";

let controller: CommentsController | undefined;

export function activate(context: vscode.ExtensionContext): void {
  const settings = new SettingsStore();
  context.subscriptions.push(settings);
  controller = new CommentsController(context, settings);
  controller.register();
  context.subscriptions.push(controller);
}

export function deactivate(): void {
  controller = undefined;
}
