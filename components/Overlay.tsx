"use client";

import { useStore } from "@/store/StoreProvider";

export function Overlay() {
  const { cartOpen, closeLayers } = useStore();
  return (
    <div
      className={`overlay${cartOpen ? " show" : ""}`}
      onClick={closeLayers}
    />
  );
}
