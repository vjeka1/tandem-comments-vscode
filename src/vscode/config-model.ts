import { parseCommentsSettings, type CommentsSettings } from "../core/settings-model";

/**
 * VS Code configuration keys under `tandemComments.*` that mirror the
 * upstream CommentsSettings plus extension-only settings.
 */
export const CONFIG_KEYS = [
  "highlightColor",
  "highlightOpacity",
  "colorAuthorNames",
  "showResolvedByDefault",
  "resolveBehavior",
  "sidebarSortOrder",
  "submitShortcut",
  "mentionNames",
  "timestampDisplay",
  "confirmDestructiveActions",
  "schemaHint",
  "copyIncludeQuote",
  "exportNameTemplate",
  "exportScope",
  "exportDestination",
  "exportFolder",
  "authorColorOverrides",
  "authorName",
  "autoFoldBlock",
] as const;

export type ConfigKey = (typeof CONFIG_KEYS)[number];

export interface ExtensionSettings {
  /** Settings model shared with upstream core (defaults + validation). */
  comments: CommentsSettings;
  /** Device-local display name override ("" = use OS username), like upstream localStorage. */
  authorNameOverride: string;
  /** Collapse the tandem-comments block automatically when a markdown editor opens. */
  autoFoldBlock: boolean;
}

export const DEFAULT_AUTO_FOLD_BLOCK = true;

/**
 * Pure mapping from a plain configuration snapshot to validated settings.
 * `parseCommentsSettings` ignores unknown keys and clamps/normalizes values;
 * it exposes the upstream `authorName` field as `legacyAuthorName`, which we
 * reuse for the device-local override.
 */
export function parseExtensionSettings(raw: Record<string, unknown>): ExtensionSettings {
  const parsed = parseCommentsSettings(raw);
  return {
    comments: parsed.settings,
    authorNameOverride: parsed.legacyAuthorName ?? "",
    autoFoldBlock:
      typeof raw.autoFoldBlock === "boolean" ? raw.autoFoldBlock : DEFAULT_AUTO_FOLD_BLOCK,
  };
}

export function readConfigObject(get: (key: ConfigKey) => unknown): Record<string, unknown> {
  const raw: Record<string, unknown> = {};
  for (const key of CONFIG_KEYS) raw[key] = get(key);
  return raw;
}
