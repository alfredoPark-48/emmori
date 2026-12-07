"use client";

import { money, orderDate } from "@/lib/format";
import { lineKey, optionsSummary } from "@/lib/options";
import { productById } from "@/lib/products";
import { useStore } from "@/store/useStore";

export function OrdersModal() {
  const orders = useStore((s) => s.orders);
  const user = useStore((s) => s.user);
  if (!user) return null;

  // The API scopes this to the session, so no filtering is needed here.
  const mine = orders;

  return (
    <>
      <p className="eyebrow">YOUR EMMORI ORDERS</p>
      <h2>Mis pedidos.</h2>
      {mine.length === 0 ? (
        <p>Aún no tienes pedidos. Tu primer matcha te espera.</p>
      ) : (
        mine.map((order) => (
          <div className="order-card" key={order.id}>
            <h3>{order.id}</h3>
            <p>
              {orderDate(order.date)} · {money(order.subtotal)}
            </p>
            <span className="status">{order.status}</span>
            <p>
              {order.items.map((line) => {
                const product = productById(line.id);
                return (
                  <span key={lineKey(line.id, line.options)}>
                    {line.qty} × {product?.name ?? line.id}
                    <br />
                    <i className="order-options">
                      {optionsSummary(line.options)}
                    </i>
                    <br />
                  </span>
                );
              })}
            </p>
          </div>
        ))
      )}
    </>
  );
}
