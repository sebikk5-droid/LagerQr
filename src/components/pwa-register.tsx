"use client";

import { useEffect } from "react";

const RESET_KEY = "lagerqr-sw-kill-v4";

export function PwaRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    void (async () => {
      try {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((reg) => reg.unregister()));
        if ("caches" in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map((key) => caches.delete(key)));
        }
        // Keep registering the kill-switch SW once so older installs update to it.
        await navigator.serviceWorker.register("/sw.js");
        if (localStorage.getItem(RESET_KEY) !== "1") {
          localStorage.setItem(RESET_KEY, "1");
          window.location.reload();
        }
      } catch {
        // Ignore.
      }
    })();
  }, []);

  return null;
}
