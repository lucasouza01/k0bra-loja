"use client";

import { useState, type InputHTMLAttributes } from "react";
import { EyeIcon, EyeOffIcon } from "./Icons";
import { cn } from "@/lib/cn";

/**
 * Password field with a show / hide toggle (eye button inside the field).
 * Same props as a normal <input>; the type switches between "password" and
 * "text". The toggle has an accessible name and aria-pressed, and is a
 * type="button" so it never submits the form.
 */
export function PasswordInput({
  className,
  showLabel,
  hideLabel,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  /** Accessible name of the toggle when the password is hidden, e.g. "Show password". */
  showLabel: string;
  /** Accessible name of the toggle when the password is visible, e.g. "Hide password". */
  hideLabel: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <span className="relative block">
      <input
        {...props}
        type={visible ? "text" : "password"}
        // Don't let the browser "correct" a visible password.
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        className={cn(className, "pr-12")}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? hideLabel : showLabel}
        aria-pressed={visible}
        title={visible ? hideLabel : showLabel}
        className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-mute transition-colors hover:text-ink focus:outline-none focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ink"
      >
        {visible ? <EyeOffIcon width={18} height={18} /> : <EyeIcon width={18} height={18} />}
      </button>
    </span>
  );
}
