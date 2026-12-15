import MarkdownIt from "markdown-it";

export interface RenderPreviewOptions {
  /**
   * Maps an image `src` to a URL usable inside the preview webview.
   * Returning null removes the image source (the alt text stays visible).
   */
  toImageUrl?: (src: string) => string | null;
}

/**
 * Renders markdown prose for the Tandem Comments preview.
 * Raw HTML is disabled (`html: false`), linkify/typographer are off, so the
 * output is markdown-it-generated markup only. Links keep their hrefs; the
 * webview intercepts clicks and the extension host validates the target.
 */
export function renderPreview(markdown: string, options: RenderPreviewOptions = {}): string {
  const md = new MarkdownIt({
    html: false,
    linkify: false,
    typographer: false,
    breaks: false,
  });
  if (options.toImageUrl) {
    const toImageUrl = options.toImageUrl;
    const defaultImage = md.renderer.rules.image;
    md.renderer.rules.image = (tokens, idx, mdOptions, env, self) => {
      const token = tokens[idx];
      const srcIndex = token.attrIndex("src");
      const attrs = token.attrs;
      if (srcIndex >= 0 && attrs) {
        const src = String(attrs[srcIndex]?.[1] ?? "");
        const mapped = toImageUrl(src);
        if (mapped === null) {
          attrs.splice(srcIndex, 1);
          if (token.attrIndex("alt") < 0) token.attrPush(["alt", ""]);
        } else {
          attrs[srcIndex] = [attrs[srcIndex][0], mapped];
        }
      }
      return defaultImage
        ? defaultImage(tokens, idx, mdOptions, env, self)
        : self.renderToken(tokens, idx, mdOptions);
    };
  }
  return md.render(markdown);
}
