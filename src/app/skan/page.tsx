import { Suspense } from "react";
import ScanPage from "./scan-client";

export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-3xl bg-muted/70" />
      }
    >
      <ScanPage />
    </Suspense>
  );
}
