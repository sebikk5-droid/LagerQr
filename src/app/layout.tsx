import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { DM_Sans, IBM_Plex_Mono } from "next/font/google";
import { AppNav } from "@/components/app-nav";
import { OfflineProvider } from "@/components/offline-provider";
import { PwaRegister } from "@/components/pwa-register";
import { APP_VERSION } from "@/lib/version";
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
  title: "LagerQR — Behälter-Inventur",
  description:
    "QR-Codes an Behältern scannen, Inhalt prüfen und Bestände korrigieren — auch offline.",
  applicationName: "LagerQR",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "LagerQR",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#1b2d45",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="de"
      className={`${dmSans.variable} ${plexMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[radial-gradient(ellipse_at_top,_#eef3f8_0%,_#f7f5f0_45%,_#f3eee6_100%)] text-foreground">
        <PwaRegister />
        <Suspense
          fallback={
            <header className="sticky top-0 z-40 h-14 border-b border-border/70 bg-background/80" />
          }
        >
          <AppNav />
        </Suspense>
        <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
          <OfflineProvider>{children}</OfflineProvider>
        </main>
        <footer className="print:hidden mx-auto w-full max-w-3xl px-4 pb-5 pt-1 text-center text-[11px] text-muted-foreground">
          LagerQR · Testversion · v{APP_VERSION}
        </footer>
      </body>
    </html>
  );
}
