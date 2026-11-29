"use client";

import { useEffect } from "react";
import { precacheAppShell, startAssetCacheWatcher } from "@/lib/pwa-cache";

export function PwaRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    let cancelled = false;
    let stopWatcher: (() => void) | undefined;

    async function register() {
      try {
        const reg = await navigator.serviceWorker.register("/sw.js", {
          scope: "/",
          updateViaCache: "none",
        });
        if (cancelled) return;

        void reg.update();

        const warm = () => {
          if (cancelled) return;
          void precacheAppShell();
        };

        await navigator.serviceWorker.ready;
        if (cancelled) return;

        stopWatcher = startAssetCacheWatcher();
        warm();

        navigator.serviceWorker.addEventListener("controllerchange", warm);
        window.addEventListener("online", warm);
      } catch {
        // PWA optional.
      }
    }

    void register();

    return () => {
      cancelled = true;
      stopWatcher?.();
    };
  }, []);

  return null;
}
