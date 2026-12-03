/**
 * Module-level store for the browser-persisted slice of state
 * (cart, session, orders), exposed to React via useSyncExternalStore.
 *
 * Why not useState + useEffect: the server renders with empty data, so
 * reading localStorage during render would cause a hydration mismatch, and
 * loading it with setState inside an effect triggers cascading renders.
 * An external store with a distinct server snapshot avoids both.
 */
import { read, remove, STORAGE_KEYS, write } from "./storage";
import type { CartLine, Order, User } from "./types";

export interface PersistedState {
  /** False until localStorage has been read on the client. */
  hydrated: boolean;
  cart: CartLine[];
  user: User | null;
  orders: Order[];
}

const SERVER_STATE: PersistedState = {
  hydrated: false,
  cart: [],
  user: null,
  orders: [],
};

let state: PersistedState = SERVER_STATE;

const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Snapshot identity is stable between writes, as useSyncExternalStore requires. */
export const getSnapshot = (): PersistedState => state;

export const getServerSnapshot = (): PersistedState => SERVER_STATE;

/** Load persisted data once, after mount. Safe to call repeatedly. */
export function hydrate(): void {
  if (state.hydrated) return;
  state = {
    hydrated: true,
    cart: read<CartLine[]>(STORAGE_KEYS.cart, []),
    user: read<User | null>(STORAGE_KEYS.user, null),
    orders: read<Order[]>(STORAGE_KEYS.orders, []),
  };
  emit();
}

export function setCart(next: CartLine[]): void {
  state = { ...state, cart: next };
  write(STORAGE_KEYS.cart, next);
  emit();
}

export function setUser(next: User | null): void {
  state = { ...state, user: next };
  if (next) write(STORAGE_KEYS.user, next);
  else remove(STORAGE_KEYS.user);
  emit();
}

export function setOrders(next: Order[]): void {
  state = { ...state, orders: next };
  write(STORAGE_KEYS.orders, next);
  emit();
}

/** Test/debug helper: drop in-memory state without touching localStorage. */
export function __resetForTests(): void {
  state = SERVER_STATE;
  listeners.clear();
}
