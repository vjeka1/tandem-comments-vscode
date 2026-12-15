import { describe, expect, it } from "vitest";
import { highlightCss } from "../src/vscode/decorations";

describe("highlightCss", () => {
  it("converts hex + opacity to rgba", () => {
    expect(highlightCss("#ffd54a", 30)).toBe("rgba(255, 213, 74, 0.3)");
    expect(highlightCss("#000000", 10)).toBe("rgba(0, 0, 0, 0.1)");
  });

  it("clamps opacity to 10..80 and falls back for invalid colors", () => {
    expect(highlightCss("#ffffff", 5)).toBe("rgba(255, 255, 255, 0.1)");
    expect(highlightCss("#ffffff", 99)).toBe("rgba(255, 255, 255, 0.8)");
    expect(highlightCss("red", 30)).toBe("rgba(255, 213, 74, 0.3)");
  });
});
