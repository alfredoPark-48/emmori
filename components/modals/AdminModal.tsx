"use client";

import { useEffect } from "react";
import { money, orderDate } from "@/lib/format";
import { PRODUCTS } from "@/lib/products";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/types";
import { useStore } from "@/store/useStore";

export function AdminModal() {
  const orders = useStore((s) => s.orders);
  const user = useStore((s) => s.user);
  const updateOrderStatus = useStore((s) => s.updateOrderStatus);
  const refreshOrders = useStore((s) => s.refreshOrders);

  // Other customers order while the panel is open, so load on mount.
  const isAdmin = user?.role === "admin";
  useEffect(() => {
    if (isAdmin) void refreshOrders();
  }, [isAdmin, refreshOrders]);
  const total = orders.reduce((sum, order) => sum + order.subtotal, 0);

  // The footer only offers this to an admin, but the modal can be opened by
  // other means, so it checks the role it was given rather than assuming.
  if (!isAdmin) {
    return (
      <>
        <p className="eyebrow">STORE MANAGEMENT</p>
        <h2>Acceso restringido.</h2>
        <p>
          Esta sección es solo para cuentas de administración. Inicia sesión con
          una cuenta autorizada para continuar.
        </p>
      </>
    );
  }

  return (
    <>
      <p className="eyebrow">STORE MANAGEMENT</p>
      <h2>Panel de administración.</h2>
      <p>
        Pedidos y ventas de la tienda. Visible solo para cuentas con rol de
        administración.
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
              {order.user} · {orderDate(order.date)}
            </small>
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
