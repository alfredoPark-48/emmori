"use client";

import { useState } from "react";
import { AddressAutocomplete } from "../AddressAutocomplete";
import { cartSubtotal } from "@/lib/cart";
import { money } from "@/lib/format";
import type { CustomerDetails } from "@/lib/types";
import { useStore } from "@/store/useStore";

const PAYMENT_OPTIONS = [
  "Pago al recibir",
  "Transferencia",
  "Pago en línea (demostración)",
];

const PAYMENT_LABELS: Record<string, string> = {
  "Pago al recibir": "Pago al recibir (coordinar)",
  Transferencia: "Transferencia (coordinar por WhatsApp)",
  "Pago en línea (demostración)": "Pago en línea (demostración)",
};

export function CheckoutModal() {
  const user = useStore((s) => s.user);
  const subtotal = useStore((s) => cartSubtotal(s.cart));
  const placeOrder = useStore((s) => s.placeOrder);
  // Every hook must run before the early return below.
  const [busy, setBusy] = useState(false);

  if (!user) return null;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const data = new FormData(e.currentTarget);
    const details: CustomerDetails = {
      recipient: String(data.get("recipient") ?? ""),
      phone: String(data.get("phone") ?? ""),
      address: String(data.get("address") ?? ""),
      reference: String(data.get("reference") ?? ""),
      payment: String(data.get("payment") ?? ""),
      notes: String(data.get("notes") ?? ""),
    };
    setBusy(true);
    try {
      await placeOrder(details);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <p className="eyebrow">ALMOST YOURS</p>
      <h2>Finalizar pedido.</h2>
      <p>Hola, {user.name}. Completa los datos para preparar tu entrega.</p>
      <form onSubmit={onSubmit}>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="co-recipient">Nombre de quien recibe</label>
            <input
              id="co-recipient"
              name="recipient"
              required
              defaultValue={user.name}
            />
          </div>
          <div className="field">
            <label htmlFor="co-phone">Teléfono</label>
            <input
              id="co-phone"
              name="phone"
              defaultValue={user.phone}
              required
              inputMode="tel"
              placeholder="55 0000 0000"
            />
          </div>
          <div className="field full-field">
            <label htmlFor="co-address">Dirección completa</label>
            <AddressAutocomplete />
          </div>
          <div className="field">
            <label htmlFor="co-reference">Referencias</label>
            <input
              id="co-reference"
              name="reference"
              placeholder="Color de fachada, entre calles..."
            />
          </div>
          <div className="field">
            <label htmlFor="co-payment">Forma de pago</label>
            <select
              id="co-payment"
              name="payment"
              defaultValue={PAYMENT_OPTIONS[0]}
            >
              {PAYMENT_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {PAYMENT_LABELS[option] ?? option}
                </option>
              ))}
            </select>
          </div>
          <div className="field full-field">
            <label htmlFor="co-notes">Indicaciones adicionales</label>
            <textarea
              id="co-notes"
              name="notes"
              rows={2}
              placeholder="Sin azúcar, tocar el timbre..."
            />
          </div>
        </div>
        <div className="notice">
          Subtotal: <b>{money(subtotal)}</b>
          <br />
          Envío: se confirma según cobertura y distancia. El pago en línea está
          en modo demostración; no se realizará ningún cargo.
        </div>
        <button className="button dark full" type="submit" disabled={busy}>
          Confirmar pedido
        </button>
      </form>
    </>
  );
}
