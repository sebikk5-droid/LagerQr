import { Suspense } from "react";
import { AuthGate } from "@/components/auth-gate";
import EtikettClient from "./etikett-client";

export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto h-64 max-w-sm animate-pulse rounded-2xl bg-muted/70" />
      }
    >
      <AuthGate path="/etikett">
        <EtikettClient />
      </AuthGate>
    </Suspense>
  );
}
