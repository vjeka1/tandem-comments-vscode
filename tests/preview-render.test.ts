import { describe, expect, it } from "vitest";
import { renderPreview } from "../src/vscode/preview/render";

describe("renderPreview", () => {
  it("renders common markdown constructs", () => {
    const md = [
      "# Heading",
      "",
      "Some **bold** text and [a link](https://example.com).",
      "",
      "- one",
      "- two",
      "",
      "| a | b |",
      "|---|---|",
      "| 1 | 2 |",
      "",
      "Inline `code` and a fenced block:",
      "",
      "```",
      "const x = 1;",
      "```",
    ].join("\n");
    const html = renderPreview(md);
    expect(html).toContain("<h1>Heading</h1>");
    expect(html).toContain("<strong>bold</strong>");
    expect(html).toContain('<a href="https://example.com">a link</a>');
    expect(html).toContain("<li>one</li>");
    expect(html).toContain("<table>");
    expect(html).toContain("<code>code</code>");
    expect(html).toContain("const x = 1;");
  });

  it("disables raw HTML and escapes it", () => {
    const html = renderPreview("<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n");
    expect(html).not.toContain("<script");
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&lt;img");
  });

  it("does not turn javascript: links into anchors", () => {
    const html = renderPreview("[x](javascript:alert(1))\n");
    expect(html).not.toContain('href="javascript:');
    expect(html).not.toContain("<a ");
  });

  it("rewrites image sources through toImageUrl and drops rejected ones", () => {
    const html = renderPreview(
      "![alt](img/pic.png) ![remote](https://x.test/y.png) ![drop](drop.png)",
      {
        toImageUrl: (src) => {
          if (src === "drop.png") return null;
          if (src.startsWith("https://")) return src;
          return `webview:${src}`;
        },
      }
    );
    expect(html).toContain('<img src="webview:img/pic.png" alt="alt">');
    expect(html).toContain('src="https://x.test/y.png"');
    expect(html).not.toContain('src="drop.png"');
    expect(html).toContain('alt="drop"');
  });
});
