import { describe, expect, it } from "vitest";
import { minimalEdit } from "../src/vscode/minimal-edit";

function apply(oldText: string, edit: { from: number; to: number; insert: string } | null): string {
  if (!edit) return oldText;
  return oldText.slice(0, edit.from) + edit.insert + oldText.slice(edit.to);
}

describe("minimalEdit", () => {
  it("returns null for identical texts", () => {
    expect(minimalEdit("same", "same")).toBeNull();
  });

  it("inserts at the end", () => {
    const edit = minimalEdit("abc", "abcd");
    expect(edit).toEqual({ from: 3, to: 3, insert: "d" });
    expect(apply("abc", edit)).toBe("abcd");
  });

  it("deletes a middle span", () => {
    const edit = minimalEdit("abcdef", "abef");
    expect(edit).toEqual({ from: 2, to: 4, insert: "" });
    expect(apply("abcdef", edit)).toBe("abef");
  });

  it("replaces a comment block at the end of a note", () => {
    const oldText = "Prose.\n\n```tandem-comments\n{\"a\":{}}\n```\n";
    const newText = "Prose.\n\n```tandem-comments\n{\"a\":{\"x\":1}}\n```\n";
    const edit = minimalEdit(oldText, newText);
    expect(edit).not.toBeNull();
    expect(edit!.from).toBeGreaterThan("Prose.".length);
    expect(apply(oldText, edit)).toBe(newText);
  });

  it("round-trips arbitrary changes through apply", () => {
    const cases: [string, string][] = [
      ["", "new"],
      ["old", ""],
      ["a\nb\nc", "a\nX\nc"],
      ["prefix", "prefix-suffix"],
      ["line1\nline2", "line1\nline2\nline3"],
    ];
    for (const [before, after] of cases) {
      expect(apply(before, minimalEdit(before, after))).toBe(after);
    }
  });

  it("does not split surrogate pairs when the emoji changes", () => {
    const before = "a😀b";
    const after = "a😁b";
    const edit = minimalEdit(before, after);
    expect(edit).toEqual({ from: 1, to: 3, insert: "😁" });
    expect(apply(before, edit)).toBe(after);
  });
});
