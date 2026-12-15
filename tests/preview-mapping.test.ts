import { describe, expect, it } from "vitest";
import { visibleText } from "../src/core/markdown-text";
import { mapSelectionToSource, visibleTextWithOffsets } from "../src/vscode/preview/mapping";

describe("visibleTextWithOffsets", () => {
  const samples = [
    "Plain text with spaces.",
    "This is **very** important.",
    "Also __bold__ and *italic* and _em_.",
    "See [the docs](https://example.com) now.",
    "[[Target|Alias]] and [[Plain]].",
    "Run `npm test` now.",
    "~~gone~~ and ==mark== and ![alt](img.png).",
  ];

  it("matches the upstream visibleText output", () => {
    for (const md of samples) {
      expect(visibleTextWithOffsets(md).text).toBe(visibleText(md));
    }
  });

  it("maps every visible character back to the same character in the source", () => {
    for (const md of samples) {
      const { text, offsets } = visibleTextWithOffsets(md);
      expect(offsets).toHaveLength(text.length);
      for (let i = 0; i < text.length; i++) {
        expect(md[offsets[i]], `${md} @ ${i}`).toBe(text[i]);
      }
    }
  });
});

describe("mapSelectionToSource", () => {
  const plain = "Alpha beta gamma.";
  it("maps a plain selection", () => {
    expect(
      mapSelectionToSource(plain, { text: "beta", before: "Alpha ", after: " gamma." })
    ).toEqual({ ok: true, start: 6, end: 10 });
  });

  it("balances bold markers when the selection crosses formatting", () => {
    const prose = "This is **very** important.";
    const result = mapSelectionToSource(prose, {
      text: "very important",
      before: "This is ",
      after: ".",
    });
    expect(result).toEqual({ ok: true, start: 8, end: 26 });
    if (result.ok) expect(prose.slice(result.start, result.end)).toBe("**very** important");
  });

  it("keeps a selection inside bold as inner text", () => {
    const prose = "This is **very** important.";
    const result = mapSelectionToSource(prose, { text: "very", before: "is ", after: " imp" });
    expect(result).toEqual({ ok: true, start: 10, end: 14 });
    if (result.ok) expect(prose.slice(result.start, result.end)).toBe("very");
  });

  it("maps a heading without the leading markers", () => {
    const prose = "## Title\n\nBody text.";
    expect(
      mapSelectionToSource(prose, { text: "Title", before: "", after: " Body text." })
    ).toEqual({ ok: true, start: 3, end: 8 });
  });

  it("maps a link label inside brackets", () => {
    const prose = "See [the docs](https://example.com) now.";
    const result = mapSelectionToSource(prose, {
      text: "the docs",
      before: "See ",
      after: " now.",
    });
    expect(result).toEqual({ ok: true, start: 5, end: 13 });
  });

  it("maps a list item", () => {
    const prose = "- first item\n- second item\n";
    const start = prose.indexOf("second item");
    expect(
      mapSelectionToSource(prose, { text: "second item", before: "first item", after: "" })
    ).toEqual({ ok: true, start, end: start + "second item".length });
  });

  it("maps inline code", () => {
    const prose = "Run `npm test` now.";
    const result = mapSelectionToSource(prose, { text: "npm test", before: "Run ", after: " now." });
    expect(result).toEqual({ ok: true, start: 5, end: 13 });
  });

  it("ignores markdown syntax when matching", () => {
    const prose = "It is **really** `good` [stuff](https://x.test).";
    const result = mapSelectionToSource(prose, {
      text: "really good stuff",
      before: "It is ",
      after: ".",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(prose.slice(result.start, result.end)).toBe("**really** `good` [stuff");
    }
  });

  it("uses context to pick the right duplicate", () => {
    const prose = "The cat sat. The cat ran.";
    expect(
      mapSelectionToSource(prose, { text: "cat", before: "The ", after: " ran." })
    ).toEqual({ ok: true, start: 17, end: 20 });
    expect(
      mapSelectionToSource(prose, { text: "cat", before: "The ", after: " sat." })
    ).toEqual({ ok: true, start: 4, end: 7 });
  });

  it("reports ambiguous duplicates without usable context", () => {
    expect(
      mapSelectionToSource("The cat sat. The cat ran.", { text: "cat", before: "", after: "" })
    ).toEqual({ ok: false, reason: "ambiguous" });
  });

  it("reports a missing passage", () => {
    expect(
      mapSelectionToSource(plain, { text: "zebra", before: "", after: "" })
    ).toEqual({ ok: false, reason: "not-found" });
  });

  it("reports an empty selection", () => {
    expect(mapSelectionToSource(plain, { text: "   ", before: "", after: "" })).toEqual({
      ok: false,
      reason: "empty",
    });
  });

  it("maps a selection across paragraphs", () => {
    const prose = "First line.\n\nSecond line here.";
    const result = mapSelectionToSource(prose, {
      text: "line. Second line",
      before: "First ",
      after: " here.",
    });
    expect(result).toEqual({
      ok: true,
      start: prose.indexOf("line."),
      end: prose.indexOf("Second line") + "Second line".length,
    });
  });
});
