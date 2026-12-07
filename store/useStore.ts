"use client";

import { create } from "zustand";
import { lineKey, type DrinkOptions } from "@/lib/options";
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
  /**
   * Mirrors of server state. Nothing here is persisted in the browser: the
   * cart belongs to an account or to a visitor cookie, and lives in
   * PostgreSQL, so it can never be inherited by whoever signs in next.
   */
  cart: CartLine[];
  user: User | null;
  orders: Order[];

  // --- local to this visit ---
  /** False until the first load from the server has finished. */
  hydrated: boolean;
  cartOpen: boolean;
  modal: ModalView;
  toast: string | null;

  // --- actions ---
  addToCart: (id: string, options: DrinkOptions) => Promise<void>;
  /** key comes from lineKey(): the same drink with different options is a separate line. */
  changeQty: (key: string, delta: number) => Promise<void>;
  /** Loads the cart for whoever this visitor or account is. */
  refreshCart: () => Promise<void>;
  openCart: () => void;
  closeLayers: () => void;
  openModal: (view: ModalView) => void;
  showToast: (message: string) => void;
  signup: (email: string, name: string, password: string) => Promise<boolean>;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  /** Restores the signed-in user, and their role, from the session cookie. */
  refreshUser: () => Promise<void>;
  /** Saves the account card. Resolves to an error to show, or null if saved. */
  updateProfile: (patch: ProfilePatch) => Promise<string | null>;
  /** Loads everything that belongs to the current session. Call once on mount. */
  load: () => Promise<void>;
  placeOrder: (details: CustomerDetails) => Promise<Order | null>;
  updateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  /** Loads orders for the session: own orders, or every order for an admin. */
  refreshOrders: () => Promise<void>;
}

export interface ProfilePatch {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  /** Required by the server when the address or the password changes. */
  currentPassword?: string;
  newPassword?: string;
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
  // Signing in merged any visitor bag into the account's, so reload both.
  void get().refreshCart();
  void get().refreshOrders();
  get().closeLayers();
  get().showToast("¡Bienvenida/o a Emmori!");
  return true;
}

/** Sends a cart change and adopts the cart the server reports back. */
async function writeCart(
  set: Setter,
  get: Getter,
  init: RequestInit,
): Promise<boolean> {
  try {
    const response = await fetch("/api/cart", {
      headers: { "Content-Type": "application/json" },
      ...init,
    });
    const body = (await response.json()) as {
      items?: CartLine[];
      error?: string;
    };
    if (!response.ok || !body.items) {
      get().showToast(body.error ?? "No pudimos actualizar tu bolsa.");
      return false;
    }
    // The server's cart is the cart, so its answer replaces what is on screen.
    set({ cart: body.items });
    return true;
  } catch {
    get().showToast("Sin conexión. Inténtalo de nuevo.");
    return false;
  }
}

/** Toast dismissal timer. Module-level so it survives re-renders. */
let toastTimer: ReturnType<typeof setTimeout> | null = null;

export const useStore = create<StoreState>()((set, get) => ({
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

  addToCart: async (id, options) => {
    get().closeLayers();
    const ok = await writeCart(set, get, {
      method: "POST",
      body: JSON.stringify({ line: { id, options } }),
    });
    if (ok) get().showToast("Agregado a tu bolsa ✳");
  },

  changeQty: async (key, delta) => {
    const line = get().cart.find(
      (candidate) => lineKey(candidate.id, candidate.options) === key,
    );
    if (!line) return;
    await writeCart(set, get, {
      method: "PATCH",
      body: JSON.stringify({
        line: { id: line.id, options: line.options },
        delta,
      }),
    });
  },

  refreshCart: async () => {
    try {
      const response = await fetch("/api/cart");
      if (!response.ok) return;
      const body = (await response.json()) as { items: CartLine[] };
      set({ cart: body.items });
    } catch {
      // offline: keep whatever is on screen
    }
  },

  openCart: () => set({ cartOpen: true, modal: { kind: "none" } }),

  closeLayers: () => set({ cartOpen: false, modal: { kind: "none" } }),

  openModal: (view) => set({ modal: view, cartOpen: false }),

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
    // The bag is emptied on screen, not in the database: it is waiting in the
    // account for next time, and must not be left for the next person here.
    set({ user: null, orders: [], cart: [] });
    get().closeLayers();
    get().showToast("Sesión cerrada.");
  },

  updateProfile: async (patch) => {
    let body: { user?: User; error?: string } = {};
    try {
      const response = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      body = (await response.json()) as typeof body;
      if (!response.ok || !body.user) {
        // Returned rather than shown as a toast: this belongs beside the
        // field that caused it, where the person is already looking.
        return body.error ?? "No pudimos guardar los cambios.";
      }
    } catch {
      return "Sin conexión. Inténtalo de nuevo.";
    }
    set({ user: body.user });
    get().showToast("Tus datos quedaron guardados.");
    return null;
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

  load: async () => {
    await Promise.all([get().refreshUser(), get().refreshCart()]);
    // Needs the user, so it runs after refreshUser has settled.
    await get().refreshOrders();
    set({ hydrated: true });
  },

  placeOrder: async (details) => {
    const { user, cart } = get();
    if (!user || cart.length === 0) return null;
    try {
      // Only the delivery details travel: the server already holds the bag
      // and prices it, so nothing about the contents is sent from here.
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customer: details }),
      });
      const body = (await response.json()) as {
        order?: Order;
        error?: string;
      };
      if (!response.ok || !body.order) {
        get().showToast(body.error ?? "No pudimos registrar tu pedido.");
        return null;
      }
      set({
        orders: [body.order, ...get().orders],
        // Ordering empties the bag server-side, in the same transaction.
        cart: [],
        modal: { kind: "confirmation", order: body.order },
      });
      return body.order;
    } catch {
      get().showToast("Sin conexión. Inténtalo de nuevo.");
      return null;
    }
  },

  refreshOrders: async () => {
    if (!get().user) {
      set({ orders: [] });
      return;
    }
    try {
      const response = await fetch("/api/orders");
      if (!response.ok) return;
      const body = (await response.json()) as { orders: Order[] };
      set({ orders: body.orders });
    } catch {
      // keep whatever is on screen
    }
  },

  updateOrderStatus: async (orderId, status) => {
    const previous = get().orders;
    // Optimistic, then reconciled with what the server actually stored.
    set({
      orders: previous.map((order) =>
        order.id === orderId ? { ...order, status } : order,
      ),
    });
    try {
      const response = await fetch(`/api/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const body = (await response.json()) as {
        order?: Order;
        error?: string;
      };
      if (!response.ok || !body.order) {
        set({ orders: previous });
        get().showToast(body.error ?? "No pudimos actualizar el estado.");
        return;
      }
      set({
        orders: get().orders.map((order) =>
          order.id === orderId ? body.order! : order,
        ),
      });
      get().showToast("Estado actualizado.");
    } catch {
      set({ orders: previous });
      get().showToast("Sin conexión. Inténtalo de nuevo.");
    }
  },
}));

/**
 * Clears data earlier versions kept in the browser. The cart, the account and
 * the order history all live on the server now, so anything still in
 * localStorage is stale, and a cart left there would be seen by whoever uses
 * this browser next.
 */
export function clearLegacyStorage(): void {
  if (typeof window === "undefined") return;
  for (const key of [
    "emmori_store",
    "emmori_users",
    "emmori_cart",
    "emmori_user",
    "emmori_orders",
  ]) {
    window.localStorage.removeItem(key);
  }
}
