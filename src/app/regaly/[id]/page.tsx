import { Suspense } from "react";
import { AuthGate } from "@/components/auth-gate";
import ShelfDetailPage from "./shelf-client";

type Props = { params: Promise<{ id: string }> };

async function Gate({ params }: Props) {
  const { id } = await params;
  return (
    <AuthGate path={`/regaly/${id}`}>
      <ShelfDetailPage />
    </AuthGate>
  );
}

export default function Page({ params }: Props) {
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
      <Gate params={params} />
    </Suspense>
  );
}
