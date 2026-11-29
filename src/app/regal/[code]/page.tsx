import { Suspense } from "react";
import { AuthGate } from "@/components/auth-gate";
import RegalRedirect from "./regal-client";

type Props = { params: Promise<{ code: string }> };

async function Gate({ params }: Props) {
  const { code } = await params;
  return (
    <AuthGate path={`/regal/${code}`}>
      <RegalRedirect />
    </AuthGate>
  );
}

/** QR / scan entry for a Regal code → Regale list with that shelf open. */
export default function Page({ params }: Props) {
  return (
    <Suspense
      fallback={<div className="h-24 animate-pulse rounded-2xl bg-muted/70" />}
    >
      <Gate params={params} />
    </Suspense>
  );
}
