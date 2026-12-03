/**
 * localStorage helpers. Demo persistence only — data lives in the browser
 * that created it and is not shared, authoritative, or secure.
 */

export const STORAGE_KEYS = {
  /** Zustand persist bundle: cart + session + orders. */
  store: "emmori_store",
  /** Credential lookup. Not reactive, so it stays outside the store. */
  users: "emmori_users",
  /** Legacy single-purpose keys, read once by migrateLegacyStorage(). */
  legacyCart: "emmori_cart",
  legacyUser: "emmori_user",
  legacyOrders: "emmori_orders",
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
