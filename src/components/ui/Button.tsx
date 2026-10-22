import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "onDark" | "ghost";
type Size = "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  // Solid charcoal, the main CTA on light surfaces.
  primary: "bg-ink text-on-ink border border-ink hover:bg-ink-2",
  // Outlined charcoal on light surfaces.
  secondary: "bg-transparent text-ink border border-line-strong hover:bg-ink hover:text-on-ink",
  // Solid light button for use on charcoal sections.
  onDark: "bg-paper text-ink border border-paper hover:bg-cloud",
  // Inline text link with an animated underline.
  ghost: "bg-transparent text-ink border border-transparent px-0 underline underline-offset-[6px] decoration-1 hover:decoration-2",
};

const SIZES: Record<Size, string> = {
  md: "h-11 px-6 text-xs",
  lg: "h-14 px-8 text-sm",
};

const BASE =
  "inline-flex items-center justify-center gap-2 font-mono uppercase tracking-[0.14em] font-medium transition-colors select-none disabled:opacity-50 disabled:pointer-events-none";

type CommonProps = {
  variant?: Variant;
  size?: Size;
  className?: string;
  children: ReactNode;
};

type ButtonAsButton = CommonProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children"> & {
    href?: undefined;
  };

type ButtonAsLink = CommonProps & { href: string };

export type ButtonProps = ButtonAsButton | ButtonAsLink;

/** Shared button. Renders a locale-aware link when `href` is set. */
export function Button(props: ButtonProps) {
  const { variant = "primary", size = "md", className, children } = props;
  const classes = cn(BASE, variant !== "ghost" && SIZES[size], VARIANTS[variant], className);

  if (props.href !== undefined) {
    return (
      <Link href={props.href} className={classes}>
        {children}
      </Link>
    );
  }

  const rest = { ...props } as Record<string, unknown>;
  delete rest.variant;
  delete rest.size;
  delete rest.className;
  delete rest.children;
  delete rest.href;

  return (
    <button className={classes} {...(rest as ButtonHTMLAttributes<HTMLButtonElement>)}>
      {children}
    </button>
  );
}
