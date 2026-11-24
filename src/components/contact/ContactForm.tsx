"use client";

import { useState, useTransition } from "react";
import { submitContactAction } from "@/app/[locale]/(store)/contact/actions";

const field =
  "h-12 w-full border border-line-strong bg-card px-3.5 text-sm text-ink placeholder:text-faint focus:outline-none focus-visible:outline-2 focus-visible:outline-ink";
const labelCls = "flex flex-col gap-1.5";
const labelText = "font-mono text-[11px] uppercase tracking-[0.12em] text-mute";

/** Storefront contact form. Submissions are saved to the admin (Customer
 *  Service) — no email is sent. */
export function ContactForm() {
  const [form, setForm] = useState({ name: "", email: "", phone: "", message: "" });
  const [pending, start] = useTransition();
  const [status, setStatus] = useState<null | "ok" | "error">(null);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.email.includes("@") || !form.message.trim()) {
      setStatus("error");
      return;
    }
    start(async () => {
      try {
        const res = await submitContactAction(form);
        if (res.ok) {
          setStatus("ok");
          setForm({ name: "", email: "", phone: "", message: "" });
        } else {
          setStatus("error");
        }
      } catch {
        setStatus("error");
      }
    });
  }

  if (status === "ok") {
    return (
      <div className="border border-line bg-cloud p-6">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink">Mensagem enviada</p>
        <p className="mt-2 text-sm leading-relaxed text-mute">
          Obrigado! Recebemos a tua mensagem e respondemos o mais depressa possível.
        </p>
        <button
          type="button"
          onClick={() => setStatus(null)}
          className="mt-5 h-11 border border-line-strong px-5 font-mono text-[11px] uppercase tracking-[0.14em] text-ink transition-colors hover:bg-ink hover:text-on-ink"
        >
          Enviar outra
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <label className={labelCls}>
        <span className={labelText}>Nome</span>
        <input name="name" value={form.name} onChange={set("name")} className={field} placeholder="O teu nome" autoComplete="name" />
      </label>
      <label className={labelCls}>
        <span className={labelText}>Email *</span>
        <input name="email" type="email" required value={form.email} onChange={set("email")} className={field} placeholder="tu@email.com" autoComplete="email" />
      </label>
      <label className={labelCls}>
        <span className={labelText}>Telemóvel</span>
        <input name="phone" value={form.phone} onChange={set("phone")} className={field} placeholder="(opcional)" autoComplete="tel" />
      </label>
      <label className={labelCls}>
        <span className={labelText}>Mensagem *</span>
        <textarea
          name="message"
          required
          value={form.message}
          onChange={set("message")}
          rows={5}
          className="w-full border border-line-strong bg-card px-3.5 py-3 text-sm text-ink placeholder:text-faint focus:outline-none focus-visible:outline-2 focus-visible:outline-ink"
          placeholder="Em que podemos ajudar?"
        />
      </label>

      {status === "error" && (
        <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#b4231f]">
          Verifica o email e a mensagem e tenta novamente.
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="h-12 w-fit bg-ink px-7 font-mono text-[11px] uppercase tracking-[0.16em] text-on-ink transition-colors hover:bg-ink-2 disabled:opacity-50"
      >
        {pending ? "A enviar…" : "Enviar"}
      </button>
    </form>
  );
}
