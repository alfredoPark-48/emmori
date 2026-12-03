"use client";

import { useStore } from "@/store/useStore";

export function Toast() {
  const toast = useStore((s) => s.toast);
  return (
    <div className={`toast${toast ? " show" : ""}`} role="status">
      {toast}
    </div>
  );
}
