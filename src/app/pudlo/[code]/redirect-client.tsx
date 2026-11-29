"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";

export default function PudloRedirect() {
  const params = useParams<{ code: string }>();
  const router = useRouter();

  useEffect(() => {
    const code = params.code;
    router.replace(
      code ? `/behaelter/${encodeURIComponent(code)}` : "/regaly",
    );
  }, [params.code, router]);

  return (
    <div className="h-24 animate-pulse rounded-2xl bg-muted/70" aria-hidden />
  );
}
