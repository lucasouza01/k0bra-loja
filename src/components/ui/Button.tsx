import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost";
type Size = "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  // White accent, ink text — the main call to action.
  primary:
    "bg-accent text-ink border border-accent hover:bg-accent-dim hover:border-accent-dim",
  // Thin bone border on transparent — secondary actions.
  secondary:
    "bg-transparent text-bone border border-line-bright hover:border-bone hover:bg-ink-700",
  // Inline text link with an underline on hover.
  ghost:
    "bg-transparent text-bone border border-transparent px-0 underline-offset-4 hover:underline hover:text-accent",
};

const SIZES: Record<Size, string> = {
  md: "h-11 px-5 text-sm",
  lg: "h-14 px-7 text-base",
};

const BASE =
  "inline-flex items-center justify-center gap-2 font-mono uppercase tracking-[0.12em] font-medium transition-colors select-none disabled:opacity-50 disabled:pointer-events-none";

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

type ButtonAsLink = CommonProps & {
  /** When provided, the button renders as a locale-aware link. */
  href: string;
};

export type ButtonProps = ButtonAsButton | ButtonAsLink;

/**
 * Shared button. Renders a locale-aware `<Link>` when `href` is set, otherwise
 * a native `<button>`. Ghost variant drops horizontal padding so it reads as an
 * inline text link.
 */
export function Button(props: ButtonProps) {
  const { variant = "primary", size = "md", className, children } = props;
  const classes = cn(BASE, SIZES[size], VARIANTS[variant], className);

  if (props.href !== undefined) {
    return (
      <Link href={props.href} className={classes}>
        {children}
      </Link>
    );
  }

  // Strip component-only props, pass the rest through to the native button.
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
