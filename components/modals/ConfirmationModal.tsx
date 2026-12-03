"use client";

import { money } from "@/lib/format";
import type { Order } from "@/lib/types";
import { whatsappUrl } from "@/lib/whatsapp";
import { useStore } from "@/store/useStore";

export function ConfirmationModal({ order }: { order: Order }) {
  const openModal = useStore((s) => s.openModal);
  const showToast = useStore((s) => s.showToast);

  function sendWhatsApp() {
    const url = whatsappUrl(order);
    if (!url) {
      showToast(
        "Configura NEXT_PUBLIC_WHATSAPP_PHONE para habilitar el envío directo.",
      );
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
  }

  return (
    <>
      <p className="eyebrow">THANK YOU</p>
      <h2>¡Pedido recibido!</h2>
      <p>
        Tu número de pedido es <b>{order.id}</b>. En esta demostración, el
        pedido quedó registrado localmente.
      </p>
      <div className="notice">
        Estado: <b>{order.status}</b>
        <br />
        Total de productos: <b>{money(order.subtotal)}</b>
        <br />
        Entrega: domicilio
      </div>
      <button className="button dark full" onClick={sendWhatsApp}>
        Enviar pedido por WhatsApp
      </button>
      <button
        className="button full"
        style={{ marginTop: 8, background: "#eeeee5" }}
        onClick={() => openModal({ kind: "orders" })}
      >
        Ver mis pedidos
      </button>
    </>
  );
}
