"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { cartSubtotal } from "@/lib/cart";
import * as store from "@/lib/store";
import type {
  CartLine,
  CustomerDetails,
  Order,
  OrderStatus,
  StoredUser,
  User,
} from "@/lib/types";
import { read, STORAGE_KEYS, write } from "@/lib/storage";

export type ModalView =
  | { kind: "none" }
  | { kind: "auth"; mode: "login" | "signup" }
  | { kind: "account" }
  | { kind: "checkout" }
  | { kind: "confirmation"; order: Order }
  | { kind: "orders" }
  | { kind: "admin" };

interface StoreValue {
  /** False until localStorage has been read, so the UI can stay hydration-safe. */
  hydrated: boolean;
  cart: CartLine[];
  user: User | null;
  orders: Order[];
  subtotal: number;
  cartOpen: boolean;
  modal: ModalView;
  toast: string | null;
  addToCart: (id: string) => void;
  changeQty: (id: string, delta: number) => void;
  openCart: () => void;
  closeLayers: () => void;
  openModal: (view: ModalView) => void;
  showToast: (message: string) => void;
  signup: (email: string, name: string, password: string) => boolean;
  login: (email: string, password: string) => boolean;
  logout: () => void;
  placeOrder: (details: CustomerDetails) => Order | null;
  updateOrderStatus: (orderId: string, status: OrderStatus) => void;
}

const StoreContext = createContext<StoreValue | null>(null);

export function useStore(): StoreValue {
  const value = useContext(StoreContext);
  if (!value) throw new Error("useStore must be used inside <StoreProvider>");
  return value;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const persisted = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getServerSnapshot,
  );
  const { hydrated, cart, user, orders } = persisted;

  // Ephemeral UI state: no persistence, so no hydration concerns.
  const [cartOpen, setCartOpen] = useState(false);
  const [modal, setModal] = useState<ModalView>({ kind: "none" });
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    store.hydrate();
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    [],
  );

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2500);
  }, []);

  const closeLayers = useCallback(() => {
    setCartOpen(false);
    setModal({ kind: "none" });
  }, []);

  const openCart = useCallback(() => setCartOpen(true), []);
  const openModal = useCallback((view: ModalView) => setModal(view), []);

  const addToCart = useCallback(
    (id: string) => {
      const current = store.getSnapshot().cart;
      const existing = current.find((line) => line.id === id);
      store.setCart(
        existing
          ? current.map((line) =>
              line.id === id ? { ...line, qty: line.qty + 1 } : line,
            )
          : [...current, { id, qty: 1 }],
      );
      showToast("Agregado a tu bolsa ✳");
    },
    [showToast],
  );

  const changeQty = useCallback((id: string, delta: number) => {
    store.setCart(
      store
        .getSnapshot()
        .cart.map((line) =>
          line.id === id ? { ...line, qty: line.qty + delta } : line,
        )
        .filter((line) => line.qty > 0),
    );
  }, []);

  const signup = useCallback(
    (email: string, name: string, password: string) => {
      const key = email.trim().toLowerCase();
      const users = read<Record<string, StoredUser>>(STORAGE_KEYS.users, {});
      if (users[key]) {
        showToast("Ese correo ya está registrado.");
        return false;
      }
      users[key] = { name, password };
      write(STORAGE_KEYS.users, users);
      store.setUser({ email: key, name });
      closeLayers();
      showToast("¡Bienvenida/o a Emmori!");
      return true;
    },
    [closeLayers, showToast],
  );

  const login = useCallback(
    (email: string, password: string) => {
      const key = email.trim().toLowerCase();
      const users = read<Record<string, StoredUser>>(STORAGE_KEYS.users, {});
      const record = users[key];
      if (!record || record.password !== password) {
        showToast("Correo o contraseña incorrectos.");
        return false;
      }
      store.setUser({ email: key, name: record.name });
      closeLayers();
      showToast("¡Bienvenida/o a Emmori!");
      return true;
    },
    [closeLayers, showToast],
  );

  const logout = useCallback(() => {
    store.setUser(null);
    closeLayers();
    showToast("Sesión cerrada.");
  }, [closeLayers, showToast]);

  const placeOrder = useCallback(
    (details: CustomerDetails): Order | null => {
      const snapshot = store.getSnapshot();
      if (!snapshot.user || snapshot.cart.length === 0) return null;
      const order: Order = {
        id: "EM-" + Date.now().toString().slice(-7),
        date: new Date().toLocaleString("es-MX"),
        user: snapshot.user.email,
        customer: details,
        items: snapshot.cart.map((line) => ({ ...line })),
        subtotal: cartSubtotal(snapshot.cart),
        status: "Pedido recibido",
        payment: details.payment,
      };
      store.setOrders([order, ...snapshot.orders]);
      store.setCart([]);
      setModal({ kind: "confirmation", order });
      return order;
    },
    [],
  );

  const updateOrderStatus = useCallback(
    (orderId: string, status: OrderStatus) => {
      store.setOrders(
        store
          .getSnapshot()
          .orders.map((order) =>
            order.id === orderId ? { ...order, status } : order,
          ),
      );
      showToast("Estado actualizado.");
    },
    [showToast],
  );

  const subtotal = useMemo(() => cartSubtotal(cart), [cart]);

  const value = useMemo<StoreValue>(
    () => ({
      hydrated,
      cart,
      user,
      orders,
      subtotal,
      cartOpen,
      modal,
      toast,
      addToCart,
      changeQty,
      openCart,
      closeLayers,
      openModal,
      showToast,
      signup,
      login,
      logout,
      placeOrder,
      updateOrderStatus,
    }),
    [
      hydrated,
      cart,
      user,
      orders,
      subtotal,
      cartOpen,
      modal,
      toast,
      addToCart,
      changeQty,
      openCart,
      closeLayers,
      openModal,
      showToast,
      signup,
      login,
      logout,
      placeOrder,
      updateOrderStatus,
    ],
  );

  return (
    <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
  );
}
