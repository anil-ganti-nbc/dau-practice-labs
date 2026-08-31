/** Tiny key/value used so session and evidence code is testable without a browser. */
export interface KvStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function memoryKv(): KvStore {
  const map = new Map<string, string>();
  return {
    getItem(key) {
      return map.get(key) ?? null;
    },
    setItem(key, value) {
      map.set(key, value);
    },
  };
}

export function browserLocalKv(): KvStore | null {
  if (typeof localStorage === "undefined") return null;
  return localStorage;
}

export function browserSessionKv(): KvStore | null {
  if (typeof sessionStorage === "undefined") return null;
  return sessionStorage;
}

export function newId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
