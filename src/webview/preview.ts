import type {
  PreviewHostMessage,
  PreviewSelection,
  PreviewUpdate,
} from "../vscode/preview/types";

declare function acquireVsCodeApi(): { postMessage(message: unknown): void };

const vscodeApi = acquireVsCodeApi();

const content = document.getElementById("content") as HTMLElement;
const fileEl = document.getElementById("preview-file") as HTMLElement;
const errorEl = document.getElementById("preview-error") as HTMLElement;
const toolbar = document.getElementById("selection-toolbar") as HTMLElement;
const btnComment = document.getElementById("btn-comment") as HTMLButtonElement;
const btnSuggest = document.getElementById("btn-suggest") as HTMLButtonElement;
const toastEl = document.getElementById("toast") as HTMLElement;

let pendingSelection: PreviewSelection | null = null;
let toolbarTimer: number | undefined;
let toastTimer: number | undefined;

function post(message: unknown): void {
  vscodeApi.postMessage(message);
}

function showToast(text: string, level: "info" | "error"): void {
  toastEl.textContent = text;
  toastEl.className = `toast ${level}`;
  toastEl.hidden = false;
  if (toastTimer) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastEl.hidden = true;
  }, 4500);
}

// ---------------------------------------------------------------------------
// Highlights

function withoutWhitespaceWithOffsets(text: string): { text: string; offsets: number[] } {
  let out = "";
  const offsets: number[] = [];
  for (let i = 0; i < text.length; i++) {
    if (/\s/.test(text[i])) continue;
    out += text[i];
    offsets.push(i);
  }
  return { text: out, offsets };
}

function wrapTextRange(root: HTMLElement, start: number, end: number, commentId: string): void {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const targets: { node: Text; s: number; e: number }[] = [];
  let pos = 0;
  let node: Node | null = walker.nextNode();
  while (node) {
    const textNode = node as Text;
    const length = textNode.data.length;
    if (pos + length > start && pos < end) {
      const parent = textNode.parentElement;
      if (!parent?.closest(".tc-highlight")) {
        targets.push({
          node: textNode,
          s: Math.max(0, start - pos),
          e: Math.min(length, end - pos),
        });
      }
    }
    pos += length;
    node = walker.nextNode();
  }
  for (const target of targets) {
    const range = document.createRange();
    range.setStart(target.node, target.s);
    range.setEnd(target.node, target.e);
    const span = document.createElement("span");
    span.className = "tc-highlight";
    span.dataset.tcId = commentId;
    span.title = "Open comment thread";
    try {
      range.surroundContents(span);
    } catch {
      // skip this fragment; the rest still highlights
    }
  }
}

function applyHighlights(highlights: PreviewUpdate["highlights"]): void {
  if (highlights.length === 0) return;
  const full = content.textContent ?? "";
  const normalized = withoutWhitespaceWithOffsets(full);
  let from = 0;
  for (const highlight of highlights) {
    if (!highlight.needle) continue;
    const index = normalized.text.indexOf(highlight.needle, from);
    if (index < 0) continue;
    const start = normalized.offsets[index];
    const end = normalized.offsets[index + highlight.needle.length - 1] + 1;
    wrapTextRange(content, start, end, highlight.commentId);
    from = index + highlight.needle.length;
  }
}

function revealHighlight(commentId: string): void {
  const spans = Array.from(content.querySelectorAll<HTMLElement>(".tc-highlight")).filter(
    (span) => span.dataset.tcId === commentId
  );
  if (spans.length === 0) return;
  spans[0].scrollIntoView({ behavior: "smooth", block: "center" });
  for (const span of spans) {
    span.classList.add("tc-highlight-flash");
    window.setTimeout(() => span.classList.remove("tc-highlight-flash"), 1600);
  }
}

// ---------------------------------------------------------------------------
// Selection → floating toolbar

function hideToolbar(): void {
  toolbar.hidden = true;
  pendingSelection = null;
}

function textOffsetOfPoint(root: HTMLElement, node: Node, offset: number): number {
  const range = document.createRange();
  range.setStart(root, 0);
  try {
    range.setEnd(node, offset);
  } catch {
    return -1;
  }
  return range.toString().length;
}

function readSelection(): PreviewSelection | null {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return null;
  const range = selection.getRangeAt(0);
  if (!content.contains(range.commonAncestorContainer)) return null;
  const start = textOffsetOfPoint(content, range.startContainer, range.startOffset);
  const end = textOffsetOfPoint(content, range.endContainer, range.endOffset);
  if (start < 0 || end <= start) return null;
  const full = content.textContent ?? "";
  const text = full.slice(start, end);
  if (!text.trim()) return null;
  return {
    text,
    before: full.slice(Math.max(0, start - 100), start),
    after: full.slice(end, end + 100),
  };
}

function showToolbar(range: Range): void {
  const rects = range.getClientRects();
  const rect = rects.length > 0 ? rects[0] : range.getBoundingClientRect();
  toolbar.hidden = false;
  const width = toolbar.offsetWidth || 170;
  const top = Math.max(8, rect.top - 42);
  const left = Math.min(Math.max(8, rect.left), Math.max(8, window.innerWidth - width - 8));
  toolbar.style.top = `${top}px`;
  toolbar.style.left = `${left}px`;
}

function scheduleSelectionCheck(): void {
  if (toolbarTimer) window.clearTimeout(toolbarTimer);
  toolbarTimer = window.setTimeout(() => {
    toolbarTimer = undefined;
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
      hideToolbar();
      return;
    }
    const range = selection.getRangeAt(0);
    if (!content.contains(range.commonAncestorContainer)) {
      hideToolbar();
      return;
    }
    const selected = readSelection();
    if (!selected) {
      hideToolbar();
      return;
    }
    pendingSelection = selected;
    showToolbar(range);
  }, 60);
}

function submitSelection(type: "addComment" | "suggestEdit"): void {
  const selection = pendingSelection ?? readSelection();
  if (!selection) {
    hideToolbar();
    return;
  }
  post({ type, selection });
  hideToolbar();
  window.getSelection()?.removeAllRanges();
}

for (const [button, type] of [
  [btnComment, "addComment"],
  [btnSuggest, "suggestEdit"],
] as const) {
  button.addEventListener("pointerdown", (event) => event.preventDefault());
  button.addEventListener("click", () => submitSelection(type));
}

document.addEventListener("selectionchange", scheduleSelectionCheck);
document.addEventListener("mouseup", scheduleSelectionCheck);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") hideToolbar();
});
window.addEventListener("scroll", hideToolbar, { passive: true });

content.addEventListener("click", (event) => {
  const target = event.target as Element | null;
  const highlight = target?.closest?.(".tc-highlight") as HTMLElement | null;
  if (highlight?.dataset.tcId) {
    event.preventDefault();
    post({ type: "revealThread", id: highlight.dataset.tcId });
    return;
  }
  const link = target?.closest?.("a[href]") as HTMLAnchorElement | null;
  if (link) {
    event.preventDefault();
    post({ type: "openLink", href: link.getAttribute("href") ?? "" });
  }
});

// ---------------------------------------------------------------------------
// Updates from the extension host

function renderUpdate(update: PreviewUpdate): void {
  const scrollY = window.scrollY;
  fileEl.textContent = update.fileName;
  document.title = `${update.fileName} — Tandem Comments Preview`;
  if (update.error) {
    errorEl.hidden = false;
    errorEl.textContent = `Comment block is invalid: ${update.error}`;
  } else {
    errorEl.hidden = true;
    errorEl.textContent = "";
  }
  hideToolbar();
  content.innerHTML = update.html;
  content.style.setProperty("--tc-highlight", update.highlightColor);
  applyHighlights(update.highlights);
  window.scrollTo(0, scrollY);
}

window.addEventListener("message", (event: MessageEvent) => {
  const message = event.data as PreviewHostMessage | null;
  if (!message || typeof message !== "object") return;
  switch (message.type) {
    case "update":
      renderUpdate(message.state);
      break;
    case "reveal":
      revealHighlight(message.id);
      break;
    case "notice":
      showToast(message.text, message.level);
      break;
  }
});

post({ type: "ready" });
