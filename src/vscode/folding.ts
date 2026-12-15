import * as vscode from "vscode";
import { findBlockRange } from "../core/store";

/** Makes the trailing `tandem-comments` block foldable like a region. */
export class BlockFoldingProvider implements vscode.FoldingRangeProvider {
  provideFoldingRanges(document: vscode.TextDocument): vscode.FoldingRange[] {
    if (document.languageId !== "markdown") return [];
    const block = findBlockRange(document.getText());
    if (!block) return [];
    const startLine = document.positionAt(block.from).line;
    const endLine = document.positionAt(block.to).line;
    if (endLine <= startLine) return [];
    return [new vscode.FoldingRange(startLine, endLine, vscode.FoldingRangeKind.Region)];
  }
}

const autoFoldedEditors = new WeakSet<vscode.TextEditor>();

/**
 * Collapses the tandem-comments block when a markdown editor becomes active
 * (parity with Obsidian hiding the block in Live Preview). Best effort: VS Code
 * offers no API to set fold state directly, so we run the built-in `editor.fold`
 * command for the block's start line. Each editor instance is folded once, so
 * reopening a fold the user expanded is not overridden.
 */
export function autoFoldBlock(editor: vscode.TextEditor, enabled: boolean): void {
  if (!enabled) return;
  if (editor.document.languageId !== "markdown") return;
  if (autoFoldedEditors.has(editor)) return;
  const block = findBlockRange(editor.document.getText());
  if (!block) return;
  const startLine = editor.document.positionAt(block.from).line;
  const endLine = editor.document.positionAt(block.to).line;
  if (endLine <= startLine) return;
  autoFoldedEditors.add(editor);
  // Give VS Code a tick to load folding ranges for the newly active editor.
  setTimeout(() => {
    if (editor.document.isClosed) return;
    if (vscode.window.activeTextEditor !== editor) return;
    void vscode.commands.executeCommand("editor.fold", { selectionLines: [startLine] });
  }, 120);
}
