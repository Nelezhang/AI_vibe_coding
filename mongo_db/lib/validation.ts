export const MAX_LIST_TITLE_LENGTH = 100;
export const MAX_TASK_LENGTH = 500;
export const MAX_SEARCH_LENGTH = 200;
export const FONT_OPTIONS = ["system", "serif", "mono"] as const;
export const COLOR_OPTIONS = ["sage", "ocean", "plum"] as const;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function validateTitle(value: unknown): string | null {
  if (typeof value !== "string") return "A list title is required.";
  const title = value.trim();
  if (!title) return "A list title is required.";
  if (title.length > MAX_LIST_TITLE_LENGTH) {
    return `List titles must be ${MAX_LIST_TITLE_LENGTH} characters or fewer.`;
  }
  return null;
}

export function validateTaskText(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return "Task text is required.";
  if (value.trim().length > MAX_TASK_LENGTH) {
    return `Tasks must be ${MAX_TASK_LENGTH} characters or fewer.`;
  }
  return null;
}

export function validateSearchPhrase(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return "Enter a search phrase.";
  if (value.trim().length > MAX_SEARCH_LENGTH) {
    return `Search phrases must be ${MAX_SEARCH_LENGTH} characters or fewer.`;
  }
  return null;
}

export function isFont(value: unknown): value is (typeof FONT_OPTIONS)[number] {
  return typeof value === "string" && FONT_OPTIONS.includes(value as (typeof FONT_OPTIONS)[number]);
}

export function isColor(value: unknown): value is (typeof COLOR_OPTIONS)[number] {
  return typeof value === "string" && COLOR_OPTIONS.includes(value as (typeof COLOR_OPTIONS)[number]);
}

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

