import { optionsSurcharge } from "./options";
import { productById } from "./products";
import type { CartLine } from "./types";

export const cartCount = (cart: CartLine[]): number =>
  cart.reduce((total, line) => total + line.qty, 0);

/** Price of one unit of this line: base product plus its option surcharges. */
export function lineUnitPrice(line: CartLine): number {
  const product = productById(line.id);
  if (!product) return 0;
  return product.price + optionsSurcharge(line.options);
}

export const lineTotal = (line: CartLine): number =>
  lineUnitPrice(line) * line.qty;

export const cartSubtotal = (cart: CartLine[]): number =>
  cart.reduce((total, line) => total + lineTotal(line), 0);
