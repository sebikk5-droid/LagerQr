"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { syncNow } from "@/lib/inventory";
import { precacheAppShell } from "@/lib/pwa-cache";
import { CloudOff, RefreshCw, Wifi } from "lucide-react";

type OfflineContextValue = {
  offline: boolean;
  syncing: boolean;
  lastMessage: string | null;
  sync: () => Promise<void>;
};

const OfflineContext = createContext<OfflineContextValue>({
  offline: false,
  syncing: false,
  lastMessage: null,
  sync: async () => undefined,
});

export function useOffline() {
  return useContext(OfflineContext);
}

export function OfflineProvider({ children }: { children: React.ReactNode }) {
  const [offline, setOffline] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [lastMessage, setLastMessage] = useState<string | null>(null);

  async function sync() {
    setSyncing(true);
    try {
      const result = await syncNow();
      if (result.offline) {
        setOffline(true);
        setLastMessage("Offline — Änderungen werden lokal gespeichert");
      } else if (result.pulled) {
        setOffline(false);
        setLastMessage(
          result.flushed > 0
            ? `Synchronisiert (${result.flushed} ausstehend gesendet)`
            : "Synchronisiert",
        );
        // Warm offline shell while we still have network + session.
        void precacheAppShell();
      } else {
        setLastMessage("Sync nicht möglich — lokale Daten bleiben");
      }
    } finally {
      setSyncing(false);
    }
  }

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);

    const pullIfVisible = () => {
      if (document.visibilityState === "visible" && navigator.onLine) {
        void sync();
      }
    };

    const onOnline = () => {
      void sync();
    };
    const onFocus = () => {
      pullIfVisible();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") pullIfVisible();
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    void sync();

    // Other devices' changes land in cloud — pull periodically while tab is open.
    const timer = window.setInterval(pullIfVisible, 20_000);

    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <OfflineContext.Provider value={{ offline, syncing, lastMessage, sync }}>
      <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-card/80 px-3 py-2 text-xs sm:text-sm print:hidden">
        <div className="flex min-w-0 items-center gap-2 text-muted-foreground">
          {offline ? (
            <CloudOff className="size-4 shrink-0 text-amber-700" />
          ) : (
            <Wifi className="size-4 shrink-0 text-emerald-700" />
          )}
          <span className="truncate">
            {offline
              ? "Offline-Modus aktiv"
              : lastMessage || "Online — Sync bereit"}
          </span>
        </div>
        <button
          type="button"
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-border px-2 py-1 font-medium text-foreground hover:bg-muted disabled:opacity-50"
          disabled={syncing || offline}
          onClick={() => void sync()}
        >
          <RefreshCw className={`size-3.5 ${syncing ? "animate-spin" : ""}`} />
          Sync
        </button>
      </div>
      {children}
    </OfflineContext.Provider>
  );
}
