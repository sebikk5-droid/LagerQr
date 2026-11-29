import { Suspense } from "react";
import { AuthGate } from "@/components/auth-gate";
import BestandClient from "./bestand-client";

export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-16 animate-pulse rounded-2xl bg-muted/70" />
          <div className="h-64 animate-pulse rounded-2xl bg-muted/70" />
        </div>
      }
    >
      <AuthGate path="/bestand">
        <BestandClient />
      </AuthGate>
    </Suspense>
  );
}
