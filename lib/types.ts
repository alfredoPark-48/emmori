import type { DrinkOptions } from "./options";

export type Category = "Matcha" | "Especiales";

export type Filter = "Todos" | Category;

export interface Product {
  id: string;
  name: string;
  category: Category;
  desc: string;
  price: number;
  tag: string;
  /** Path under /public. 3:4 portrait product shot. */
  image: string;
}

export interface CartLine {
  id: string;
  qty: number;
  options: DrinkOptions;
}

/** guest is an ordinary customer; admin may also open the admin panel. */
export type Role = "guest" | "admin";

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
}

/** Stored credential record. Demo only — plaintext, browser-local. */

export const ORDER_STATUSES = [
  "Pedido recibido",
  "Pago confirmado",
  "En preparación",
  "En camino",
  "Entregado",
  "Cancelado",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface CustomerDetails {
  recipient: string;
  phone: string;
  address: string;
  reference: string;
  payment: string;
  notes: string;
}

export interface Order {
  id: string;
  date: string;
  user: string;
  customer: CustomerDetails;
  items: CartLine[];
  subtotal: number;
  status: OrderStatus;
  payment: string;
}
