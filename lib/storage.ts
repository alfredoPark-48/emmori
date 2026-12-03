/**
 * localStorage helpers. Demo persistence only — data lives in the browser
 * that created it and is not shared, authoritative, or secure.
 */

export const STORAGE_KEYS = {
  cart: "emmori_cart",
  user: "emmori_user",
  users: "emmori_users",
  orders: "emmori_orders",
} as const;

export function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    return (JSON.parse(raw) as T) ?? fallback;
  } catch {
    return fallback;
  }
}

export function write<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* quota or private-mode failures are non-fatal for the demo */
  }
}

export function remove(key: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(key);
}
