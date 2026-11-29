"use client";

import { useEffect } from "react";

const RESET_KEY = "lagerqr-sw-reset-v3";

export function PwaRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    void (async () => {
      try {
        // Clear broken cached redirects from older builds once.
        if (localStorage.getItem(RESET_KEY) !== "1") {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map((reg) => reg.unregister()));
          if ("caches" in window) {
            const keys = await caches.keys();
            await Promise.all(keys.map((key) => caches.delete(key)));
          }
          localStorage.setItem(RESET_KEY, "1");
          window.location.reload();
          return;
        }

        await navigator.serviceWorker.register("/sw.js");
      } catch {
        // Ignore registration failures.
      }
    })();
  }, []);

  return null;
}
