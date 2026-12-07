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

/** Outline tote, to sit with the outline social icons already in the header. */
function BagIcon() {
  return (
    <svg className="bag-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5.9 8.4h12.2l-1.05 10.9a1 1 0 0 1-1 .9H7.95a1 1 0 0 1-1-.9L5.9 8.4Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M9.2 8.4V6.9a2.8 2.8 0 0 1 5.6 0v1.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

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
          /* The label is hidden on small screens, so the count has to live in
             the accessible name or it would be announced as just "bolsa". */
          aria-label={
            count === 0
              ? "Abrir bolsa, vacía"
              : `Abrir bolsa, ${count} ${count === 1 ? "artículo" : "artículos"}`
          }
        >
          <BagIcon />
          <span className="cart-label">Bolsa</span>
          {/* A zero badge is noise next to an unlabelled icon. */}
          {count > 0 && (
            <span className="cart-count" aria-hidden="true">
              {count}
            </span>
          )}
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
