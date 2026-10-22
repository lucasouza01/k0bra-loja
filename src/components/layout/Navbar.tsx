"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { NAV_LINKS } from "@/lib/nav";
import { Container } from "@/components/ui/Container";
import { Wordmark } from "./Wordmark";
import { LocaleCurrencySelector } from "./LocaleCurrencySelector";
import { MobileMenu } from "./MobileMenu";
import {
  SearchIcon,
  UserIcon,
  CartIcon,
  MenuIcon,
} from "@/components/ui/Icons";

const iconButton =
  "inline-flex h-10 w-10 items-center justify-center border border-transparent text-bone transition-colors hover:border-line-bright hover:text-accent";

/**
 * Fully sticky top navigation. Wordmark left, collection links centred (desktop),
 * utility icons right. On mobile the links collapse into a full-screen menu.
 * Search / account are UI-only placeholders in Phase 1; the cart shows a static
 * counter of 0.
 */
export function Navbar() {
  const t = useTranslations("nav");
  const [mobileOpen, setMobileOpen] = useState(false);
  const cartCount = 0;

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-ink/90 backdrop-blur-md">
      <Container as="div">
        <div className="flex h-16 items-center gap-4">
          {/* Left: hamburger (mobile) + wordmark */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label={t("openMenu")}
              aria-expanded={mobileOpen}
              className={`${iconButton} lg:hidden`}
            >
              <MenuIcon />
            </button>
            <Wordmark />
          </div>

          {/* Centre: collection links (desktop) */}
          <nav
            aria-label={t("primary")}
            className="hidden flex-1 justify-center lg:flex"
          >
            <ul className="flex items-center gap-7">
              {NAV_LINKS.map((link) => (
                <li key={link.key}>
                  <Link
                    href={`/${link.slug}`}
                    className="font-mono text-xs uppercase tracking-[0.14em] text-bone-dim transition-colors hover:text-accent"
                  >
                    {t(`links.${link.key}`)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Right: utilities */}
          <div className="ml-auto flex items-center gap-1 lg:ml-0">
            <button
              type="button"
              aria-label={t("search")}
              className={`${iconButton} hidden sm:inline-flex`}
            >
              <SearchIcon />
            </button>

            <LocaleCurrencySelector className="hidden sm:block" />

            <button
              type="button"
              aria-label={t("account")}
              className={`${iconButton} hidden sm:inline-flex`}
            >
              <UserIcon />
            </button>

            <button
              type="button"
              aria-label={t("cartLabel", { count: cartCount })}
              className={`${iconButton} relative`}
            >
              <CartIcon />
              <span
                aria-hidden="true"
                className="absolute -right-0.5 -top-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 font-mono text-[10px] font-bold leading-none text-ink"
              >
                {cartCount}
              </span>
            </button>
          </div>
        </div>
      </Container>

      {mobileOpen && <MobileMenu onClose={() => setMobileOpen(false)} />}
    </header>
  );
}
