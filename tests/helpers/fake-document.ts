import { Position, Range, Selection, type WorkspaceEdit } from "./vscode-mock";

/** Fake TextDocument covering the API surface used by the extension adapters. */
export class FakeDocument {
  readonly languageId = "markdown";
  readonly isClosed = false;
  readonly uri: { fsPath: string; toString(): string };

  constructor(
    public text: string,
    path = "/tmp/note.md"
  ) {
    this.uri = { fsPath: path, toString: () => `file://${path}` };
  }

  getText(): string {
    return this.text;
  }

  positionAt(offset: number): Position {
    const before = this.text.slice(0, offset);
    const lines = before.split("\n");
    return new Position(lines.length - 1, lines[lines.length - 1].length);
  }

  offsetAt(position: Position): number {
    const lines = this.text.split("\n");
    let offset = 0;
    for (let line = 0; line < position.line; line++) offset += lines[line].length + 1;
    return offset + position.character;
  }
}

/** Fake TextEditor with selection + decoration capture. */
export class FakeEditor {
  selection: Selection;
  decorationRanges: Range[] = [];

  constructor(public document: FakeDocument) {
    this.selection = new Selection(new Position(0, 0), new Position(0, 0));
  }

  select(from: number, to: number): void {
    this.selection = new Selection(this.document.positionAt(from), this.document.positionAt(to));
  }

  setDecorations(_type: unknown, ranges: Range[]): void {
    this.decorationRanges = ranges;
  }

  revealRange(): void {
    // no-op
  }
}

/** Applies recorded WorkspaceEdit edits to the fake document (highest offset first). */
export function applyEditToDocument(document: FakeDocument, edit: WorkspaceEdit): void {
  const uri = document.uri.toString();
  const edits = edit.edits
    .filter((entry) => String(entry.uri) === uri)
    .sort((a, b) => document.offsetAt(b.range.start) - document.offsetAt(a.range.start));
  for (const entry of edits) {
    const from = document.offsetAt(entry.range.start);
    const to = document.offsetAt(entry.range.end);
    document.text = document.text.slice(0, from) + entry.newText + document.text.slice(to);
  }
}
