import Link from "next/link";
import { ChevronRight, ShieldCheck, LifeBuoy, LogOut } from "lucide-react";
import styles from "./learner.module.css";
import { Logo } from "@/components/ui/logo";
import type { ShellData } from "@/components/dashboard/data";
import {
  DesktopNavigation,
  MobileNavigation,
} from "@/components/dashboard/protected-nav";

export function AppShell({
  children,
  user,
}: {
  children: React.ReactNode;
  user: ShellData;
}) {
  return (
    <div className={styles.workspace}>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-line bg-white lg:flex lg:flex-col">
        <div className="flex h-24 items-center px-6">
          <Logo />
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5">
          <p className="mb-3 pl-3.5 text-[0.65rem] font-extrabold tracking-[0.16em] text-muted uppercase">
            Mein Lernbereich
          </p>
          <DesktopNavigation isAdmin={user.isAdmin} />
        </div>
        <div className="space-y-1 px-5 pb-5">
          <Link
            href="/kontakt"
            className="flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-bold text-muted hover:bg-ivory"
          >
            <LifeBuoy aria-hidden className="size-4" /> Hilfe & Kontakt
          </Link>
          <Link
            href="/profil?bereich=abmelden"
            className="flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-bold text-muted hover:bg-ivory"
          >
            <LogOut aria-hidden className="size-4" /> Abmelden
          </Link>
        </div>
        <div className="border-t border-line p-4">
          <Link
            href="/profil"
            className="group flex items-center gap-3 rounded-xl p-2.5 transition-colors hover:bg-ivory"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-navy font-serif text-sm font-bold text-white">
              {user.initials}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold text-navy">
                {user.firstName ?? "Mein Konto"}
              </span>
              <span className="block truncate text-xs text-muted">
                {user.email ?? "Profildaten ansehen"}
              </span>
            </span>
            <ChevronRight
              aria-hidden="true"
              className="size-4 text-muted transition-transform group-hover:translate-x-0.5"
            />
          </Link>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-white/95 px-4 backdrop-blur sm:px-6 lg:hidden">
          <Logo
            className={user.isAdmin ? "max-[355px]:[&>span]:hidden" : undefined}
          />
          <div className="flex items-center gap-2">
            {user.isAdmin ? (
              <Link
                href="/admin"
                className="grid size-10 place-items-center rounded-full border border-gold/40 bg-ivory text-navy"
                aria-label="Administration öffnen"
              >
                <ShieldCheck aria-hidden="true" className="size-5" />
              </Link>
            ) : null}
            <Link
              href="/profil"
              className="grid size-10 place-items-center rounded-full bg-navy font-serif text-xs font-bold text-white"
              aria-label="Profil öffnen"
            >
              {user.initials}
            </Link>
          </div>
        </header>
        <main
          id="hauptinhalt"
          className="mx-auto min-h-dvh w-full max-w-[1480px] px-4 pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-7 sm:pt-10 lg:px-8 lg:py-10 xl:px-12"
        >
          {children}
        </main>
      </div>
      <MobileNavigation />
    </div>
  );
}
