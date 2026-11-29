"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "cn";
import { getShelfByCode, syncNow } from "@/lib/inventory";

export default function RegalRedirect() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const code = decodeURIComponent(params.code || "");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function go() {
      try {
        await syncNow();
        const shelf = await getShelfByCode(code);
        if (cancelled) return;
        if (!shelf) {
          setError("Regal nicht gefunden.");
          return;
        }
        router.replace(`/regaly?open=${encodeURIComponent(shelf.id)}`);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Ladefehler");
        }
      }
    }
    void go();
    return () => {
      cancelled = true;
    };
  }, [code, router]);

  if (error) {
    return (
      <div className="space-y-4 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-6">
        <p className="font-medium text-destructive">{error}</p>
        <p className="text-sm text-muted-foreground">
          Code <span className="font-mono">{code}</span> prüfen oder erneut
          scannen.
        </p>
        <Link href="/skan" className={cn(buttonVariants(), "inline-flex")}>
          Zum Scanner
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="h-8 w-48 animate-pulse rounded-lg bg-muted/70" />
      <p className="text-sm text-muted-foreground">Regal wird geöffnet…</p>
    </div>
  );
}
