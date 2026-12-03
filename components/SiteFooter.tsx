"use client";

import { Brand } from "./Brand";
import { useStore } from "@/store/StoreProvider";

export function SiteFooter() {
  const { user, openModal } = useStore();

  return (
    <footer id="footer">
      <div className="footer-main">
        <div className="brand footer-brand">
          <Brand />
        </div>
        <p>A little matcha moment, wherever you are.</p>
        <div className="footer-nav">
          <a href="#menu">Menú</a>
          <a href="#logistica">Entregas</a>
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              openModal(
                user ? { kind: "orders" } : { kind: "auth", mode: "login" },
              );
            }}
          >
            Mis pedidos
          </a>
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              openModal({ kind: "admin" });
            }}
          >
            Administración
          </a>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© 2026 Emmori Matcha. Proyecto de comercio electrónico.</span>
        <span>Hecho con calma ✳</span>
      </div>
    </footer>
  );
}
