import { Suspense } from "react";
import ShelfRedirect from "./redirect-client";

/** Old shelf detail URLs open the compact Regale list instead. */
export default function Page() {
  return (
    <Suspense
      fallback={<div className="h-24 animate-pulse rounded-2xl bg-muted/70" />}
    >
      <ShelfRedirect />
    </Suspense>
  );
}
