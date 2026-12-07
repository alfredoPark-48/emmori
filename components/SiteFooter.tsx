"use client";

import { Brand } from "./Brand";
import { SocialLinks } from "./SocialLinks";
import { useStore } from "@/store/useStore";

export function SiteFooter() {
  const user = useStore((s) => s.user);
  const openModal = useStore((s) => s.openModal);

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
          {user?.role === "admin" && (
            <a
              href="#"
              onClick={(e) => {
                e.preventDefault();
                openModal({ kind: "admin" });
              }}
            >
              Administración
            </a>
          )}
        </div>
      </div>
      <SocialLinks />
      <div className="footer-bottom">
        <span>© 2026 Emmori Matcha. Proyecto de comercio electrónico.</span>
        <span>Hecho con calma ✳</span>
      </div>
    </footer>
  );
}
