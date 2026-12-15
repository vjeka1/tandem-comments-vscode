import type { SidebarCommentView, SidebarState } from "../vscode/sidebar/state";

declare function acquireVsCodeApi(): { postMessage(message: unknown): void };

const vscodeApi = acquireVsCodeApi();

let state: SidebarState | null = null;
/** Input values (reply drafts, edit drafts, new-comment drafts) preserved across re-renders. */
const inputValues = new Map<string, string>();
let editing: { id: string; index: number } | null = null;
let currentDraftKey: string | null = null;

const app = document.getElementById("app");
if (!app) throw new Error("Tandem Comments webview: #app element is missing");

type Attrs = Record<string, string | boolean | undefined>;

function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  opts: { class?: string; text?: string; attrs?: Attrs } = {},
  children: (Node | string | null | undefined)[] = []
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (opts.class) node.className = opts.class;
  if (opts.text !== undefined) node.textContent = opts.text;
  if (opts.attrs) {
    for (const [name, value] of Object.entries(opts.attrs)) {
      if (value === undefined || value === false) continue;
      node.setAttribute(name, value === true ? "" : value);
    }
  }
  for (const child of children) {
    if (child === null || child === undefined) continue;
    node.append(child);
  }
  return node;
}

function post(message: Record<string, unknown>): void {
  vscodeApi.postMessage(message);
}

function button(
  label: string,
  cls: string,
  onClick: () => void,
  opts: { title?: string; disabled?: boolean } = {}
): HTMLButtonElement {
  const element = h("button", {
    class: `btn ${cls}`,
    text: label,
    attrs: { type: "button", title: opts.title },
  });
  element.disabled = opts.disabled ?? false;
  element.addEventListener("click", (event) => {
    event.preventDefault();
    onClick();
  });
  return element;
}

function clearInputs(...keys: string[]): void {
  for (const key of keys) inputValues.delete(key);
}

function textArea(key: string, placeholder: string, initial = "", rows = 2): HTMLTextAreaElement {
  const element = h("textarea", {
    class: "input",
    attrs: { rows: String(rows), placeholder, "data-input-key": key },
  });
  element.value = inputValues.has(key) ? inputValues.get(key) ?? "" : initial;
  element.addEventListener("input", () => inputValues.set(key, element.value));
  return element;
}

function isSubmitKey(event: KeyboardEvent, shortcut: "enter" | "mod-enter"): boolean {
  if (event.key !== "Enter" || event.shiftKey) return false;
  return shortcut === "enter" ? !event.metaKey && !event.ctrlKey : event.metaKey || event.ctrlKey;
}

interface FocusSnapshot {
  key: string;
  start: number | null;
  end: number | null;
}

function captureFocus(): FocusSnapshot | null {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement)) return null;
  const key = active.dataset.inputKey;
  if (!key) return null;
  const field = active as HTMLTextAreaElement;
  return { key, start: field.selectionStart ?? null, end: field.selectionEnd ?? null };
}

function restoreFocus(snapshot: FocusSnapshot | null): boolean {
  if (!snapshot) return false;
  const escaped = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(snapshot.key) : snapshot.key.replace(/"/g, '\\"');
  const element = document.querySelector<HTMLTextAreaElement>(`[data-input-key="${escaped}"]`);
  if (!element) return false;
  element.focus();
  if (snapshot.start !== null && snapshot.end !== null) {
    try {
      element.setSelectionRange(snapshot.start, snapshot.end);
    } catch {
      // not a text control
    }
  }
  return true;
}

function focusInput(key: string): void {
  const escaped = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(key) : key.replace(/"/g, '\\"');
  document.querySelector<HTMLTextAreaElement>(`[data-input-key="${escaped}"]`)?.focus();
}

// ---------------------------------------------------------------------------
// Rendering

function renderHeader(root: HTMLElement, state: SidebarState): void {
  const header = h("div", { class: "header" });
  header.append(h("div", { class: "title", text: "Tandem Comments" }));
  if (state.file) header.append(h("div", { class: "filename", text: state.file.name }));
  header.append(
    h("div", {
      class: "counts",
      text: `${state.totalOpen} open · ${state.totalResolved} resolved`,
    })
  );
  const actions = h("div", { class: "header-actions" });
  if (state.file) {
    actions.append(button("+ Note comment", "secondary", () => post({ type: "startNoteDraft" })));
  }
  if (state.totalResolved > 0 || state.showResolved) {
    actions.append(
      button(state.showResolved ? "Hide resolved" : "Show resolved", "secondary", () =>
        post({ type: "toggleResolved" })
      )
    );
  }
  if (state.file) {
    actions.append(button("Export", "secondary", () => post({ type: "exportComments" })));
  }
  header.append(actions);
  root.append(header);
}

function renderDraft(root: HTMLElement, state: SidebarState): void {
  const draft = state.draft;
  if (!draft) return;
  const shortcut = state.settings.submitShortcut;
  const card = h("div", { class: "card draft" });
  const title =
    draft.kind === "suggestion"
      ? "New suggestion"
      : draft.kind === "note"
        ? "Comment on note"
        : "New comment";
  card.append(h("div", { class: "draft-title", text: title }));
  if (draft.quote !== null) {
    card.append(h("div", { class: "quote", text: draft.quote }));
  } else if (draft.kind === "note") {
    card.append(h("div", { class: "quote muted", text: "Whole note" }));
  }

  let replacementEl: HTMLTextAreaElement | null = null;
  if (draft.kind === "suggestion") {
    card.append(h("label", { class: "label", text: "Replacement" }));
    replacementEl = textArea("draft:replacement", "Replacement text…", "", 3);
    card.append(replacementEl);
    card.append(h("label", { class: "label", text: "Comment (optional)" }));
  }
  const textEl = textArea(
    "draft:text",
    draft.kind === "suggestion" ? "Explain the suggestion…" : "Write a comment…",
    "",
    3
  );
  card.append(textEl);

  const submit = (): void => {
    if (draft.kind === "suggestion") {
      const replacement = replacementEl?.value ?? "";
      if (replacement.length === 0) {
        replacementEl?.focus();
        return;
      }
      const text = textEl.value;
      post({ type: "submitDraft", replacement, text });
    } else {
      const text = textEl.value;
      if (!text.trim()) {
        textEl.focus();
        return;
      }
      post({ type: "submitDraft", text });
    }
  };
  const cancel = (): void => {
    clearInputs("draft:text", "draft:replacement");
    post({ type: "cancelDraft" });
  };

  const actions = h("div", { class: "actions" });
  actions.append(button("Save", "primary", submit));
  actions.append(button("Cancel", "", cancel));
  card.append(actions);

  for (const field of [replacementEl, textEl]) {
    if (!field) continue;
    field.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        cancel();
      } else if (isSubmitKey(event, shortcut)) {
        event.preventDefault();
        submit();
      }
    });
  }
  root.append(card);
}

function renderEntry(
  card: HTMLElement,
  comment: SidebarCommentView,
  entry: SidebarCommentView["entries"][number],
  state: SidebarState
): void {
  const key = `edit:${comment.id}:${entry.index}`;
  const isEditing = editing?.id === comment.id && editing.index === entry.index;
  if (isEditing) {
    const form = h("div", { class: "entry editing" });
    const field = textArea(key, "Edit comment…", entry.text, 3);
    form.append(field);
    const save = (): void => {
      const text = field.value.trim();
      if (!text) {
        field.focus();
        return;
      }
      editing = null;
      clearInputs(key);
      post({
        type: "editEntry",
        id: comment.id,
        index: entry.index,
        expected: { author: entry.author, ts: entry.ts, text: entry.text },
        text,
      });
      render();
    };
    const cancel = (): void => {
      editing = null;
      clearInputs(key);
      render();
    };
    const actions = h("div", { class: "actions" });
    actions.append(button("Save", "primary", save));
    actions.append(button("Cancel", "", cancel));
    form.append(actions);
    field.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        cancel();
      } else if (isSubmitKey(event, state.settings.submitShortcut)) {
        event.preventDefault();
        save();
      }
    });
    card.append(form);
    return;
  }

  const item = h("div", { class: "entry" });
  const meta = h("div", { class: "meta" });
  meta.append(h("span", { class: "author", text: entry.author }));
  if (entry.tsDisplay !== null) {
    meta.append(h("span", { class: "ts", text: entry.tsDisplay, attrs: { title: entry.tsTitle } }));
  }
  const controls = h("span", { class: "entry-controls" });
  controls.append(
    button("Edit", "link", () => {
      editing = { id: comment.id, index: entry.index };
      inputValues.set(key, entry.text);
      render();
    })
  );
  controls.append(
    button("Delete", "link danger", () => post({ type: "deleteEntry", id: comment.id, index: entry.index }))
  );
  meta.append(controls);
  item.append(meta);
  item.append(h("div", { class: "entry-text", text: entry.text }));
  card.append(item);
}

function renderComment(comment: SidebarCommentView, state: SidebarState): HTMLElement {
  const card = h("div", {
    class: "card comment",
    attrs: { "data-comment-id": comment.id },
  });
  if (comment.quote !== null) {
    const quote = h("button", {
      class: "quote quote-link",
      text: comment.quote,
      attrs: { type: "button", title: "Jump to the passage" },
    });
    quote.addEventListener("click", () => post({ type: "reveal", id: comment.id }));
    card.append(quote);
  } else {
    card.append(h("div", { class: "quote muted", text: "Whole note" }));
  }

  const badges = h("div", { class: "badges" });
  if (comment.status === "resolved") badges.append(h("span", { class: "badge", text: "resolved" }));
  if (comment.resolution === "orphaned") {
    badges.append(h("span", { class: "badge warning", text: "orphaned" }));
  }
  if (comment.resolution === "ambiguous") {
    badges.append(h("span", { class: "badge warning", text: "ambiguous" }));
  }
  if (badges.childNodes.length) card.append(badges);

  if (comment.suggestion) {
    const box = h("div", { class: "suggestion" });
    const head = h("div", { class: "suggestion-head" });
    head.append(h("span", { class: "suggestion-title", text: "Suggested edit" }));
    if (comment.suggestion.result) {
      head.append(
        h("span", {
          class: `badge ${comment.suggestion.result}`,
          text: comment.suggestion.result === "accepted" ? "accepted" : "declined",
        })
      );
    }
    box.append(head);

    const meta = h("div", { class: "meta" });
    meta.append(h("span", { class: "author", text: comment.suggestion.author }));
    if (comment.suggestion.tsDisplay !== null) {
      meta.append(
        h("span", {
          class: "ts",
          text: comment.suggestion.tsDisplay,
          attrs: { title: comment.suggestion.tsTitle },
        })
      );
    }
    box.append(meta);

    box.append(h("div", { class: "suggestion-original", text: comment.quote ?? "(whole note)" }));
    box.append(h("div", { class: "suggestion-arrow", text: "↓" }));
    box.append(
      h("div", {
        class: "suggestion-replacement",
        text: comment.suggestion.replacement || "Invalid replacement data",
      })
    );

    if (comment.status === "open" && !comment.suggestion.result) {
      const actions = h("div", { class: "actions" });
      actions.append(
        button("Accept", "primary", () => post({ type: "acceptSuggestion", id: comment.id }), {
          disabled: !comment.canAccept,
          title: comment.canAccept ? undefined : "Re-anchor the quoted passage to accept.",
        })
      );
      actions.append(
        button("Decline", "", () => post({ type: "declineSuggestion", id: comment.id }))
      );
      box.append(actions);
    }
    card.append(box);
  }

  for (const entry of comment.entries) renderEntry(card, comment, entry, state);

  const actions = h("div", { class: "actions" });
  if (comment.status === "open" && !comment.suggestion) {
    actions.append(button("Resolve", "", () => post({ type: "resolve", id: comment.id })));
  }
  if (comment.status === "resolved" && !comment.suggestion) {
    actions.append(button("Reopen", "", () => post({ type: "reopen", id: comment.id })));
  }
  if (
    comment.resolution === "orphaned" ||
    (comment.suggestion && comment.resolution === "ambiguous")
  ) {
    actions.append(
      button("Re-anchor to selection", "", () => post({ type: "reanchor", id: comment.id }))
    );
  }
  if (actions.childNodes.length) card.append(actions);

  if (comment.status === "open") {
    const replyKey = `reply:${comment.id}`;
    const placeholder =
      state.settings.submitShortcut === "enter"
        ? "Reply… (Enter = send, Shift+Enter = new line)"
        : "Reply… (Cmd/Ctrl+Enter = send)";
    const reply = textArea(replyKey, placeholder, "", 2);
    const send = (): void => {
      const text = reply.value.trim();
      if (!text) return;
      clearInputs(replyKey);
      post({ type: "reply", id: comment.id, text });
      reply.value = "";
    };
    reply.addEventListener("keydown", (event) => {
      if (isSubmitKey(event, state.settings.submitShortcut)) {
        event.preventDefault();
        send();
      }
    });
    const row = h("div", { class: "reply" });
    row.append(reply);
    row.append(button("Send", "primary", send));
    card.append(row);
  }

  return card;
}

function renderList(root: HTMLElement, state: SidebarState): void {
  if (state.comments.length === 0) {
    if (state.draft) return;
    root.append(
      h("div", {
        class: "empty",
        text: state.showResolved
          ? "No comments in this file yet. Select text and run “Tandem Comments: Add Comment”."
          : "No open comments. Select text and run “Tandem Comments: Add Comment”.",
      })
    );
    return;
  }
  const list = h("div", { class: "list" });
  for (const comment of state.comments) list.append(renderComment(comment, state));
  root.append(list);
}

function percentForSelector(value: string): string {
  if (typeof CSS !== "undefined" && CSS.escape) return CSS.escape(value);
  return value.replace(/"/g, '\\"');
}

function draftKeyOf(current: SidebarState | null): string | null {
  return current?.draft ? `${current.draft.kind}\u0000${current.draft.quote ?? ""}` : null;
}

function render(): void {
  const focus = captureFocus();
  const current = state;
  const root = h("div", { class: "root" });
  if (!current) {
    app!.replaceChildren(root);
    return;
  }
  renderHeader(root, current);
  if (current.error) {
    root.append(h("div", { class: "error", text: `Comment block is invalid: ${current.error}` }));
  }
  if (!current.file) {
    root.append(h("div", { class: "empty", text: "Open a Markdown file to see its comments." }));
    app!.replaceChildren(root);
    return;
  }
  if (current.draft) renderDraft(root, current);
  if (!current.error) renderList(root, current);
  app!.replaceChildren(root);
  const restored = restoreFocus(focus);
  if (!restored && current.draft) {
    focusInput(current.draft.kind === "suggestion" ? "draft:replacement" : "draft:text");
  } else if (!restored && editing) {
    focusInput(`edit:${editing.id}:${editing.index}`);
  }
  if (current.focusId) {
    const card = document.querySelector<HTMLElement>(
      `[data-comment-id="${percentForSelector(current.focusId)}"]`
    );
    if (card) {
      card.scrollIntoView({ block: "nearest" });
      card.classList.add("focused");
    }
  }
}

window.addEventListener("message", (event: MessageEvent) => {
  const message = event.data as { type?: unknown; state?: unknown } | null;
  if (!message || message.type !== "state") return;
  const previousDraftKey = currentDraftKey;
  state = (message.state ?? null) as SidebarState | null;
  currentDraftKey = draftKeyOf(state);
  // Keep draft inputs while the same draft stays open (e.g. after a failed
  // submit); clear them once the draft is submitted or cancelled.
  if (previousDraftKey !== null && currentDraftKey !== previousDraftKey) {
    clearInputs("draft:text", "draft:replacement");
  }
  render();
});

render();
post({ type: "ready" });
