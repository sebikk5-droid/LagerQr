"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "cn";
import { KeyRound } from "lucide-react";

function LoginForm() {
  const router = useRouter();
  const search = useSearchParams();
  const next = search.get("next") || "/";
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    void fetch("/api/login")
      .then((r) => r.json())
      .then((d: { fallbackPin?: boolean }) => setFallback(!!d.fallbackPin))
      .catch(() => undefined);
  }, []);

  async function submit() {
    if (!pin.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Login fehlgeschlagen.");
      router.replace(next.startsWith("/") ? next : "/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Fehler");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-sm flex-col justify-center gap-5">
      <div className="space-y-2 text-center">
        <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
          <KeyRound className="size-5" />
        </div>
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          Firmen-PIN
        </h1>
        <p className="text-sm text-muted-foreground">
          Zugang nur für Mitarbeiter mit dem gemeinsamen Code.
        </p>
      </div>

      <div className="space-y-3 rounded-3xl border border-border/80 bg-card/80 p-5 shadow-sm">
        <div className="space-y-1.5">
          <Label htmlFor="pin">PIN</Label>
          <Input
            id="pin"
            type="password"
            inputMode="numeric"
            autoComplete="current-password"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void submit();
            }}
            placeholder="••••"
            autoFocus
            className="text-center font-mono text-lg tracking-widest"
          />
        </div>
        {fallback ? (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
            Demo-PIN lokal: <span className="font-mono font-semibold">1234</span>
            . In Cursor Secrets setze <span className="font-mono">APP_ACCESS_PIN</span>.
          </p>
        ) : null}
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <button
          type="button"
          className={cn(buttonVariants({ size: "lg" }), "w-full")}
          disabled={saving || !pin.trim()}
          onClick={() => void submit()}
        >
          {saving ? "Prüfen…" : "Öffnen"}
        </button>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="py-20 text-center text-sm text-muted-foreground">Laden…</div>}>
      <LoginForm />
    </Suspense>
  );
}
