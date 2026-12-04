"use client";

import { useState } from "react";
import { Brand } from "./Brand";
import { SocialIcons } from "./SocialLinks";
import { cartCount } from "@/lib/cart";
import { useStore } from "@/store/useStore";

const LINKS = [
  { href: "#inicio", label: "Inicio" },
  { href: "#menu", label: "Menú" },
  { href: "#nosotros", label: "Nosotros" },
  { href: "#logistica", label: "Cómo funciona" },
];

export function SiteHeader() {
  const cart = useStore((s) => s.cart);
  const user = useStore((s) => s.user);
  const hydrated = useStore((s) => s.hydrated);
  const openCart = useStore((s) => s.openCart);
  const openModal = useStore((s) => s.openModal);
  const [navOpen, setNavOpen] = useState(false);
  const count = hydrated ? cartCount(cart) : 0;

  return (
    <header className="site-header">
      <a className="brand" href="#inicio" aria-label="Emmori Matcha inicio">
        <Brand />
      </a>
      <nav className={`desktop-nav${navOpen ? " mobile-open" : ""}`}>
        {LINKS.map((link) => (
          <a key={link.href} href={link.href} onClick={() => setNavOpen(false)}>
            {link.label}
          </a>
        ))}
        {/* only rendered in the open mobile nav; the header row has its own */}
        <SocialIcons className="in-nav" />
      </nav>
      <div className="header-actions">
        <SocialIcons className="in-header" />
        <button
          className="text-button"
          onClick={() =>
            openModal(
              user ? { kind: "account" } : { kind: "auth", mode: "login" },
            )
          }
        >
          Mi cuenta
        </button>
        <button
          className="cart-button"
          onClick={openCart}
          aria-label="Abrir carrito"
        >
          Bolsa <span>{count}</span>
        </button>
        <button
          className="menu-toggle"
          onClick={() => setNavOpen((open) => !open)}
          aria-label="Abrir menú"
          aria-expanded={navOpen}
        >
          ☰
        </button>
      </div>
    </header>
  );
}
