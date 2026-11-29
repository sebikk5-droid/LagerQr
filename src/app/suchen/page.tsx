import { Suspense } from "react";
import { AuthGate } from "@/components/auth-gate";
import SuchenClient from "./suchen-client";

export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-10 w-48 animate-pulse rounded-lg bg-muted/70" />
          <div className="h-12 animate-pulse rounded-xl bg-muted/70" />
        </div>
      }
    >
      <AuthGate path="/suchen">
        <SuchenClient />
      </AuthGate>
    </Suspense>
  );
}
