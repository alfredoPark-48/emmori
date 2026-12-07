"use client";

import { money } from "@/lib/format";
import type { Order } from "@/lib/types";
import { useStore } from "@/store/useStore";

export function ConfirmationModal({ order }: { order: Order }) {
  const openModal = useStore((s) => s.openModal);

  return (
    <>
      <p className="eyebrow">THANK YOU</p>
      <h2>¡Pedido recibido!</h2>
      <p>
        Tu número de pedido es <b>{order.id}</b>. Puedes seguir su estado en
        «Mis pedidos».
      </p>
      <div className="notice">
        Estado: <b>{order.status}</b>
        <br />
        Total de productos: <b>{money(order.subtotal)}</b>
        <br />
        Entrega: domicilio
      </div>
      <button
        className="button dark full"
        onClick={() => openModal({ kind: "orders" })}
      >
        Ver mis pedidos
      </button>
    </>
  );
}
