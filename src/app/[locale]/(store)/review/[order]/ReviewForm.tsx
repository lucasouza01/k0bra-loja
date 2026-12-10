"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { submitReviewAction } from "./actions";
import { cn } from "@/lib/cn";

export function ReviewForm({ order, token, names, author: initialAuthor }: { order: string; token: string; names: string[]; author: string }) {
  const t = useTranslations("reviewForm");
  const [left, setLeft] = useState(names);
  const [productName, setProductName] = useState(names[0]);
  const [rating, setRating] = useState(0);
  const [author, setAuthor] = useState(initialAuthor);
  const [text, setText] = useState("");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, start] = useTransition();

  if (sent && left.length === 0) {
    return <p className="mt-8 border border-line p-5 text-ink">{t("thanks")}</p>;
  }

  const input = "mt-2 w-full border border-line-strong bg-card px-3 text-[15px] text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink";

  return (
    <form
      className="mt-8 space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        if (!rating) return setError(t("errors.rating"));
        start(async () => {
          const r = await submitReviewAction({ order, token, productName, rating, author, text, consent });
          if (!r.ok) return setError(t(`errors.${r.error}`));
          const rest = left.filter((n) => n !== productName);
          setLeft(rest);
          setSent(true);
          if (rest.length) {
            setProductName(rest[0]);
            setRating(0);
            setText("");
          }
        });
      }}
    >
      {sent && left.length > 0 && <p className="border border-line p-4 text-sm text-ink">{t("thanksMore")}</p>}

      {left.length > 1 ? (
        <label className="block">
          <span className="eyebrow text-mute">{t("product")}</span>
          <select value={productName} onChange={(e) => setProductName(e.target.value)} className={cn(input, "h-12")}>
            {left.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <p className="font-semibold text-ink">{productName}</p>
      )}

      <fieldset>
        <legend className="eyebrow text-mute">{t("rating")}</legend>
        <div className="mt-2 flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setRating(n)}
              aria-label={t("stars", { n })}
              aria-pressed={rating === n}
              className={cn("h-11 w-11 text-2xl leading-none transition-colors", n <= rating ? "text-ink" : "text-line")}
            >
              ★
            </button>
          ))}
        </div>
      </fieldset>

      <label className="block">
        <span className="eyebrow text-mute">{t("text")}</span>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          required
          minLength={10}
          maxLength={1000}
          rows={5}
          placeholder={t("textPlaceholder")}
          className={cn(input, "py-3")}
        />
      </label>

      <label className="block">
        <span className="eyebrow text-mute">{t("name")}</span>
        <input value={author} onChange={(e) => setAuthor(e.target.value)} required maxLength={40} className={cn(input, "h-12")} />
        <span className="mt-1 block text-[12px] text-faint">{t("nameHint")}</span>
      </label>

      <label className="flex items-start gap-3 text-[13px] leading-relaxed text-mute">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-[var(--color-ink)]" />
        <span>{t("consent")}</span>
      </label>

      {error && (
        <p role="alert" className="text-sm text-ink">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="flex h-14 w-full items-center justify-center bg-ink text-sm font-semibold text-on-ink transition-opacity disabled:opacity-60"
      >
        {pending ? t("sending") : t("submit")}
      </button>
    </form>
  );
}
