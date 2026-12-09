// Reads saved JSON, or null when there is none or it is damaged.
export function readSaved(storage: Storage, key: string): unknown {
  const text = storage.getItem(key);

  if (text === null) return null;

  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export function save(storage: Storage, key: string, value: unknown): void {
  storage.setItem(key, JSON.stringify(value));
}
