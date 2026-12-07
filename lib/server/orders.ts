import type { PoolClient } from "pg";
import { query, withTransaction } from "./db";
import { MILKS, type DrinkOptions, type MilkId, optionsSurcharge } from "@/lib/options";
import { productById } from "@/lib/products";
import {
  ORDER_STATUSES,
  type CartLine,
  type CustomerDetails,
  type Order,
  type OrderStatus,
} from "@/lib/types";

/** Money lives in the database as cents so arithmetic stays exact. */
const toCents = (amount: number) => Math.round(amount * 100);
const fromCents = (cents: number) => cents / 100;

export class InvalidOrder extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidOrder";
  }
}

const MAX_QTY = 99;
const MILK_IDS = new Set<string>(MILKS.map((milk) => milk.id));

/**
 * Validates what the browser sent and prices it from the server's own
 * catalogue. Nothing about money is taken from the request: a tampered
 * payload can change what is ordered, never what it costs.
 */
function priceCart(input: unknown): Array<CartLine & { unitPrice: number }> {
  if (!Array.isArray(input) || input.length === 0) {
    throw new InvalidOrder("Tu bolsa está vacía.");
  }
  if (input.length > 50) throw new InvalidOrder("Demasiados productos.");

  return input.map((raw) => {
    const line = (raw ?? {}) as Record<string, unknown>;
    const product = typeof line.id === "string" ? productById(line.id) : undefined;
    if (!product) throw new InvalidOrder("Un producto ya no está disponible.");

    const qty = Number(line.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) {
      throw new InvalidOrder("Cantidad inválida.");
    }

    const opts = (line.options ?? {}) as Record<string, unknown>;
    if (typeof opts.milk !== "string" || !MILK_IDS.has(opts.milk)) {
      throw new InvalidOrder("Tipo de leche inválido.");
    }
    const options: DrinkOptions = {
      milk: opts.milk as MilkId,
      coldFoam: Boolean(opts.coldFoam),
      ice: Boolean(opts.ice),
    };

    return {
      id: product.id,
      qty,
      options,
      unitPrice: toCents(product.price + optionsSurcharge(options)),
    };
  });
}

function readCustomer(input: unknown): CustomerDetails {
  const data = (input ?? {}) as Record<string, unknown>;
  const text = (value: unknown) =>
    typeof value === "string" ? value.trim().slice(0, 500) : "";

  const customer: CustomerDetails = {
    recipient: text(data.recipient),
    phone: text(data.phone),
    address: text(data.address),
    reference: text(data.reference),
    payment: text(data.payment) || "Efectivo",
    notes: text(data.notes),
  };
  if (!customer.recipient || !customer.phone || !customer.address) {
    throw new InvalidOrder("Faltan datos de entrega.");
  }
  return customer;
}

const newOrderId = () =>
  `EM-${Math.floor(1_000_000 + Math.random() * 9_000_000)}`;

interface OrderRow {
  id: string;
  created_at: Date;
  email: string;
  recipient: string;
  phone: string;
  address: string;
  reference: string;
  payment: string;
  notes: string;
  subtotal: number;
  status: OrderStatus;
}

interface ItemRow {
  order_id: string;
  product_id: string;
  qty: number;
  milk: MilkId;
  cold_foam: boolean;
  ice: boolean;
  unit_price: number;
}

function toOrder(row: OrderRow, items: ItemRow[]): Order {
  return {
    id: row.id,
    date: row.created_at.toISOString(),
    user: row.email,
    customer: {
      recipient: row.recipient,
      phone: row.phone,
      address: row.address,
      reference: row.reference,
      payment: row.payment,
      notes: row.notes,
    },
    items: items
      .filter((item) => item.order_id === row.id)
      .map((item) => ({
        id: item.product_id,
        qty: item.qty,
        options: { milk: item.milk, coldFoam: item.cold_foam, ice: item.ice },
      })),
    subtotal: fromCents(row.subtotal),
    status: row.status,
    payment: row.payment,
  };
}

const ORDER_SELECT = `
  SELECT o.id, o.created_at, o.recipient, o.phone, o.address, o.reference,
         o.payment, o.notes, o.subtotal, o.status, u.email
  FROM orders o JOIN users u ON u.id = o.user_id`;

async function hydrate(rows: OrderRow[]): Promise<Order[]> {
  if (rows.length === 0) return [];
  const items = await query<ItemRow>(
    `SELECT order_id, product_id, qty, milk, cold_foam, ice, unit_price
     FROM order_items WHERE order_id = ANY($1::text[]) ORDER BY id`,
    [rows.map((row) => row.id)],
  );
  return rows.map((row) => toOrder(row, items));
}

export async function createOrder(
  userId: string,
  rawItems: unknown,
  rawCustomer: unknown,
): Promise<Order> {
  const lines = priceCart(rawItems);
  const customer = readCustomer(rawCustomer);
  const subtotal = lines.reduce(
    (total, line) => total + line.unitPrice * line.qty,
    0,
  );

  return withTransaction(async (client: PoolClient) => {
    const { rows } = await client.query<OrderRow>(
      `INSERT INTO orders
         (id, user_id, subtotal, payment, recipient, phone, address, reference, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       RETURNING id, created_at, recipient, phone, address, reference,
                 payment, notes, subtotal, status,
                 (SELECT email FROM users WHERE id = $2) AS email`,
      [
        newOrderId(),
        userId,
        subtotal,
        customer.payment,
        customer.recipient,
        customer.phone,
        customer.address,
        customer.reference,
        customer.notes,
      ],
    );
    const order = rows[0];

    for (const line of lines) {
      await client.query(
        `INSERT INTO order_items
           (order_id, product_id, qty, milk, cold_foam, ice, unit_price)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [
          order.id,
          line.id,
          line.qty,
          line.options.milk,
          line.options.coldFoam,
          line.options.ice,
          line.unitPrice,
        ],
      );
    }

    return toOrder(
      order,
      lines.map((line) => ({
        order_id: order.id,
        product_id: line.id,
        qty: line.qty,
        milk: line.options.milk,
        cold_foam: line.options.coldFoam,
        ice: line.options.ice,
        unit_price: line.unitPrice,
      })),
    );
  });
}

export async function listOrdersForUser(userId: string): Promise<Order[]> {
  return hydrate(
    await query<OrderRow>(
      `${ORDER_SELECT} WHERE o.user_id = $1 ORDER BY o.created_at DESC`,
      [userId],
    ),
  );
}

export async function listAllOrders(): Promise<Order[]> {
  return hydrate(
    await query<OrderRow>(`${ORDER_SELECT} ORDER BY o.created_at DESC`),
  );
}

export function isOrderStatus(value: unknown): value is OrderStatus {
  return (
    typeof value === "string" &&
    (ORDER_STATUSES as readonly string[]).includes(value)
  );
}

export async function setOrderStatus(
  orderId: string,
  status: OrderStatus,
): Promise<Order | null> {
  const updated = await query<{ id: string }>(
    "UPDATE orders SET status = $2 WHERE id = $1 RETURNING id",
    [orderId, status],
  );
  if (updated.length === 0) return null;
  const rows = await query<OrderRow>(`${ORDER_SELECT} WHERE o.id = $1`, [
    orderId,
  ]);
  return (await hydrate(rows))[0] ?? null;
}
