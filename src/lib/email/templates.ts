import "server-only";
import { createTranslator } from "next-intl";
import en from "../../../messages/en.json";
import pt from "../../../messages/pt.json";
import es from "../../../messages/es.json";
import fr from "../../../messages/fr.json";
import { formatPrice } from "@/data/catalog";
import { siteUrl } from "./provider";

const MESSAGES = { en, pt, es, fr } as const;
export type EmailLocale = keyof typeof MESSAGES;

export function emailLocale(locale: string | null | undefined): EmailLocale {
  return locale && locale in MESSAGES ? (locale as EmailLocale) : "en";
}

/** Translator for the `emails` namespace in the given locale. */
export function emailT(locale: EmailLocale) {
  // The four catalogues share one shape; type against English.
  return createTranslator({ locale, messages: MESSAGES[locale] as typeof en, namespace: "emails" });
}

/** Absolute, locale-aware store link (English is unprefixed). */
export function storeLink(locale: EmailLocale, path: string): string {
  return `${siteUrl()}${locale === "en" ? "" : `/${locale}`}${path}`;
}

export function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export type EmailOrder = {
  orderNumber: string;
  firstName: string;
  lastName: string;
  address: string;
  city: string;
  postal: string;
  country: string;
  subtotalEur: number;
  discountEur: number;
  items: {
    team: string;
    kit: string;
    size: string;
    quantity: number;
    priceEur: number;
    nameOnShirt?: string | null;
    numberOnShirt?: string | null;
  }[];
};

export type EmailContent = {
  locale: EmailLocale;
  greetingName?: string | null;
  heading: string;
  paragraphs: string[];
  /** Extra label/value rows shown under the text (e.g. tracking code). */
  facts?: { label: string; value: string }[];
  order?: EmailOrder;
  /** Show the order's line items (and totals unless `hideTotals`). */
  hideTotals?: boolean;
  cta?: { label: string; href: string };
  /** Marketing emails carry an unsubscribe link. */
  unsubscribeHref?: string;
};

const INK = "#141414";
const MUTE = "#595953";
const LINE = "#e2e0d8";
const PAPER = "#f6f5f1";

/** Build the HTML + plain-text bodies for one email. All dynamic text is escaped. */
export function renderEmail(c: EmailContent): { html: string; text: string } {
  const t = emailT(c.locale);
  const text: string[] = [];
  const html: string[] = [];

  if (c.greetingName) {
    const hi = t("common.hi", { name: c.greetingName });
    text.push(hi, "");
    html.push(`<p style="margin:0 0 16px;font-size:15px;color:${INK}">${esc(hi)}</p>`);
  }
  for (const p of c.paragraphs) {
    text.push(p, "");
    html.push(`<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:${MUTE}">${esc(p)}</p>`);
  }
  if (c.facts?.length) {
    html.push(`<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 20px;font-size:14px">`);
    for (const f of c.facts) {
      text.push(`${f.label}: ${f.value}`);
      html.push(
        `<tr><td style="padding:4px 16px 4px 0;color:${MUTE}">${esc(f.label)}</td><td style="padding:4px 0;color:${INK};font-weight:600">${esc(f.value)}</td></tr>`,
      );
    }
    html.push(`</table>`);
    text.push("");
  }

  if (c.order) {
    const o = c.order;
    const title = t("common.order", { order: o.orderNumber });
    text.push(title);
    html.push(
      `<p style="margin:8px 0 8px;font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:${INK};font-weight:700">${esc(title)}</p>`,
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid ${LINE};font-size:14px">`,
    );
    for (const i of o.items) {
      const print = [i.nameOnShirt, i.numberOnShirt].filter(Boolean).join(" ");
      const meta = [`${t("common.size")} ${i.size}`, `${t("common.kit")} ${i.kit}`, `${t("common.qty")} ${i.quantity}`];
      if (print) meta.push(`${t("common.print")} ${print}`);
      const line = formatPrice(i.priceEur * i.quantity);
      text.push(`- ${i.team} (${meta.join(", ")}) — ${line}`);
      html.push(
        `<tr><td style="padding:10px 0;border-bottom:1px solid ${LINE}"><div style="color:${INK};font-weight:600">${esc(i.team)}</div><div style="color:${MUTE};font-size:12px">${esc(meta.join(" · "))}</div></td><td align="right" style="padding:10px 0;border-bottom:1px solid ${LINE};color:${INK};white-space:nowrap">${esc(line)}</td></tr>`,
      );
    }
    if (!c.hideTotals) {
      const rows: [string, string, boolean][] = [];
      if (o.discountEur > 0) {
        rows.push([t("common.subtotal"), formatPrice(o.subtotalEur), false]);
        rows.push([t("common.discount"), `−${formatPrice(o.discountEur)}`, false]);
      }
      rows.push([t("common.total"), formatPrice(Math.max(0, o.subtotalEur - o.discountEur)), true]);
      for (const [label, value, strong] of rows) {
        text.push(`${label}: ${value}`);
        html.push(
          `<tr><td style="padding:8px 0;color:${strong ? INK : MUTE};font-weight:${strong ? 700 : 400}">${esc(label)}</td><td align="right" style="padding:8px 0;color:${INK};font-weight:${strong ? 700 : 400};white-space:nowrap">${esc(value)}</td></tr>`,
        );
      }
      const shipTo = `${o.firstName} ${o.lastName}`.trim() + `, ${o.address}, ${o.postal} ${o.city}, ${o.country}`;
      text.push("", `${t("common.shipTo")}: ${shipTo}`);
      html.push(
        `</table><p style="margin:16px 0 0;font-size:13px;line-height:1.5;color:${MUTE}"><strong style="color:${INK}">${esc(t("common.shipTo"))}:</strong> ${esc(shipTo)}</p>`,
      );
    } else {
      html.push(`</table>`);
    }
    text.push("");
  }

  if (c.cta) {
    text.push(`${c.cta.label}: ${c.cta.href}`, "");
    html.push(
      `<p style="margin:24px 0 0"><a href="${esc(c.cta.href)}" style="display:inline-block;background:${INK};color:${PAPER};text-decoration:none;font-size:13px;font-weight:600;letter-spacing:1px;text-transform:uppercase;padding:14px 24px">${esc(c.cta.label)}</a></p>`,
    );
  }

  const footer = t("common.footer");
  text.push("—", footer);
  let footerHtml = esc(footer);
  if (c.unsubscribeHref) {
    const u = t("common.unsubscribe");
    text.push(`${u}: ${c.unsubscribeHref}`);
    footerHtml += ` <a href="${esc(c.unsubscribeHref)}" style="color:${MUTE}">${esc(u)}</a>`;
  }

  const doc = `<!doctype html><html lang="${c.locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:${PAPER};font-family:Helvetica,Arial,sans-serif"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${PAPER}"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#ffffff;border:1px solid ${LINE}"><tr><td style="background:${INK};padding:20px 28px;color:${PAPER};font-size:20px;font-weight:800;letter-spacing:1px">K0bra</td></tr><tr><td style="padding:28px"><h1 style="margin:0 0 18px;font-size:22px;line-height:1.2;color:${INK};text-transform:uppercase">${esc(c.heading)}</h1>${html.join("")}</td></tr><tr><td style="padding:18px 28px;border-top:1px solid ${LINE};font-size:11px;line-height:1.5;color:${MUTE}">${footerHtml}</td></tr></table></td></tr></table></body></html>`;

  return { html: doc, text: text.join("\n") };
}
