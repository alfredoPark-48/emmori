"use client";

import Image from "next/image";
import { useState } from "react";
import { money } from "@/lib/format";
import { PRODUCTS } from "@/lib/products";
import type { Filter } from "@/lib/types";
import { useStore } from "@/store/useStore";

const FILTERS: Filter[] = ["Todos", "Matcha", "Especiales"];

export function MenuSection() {
  const openModal = useStore((s) => s.openModal);
  const [filter, setFilter] = useState<Filter>("Todos");
  const visible = PRODUCTS.filter(
    (p) => filter === "Todos" || p.category === filter,
  );

  return (
    <section className="section menu-section" id="menu">
      <div className="section-heading">
        <div>
          <p className="eyebrow">THE EMMORI MENU</p>
          <h2>
            Encuentra tu <em>favorito.</em>
          </h2>
        </div>
        <p className="section-description">
          Bebidas frías, sabores suaves y ese toque especial que transforma
          cualquier día.
        </p>
      </div>
      <div className="filters">
        {FILTERS.map((value) => (
          <button
            key={value}
            className={`filter${filter === value ? " active" : ""}`}
            onClick={() => setFilter(value)}
            aria-pressed={filter === value}
          >
            {value}
          </button>
        ))}
      </div>
      <div className="product-grid">
        {visible.map((product) => (
          <article className="product-card" key={product.id}>
            <div className="product-art">
              <span className="product-tag">{product.tag}</span>
              <Image
                src={product.image}
                alt={product.name}
                fill
                sizes="(max-width: 800px) 50vw, 33vw"
                className="product-photo"
              />
            </div>
            <div className="product-info">
              <div>
                <h3>{product.name}</h3>
                <p>{product.desc}</p>
              </div>
              <span className="price">{money(product.price)}</span>
            </div>
            <button
              className="add-button"
              onClick={() =>
                openModal({ kind: "customize", productId: product.id })
              }
            >
              Elegir opciones +
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
