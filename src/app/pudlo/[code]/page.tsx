import { Suspense } from "react";
import BoxPage from "./box-client";

export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="space-y-3">
          <div className="h-8 w-40 animate-pulse rounded-lg bg-muted/70" />
          <div className="h-28 animate-pulse rounded-2xl bg-muted/70" />
          <div className="h-40 animate-pulse rounded-2xl bg-muted/70" />
        </div>
      }
    >
      <BoxPage />
    </Suspense>
  );
}
