"use client";

import { useEffect, type ReactNode } from "react";
import { useStore } from "@/store/useStore";

/** Shell for every modal view: backdrop click, Escape key, close button. */
export function Modal({ children }: { children: ReactNode }) {
  const modal = useStore((s) => s.modal);
  const closeLayers = useStore((s) => s.closeLayers);
  const open = modal.kind !== "none";

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeLayers();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, closeLayers]);

  if (!open) return null;

  return (
    <div
      className="modal-wrap show"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeLayers();
      }}
    >
      <div className="modal" role="dialog" aria-modal="true">
        <button
          className="close-btn modal-close"
          onClick={closeLayers}
          aria-label="Cerrar"
        >
          ×
        </button>
        {children}
      </div>
    </div>
  );
}
