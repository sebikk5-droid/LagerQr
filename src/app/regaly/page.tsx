import { Suspense } from "react";
import { AuthGate } from "@/components/auth-gate";
import ShelvesPage from "./shelves-client";

export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="space-y-2">
          <div className="h-10 w-40 animate-pulse rounded-lg bg-muted/70" />
          <div className="h-16 animate-pulse rounded-2xl bg-muted/70" />
          <div className="h-16 animate-pulse rounded-2xl bg-muted/70" />
        </div>
      }
    >
      <AuthGate path="/regaly">
        <ShelvesPage />
      </AuthGate>
    </Suspense>
  );
}
