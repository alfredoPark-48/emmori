import { money } from "./format";
import { optionsSummary } from "./options";
import { productById } from "./products";
import type { Order } from "./types";

/**
 * Business WhatsApp number: digits only, including country code
 * (e.g. 5215512345678 for Mexico). Set NEXT_PUBLIC_WHATSAPP_PHONE to enable
 * the "send by WhatsApp" button. Empty by design so no real number ships.
 */
export const whatsappPhone = (
  process.env.NEXT_PUBLIC_WHATSAPP_PHONE ?? ""
).replace(/\D/g, "");

export function orderMessage(order: Order): string {
  const lines = order.items
    .map((line) => {
      const product = productById(line.id);
      return product
        ? `${line.qty} x ${product.name} (${optionsSummary(line.options)})`
        : null;
    })
    .filter(Boolean)
    .join("\n");

  return [
    `Hola Emmori, hice el pedido ${order.id}.`,
    lines,
    `Entrega: ${order.customer.address}`,
    `Total productos: ${money(order.subtotal)}`,
    `Forma de pago: ${order.payment}`,
  ].join("\n");
}

export function whatsappUrl(order: Order): string | null {
  if (!whatsappPhone) return null;
  return `https://wa.me/${whatsappPhone}?text=${encodeURIComponent(
    orderMessage(order),
  )}`;
}
