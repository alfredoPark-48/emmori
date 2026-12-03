import { productById } from "./products";
import type { CartLine } from "./types";

export const cartCount = (cart: CartLine[]): number =>
  cart.reduce((total, line) => total + line.qty, 0);

export const cartSubtotal = (cart: CartLine[]): number =>
  cart.reduce((total, line) => {
    const product = productById(line.id);
    return product ? total + product.price * line.qty : total;
  }, 0);
