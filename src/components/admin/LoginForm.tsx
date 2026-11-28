"use client";

import { PasswordInput } from "@/components/ui/PasswordInput";
import { useActionState } from "react";
import { login, type LoginState } from "@/app/[locale]/(admin)/admin/login/actions";

const initial: LoginState = { error: null };

export function LoginForm() {
  const [state, formAction, pending] = useActionState(login, initial);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5">
        <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute">Email</span>
        <input
          name="email"
          type="email"
          required
          autoComplete="username"
          className="h-12 border border-line-strong bg-card px-3 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink"
        />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute">Password</span>
        <PasswordInput
          name="password"
          required
          autoComplete="current-password"
          showLabel="Show password"
          hideLabel="Hide password"
          className="h-12 border border-line-strong bg-card px-3 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink"
        />
      </label>

      {state.error && (
        <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#b4231f]">{state.error}</p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="mt-2 flex h-12 items-center justify-center bg-ink font-mono text-xs uppercase tracking-[0.16em] text-on-ink transition-colors hover:bg-ink-2 disabled:opacity-50"
      >
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
