"use client";

import { useEffect } from "react";
import { clearLegacyStorage, useStore } from "./useStore";

/**
 * Loads the session's cart, account and orders after mount. Renders nothing.
 *
 * The first client render has to match the server HTML, so the fetch waits
 * until the DOM is live rather than running during module initialisation.
 */
export function StoreHydration() {
  useEffect(() => {
    clearLegacyStorage();
    void useStore.getState().load();
  }, []);

  return null;
}
