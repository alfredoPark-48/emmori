"use client";

import { money } from "@/lib/format";
import { lineKey, optionsSummary } from "@/lib/options";
import { productById } from "@/lib/products";
import { useStore } from "@/store/useStore";

export function OrdersModal() {
  const orders = useStore((s) => s.orders);
  const user = useStore((s) => s.user);
  if (!user) return null;

  const mine = orders.filter((order) => order.user === user.email);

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
              {order.date} · {money(order.subtotal)}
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
