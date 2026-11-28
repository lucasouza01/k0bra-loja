"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { signInAction, signUpAction, type AuthState } from "@/app/[locale]/(store)/account/actions";
import { cn } from "@/lib/cn";
import { PasswordInput } from "@/components/ui/PasswordInput";

const field =
  "h-12 w-full border border-line-strong bg-card px-3 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink";
const label = "flex flex-col gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-mute";

/**
 * Account portal: switch between a Sign In and a Create Account form. Each form
 * posts to its own server action; errors come back via useActionState and are
 * mapped to localised messages. On success the action redirects to /account.
 */
export function AccountPortal() {
  const t = useTranslations("account");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [signInState, signIn, signingIn] = useActionState<AuthState, FormData>(signInAction, { error: null });
  const [signUpState, signUp, signingUp] = useActionState<AuthState, FormData>(signUpAction, { error: null });

  const err = (code: string | null) => (code ? t(`errors.${code}`) : null);
  const tab = (m: "signin" | "signup", labelText: string) => (
    <button
      type="button"
      onClick={() => setMode(m)}
      aria-pressed={mode === m}
      className={cn(
        "flex-1 border-b-2 pb-3 font-mono text-xs uppercase tracking-[0.14em] transition-colors",
        mode === m ? "border-ink text-ink" : "border-transparent text-faint hover:text-ink",
      )}
    >
      {labelText}
    </button>
  );

  return (
    <div className="mx-auto w-full max-w-md border border-line bg-card p-6 sm:p-8">
      <div className="mb-8 flex gap-2">
        {tab("signin", t("signIn"))}
        {tab("signup", t("createAccount"))}
      </div>

      {mode === "signin" ? (
        <form action={signIn} className="flex flex-col gap-5">
          <label className={label}>
            {t("email")}
            <input name="email" type="email" autoComplete="email" required className={field} />
          </label>
          <label className={label}>
            {t("password")}
            <PasswordInput
              name="password"
              autoComplete="current-password"
              required
              className={field}
              showLabel={t("showPassword")}
              hideLabel={t("hidePassword")}
            />
          </label>
          {err(signInState.error) && (
            <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#b4231f]">{err(signInState.error)}</p>
          )}
          <button
            type="submit"
            disabled={signingIn}
            className="mt-1 flex h-12 items-center justify-center bg-ink font-mono text-xs uppercase tracking-[0.16em] text-on-ink transition-colors hover:bg-ink-2 disabled:opacity-50"
          >
            {signingIn ? t("pleaseWait") : t("signIn")}
          </button>
        </form>
      ) : (
        <form action={signUp} className="flex flex-col gap-5">
          <label className={label}>
            {t("name")}
            <input name="name" type="text" autoComplete="name" required className={field} />
          </label>
          <label className={label}>
            {t("email")}
            <input name="email" type="email" autoComplete="email" required className={field} />
          </label>
          <label className={label}>
            {t("password")}
            <PasswordInput
              name="password"
              autoComplete="new-password"
              minLength={8}
              required
              className={field}
              showLabel={t("showPassword")}
              hideLabel={t("hidePassword")}
            />
            <span className="font-sans text-[11px] normal-case tracking-normal text-faint">{t("passwordHint")}</span>
          </label>
          <label className="flex items-start gap-2.5 font-sans text-[12px] normal-case leading-relaxed tracking-normal text-mute">
            <input name="marketingOptIn" type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-current" />
            <span>{t("marketingOptIn")}</span>
          </label>
          {err(signUpState.error) && (
            <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#b4231f]">{err(signUpState.error)}</p>
          )}
          <button
            type="submit"
            disabled={signingUp}
            className="mt-1 flex h-12 items-center justify-center bg-ink font-mono text-xs uppercase tracking-[0.16em] text-on-ink transition-colors hover:bg-ink-2 disabled:opacity-50"
          >
            {signingUp ? t("pleaseWait") : t("createAccount")}
          </button>
        </form>
      )}

      <p className="mt-6 text-center text-[12px] leading-relaxed text-faint">{t("privacyNote")}</p>
    </div>
  );
}
