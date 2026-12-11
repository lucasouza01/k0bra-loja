"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { signInAction, signUpAction, type AuthState } from "@/app/[locale]/(store)/account/actions";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Wordmark } from "@/components/layout/Wordmark";

const field =
  "h-11 w-full border border-white/[0.06] bg-white/[0.07] px-4 text-sm text-ink placeholder:text-faint transition-colors focus:border-white/25 focus:bg-white/[0.1] focus:outline-none";
const submit =
  "mt-2 flex h-11 w-full items-center justify-center bg-ink text-sm font-medium text-on-ink transition-opacity hover:opacity-90 disabled:opacity-50";

/**
 * Account portal (owner's reference image, Dec 2026): one frosted-glass card
 * centred on the dark page under a soft light beam — logo, title + one line,
 * filled fields with placeholders (labels kept for screen readers), a solid
 * light button and a "No account? Create one" switch underneath. Sign in and
 * Create account post to their own server actions; errors come back via
 * useActionState. On success the action redirects to /account.
 */
export function AccountPortal() {
  const t = useTranslations("account");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [signInState, signIn, signingIn] = useActionState<AuthState, FormData>(signInAction, { error: null });
  const [signUpState, signUp, signingUp] = useActionState<AuthState, FormData>(signUpAction, { error: null });

  const err = (code: string | null) => (code ? t(`errors.${code}`) : null);
  const error = mode === "signin" ? err(signInState.error) : err(signUpState.error);

  return (
    <div className="relative flex min-h-[78vh] items-center justify-center overflow-hidden px-4 py-14">
      {/* Soft light beam from the top right. */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 h-[560px] w-[900px] -translate-x-[15%] rotate-[18deg] bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.16),rgba(255,255,255,0.04)_40%,transparent_70%)] blur-2xl"
      />

      <div className="relative w-full max-w-[400px] border border-white/10 bg-white/[0.05] px-6 py-9 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)] backdrop-blur-xl sm:px-10 sm:py-11">
        <div className="flex flex-col items-center text-center">
          <Wordmark />
          <h1 className="mt-6 text-[22px] font-semibold tracking-tight text-ink">
            {mode === "signin" ? t("signIn") : t("createAccount")}
          </h1>
          <p className="mt-1.5 text-[13px] text-mute">{mode === "signin" ? t("signInLead") : t("signUpLead")}</p>
        </div>

        {mode === "signin" ? (
          <form action={signIn} className="mt-8 flex flex-col gap-3.5">
            <label className="block">
              <span className="sr-only">{t("email")}</span>
              <input name="email" type="email" autoComplete="email" required placeholder={t("emailPlaceholder")} className={field} />
            </label>
            <label className="block">
              <span className="sr-only">{t("password")}</span>
              <PasswordInput
                name="password"
                autoComplete="current-password"
                required
                placeholder={t("password")}
                className={field}
                showLabel={t("showPassword")}
                hideLabel={t("hidePassword")}
              />
            </label>
            {error && <p role="alert" className="text-[12px] text-[#f0817c]">{error}</p>}
            <button type="submit" disabled={signingIn} className={submit}>
              {signingIn ? t("pleaseWait") : t("signIn")}
            </button>
          </form>
        ) : (
          <form action={signUp} className="mt-8 flex flex-col gap-3.5">
            <label className="block">
              <span className="sr-only">{t("name")}</span>
              <input name="name" type="text" autoComplete="name" required placeholder={t("name")} className={field} />
            </label>
            <label className="block">
              <span className="sr-only">{t("email")}</span>
              <input name="email" type="email" autoComplete="email" required placeholder={t("emailPlaceholder")} className={field} />
            </label>
            <label className="block">
              <span className="sr-only">{t("password")}</span>
              <PasswordInput
                name="password"
                autoComplete="new-password"
                minLength={8}
                required
                placeholder={t("password")}
                aria-describedby="pw-hint"
                className={field}
                showLabel={t("showPassword")}
                hideLabel={t("hidePassword")}
              />
              <span id="pw-hint" className="mt-1.5 block text-left text-[11px] text-faint">
                {t("passwordHint")}
              </span>
            </label>
            <label className="flex items-start gap-2.5 text-left text-[12px] leading-relaxed text-mute">
              <input name="marketingOptIn" type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-current" />
              <span>{t("marketingOptIn")}</span>
            </label>
            {error && <p role="alert" className="text-[12px] text-[#f0817c]">{error}</p>}
            <button type="submit" disabled={signingUp} className={submit}>
              {signingUp ? t("pleaseWait") : t("createAccount")}
            </button>
          </form>
        )}

        <p className="mt-7 text-center text-[13px] text-mute">
          {mode === "signin" ? t("noAccount") : t("haveAccount")}{" "}
          <button
            type="button"
            onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
            className="font-medium text-ink underline-offset-4 hover:underline"
          >
            {mode === "signin" ? t("createAccount") : t("signIn")}
          </button>
        </p>

        <p className="mt-6 text-center text-[11px] leading-relaxed text-faint">{t("privacyNote")}</p>
      </div>
    </div>
  );
}
