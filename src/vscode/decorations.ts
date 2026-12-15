import * as vscode from "vscode";
import type { CommentsSettings } from "../core/settings-model";
import { parseDocument, resolveAll } from "../core/store";

/** `#rrggbb` + opacity percent → `rgba(...)` accepted by TextEditorDecorationType. */
export function highlightCss(color: string, opacity: number): string {
  const alpha = Math.min(80, Math.max(10, opacity)) / 100;
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(color);
  if (!match) return `rgba(255, 213, 74, ${alpha})`;
  const red = parseInt(match[1], 16);
  const green = parseInt(match[2], 16);
  const blue = parseInt(match[3], 16);
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

/**
 * Highlights open, uniquely resolvable anchors in markdown editors. Resolved
 * threads are not highlighted (same as upstream); orphaned and ambiguous
 * anchors have no reliable range and are surfaced in the sidebar instead.
 */
export class HighlightDecorations implements vscode.Disposable {
  private type: vscode.TextEditorDecorationType;

  constructor(private readonly getSettings: () => CommentsSettings) {
    this.type = this.createType();
  }

  private createType(): vscode.TextEditorDecorationType {
    const settings = this.getSettings();
    return vscode.window.createTextEditorDecorationType({
      backgroundColor: highlightCss(settings.highlightColor, settings.highlightOpacity),
      borderRadius: "2px",
    });
  }

  refreshStyle(): void {
    const previous = this.type;
    this.type = this.createType();
    previous.dispose();
    this.updateVisible();
  }

  update(editor: vscode.TextEditor): void {
    if (editor.document.languageId !== "markdown") return;
    const parsed = parseDocument(editor.document.getText());
    if (parsed.error) {
      editor.setDecorations(this.type, []);
      return;
    }
    const ranges: vscode.Range[] = [];
    for (const resolved of resolveAll(parsed.prose, parsed.comments)) {
      if (resolved.comment.status !== "open") continue;
      if (resolved.resolution.kind !== "resolved" || resolved.resolution.ambiguous) continue;
      ranges.push(
        new vscode.Range(
          editor.document.positionAt(resolved.resolution.start),
          editor.document.positionAt(resolved.resolution.end)
        )
      );
    }
    editor.setDecorations(this.type, ranges);
  }

  updateVisible(): void {
    for (const editor of vscode.window.visibleTextEditors) this.update(editor);
  }

  dispose(): void {
    this.type.dispose();
  }
}
