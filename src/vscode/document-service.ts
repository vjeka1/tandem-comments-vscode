import * as vscode from "vscode";
import { parseDocument, planSuggestionAcceptance, serializeDocument } from "../core/store";
import type { ParsedDoc } from "../core/types";
import { suggestionFailureMessage } from "./messages";
import { minimalEdit } from "./minimal-edit";

export type MutationOutcome = { ok: true } | { ok: false; message: string };

/**
 * All document writes go through this service: read the live TextDocument
 * buffer, run core mutations, serialize and apply one WorkspaceEdit. Mutations
 * are serialized per service, so concurrent webview intents cannot interleave
 * read-modify-write cycles on stale text.
 */
export class DocumentService {
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly schemaHint: () => boolean) {}

  /** Parses the current buffer of a document without mutating it. */
  read(doc: vscode.TextDocument): ParsedDoc {
    return parseDocument(doc.getText());
  }

  /**
   * Applies `mutate` to the parsed document and commits the re-serialized
   * result as one minimal single-range edit. Returns a user-facing error when
   * the tandem-comments block is invalid or the edit could not be applied.
   */
  mutate(doc: vscode.TextDocument, mutate: (parsed: ParsedDoc) => void): Promise<MutationOutcome> {
    return this.enqueue(async () => {
      const raw = doc.getText();
      const parsed = parseDocument(raw);
      if (parsed.error) {
        return {
          ok: false as const,
          message: `The tandem-comments block is invalid — please fix the JSON: ${parsed.error}`,
        };
      }
      try {
        mutate(parsed);
      } catch (error) {
        return { ok: false as const, message: error instanceof Error ? error.message : String(error) };
      }
      const next = serializeDocument(parsed, this.schemaHint());
      const edit = minimalEdit(raw, next);
      if (!edit) return { ok: true as const };
      const workspaceEdit = new vscode.WorkspaceEdit();
      workspaceEdit.replace(
        doc.uri,
        new vscode.Range(doc.positionAt(edit.from), doc.positionAt(edit.to)),
        edit.insert
      );
      const applied = await vscode.workspace.applyEdit(workspaceEdit);
      if (!applied) {
        return {
          ok: false as const,
          message: "The edit could not be applied. The document may have changed.",
        };
      }
      return { ok: true as const };
    });
  }

  /**
   * Accepts a suggestion as a single WorkspaceEdit with two replacements
   * (prose + comment block) so one undo restores both, mirroring upstream's
   * single editor transaction.
   */
  applySuggestion(
    doc: vscode.TextDocument,
    id: string,
    behavior: "keep" | "remove"
  ): Promise<MutationOutcome> {
    return this.enqueue(async () => {
      const raw = doc.getText();
      const plan = planSuggestionAcceptance(raw, id, behavior, this.schemaHint());
      if (!plan.ok) return { ok: false as const, message: suggestionFailureMessage(plan.reason) };
      const workspaceEdit = new vscode.WorkspaceEdit();
      for (const change of plan.changes) {
        workspaceEdit.replace(
          doc.uri,
          new vscode.Range(doc.positionAt(change.from), doc.positionAt(change.to)),
          change.insert
        );
      }
      const applied = await vscode.workspace.applyEdit(workspaceEdit);
      if (!applied) {
        return {
          ok: false as const,
          message: "The suggestion could not be applied. The document may have changed.",
        };
      }
      const editor = vscode.window.visibleTextEditors.find(
        (candidate) => candidate.document.uri.toString() === doc.uri.toString()
      );
      if (editor) {
        const pos = doc.positionAt(Math.min(plan.cursor, doc.getText().length));
        editor.selection = new vscode.Selection(pos, pos);
      }
      return { ok: true as const };
    });
  }

  private enqueue<T>(run: () => Promise<T>): Promise<T> {
    const next = this.queue.then(run, run);
    this.queue = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }
}
