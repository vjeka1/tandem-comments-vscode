import { beforeEach, describe, expect, it } from "vitest";
import type { TextDocument } from "vscode";
import { addComment, makeAnchor, parseDocument, serializeDocument } from "../src/core/store";
import type { CommentMap } from "../src/core/types";
import { DocumentService } from "../src/vscode/document-service";
import { Position, WorkspaceEdit, state } from "./helpers/vscode-mock";

/** Fake TextDocument with the subset DocumentService uses. */
class FakeDocument {
  readonly uri = { toString: () => "file:///note.md", fsPath: "/note.md" };
  readonly languageId = "markdown";
  readonly isClosed = false;

  constructor(public text: string) {}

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
    for (let i = 0; i < position.line; i++) offset += lines[i].length + 1;
    return offset + position.character;
  }
}

let recorded: WorkspaceEdit[] = [];

function fakeDoc(text: string): FakeDocument {
  return new FakeDocument(text);
}

/** Wires the fake applyEdit to apply recorded edits to the document. */
function applyTo(doc: FakeDocument): (edit: WorkspaceEdit) => Promise<boolean> {
  return async (edit: WorkspaceEdit) => {
    recorded.push(edit);
    for (const e of [...edit.edits].sort((a, b) => doc.offsetAt(b.range.start) - doc.offsetAt(a.range.start))) {
      const from = doc.offsetAt(e.range.start);
      const to = doc.offsetAt(e.range.end);
      doc.text = doc.text.slice(0, from) + e.newText + doc.text.slice(to);
    }
    return true;
  };
}

beforeEach(() => {
  recorded = [];
  state.applyEdit = async (edit: WorkspaceEdit) => {
    recorded.push(edit);
    return true;
  };
});

describe("DocumentService.mutate", () => {
  it("applies a core mutation as one minimal range edit", async () => {
    const doc = fakeDoc("Hello world.\n");
    state.applyEdit = applyTo(doc);
    const service = new DocumentService(() => true);
    const result = await service.mutate(doc as unknown as TextDocument, (parsed) => {
      addComment(parsed.comments, "a1f3", makeAnchor(parsed.prose, 6, 11), "evgenii", "2026-12-15T10:00:00.000Z", "Hi");
    });

    expect(result).toEqual({ ok: true });
    expect(recorded).toHaveLength(1);
    expect(recorded[0].edits).toHaveLength(1);
    const parsed = parseDocument(doc.text);
    expect(parsed.error).toBeUndefined();
    expect(parsed.comments.a1f3.anchor.exact).toBe("world");
    expect(parsed.comments.a1f3.thread[0].text).toBe("Hi");
    expect(doc.text.startsWith("Hello world.\n")).toBe(true);
  });

  it("returns the edited document text through the fake applyEdit", async () => {
    const doc = fakeDoc("Prose here.\n");
    state.applyEdit = applyTo(doc);
    const service = new DocumentService(() => false);
    await service.mutate(doc as unknown as TextDocument, (parsed) => {
      addComment(parsed.comments, "b2c4", makeAnchor(parsed.prose, 0, 5), "evgenii", "2026-12-15T10:00:00.000Z", "x");
    });
    expect(recorded).toHaveLength(1);
    const parsed = parseDocument(doc.text);
    expect(parsed.comments.b2c4.anchor.exact).toBe("Prose");
    // schemaHint=false → no // hint lines in the block
    expect(doc.text).not.toContain("// Schema:");
  });

  it("refuses to mutate a document with an invalid block", async () => {
    const doc = fakeDoc("Prose.\n\n```tandem-comments\n{ broken json\n```\n");
    const service = new DocumentService(() => true);
    const result = await service.mutate(doc as unknown as TextDocument, () => {
      throw new Error("must not run");
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toContain("invalid");
    expect(recorded).toHaveLength(0);
    expect(doc.text).toContain("{ broken json");
  });

  it("applies nothing when the mutation changes nothing", async () => {
    const comments: CommentMap = {};
    const raw = serializeDocument({ prose: "Same.\n", comments }, true);
    const doc = fakeDoc(raw);
    const service = new DocumentService(() => true);
    const result = await service.mutate(doc as unknown as TextDocument, () => undefined);
    expect(result).toEqual({ ok: true });
    expect(recorded).toHaveLength(0);
  });

  it("reports a failed applyEdit as an error", async () => {
    const doc = fakeDoc("Hello.\n");
    state.applyEdit = async (edit: WorkspaceEdit) => {
      recorded.push(edit);
      return false;
    };
    const service = new DocumentService(() => true);
    const result = await service.mutate(doc as unknown as TextDocument, (parsed) => {
      addComment(parsed.comments, "a1f3", makeAnchor(parsed.prose, 0, 5), "a", "t", "x");
    });
    expect(result.ok).toBe(false);
  });
});

describe("DocumentService.applySuggestion", () => {
  function suggestionDoc(): string {
    return serializeDocument(
      {
        prose: "We should cut prices hard in Q3.\n",
        comments: {
          "7c2e": {
            anchor: makeAnchor("We should cut prices hard in Q3.\n", 10, 25),
            status: "open",
            suggestion: {
              replacement: "reduce prices significantly",
              author: "Claude",
              ts: "2026-12-15T10:00:00.000Z",
            },
            thread: [{ author: "Claude", ts: "2026-12-15T10:00:00.000Z", text: "Clearer." }],
          },
        },
      },
      true
    );
  }

  it("plans two edits in one WorkspaceEdit and updates prose + block", async () => {
    const doc = fakeDoc(suggestionDoc());
    state.applyEdit = applyTo(doc);
    const service = new DocumentService(() => true);
    const result = await service.applySuggestion(doc as unknown as TextDocument, "7c2e", "remove");
    expect(result).toEqual({ ok: true });
    expect(recorded).toHaveLength(1);
    expect(recorded[0].edits).toHaveLength(2);
    const parsed = parseDocument(doc.text);
    expect(parsed.prose).toBe("We should reduce prices significantly in Q3.\n");
    expect(parsed.comments["7c2e"]).toBeUndefined();
  });

  it("returns a user-facing failure without editing when the quote is missing", async () => {
    const raw = suggestionDoc().replace("Cut prices", "Cut prices");
    const doc = fakeDoc(raw.replace("cut prices hard", "changed wording"));
    const service = new DocumentService(() => true);
    const result = await service.applySuggestion(doc as unknown as TextDocument, "7c2e", "remove");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toContain("no longer exists");
    expect(recorded).toHaveLength(0);
  });
});
