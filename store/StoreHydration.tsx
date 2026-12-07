"use client";

import { useEffect } from "react";
import { migrateLegacyStorage, useStore } from "./useStore";

/**
 * Rehydrates the persisted store after mount. Renders nothing.
 *
 * persist runs with skipHydration so the first client render matches the
 * server HTML; this triggers the read once the DOM is live.
 */
export function StoreHydration() {
  useEffect(() => {
    migrateLegacyStorage();
    void useStore.persist.rehydrate();
    // Identity is not persisted; it comes back from the session cookie.
    void useStore.getState().refreshUser();
  }, []);

  return null;
}
