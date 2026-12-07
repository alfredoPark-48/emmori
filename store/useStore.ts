"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { cartSubtotal } from "@/lib/cart";
import { DEFAULT_OPTIONS, lineKey, type DrinkOptions } from "@/lib/options";
import { read, remove, STORAGE_KEYS, write } from "@/lib/storage";
import type {
  CartLine,
  CustomerDetails,
  Order,
  OrderStatus,
  User,
} from "@/lib/types";

export type ModalView =
  | { kind: "none" }
  | { kind: "auth"; mode: "login" | "signup" }
  | { kind: "customize"; productId: string }
  | { kind: "account" }
  | { kind: "checkout" }
  | { kind: "confirmation"; order: Order }
  | { kind: "orders" }
  | { kind: "admin" };

interface StoreState {
  // --- persisted ---
  cart: CartLine[];
  user: User | null;
  orders: Order[];

  // --- ephemeral (excluded from persistence via partialize) ---
  /** False until persisted state has been rehydrated on the client. */
  hydrated: boolean;
  cartOpen: boolean;
  modal: ModalView;
  toast: string | null;

  // --- actions ---
  addToCart: (id: string, options: DrinkOptions) => void;
  /** key comes from lineKey(): the same drink with different options is a separate line. */
  changeQty: (key: string, delta: number) => void;
  openCart: () => void;
  closeLayers: () => void;
  openModal: (view: ModalView) => void;
  showToast: (message: string) => void;
  signup: (email: string, name: string, password: string) => Promise<boolean>;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  /** Restores the signed-in user, and their role, from the session cookie. */
  refreshUser: () => Promise<void>;
  placeOrder: (details: CustomerDetails) => Order | null;
  updateOrderStatus: (orderId: string, status: OrderStatus) => void;
}

type Setter = (partial: Partial<StoreState>) => void;
type Getter = () => StoreState;

/** Posts credentials, stores the returned user, and reports success. */
async function authenticate(
  set: Setter,
  get: Getter,
  url: string,
  payload: Record<string, string>,
): Promise<boolean> {
  let body: { user?: User; error?: string } = {};
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    body = (await response.json()) as typeof body;
    if (!response.ok || !body.user) {
      get().showToast(body.error ?? "No pudimos completar la operación.");
      return false;
    }
  } catch {
    get().showToast("Sin conexión. Inténtalo de nuevo.");
    return false;
  }
  set({ user: body.user });
  get().closeLayers();
  get().showToast("¡Bienvenida/o a Emmori!");
  return true;
}

/** Toast dismissal timer. Module-level so it survives re-renders. */
let toastTimer: ReturnType<typeof setTimeout> | null = null;

export const useStore = create<StoreState>()(
  persist(
    (set, get) => ({
      cart: [],
      user: null,
      orders: [],

      hydrated: false,
      cartOpen: false,
      modal: { kind: "none" },
      toast: null,

      showToast: (message) => {
        set({ toast: message });
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(() => set({ toast: null }), 2500);
      },

      openCart: () => set({ cartOpen: true }),

      closeLayers: () => set({ cartOpen: false, modal: { kind: "none" } }),

      openModal: (view) => set({ modal: view }),

      addToCart: (id, options) => {
        const { cart } = get();
        const key = lineKey(id, options);
        const existing = cart.find((line) => lineKey(line.id, line.options) === key);
        set({
          cart: existing
            ? cart.map((line) =>
                lineKey(line.id, line.options) === key
                  ? { ...line, qty: line.qty + 1 }
                  : line,
              )
            : [...cart, { id, qty: 1, options }],
        });
        get().closeLayers();
        get().showToast("Agregado a tu bolsa ✳");
      },

      changeQty: (key, delta) =>
        set({
          cart: get()
            .cart.map((line) =>
              lineKey(line.id, line.options)=== key
                ? { ...line, qty: line.qty + delta }
                : line,
            )
            .filter((line) => line.qty > 0),
        }),

      signup: (email, name, password) =>
        authenticate(set, get, "/api/auth/signup", { email, name, password }),

      login: (email, password) =>
        authenticate(set, get, "/api/auth/login", { email, password }),

      logout: async () => {
        try {
          await fetch("/api/auth/logout", { method: "POST" });
        } catch {
          // the cookie may outlive a failed request, but the UI signs out
        }
        set({ user: null });
        get().closeLayers();
        get().showToast("Sesión cerrada.");
      },

      refreshUser: async () => {
        try {
          const response = await fetch("/api/auth/me");
          if (!response.ok) return;
          const body = (await response.json()) as { user: User | null };
          set({ user: body.user });
        } catch {
          // offline, or the accounts service is down; stay signed out
        }
      },
      placeOrder: (details) => {
        const { user, cart, orders } = get();
        if (!user || cart.length === 0) return null;
        const order: Order = {
          id: "EM-" + Date.now().toString().slice(-7),
          date: new Date().toLocaleString("es-MX"),
          user: user.email,
          customer: details,
          items: cart.map((line) => ({ ...line })),
          subtotal: cartSubtotal(cart),
          status: "Pedido recibido",
          payment: details.payment,
        };
        set({
          orders: [order, ...orders],
          cart: [],
          modal: { kind: "confirmation", order },
        });
        return order;
      },

      updateOrderStatus: (orderId, status) => {
        set({
          orders: get().orders.map((order) =>
            order.id === orderId ? { ...order, status } : order,
          ),
        });
        get().showToast("Estado actualizado.");
      },
    }),
    {
      name: STORAGE_KEYS.store,
      storage: createJSONStorage(() => localStorage),
      version: 2,
      /**
       * v1 cart lines and order items predate drink options. Give them the
       * defaults so carts and order history saved before customisation
       * existed still load and price correctly.
       */
      migrate: (persisted, version) => {
        const state = persisted as {
          cart?: CartLine[];
          user?: User | null;
          orders?: Order[];
        };
        if (version >= 2) return state;
        const withDefaults = (line: CartLine): CartLine => ({
          ...line,
          options: line.options ?? DEFAULT_OPTIONS,
        });
        return {
          ...state,
          cart: (state.cart ?? []).map(withDefaults),
          orders: (state.orders ?? []).map((order) => ({
            ...order,
            items: (order.items ?? []).map(withDefaults),
          })),
        };
      },
      // Only the data slice is persisted; UI state is per-visit. The user is
      // deliberately not persisted: identity and role come from the signed
      // session cookie, so an edited browser store cannot grant a role.
      partialize: (state) => ({
        cart: state.cart,
        orders: state.orders,
      }),
      // The server renders with defaults, so hydrating during module init
      // would cause a mismatch. StoreHydration triggers it after mount.
      skipHydration: true,
      onRehydrateStorage: () => () => {
        useStore.setState({ hydrated: true });
      },
    },
  ),
);

/**
 * One-time move from the pre-Zustand layout (separate emmori_cart /
 * emmori_user / emmori_orders keys) to the single persist bundle, so carts and
 * order history created by the previous version survive the upgrade.
 * Must run before rehydrate().
 */
export function migrateLegacyStorage(): void {
  if (typeof window === "undefined") return;

  // Accounts used to live in the browser with the password in clear text.
  // They are in PostgreSQL now, so remove the old copy wherever it lingers.
  // Deliberately before the early return: every visitor should lose it, not
  // only those who never had the bundled store.
  window.localStorage.removeItem("emmori_users");

  if (window.localStorage.getItem(STORAGE_KEYS.store) !== null) return;

  const cart = read<CartLine[] | null>(STORAGE_KEYS.legacyCart, null);
  const user = read<User | null>(STORAGE_KEYS.legacyUser, null);
  const orders = read<Order[] | null>(STORAGE_KEYS.legacyOrders, null);
  if (cart === null && user === null && orders === null) return;

  write(STORAGE_KEYS.store, {
    // No user: identity now comes from the session cookie, not the browser.
    state: { cart: cart ?? [], orders: orders ?? [] },
    version: 1,
  });
  remove(STORAGE_KEYS.legacyCart);
  remove(STORAGE_KEYS.legacyUser);
  remove(STORAGE_KEYS.legacyOrders);
}
