import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { ArrowRightIcon } from "./Icons";
import { cn } from "@/lib/cn";

type SectionHeaderProps = {
  /** Small mono eyebrow above the title. */
  eyebrow?: string;
  title: ReactNode;
  /** Optional "view all" style link on the right. */
  link?: { href: string; label: string };
  className?: string;
};

/** Consistent section heading: mono eyebrow, condensed display title, optional link. */
export function SectionHeader({ eyebrow, title, link, className }: SectionHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4",
        className,
      )}
    >
      <div>
        {eyebrow && (
          <p className="mb-2 font-mono text-xs uppercase tracking-[0.2em] text-bone-dim">
            {eyebrow}
          </p>
        )}
        <h2 className="display text-3xl sm:text-4xl md:text-5xl text-bone">{title}</h2>
      </div>
      {link && (
        <Link
          href={link.href}
          className="group inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.14em] text-bone-dim transition-colors hover:text-accent"
        >
          {link.label}
          <ArrowRightIcon
            width={16}
            height={16}
            className="transition-transform group-hover:translate-x-1"
          />
        </Link>
      )}
    </div>
  );
}
