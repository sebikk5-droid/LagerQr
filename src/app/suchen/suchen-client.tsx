"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { MapPin, Package, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { searchParts, type PartLocationHit } from "@/lib/inventory";
import { useOffline } from "@/components/offline-provider";

export default function SuchenClient() {
  const { lastMessage } = useOffline();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(searchParams.get("q") || "");
  const [hits, setHits] = useState<PartLocationHit[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const q = query.trim();
    if (q.length < 1) {
      setHits([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const data = await searchParts(q);
          if (!cancelled) setHits(data);
        } finally {
          if (!cancelled) setSearching(false);
        }
      })();
    }, 150);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, lastMessage]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          Artikel suchen
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Name oder Art.-Nr. tippen — zeigt Regal, Behälter und Menge.
        </p>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="z. B. Schraube, 100234, TEIL-01"
          autoFocus
          className="h-12 pl-10 text-base"
          autoComplete="off"
        />
      </div>

      {query.trim().length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Tippe etwas ein — Treffer erscheinen sofort.
        </p>
      ) : searching && hits.length === 0 ? (
        <p className="text-sm text-muted-foreground">Suche…</p>
      ) : hits.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border px-4 py-8 text-center">
          <p className="font-medium">Kein Treffer</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Für „{query.trim()}“ nichts gefunden.
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {hits.map((hit) => (
            <li key={hit.part.id}>
              <Link
                href={`/teil/${encodeURIComponent(hit.part.code || hit.part.id)}`}
                className="block rounded-2xl border border-border/80 bg-card/80 px-4 py-3 transition hover:border-primary/30 hover:bg-card"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{hit.part.name}</p>
                    <p className="font-mono text-xs text-amber-800">
                      {hit.part.code || "—"}
                      {hit.part.sku ? ` · Art.-Nr. ${hit.part.sku}` : ""}
                    </p>
                    <p className="mt-1 inline-flex items-center gap-1 text-sm text-muted-foreground">
                      <MapPin className="size-3.5 shrink-0" />
                      <span className="truncate">{hit.locationLabel}</span>
                    </p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-muted px-2 py-1 text-sm font-semibold tabular-nums">
                    <Package className="size-3.5 text-muted-foreground" />
                    {Number(hit.part.quantity)} {hit.part.unit || "Stk"}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
