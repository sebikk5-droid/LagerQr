import { Suspense } from "react";
import { AuthGate } from "@/components/auth-gate";
import ScanPage from "./scan-client";

export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-3xl bg-muted/70" />
      }
    >
      <AuthGate path="/skan">
        <ScanPage />
      </AuthGate>
    </Suspense>
  );
}
