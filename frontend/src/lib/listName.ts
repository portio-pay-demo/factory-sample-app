import { pageTitle } from './user';

export const LIST_NAME_STORAGE_KEY = 'listName';
export const MAX_LIST_NAME_LENGTH = 60;

export function defaultListName(): string {
  return pageTitle();
}

/** Trims and caps the name; an empty name means "use the default". */
export function normalizeListName(raw: string): string {
  const name = raw.trim().slice(0, MAX_LIST_NAME_LENGTH).trim();
  return name || defaultListName();
}

export function loadListName(): string {
  try {
    const saved = localStorage.getItem(LIST_NAME_STORAGE_KEY);
    if (saved && saved.trim()) return normalizeListName(saved);
  } catch {
    // storage unavailable: use the default name
  }
  return defaultListName();
}

/** Saves the name and returns the normalized name that is now in effect. */
export function saveListName(raw: string): string {
  const name = normalizeListName(raw);
  try {
    if (name === defaultListName()) localStorage.removeItem(LIST_NAME_STORAGE_KEY);
    else localStorage.setItem(LIST_NAME_STORAGE_KEY, name);
  } catch {
    // ignore: the name still applies for this session
  }
  return name;
}
