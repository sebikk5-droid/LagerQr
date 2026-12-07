"use client";

import { usePathname, useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/button";
import { Printer } from "lucide-react";

type Props = {
  code: string;
  name: string;
  shelfName?: string;
  size?: number;
  showPrint?: boolean;
};

export function QrCodeCard({
  code,
  name,
  shelfName,
  size = 180,
  showPrint = true,
}: Props) {
  const value = code.toUpperCase();
  const router = useRouter();
  const pathname = usePathname();

  function openLabelPage() {
    const params = new URLSearchParams({
      code: value,
      name,
      back: pathname || "/regaly",
    });
    if (shelfName) params.set("shelf", shelfName);
    router.push(`/etikett?${params.toString()}`);
  }

  return (
    <div
      data-print-label
      className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-white p-5 text-center text-slate-900 shadow-sm print:border-0 print:shadow-none"
    >
      <QRCodeSVG
        value={value}
        size={size}
        level="M"
        includeMargin
        className="rounded-md"
      />
      <div className="space-y-1">
        <p className="font-mono text-2xl font-bold tracking-wide sm:text-3xl">
          {value}
        </p>
        <p className="text-lg font-medium text-slate-700 sm:text-xl">{name}</p>
        {shelfName ? (
          <p className="text-base text-slate-500">{shelfName}</p>
        ) : null}
      </div>
      {showPrint ? (
        <Button
          type="button"
          variant="outline"
          className="w-full print:hidden sm:w-auto"
          onClick={openLabelPage}
        >
          <Printer data-icon="inline-start" />
          Etikett drucken
        </Button>
      ) : null}
    </div>
  );
}
