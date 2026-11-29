import { Suspense } from "react";
import { AuthGate } from "@/components/auth-gate";
import HomePage from "./home-client";

export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-48 animate-pulse rounded-3xl bg-muted/70" />
          <div className="h-20 animate-pulse rounded-2xl bg-muted/70" />
        </div>
      }
    >
      <AuthGate path="/">
        <HomePage />
      </AuthGate>
    </Suspense>
  );
}
