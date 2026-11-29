"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Boxes,
  ClipboardList,
  Home,
  LogOut,
  QrCode,
  ScanLine,
  Search,
} from "lucide-react";
import { cn } from "cn";
import { clearLocalInventory } from "@/lib/local-db";

const links = [
  { href: "/", label: "Start", icon: Home },
  { href: "/suchen", label: "Suchen", icon: Search },
  { href: "/regaly", label: "Regale", icon: Boxes },
  { href: "/bestand", label: "Bestand", icon: ClipboardList },
  { href: "/skan", label: "Scannen", icon: ScanLine },
];

export function AppNav() {
  const pathname = usePathname();
  const router = useRouter();

  if (pathname === "/login") return null;

  async function logout() {
    try {
      await clearLocalInventory();
    } catch {
      // Ignore local wipe failures.
    }
    await fetch("/api/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-[color-mix(in_oklch,var(--background),var(--primary)_4%)]/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-3 px-4">
        <Link href="/" className="flex items-center gap-2 font-heading text-lg tracking-tight">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <QrCode className="size-4" />
          </span>
          <span className="flex flex-col leading-none">
            <span>
              Lager<span className="text-amber-700">QR</span>
            </span>
            <span className="mt-0.5 text-[10px] font-medium tracking-wide text-amber-800/80">
              Testversion
            </span>
          </span>
        </Link>
        <nav className="flex items-center gap-1">
          {links.map(({ href, label, icon: Icon }) => {
            const active =
              href === "/"
                ? pathname === "/"
                : pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm transition-colors",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="size-4" />
                <span className="hidden sm:inline">{label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Abmelden"
          >
            <LogOut className="size-4" />
          </button>
        </nav>
      </div>
    </header>
  );
}
