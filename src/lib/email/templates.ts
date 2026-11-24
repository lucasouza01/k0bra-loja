import "server-only";
import { createTranslator } from "next-intl";
import en from "../../../messages/en.json";
import pt from "../../../messages/pt.json";
import es from "../../../messages/es.json";
import fr from "../../../messages/fr.json";
import { formatPrice, formatCents } from "@/data/catalog";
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
  shippingEur?: number;
  items: {
    team: string;
    kit: string;
    size: string;
    quantity: number;
    priceEur: number;
    nameOnShirt?: string | null;
    numberOnShirt?: string | null;
    /** Real product photo (primary), shown as a thumbnail when present. */
    imageUrl?: string | null;
    /** Kit primary colour — used as the thumbnail fallback tint. */
    color?: string | null;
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
  /** Highlighted discount-code box (e.g. a next-order reward or recovery offer). */
  coupon?: { code: string; note: string };
  /** Marketing emails carry an unsubscribe link. */
  unsubscribeHref?: string;
};

const INK = "#141414";
const MUTE = "#6b6a63";
const FAINT = "#9a988f";
const LINE = "#eceae6";
const PAPER = "#e8e6e3"; // soft light-grey app background
const CARD = "#ffffff";
const SOFT = "#f5f4f1"; // light panel (order summary)
const ON_INK = "#f3f1ea";
const SHADOW = "0 12px 32px rgba(20,20,20,0.07)";
const SOFT_SHADOW = "0 6px 18px rgba(20,20,20,0.05)";
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";

/** Build the HTML + plain-text bodies for one email. All dynamic text is escaped. */
export function renderEmail(c: EmailContent): { html: string; text: string } {
  const t = emailT(c.locale);
  const text: string[] = [];
  const body: string[] = [];

  if (c.greetingName) {
    const hi = t("common.hi", { name: c.greetingName });
    text.push(hi, "");
    body.push(`<p style="margin:0 0 14px;font-size:16px;line-height:1.5;color:${INK}">${esc(hi)}</p>`);
  }
  for (const p of c.paragraphs) {
    text.push(p, "");
    body.push(`<p style="margin:0 0 14px;font-size:15px;line-height:1.65;color:${MUTE}">${esc(p)}</p>`);
  }

  if (c.coupon) {
    text.push(`${c.coupon.note}: ${c.coupon.code}`, "");
    body.push(
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0"><tr>` +
        `<td align="center" style="padding:18px;border:1px dashed ${INK};border-radius:14px;background:${SOFT}">` +
        `<div style="font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:${FAINT};font-weight:700">${esc(c.coupon.note)}</div>` +
        `<div style="margin-top:8px;font-size:22px;letter-spacing:3px;font-weight:800;color:${INK}">${esc(c.coupon.code)}</div>` +
        `</td></tr></table>`,
    );
  }

  if (c.facts?.length) {
    body.push(
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0 4px;border-collapse:separate">`,
    );
    for (const f of c.facts) {
      text.push(`${f.label}: ${f.value}`);
      body.push(
        `<tr><td style="padding:9px 0;border-bottom:1px solid ${LINE};font-size:13px;color:${MUTE}">${esc(f.label)}</td><td align="right" style="padding:9px 0;border-bottom:1px solid ${LINE};font-size:13px;color:${INK};font-weight:600">${esc(f.value)}</td></tr>`,
      );
    }
    body.push(`</table>`);
    text.push("");
  }

  if (c.order) {
    const o = c.order;
    text.push(t("common.order", { order: o.orderNumber }));
    const rows: string[] = [
      `<tr><td colspan="3" style="padding:0 0 12px;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${FAINT};font-weight:700">${esc(
        t("common.order", { order: o.orderNumber }),
      )}</td></tr>`,
    ];
    for (const i of o.items) {
      const print = [i.nameOnShirt, i.numberOnShirt].filter(Boolean).join(" ");
      const meta = [`${t("common.size")} ${i.size}`, `${t("common.kit")} ${i.kit}`, `${t("common.qty")} ${i.quantity}`];
      if (print) meta.push(`${t("common.print")} ${print}`);
      const line = formatPrice(i.priceEur * i.quantity);
      text.push(`- ${i.team} (${meta.join(", ")}) — ${line}`);
      const thumbInner = i.imageUrl
        ? `<img src="${esc(i.imageUrl)}" width="56" height="56" alt="" style="display:block;width:56px;height:56px;border-radius:14px;object-fit:cover" />`
        : `<div style="width:56px;height:56px;border-radius:14px;background:${esc(i.color || SOFT)}"></div>`;
      rows.push(
        `<tr>` +
          `<td valign="top" style="padding:12px 14px 12px 0;border-top:1px solid ${LINE};width:56px">${thumbInner}</td>` +
          `<td valign="middle" style="padding:12px 0;border-top:1px solid ${LINE}"><div style="font-size:14px;color:${INK};font-weight:600">${esc(
            i.team,
          )}</div><div style="margin-top:3px;font-size:12px;color:${FAINT}">${esc(meta.join(" · "))}</div></td>` +
          `<td align="right" valign="middle" style="padding:12px 0;border-top:1px solid ${LINE};font-size:14px;color:${INK};white-space:nowrap">${esc(line)}</td>` +
          `</tr>`,
      );
    }
    if (!c.hideTotals) {
      const shippingCents = o.shippingEur ?? 0; // stored cents
      const totals: [string, string, boolean][] = [];
      if (o.discountEur > 0 || shippingCents > 0) {
        totals.push([t("common.subtotal"), formatPrice(o.subtotalEur), false]);
        if (o.discountEur > 0) totals.push([t("common.discount"), `−${formatPrice(o.discountEur)}`, false]);
        totals.push([t("common.shipping"), shippingCents === 0 ? t("common.free") : formatCents(shippingCents), false]);
      }
      totals.push([t("common.total"), formatPrice(Math.max(0, o.subtotalEur - o.discountEur) + shippingCents / 100), true]);
      totals.forEach(([label, value, strong], idx) => {
        text.push(`${label}: ${value}`);
        rows.push(
          `<tr><td colspan="2" style="padding:${idx === 0 ? "12px 0 6px" : "6px 0"};${idx === 0 ? `border-top:2px solid ${INK};` : ""}font-size:${strong ? "15px" : "13px"};color:${strong ? INK : MUTE};font-weight:${strong ? 700 : 400}">${esc(label)}</td><td align="right" style="padding:${idx === 0 ? "12px 0 6px" : "6px 0"};${idx === 0 ? `border-top:2px solid ${INK};` : ""}font-size:${strong ? "15px" : "13px"};color:${INK};font-weight:${strong ? 700 : 400};white-space:nowrap">${esc(value)}</td></tr>`,
        );
      });
    }
    body.push(
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0 4px;background:${SOFT};border:1px solid ${LINE};border-radius:18px;box-shadow:${SOFT_SHADOW}"><tr><td style="padding:22px 24px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows.join(
        "",
      )}</table></td></tr></table>`,
    );
    if (!c.hideTotals) {
      const shipTo = `${o.firstName} ${o.lastName}`.trim() + `, ${o.address}, ${o.postal} ${o.city}, ${o.country}`;
      text.push("", `${t("common.shipTo")}: ${shipTo}`);
      body.push(
        `<p style="margin:14px 2px 0;font-size:13px;line-height:1.55;color:${MUTE}"><span style="display:block;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:${FAINT};font-weight:700">${esc(
          t("common.shipTo"),
        )}</span>${esc(shipTo)}</p>`,
      );
    }
    text.push("");
  }

  if (c.cta) {
    text.push(`${c.cta.label}: ${c.cta.href}`, "");
    body.push(
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:28px 0 4px"><tr><td style="border-radius:999px;background:${INK};box-shadow:${SOFT_SHADOW}" align="center"><a href="${esc(
        c.cta.href,
      )}" style="display:block;border-radius:999px;background:${INK};color:${ON_INK};text-decoration:none;font-family:${FONT};font-size:14px;font-weight:700;letter-spacing:0.3px;padding:17px 34px">${esc(
        c.cta.label,
      )}</a></td></tr></table>`,
    );
  }

  // Footer: quick links, brand line, unsubscribe, copyright.
  const nav = [
    { label: t("common.shop"), href: storeLink(c.locale, "/jerseys") },
    { label: t("common.account"), href: storeLink(c.locale, "/account") },
    { label: t("common.help"), href: storeLink(c.locale, "/faq") },
  ].filter((l) => l.href);
  const navHtml = nav
    .map(
      (l) =>
        `<a href="${esc(l.href)}" style="color:${MUTE};text-decoration:none;font-size:11px;letter-spacing:1.5px;text-transform:uppercase">${esc(
          l.label,
        )}</a>`,
    )
    .join(`<span style="color:${LINE};padding:0 10px">·</span>`);

  const footer = t("common.footer");
  text.push("—", footer);
  let subHtml = "";
  if (c.unsubscribeHref) {
    const u = t("common.unsubscribe");
    text.push(`${u}: ${c.unsubscribeHref}`);
    subHtml = `<p style="margin:10px 0 0"><a href="${esc(c.unsubscribeHref)}" style="color:${FAINT};font-size:11px">${esc(u)}</a></p>`;
  }
  const year = new Date().getFullYear();

  const doc =
    `<!doctype html><html lang="${c.locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>` +
    `<body style="margin:0;padding:0;background:${PAPER};font-family:${FONT}">` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${PAPER}"><tr><td align="center" style="padding:28px 14px">` +
    `<table role="presentation" width="564" cellpadding="0" cellspacing="0" style="max-width:564px;width:100%;background:${CARD};border:1px solid ${LINE};border-radius:26px;overflow:hidden;box-shadow:${SHADOW}">` +
    // Header — clean white top with the wordmark (app-style, no dark band)
    `<tr><td style="padding:28px 32px 20px;border-bottom:1px solid ${LINE}" align="center">` +
    `<div style="font-size:22px;font-weight:800;letter-spacing:4px;color:${INK}">K0BRA</div>` +
    `<div style="margin-top:6px;font-size:10px;letter-spacing:2.5px;text-transform:uppercase;color:${FAINT}">Built for the love of the game</div>` +
    `</td></tr>` +
    // Content
    `<tr><td style="padding:32px 32px 30px">` +
    `<h1 style="margin:0 0 18px;font-size:22px;line-height:1.2;letter-spacing:-0.3px;color:${INK};font-weight:800">${esc(
      c.heading,
    )}</h1>${body.join("")}</td></tr>` +
    // Footer
    `<tr><td style="padding:24px 32px;background:${SOFT};border-top:1px solid ${LINE}" align="center">` +
    (navHtml ? `<p style="margin:0 0 12px">${navHtml}</p>` : "") +
    `<p style="margin:0;font-size:11px;line-height:1.6;color:${FAINT}">${esc(footer)}</p>` +
    subHtml +
    `<p style="margin:10px 0 0;font-size:11px;color:${FAINT}">© ${year} K0bra · k0bra.store</p>` +
    `</td></tr>` +
    `</table></td></tr></table></body></html>`;

  return { html: doc, text: text.join("\n") };
}
