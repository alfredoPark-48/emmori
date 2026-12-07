"use client";

import Link from "next/link";
import { money } from "@/lib/format";
import type { Order } from "@/lib/types";
import { useStore } from "@/store/useStore";

/** Kept in step with PAYMENT_OPTIONS in CheckoutModal. */
const ONLINE_PAYMENT = "Pago en línea";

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
      {order.payment === ONLINE_PAYMENT ? (
        <>
          {/* The order exists and is unpaid; paying is the next thing to
              do, so it is the button rather than a link to find later. */}
          <Link className="button dark full" href={`/pago?order=${order.id}`}>
            Pagar ahora
          </Link>
          <button
            className="link-button"
            style={{ display: "block", margin: "14px auto 0" }}
            onClick={() => openModal({ kind: "orders" })}
          >
            Pagar después
          </button>
        </>
      ) : (
        <button
          className="button dark full"
          onClick={() => openModal({ kind: "orders" })}
        >
          Ver mis pedidos
        </button>
      )}
    </>
  );
}
