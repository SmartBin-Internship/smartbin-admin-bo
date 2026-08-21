import { mockContents } from "./mockContents";
import type { CmsContent } from "../types/content.type";

const STORAGE_KEY = "smartbin-cms-content";

export function getContentItems(): CmsContent[] {
  if (typeof window === "undefined") return mockContents;

  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : mockContents;
  } catch {
    return mockContents;
  }
}

export function saveContentItems(contents: CmsContent[]): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(contents));
    return true;
  } catch {
    return false;
  }
}

export function upsertContent(content: CmsContent) {
  const contents = getContentItems();
  const exists = contents.some((item) => item.id === content.id);
  return saveContentItems(
    exists
      ? contents.map((item) => (item.id === content.id ? content : item))
      : [content, ...contents],
  );
}
