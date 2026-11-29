import { Suspense } from "react";
import { AuthGate } from "@/components/auth-gate";
import BehaelterPage from "./behaelter-client";

type Props = { params: Promise<{ code: string }> };

async function Gate({ params }: Props) {
  const { code } = await params;
  return (
    <AuthGate path={`/behaelter/${code}`}>
      <BehaelterPage />
    </AuthGate>
  );
}

export default function Page({ params }: Props) {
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
      <Gate params={params} />
    </Suspense>
  );
}
