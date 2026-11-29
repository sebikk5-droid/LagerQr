import { Suspense } from "react";
import PudloRedirect from "./redirect-client";

/** Alte /pudlo/… Links → /behaelter/… */
export default function Page() {
  return (
    <Suspense
      fallback={<div className="h-24 animate-pulse rounded-2xl bg-muted/70" />}
    >
      <PudloRedirect />
    </Suspense>
  );
}
