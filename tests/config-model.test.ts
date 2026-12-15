import { describe, expect, it } from "vitest";
import { readConfigObject, parseExtensionSettings } from "../src/vscode/config-model";
import { DEFAULT_SETTINGS } from "../src/core/settings-model";

describe("parseExtensionSettings", () => {
  it("falls back to upstream defaults on an empty config", () => {
    const { comments, authorNameOverride, autoFoldBlock } = parseExtensionSettings({});
    expect(comments).toEqual(DEFAULT_SETTINGS);
    expect(authorNameOverride).toBe("");
    expect(autoFoldBlock).toBe(true);
  });

  it("reads valid values", () => {
    const { comments, authorNameOverride, autoFoldBlock } = parseExtensionSettings({
      highlightColor: "#AABBCC",
      highlightOpacity: 45,
      schemaHint: false,
      resolveBehavior: "keep",
      showResolvedByDefault: true,
      authorName: "  evgenii  ",
      autoFoldBlock: false,
      exportNameTemplate: "{{filename}} review",
    });
    expect(comments.highlightColor).toBe("#aabbcc");
    expect(comments.highlightOpacity).toBe(45);
    expect(comments.schemaHint).toBe(false);
    expect(comments.resolveBehavior).toBe("keep");
    expect(comments.showResolvedByDefault).toBe(true);
    expect(comments.exportNameTemplate).toBe("{{filename}} review");
    expect(authorNameOverride).toBe("evgenii");
    expect(autoFoldBlock).toBe(false);
  });

  it("clamps and sanitizes invalid values", () => {
    const { comments, autoFoldBlock } = parseExtensionSettings({
      highlightColor: "red",
      highlightOpacity: 999,
      resolveBehavior: "nonsense",
      showResolvedByDefault: true, // ignored unless resolveBehavior = keep
      autoFoldBlock: "yes",
    });
    expect(comments.highlightColor).toBe(DEFAULT_SETTINGS.highlightColor);
    expect(comments.highlightOpacity).toBe(80);
    expect(comments.resolveBehavior).toBe("remove");
    expect(comments.showResolvedByDefault).toBe(false);
    expect(autoFoldBlock).toBe(true);
  });
});

describe("readConfigObject", () => {
  it("collects every known key from a reader", () => {
    const raw = readConfigObject((key) => (key === "schemaHint" ? false : undefined));
    expect(raw.schemaHint).toBe(false);
    expect(Object.keys(raw)).toContain("authorName");
    expect(Object.keys(raw)).toContain("autoFoldBlock");
  });
});
