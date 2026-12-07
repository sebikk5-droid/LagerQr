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
  size = 220,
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
        level="H"
        includeMargin
        className="rounded-md"
      />
      <div className="w-full max-w-[220px] space-y-1 sm:max-w-[260px]">
        <p className="break-words font-mono text-[clamp(1.75rem,11vw,3.25rem)] leading-none font-extrabold tracking-wide">
          {value}
        </p>
        <p className="break-words text-[clamp(1.35rem,8.5vw,2.35rem)] leading-tight font-bold text-slate-700">
          {name}
        </p>
        {shelfName ? (
          <p className="break-words text-[clamp(1.1rem,6.5vw,1.75rem)] leading-tight text-slate-500">
            {shelfName}
          </p>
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
