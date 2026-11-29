"use client";

import { useEffect } from "react";
import { precacheAppShell } from "@/lib/pwa-cache";

export function PwaRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    let cancelled = false;

    async function register() {
      try {
        const reg = await navigator.serviceWorker.register("/sw.js", {
          scope: "/",
          updateViaCache: "none",
        });
        if (cancelled) return;

        // Pick up a new SW quickly after deploys.
        void reg.update();

        const warm = () => {
          if (!cancelled && navigator.onLine) void precacheAppShell();
        };

        if (reg.active) warm();
        navigator.serviceWorker.ready.then(warm).catch(() => undefined);

        navigator.serviceWorker.addEventListener("controllerchange", warm);
        window.addEventListener("online", warm);
      } catch {
        // PWA optional.
      }
    }

    void register();

    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}
