import type { PoolClient } from "pg";
import { query, withTransaction } from "./db";
import {
  DEFAULT_OPTIONS,
  type DrinkOptions,
  type MilkId,
  optionsSurcharge,
} from "@/lib/options";
import { takeCartForOrder } from "./cart";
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

/**
 * Prices the cart the server is holding. The browser sends no items and no
 * money: what is ordered comes from cart_items and what it costs comes from
 * the catalogue, so neither can be dictated by a request.
 *
 * Exported because the payment has to be charged from these same numbers.
 * Anything that works the price out a second time can disagree with the
 * order, and the amount taken from a card is the worst place to find a
 * disagreement.
 */
export function priceCart(
  lines: CartLine[],
): Array<CartLine & { unitPrice: number }> {
  if (lines.length === 0) throw new InvalidOrder("Tu bolsa está vacía.");

  return lines.map((line) => {
    const product = productById(line.id);
    // A drink withdrawn from the menu while it sat in someone's bag.
    if (!product) throw new InvalidOrder("Un producto ya no está disponible.");

    const options = line.options ?? DEFAULT_OPTIONS;
    return {
      id: product.id,
      qty: line.qty,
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
  rawCustomer: unknown,
): Promise<Order> {
  const customer = readCustomer(rawCustomer);

  return withTransaction(async (client: PoolClient) => {
    // Read and empty the cart inside the transaction, so a double submit
    // cannot turn one bag into two orders.
    const lines = priceCart(await takeCartForOrder(client, userId));
    const subtotal = lines.reduce(
      (total, line) => total + line.unitPrice * line.qty,
      0,
    );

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

/** One line of an order, priced as it was when the order was placed. */
export interface PayableLine {
  productId: string;
  qty: number;
  options: DrinkOptions;
  unitPrice: number;
}

export interface PayableOrder {
  id: string;
  subtotal: number;
  paidAt: Date | null;
  lines: PayableLine[];
}

/**
 * An order a signed-in person is allowed to pay for.
 *
 * Scoped to the user, so an order id guessed or copied from somewhere else
 * cannot be used to open a payment against somebody else's order.
 */
export async function findPayableOrder(
  orderId: string,
  userId: string,
): Promise<PayableOrder | null> {
  const found = await query<{
    id: string;
    subtotal: number;
    paid_at: Date | null;
  }>(
    "SELECT id, subtotal, paid_at FROM orders WHERE id = $1 AND user_id = $2",
    [orderId, userId],
  );
  const order = found[0];
  if (!order) return null;

  const items = await query<ItemRow>(
    `SELECT order_id, product_id, qty, milk, cold_foam, ice, unit_price
       FROM order_items WHERE order_id = $1 ORDER BY id`,
    [orderId],
  );

  return {
    id: order.id,
    subtotal: order.subtotal,
    paidAt: order.paid_at,
    lines: items.map((row) => ({
      productId: row.product_id,
      qty: row.qty,
      unitPrice: row.unit_price,
      options: {
        milk: row.milk as MilkId,
        coldFoam: row.cold_foam,
        ice: row.ice,
      },
    })),
  };
}

export type PaymentOutcome = "recorded" | "already-recorded" | "unknown-order";

/**
 * Records that an order was paid.
 *
 * Written to be safe to call twice, because Stripe will call twice: a
 * webhook is delivered at least once, and a delivery that times out is
 * retried. The update only matches an order that is not yet paid, so the
 * second call changes nothing and still answers successfully.
 */
export async function markOrderPaid(
  orderId: string,
  sessionId: string,
): Promise<PaymentOutcome> {
  const updated = await query<{ id: string }>(
    `UPDATE orders
        SET paid_at = now(),
            status = 'Pago confirmado',
            stripe_session_id = $2
      WHERE id = $1 AND paid_at IS NULL
      RETURNING id`,
    [orderId, sessionId],
  );
  if (updated[0]) return "recorded";

  // Nothing moved: either this is a repeat of a payment already recorded,
  // or the id does not name an order of ours at all.
  const existing = await query<{ stripe_session_id: string | null }>(
    "SELECT stripe_session_id FROM orders WHERE id = $1",
    [orderId],
  );
  const current = existing[0];
  if (!current) return "unknown-order";

  if (current.stripe_session_id !== sessionId) {
    // A second, different payment landed on an order already paid for. The
    // money is real and nobody is watching the database, so say so loudly:
    // somebody has probably been charged twice and is owed a refund.
    console.error(
      `[stripe] order ${orderId} is already paid by session ` +
        `${current.stripe_session_id}, but ${sessionId} also paid. ` +
        "Check for a double charge.",
    );
  }
  return "already-recorded";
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
