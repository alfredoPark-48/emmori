"use client";

import Image from "next/image";
import { cartCount, cartSubtotal, lineTotal, lineUnitPrice } from "@/lib/cart";
import { lineKey, optionsSummary } from "@/lib/options";
import { money } from "@/lib/format";
import { productById } from "@/lib/products";
import { useStore } from "@/store/useStore";

export function CartDrawer() {
  const cart = useStore((s) => s.cart);
  const cartOpen = useStore((s) => s.cartOpen);
  const user = useStore((s) => s.user);
  const subtotal = useStore((s) => cartSubtotal(s.cart));
  const changeQty = useStore((s) => s.changeQty);
  const closeLayers = useStore((s) => s.closeLayers);
  const openModal = useStore((s) => s.openModal);
  const showToast = useStore((s) => s.showToast);

  const count = cartCount(cart);

  function handleCheckout() {
    if (cart.length === 0) {
      showToast("Tu bolsa está vacía.");
      return;
    }
    if (!user) {
      openModal({ kind: "auth", mode: "login" });
      showToast("Inicia sesión para continuar.");
      return;
    }
    openModal({ kind: "checkout" });
  }

  return (
    <aside
      className={`drawer${cartOpen ? " open" : ""}`}
      aria-label="Carrito de compras"
      aria-hidden={!cartOpen}
    >
      <div className="drawer-head">
        <div>
          <p className="eyebrow">YOUR SELECTION</p>
          <h2>
            Tu bolsa <span>({count})</span>
          </h2>
        </div>
        <button className="close-btn" onClick={closeLayers} aria-label="Cerrar">
          ×
        </button>
      </div>
      <div className="drawer-content">
        {cart.length === 0 ? (
          <div className="empty-cart">
            Tu bolsa está esperando algo delicioso.
            <br />
            <br />
            Agrega tu primera bebida ✳
          </div>
        ) : (
          cart.map((line) => {
            const product = productById(line.id);
            if (!product) return null;
            const key = lineKey(line.id, line.options);
            return (
              <div className="cart-row" key={key}>
                <div className="mini-art">
                  <Image
                    src={product.image}
                    alt=""
                    fill
                    sizes="65px"
                    className="mini-photo"
                  />
                </div>
                <div>
                  <b>{product.name}</b>
                  <small>{optionsSummary(line.options)}</small>
                  <small>{money(lineUnitPrice(line))} c/u</small>
                  <div className="qty">
                    <button
                      onClick={() => changeQty(key, -1)}
                      aria-label={`Quitar uno de ${product.name}`}
                    >
                      −
                    </button>
                    <span>{line.qty}</span>
                    <button
                      onClick={() => changeQty(key, 1)}
                      aria-label={`Agregar uno de ${product.name}`}
                    >
                      +
                    </button>
                  </div>
                </div>
                <span className="cart-price">{money(lineTotal(line))}</span>
              </div>
            );
          })
        )}
      </div>
      <div className="drawer-foot">
        <div className="subtotal">
          <span>Subtotal</span>
          <b>{money(subtotal)}</b>
        </div>
        <p className="micro">El costo de envío se confirma según tu zona.</p>
        <button className="button dark full" onClick={handleCheckout}>
          Continuar con mi pedido
        </button>
      </div>
    </aside>
  );
}
