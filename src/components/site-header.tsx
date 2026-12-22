"use client";

import { LayoutDashboard, Menu, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Logo } from "@/components/ui/logo";

export function SiteHeader() {
  const detail = usePathname() === "/weiterbildung";
  const page = detail ? "/weiterbildung" : "/";
  const navigation = [
    { label: "Der Kurs", href: "/weiterbildung" },
    { label: "Probelektion", href: page + "#probelektion" },
    { label: "Lernplattform", href: page + "#lernplattform" },
    { label: "Zertifikat", href: page + "#zertifikat" },
    { label: "Fragen", href: "/fragen" },
    { label: "Kontakt", href: "/kontakt" },
  ];
  const [authenticated, setAuthenticated] = useState(false);
  const mobileMenuRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    let active = true;
    const dismiss = (event: Event) => {
      const menu = mobileMenuRef.current;
      if (!menu?.open) return;
      if (event instanceof KeyboardEvent && event.key === "Escape") {
        menu.open = false;
        menu.querySelector("summary")?.focus();
      } else if (event.target instanceof Node && !menu.contains(event.target))
        menu.open = false;
    };
    document.addEventListener("keydown", dismiss);
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);

    void fetch("/api/auth/session", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return;
        const data = (await response.json().catch(() => ({}))) as {
          authenticated?: boolean;
        };
        if (active) setAuthenticated(data.authenticated === true);
      })
      .catch(() => undefined);

    return () => {
      active = false;
      document.removeEventListener("keydown", dismiss);
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, []);

  const accountHref = authenticated ? "/dashboard" : "/login";
  const accountLabel = authenticated ? "Dashboard" : "Login";
  const AccountIcon = authenticated ? LayoutDashboard : UserRound;
  const closeMobileMenu = () => {
    if (mobileMenuRef.current) mobileMenuRef.current.open = false;
  };

  return (
    <header className="sticky top-0 z-50 border-b border-line/80 bg-white/95 backdrop-blur-lg">
      <Container className="flex max-w-[1380px] min-h-16 md:min-h-20 items-center justify-between gap-3 py-2">
        <div className="sm:hidden">
          <Logo compact />
        </div>
        <div className="hidden sm:block">
          <Logo />
        </div>

        <nav
          className="hidden items-center gap-5 min-[1130px]:flex"
          aria-label="Hauptnavigation"
        >
          {navigation.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-[.86rem] py-3 font-semibold text-navy transition-colors hover:text-[#835629]"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <ButtonLink
            href={accountHref}
            variant="ghost"
            size="sm"
            className="min-h-11 rounded-full px-2 sm:px-4 min-[365px]:inline-flex hidden"
          >
            <AccountIcon className="size-4" aria-hidden="true" />
            {accountLabel}
          </ButtonLink>
          <ButtonLink
            href="/checkout"
            data-funnel-checkout="navigation"
            size="sm"
            className="min-h-11 rounded-full px-5 shadow-none sm:px-6"
          >
            <span className="sm:hidden">Buchen</span>
            <span className="hidden sm:inline">Kurs buchen</span>
          </ButtonLink>

          <details
            ref={mobileMenuRef}
            className="group relative min-[1130px]:hidden"
          >
            <summary
              className="grid size-11 cursor-pointer list-none place-items-center rounded-full border border-line bg-white text-navy transition-colors hover:bg-beige/40 marker:content-none [&::-webkit-details-marker]:hidden"
              aria-label="Menü öffnen"
            >
              <Menu className="size-5" aria-hidden="true" />
            </summary>
            <div className="absolute top-[calc(100%+0.7rem)] right-0 max-h-[calc(100dvh-6rem)] overflow-y-auto w-[min(19rem,calc(100vw-2.5rem))] rounded-2xl border border-line bg-white p-3 shadow-[0_24px_70px_rgba(29,39,51,0.18)]">
              <nav className="grid" aria-label="Mobile Navigation">
                {navigation.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={closeMobileMenu}
                    className="rounded-xl px-4 py-3 text-sm font-bold text-navy hover:bg-ivory"
                  >
                    {item.label}
                  </Link>
                ))}
                <Link
                  href={accountHref}
                  onClick={closeMobileMenu}
                  className="mt-1 flex items-center gap-2 border-t border-line px-4 pt-4 pb-3 text-sm font-bold text-navy"
                >
                  <AccountIcon className="size-4" aria-hidden="true" />
                  {authenticated ? "Dashboard" : "Teilnehmer-Login"}
                </Link>
              </nav>
            </div>
          </details>
        </div>
      </Container>
    </header>
  );
}
