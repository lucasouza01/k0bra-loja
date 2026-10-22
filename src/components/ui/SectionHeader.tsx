import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { ArrowRightIcon } from "./Icons";
import { cn } from "@/lib/cn";

type SectionHeaderProps = {
  eyebrow?: string;
  title: ReactNode;
  link?: { href: string; label: string };
  className?: string;
};

/** Consistent section heading: mono eyebrow, heavy display title, optional link. */
export function SectionHeader({ eyebrow, title, link, className }: SectionHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5",
        className,
      )}
    >
      <div>
        {eyebrow && <p className="eyebrow mb-3 text-mute">{eyebrow}</p>}
        <h2 className="display text-3xl text-ink sm:text-4xl md:text-[2.75rem]">{title}</h2>
      </div>
      {link && (
        <Link
          href={link.href}
          className="group inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.14em] text-ink transition-colors hover:text-mute"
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
