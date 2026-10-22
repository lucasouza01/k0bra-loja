import type { ElementType, ReactNode } from "react";
import { cn } from "@/lib/cn";

type ContainerProps = {
  children: ReactNode;
  className?: string;
  /** Render as a different element, e.g. `section` or `header`. Default `div`. */
  as?: ElementType;
};

/**
 * Horizontal page gutter + max width. The 16px side gutter grows on larger
 * screens; content is capped so lines stay readable on wide displays.
 */
export function Container({ children, className, as: Tag = "div" }: ContainerProps) {
  return (
    <Tag className={cn("mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-10", className)}>
      {children}
    </Tag>
  );
}
