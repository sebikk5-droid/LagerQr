"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";

/** Old shelf detail URLs open the compact Regale list instead. */
export default function Page() {
  const params = useParams<{ id: string }>();
  const router = useRouter();

  useEffect(() => {
    const id = params.id;
    router.replace(id ? `/regaly?open=${encodeURIComponent(id)}` : "/regaly");
  }, [params.id, router]);

  return (
    <div className="h-24 animate-pulse rounded-2xl bg-muted/70" aria-hidden />
  );
}
