"use client";

import { useStore } from "@/store/useStore";

export function Overlay() {
  const cartOpen = useStore((s) => s.cartOpen);
  const closeLayers = useStore((s) => s.closeLayers);
  return (
    <div
      className={`overlay${cartOpen ? " show" : ""}`}
      onClick={closeLayers}
    />
  );
}
