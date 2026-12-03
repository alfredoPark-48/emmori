"use client";

import { money } from "@/lib/format";
import { PRODUCTS } from "@/lib/products";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/types";
import { useStore } from "@/store/useStore";

export function AdminModal() {
  const orders = useStore((s) => s.orders);
  const updateOrderStatus = useStore((s) => s.updateOrderStatus);
  const total = orders.reduce((sum, order) => sum + order.subtotal, 0);

  return (
    <>
      <p className="eyebrow">STORE MANAGEMENT</p>
      <h2>Panel de administración.</h2>
      <p>
        Vista académica de operación e inventario. En producción debe protegerse
        con autenticación y permisos de administrador.
      </p>
      <div className="admin-grid">
        <div className="admin-stat">
          <b>{orders.length}</b>
          <small>Pedidos registrados</small>
        </div>
        <div className="admin-stat">
          <b>{money(total)}</b>
          <small>Ventas registradas (demo)</small>
        </div>
      </div>

      <h3 className="admin-subhead">Gestión de pedidos</h3>
      {orders.length === 0 ? (
        <p>No hay pedidos todavía.</p>
      ) : (
        orders.map((order) => (
          <div className="admin-order" key={order.id}>
            <b>{order.id}</b> · {money(order.subtotal)}
            <br />
            <small>
              {order.customer.recipient} · {order.customer.address}
            </small>
            <br />
            <select
              value={order.status}
              onChange={(e) =>
                updateOrderStatus(order.id, e.target.value as OrderStatus)
              }
              aria-label={`Estado del pedido ${order.id}`}
            >
              {ORDER_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
        ))
      )}

      <h3 className="admin-subhead">Inventario de catálogo</h3>
      {PRODUCTS.map((product) => (
        <div className="admin-order" key={product.id}>
          {product.name}
          <span style={{ float: "right" }}>{money(product.price)}</span>
        </div>
      ))}
    </>
  );
}
