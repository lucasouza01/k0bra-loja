"use client";

import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import { NAV_LINKS } from "@/lib/nav";
import { Container } from "@/components/ui/Container";
import { Wordmark } from "./Wordmark";
import { MobileMenu } from "./MobileMenu";
import { ThemeToggle } from "./ThemeToggle";
import { SearchBox } from "./SearchBox";
import { SearchIcon, UserIcon, CartIcon, MenuIcon, CloseIcon } from "@/components/ui/Icons";
import { useCart } from "@/cart/useCart";
import { cartCount, openCart } from "@/cart/store";

const iconBtn =
  "inline-flex h-10 w-10 items-center justify-center text-ink transition-colors hover:bg-cloud";

/**
 * Sticky top navigation. Wordmark left, listing links centred (desktop),
 * search / account / bag on the right. Search and account are UI-only in this
 * phase; the bag shows a static counter of 0. Links collapse into a full-screen
 * menu on mobile. Stays readable while scrolling (opaque paper + bottom border).
 */
export function Navbar({ isAdmin = false }: { isAdmin?: boolean }) {
  const t = useTranslations("nav");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const cart = useCart();
  const bagCount = cartCount(cart);

  // Transparent over the hero at the top of the page; gains a solid background
  // once the page is scrolled (or the search panel is open) for legibility.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const solid = scrolled || searchOpen;

  return (
    <header
      className={cn(
        "sticky top-0 z-50 transition-colors duration-300",
        solid
          ? "border-b border-line bg-paper/95 backdrop-blur"
          : "bg-gradient-to-b from-black/55 via-black/20 to-transparent",
      )}
    >
      <Container>
        <div className="flex h-16 items-center gap-4">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label={t("openMenu")}
              aria-expanded={mobileOpen}
              className={`${iconBtn} -ml-2 lg:hidden`}
            >
              <MenuIcon />
            </button>
            <Wordmark />
          </div>

          <nav aria-label={t("primary")} className="hidden flex-1 justify-center lg:flex">
            <ul className="flex items-center gap-8">
              {NAV_LINKS.map((link) => (
                <li key={link.key}>
                  <Link
                    href={`/${link.slug}`}
                    className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink transition-colors hover:text-mute"
                  >
                    {t(`links.${link.key}`)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="ml-auto flex items-center gap-0.5 lg:ml-0">
            {isAdmin && (
              <Link
                href="/admin"
                className="mr-1 hidden h-9 items-center border border-line-strong px-3 font-mono text-[11px] uppercase tracking-[0.12em] text-ink transition-colors hover:bg-ink hover:text-on-ink sm:inline-flex"
              >
                {t("admin")}
              </Link>
            )}
            <ThemeToggle className={iconBtn} />
            <button
              type="button"
              aria-label={t("search")}
              aria-expanded={searchOpen}
              onClick={() => setSearchOpen((v) => !v)}
              className={iconBtn}
            >
              {searchOpen ? <CloseIcon /> : <SearchIcon />}
            </button>
            <Link
              href="/account"
              aria-label={t("account")}
              className={`${iconBtn} hidden sm:inline-flex`}
            >
              <UserIcon />
            </Link>
            <button
              type="button"
              onClick={openCart}
              aria-label={t("cartLabel", { count: bagCount })}
              className={`${iconBtn} relative`}
            >
              <CartIcon />
              {bagCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute right-0.5 top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-ink px-1 font-mono text-[10px] font-bold leading-none text-on-ink"
                >
                  {bagCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </Container>

      {searchOpen && (
        <div className="border-t border-line bg-paper">
          <Container>
            <div className="py-4">
              <SearchBox autoFocus onNavigate={() => setSearchOpen(false)} />
            </div>
          </Container>
        </div>
      )}

      {mobileOpen && <MobileMenu onClose={() => setMobileOpen(false)} isAdmin={isAdmin} />}
    </header>
  );
}
