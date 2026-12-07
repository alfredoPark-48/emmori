import type { PoolClient } from "pg";
import { query, withTransaction } from "./db";
import { MILKS, type DrinkOptions, type MilkId } from "@/lib/options";
import { productById } from "@/lib/products";
import type { CartLine } from "@/lib/types";

export class InvalidCartLine extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidCartLine";
  }
}

const MAX_QTY = 99;
const MAX_LINES = 50;
const MILK_IDS = new Set<string>(MILKS.map((milk) => milk.id));

/** Who a cart belongs to. Exactly one of these is set. */
export type CartOwner =
  | { userId: string; visitorId?: undefined }
  | { visitorId: string; userId?: undefined };

/**
 * Validates one requested line against the catalogue. The browser may ask for
 * a drink and its options; it may not invent a product, a milk or a quantity.
 */
export function readLine(input: unknown): { id: string; options: DrinkOptions } {
  const line = (input ?? {}) as Record<string, unknown>;
  const product = typeof line.id === "string" ? productById(line.id) : undefined;
  if (!product) throw new InvalidCartLine("Ese producto no existe.");

  const opts = (line.options ?? {}) as Record<string, unknown>;
  if (typeof opts.milk !== "string" || !MILK_IDS.has(opts.milk)) {
    throw new InvalidCartLine("Tipo de leche inválido.");
  }
  return {
    id: product.id,
    options: {
      milk: opts.milk as MilkId,
      coldFoam: Boolean(opts.coldFoam),
      ice: Boolean(opts.ice),
    },
  };
}

interface ItemRow {
  product_id: string;
  qty: number;
  milk: MilkId;
  cold_foam: boolean;
  ice: boolean;
}

const toLines = (rows: ItemRow[]): CartLine[] =>
  rows.map((row) => ({
    id: row.product_id,
    qty: row.qty,
    options: { milk: row.milk, coldFoam: row.cold_foam, ice: row.ice },
  }));

const ITEM_SELECT = `
  SELECT product_id, qty, milk, cold_foam, ice
  FROM cart_items WHERE cart_id = $1 ORDER BY id`;

/** The owner's cart id, or null when they have never added anything. */
async function findCartId(
  client: PoolClient,
  owner: CartOwner,
): Promise<string | null> {
  const { rows } = owner.userId
    ? await client.query<{ id: string }>(
        "SELECT id FROM carts WHERE user_id = $1",
        [owner.userId],
      )
    : await client.query<{ id: string }>(
        "SELECT id FROM carts WHERE visitor_id = $1",
        [owner.visitorId],
      );
  return rows[0]?.id ?? null;
}

/** The owner's cart id, creating the cart if this is their first line. */
async function ensureCartId(
  client: PoolClient,
  owner: CartOwner,
): Promise<string> {
  const existing = await findCartId(client, owner);
  if (existing) return existing;

  // ON CONFLICT covers two requests racing to create the same owner's cart.
  const { rows } = await client.query<{ id: string }>(
    `INSERT INTO carts (id, user_id, visitor_id)
     VALUES (gen_random_uuid()::text, $1, $2)
     ON CONFLICT DO NOTHING
     RETURNING id`,
    [owner.userId ?? null, owner.visitorId ?? null],
  );
  if (rows[0]) return rows[0].id;

  const raced = await findCartId(client, owner);
  if (!raced) throw new Error("could not create a cart");
  return raced;
}

async function linesOf(client: PoolClient, cartId: string): Promise<CartLine[]> {
  const { rows } = await client.query<ItemRow>(ITEM_SELECT, [cartId]);
  return toLines(rows);
}

/** Reads a cart without creating one, so a passing visitor leaves no row. */
export async function getCart(owner: CartOwner): Promise<CartLine[]> {
  const rows = owner.userId
    ? await query<ItemRow>(
        `${ITEM_SELECT.replace("$1", "(SELECT id FROM carts WHERE user_id = $1)")}`,
        [owner.userId],
      )
    : await query<ItemRow>(
        `${ITEM_SELECT.replace("$1", "(SELECT id FROM carts WHERE visitor_id = $1)")}`,
        [owner.visitorId],
      );
  return toLines(rows);
}

export async function addToCart(
  owner: CartOwner,
  input: unknown,
): Promise<CartLine[]> {
  const { id, options } = readLine(input);

  return withTransaction(async (client) => {
    const cartId = await ensureCartId(client, owner);

    const { rows: count } = await client.query<{ n: string }>(
      "SELECT count(*) AS n FROM cart_items WHERE cart_id = $1",
      [cartId],
    );
    if (Number(count[0].n) >= MAX_LINES) {
      throw new InvalidCartLine("Tu bolsa ya está llena.");
    }

    // One row per distinct drink: adding the same one again bumps its
    // quantity, capped so a held-down button cannot run away.
    await client.query(
      `INSERT INTO cart_items (cart_id, product_id, qty, milk, cold_foam, ice)
       VALUES ($1, $2, 1, $3, $4, $5)
       ON CONFLICT ON CONSTRAINT cart_items_one_line_per_drink
       DO UPDATE SET qty = least(cart_items.qty + 1, $6)`,
      [cartId, id, options.milk, options.coldFoam, options.ice, MAX_QTY],
    );
    await client.query("UPDATE carts SET updated_at = now() WHERE id = $1", [
      cartId,
    ]);
    return linesOf(client, cartId);
  });
}

export async function changeQty(
  owner: CartOwner,
  input: unknown,
  delta: unknown,
): Promise<CartLine[]> {
  const { id, options } = readLine(input);
  const step = Number(delta);
  if (step !== 1 && step !== -1) {
    throw new InvalidCartLine("Cambio de cantidad inválido.");
  }

  return withTransaction(async (client) => {
    const cartId = await findCartId(client, owner);
    if (!cartId) return [];

    const where = `cart_id = $1 AND product_id = $2 AND milk = $3
                   AND cold_foam = $4 AND ice = $5`;
    const params = [cartId, id, options.milk, options.coldFoam, options.ice];

    if (step < 0) {
      // Removing the last one deletes the line rather than leaving a zero.
      await client.query(`DELETE FROM cart_items WHERE ${where} AND qty <= 1`, params);
      await client.query(
        `UPDATE cart_items SET qty = qty - 1 WHERE ${where} AND qty > 1`,
        params,
      );
    } else {
      await client.query(
        `UPDATE cart_items SET qty = least(qty + 1, $6) WHERE ${where}`,
        [...params, MAX_QTY],
      );
    }
    await client.query("UPDATE carts SET updated_at = now() WHERE id = $1", [
      cartId,
    ]);
    return linesOf(client, cartId);
  });
}

export async function clearCart(owner: CartOwner): Promise<void> {
  await withTransaction(async (client) => {
    const cartId = await findCartId(client, owner);
    if (cartId) {
      await client.query("DELETE FROM cart_items WHERE cart_id = $1", [cartId]);
    }
  });
}

/**
 * Folds a visitor's cart into the account they just signed in to, then
 * removes the visitor cart. Quantities add up, so signing in never loses a
 * drink that was chosen before, nor one chosen earlier on another device.
 */
export async function mergeVisitorCart(
  client: PoolClient,
  userId: string,
  visitorId: string,
): Promise<void> {
  const visitorCart = await findCartId(client, { visitorId });
  if (!visitorCart) return;

  const userCart = await ensureCartId(client, { userId });
  await client.query(
    `INSERT INTO cart_items (cart_id, product_id, qty, milk, cold_foam, ice)
     SELECT $1, product_id, qty, milk, cold_foam, ice
     FROM cart_items WHERE cart_id = $2
     ON CONFLICT ON CONSTRAINT cart_items_one_line_per_drink
     DO UPDATE SET qty = least(cart_items.qty + excluded.qty, $3)`,
    [userCart, visitorCart, MAX_QTY],
  );
  await client.query("DELETE FROM carts WHERE id = $1", [visitorCart]);
  await client.query("UPDATE carts SET updated_at = now() WHERE id = $1", [
    userCart,
  ]);
}

/** Used by order creation, which must read and clear the cart atomically. */
export async function takeCartForOrder(
  client: PoolClient,
  userId: string,
): Promise<CartLine[]> {
  const cartId = await findCartId(client, { userId });
  if (!cartId) return [];
  const lines = await linesOf(client, cartId);
  await client.query("DELETE FROM cart_items WHERE cart_id = $1", [cartId]);
  return lines;
}
