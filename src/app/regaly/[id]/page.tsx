import { Suspense } from "react";
import ShelfDetailPage from "./shelf-client";

export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="space-y-2">
          <div className="h-8 w-32 animate-pulse rounded-lg bg-muted/70" />
          <div className="h-16 animate-pulse rounded-2xl bg-muted/70" />
          <div className="h-16 animate-pulse rounded-2xl bg-muted/70" />
        </div>
      }
    >
      <ShelfDetailPage />
    </Suspense>
  );
}
