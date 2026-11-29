import type { Metadata } from "next";
import { Suspense } from "react";
import { DM_Sans, IBM_Plex_Mono } from "next/font/google";
import { AppNav } from "@/components/app-nav";
import "./globals.css";

const dmSans = DM_Sans({
  variable: "--font-sans",
  subsets: ["latin", "latin-ext"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-geist-mono",
  weight: ["400", "500", "600"],
  subsets: ["latin", "latin-ext"],
});

export const metadata: Metadata = {
  title: "MagazynQR — inwentaryzacja pojemników",
  description:
    "Skanuj kody QR na pojemnikach, sprawdzaj zawartość i rób korektę stanów.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pl"
      className={`${dmSans.variable} ${plexMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[radial-gradient(ellipse_at_top,_#eef3f8_0%,_#f7f5f0_45%,_#f3eee6_100%)] text-foreground">
        <Suspense
          fallback={
            <header className="sticky top-0 z-40 h-14 border-b border-border/70 bg-background/80" />
          }
        >
          <AppNav />
        </Suspense>
        <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
