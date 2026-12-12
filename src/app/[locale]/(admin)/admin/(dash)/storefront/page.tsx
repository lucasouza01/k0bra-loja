import Link from "next/link";
import { moduleBySlug } from "@/lib/admin-nav";
import { listCategories } from "@/lib/categories";
import { getSettings } from "@/lib/settings";
import { ImageField } from "@/components/admin/ImageField";
import { PageHeader, Panel } from "../_components/ui";
import { updateMediaAction, updatePromoAction, updateHomeMediaAction, updateScratchAction, updatePriceDisplayAction, updateBundleAction } from "./actions";
import { DEFAULT_SCRATCH_CODE, listLeads } from "@/lib/scratch";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin — Storefront" };

export default async function StorefrontPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string }>;
}) {
  const mod = moduleBySlug("storefront")!;
  const { ok } = await searchParams;
  const [categories, settings, leads] = await Promise.all([
    listCategories(),
    getSettings(),
    listLeads(200).catch(() => ({ rows: [], total: 0, optedIn: 0 })),
  ]);

  return (
    <>
      <PageHeader module={mod} />

      {(ok === "media" || ok === "promo" || ok === "homemedia" || ok === "scratch" || ok === "prices" || ok === "bundle") && (
        <p className="mb-5 font-mono text-[12px] text-ink">Saved ✓</p>
      )}

      {/* Photos / hero image */}
      <Panel title="Photos — hero & store images">
        <p className="mb-4 text-[12px] leading-relaxed text-faint">
          Set the big image shown in the homepage hero. Paste a URL or upload a file. Leave it empty to use the default
          generated artwork. Product and collection photos are managed on each product / category.
        </p>
        <form action={updateMediaAction} className="max-w-md">
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute">Hero image — desktop</span>
          <div className="mt-2">
            <ImageField name="heroImageUrl" defaultValue={settings.heroImageUrl ?? ""} />
          </div>
          <span className="mt-6 block font-mono text-[11px] uppercase tracking-[0.12em] text-mute">
            Hero image — mobile <span className="text-faint">(optional; falls back to desktop)</span>
          </span>
          <div className="mt-2">
            <ImageField name="heroImageMobileUrl" defaultValue={settings.heroImageMobileUrl ?? ""} />
          </div>
          <label className="mt-6 block">
            <span className="block font-mono text-[11px] uppercase tracking-[0.12em] text-mute">
              Hero badge <span className="text-faint">(optional promo pill, e.g. “15% off new season”)</span>
            </span>
            <input
              name="heroBadge"
              defaultValue={settings.heroBadge ?? ""}
              maxLength={40}
              placeholder="Leave empty for no badge"
              className="mt-2 h-11 w-full border border-line-strong bg-card px-3 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink"
            />
          </label>
          <button
            type="submit"
            className="mt-4 inline-flex h-10 items-center bg-ink px-5 font-mono text-[11px] uppercase tracking-[0.1em] text-on-ink transition-colors hover:opacity-90"
          >
            Save hero image
          </button>
        </form>
      </Panel>

      {/* Homepage media & images — one place to set every homepage picture */}
      <div className="mt-6">
        <Panel title="Homepage media & images">
          <p className="mb-4 text-[12px] leading-relaxed text-faint">
            Set every homepage picture here — paste a URL or upload a file. Leave a field empty to hide that block or
            fall back to the default. (Product and category photos live on each product / category.)
          </p>
          <form action={updateHomeMediaAction} className="max-w-md">
            {/* Portrait feature block */}
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink">Feature block (below the first rail)</p>
            <p className="mb-2 mt-1 text-[11px] text-faint">A portrait image with a title and a short line of text. Empty image = hidden.</p>
            <span className="block font-mono text-[11px] uppercase tracking-[0.12em] text-mute">Portrait image</span>
            <div className="mt-2">
              <ImageField name="featureImageUrl" defaultValue={settings.featureImageUrl ?? ""} />
            </div>
            <label className="mt-3 block">
              <span className="block font-mono text-[11px] uppercase tracking-[0.12em] text-mute">Title</span>
              <input
                name="featureTitle"
                defaultValue={settings.featureTitle ?? ""}
                maxLength={80}
                className="mt-2 h-11 w-full border border-line-strong bg-card px-3 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink"
              />
            </label>
            <label className="mt-3 block">
              <span className="block font-mono text-[11px] uppercase tracking-[0.12em] text-mute">Short text</span>
              <textarea
                name="featureText"
                defaultValue={settings.featureText ?? ""}
                maxLength={240}
                rows={2}
                className="mt-2 w-full border border-line-strong bg-card px-3 py-2 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink"
              />
            </label>

            {/* Our Story collage */}
            <p className="mt-7 font-mono text-[11px] uppercase tracking-[0.12em] text-ink">Our Story collage</p>
            <p className="mb-2 mt-1 text-[11px] text-faint">Two photos; the second overlaps the top-right corner of the first.</p>
            <span className="block font-mono text-[11px] uppercase tracking-[0.12em] text-mute">Image 1 (back)</span>
            <div className="mt-2">
              <ImageField name="ourStoryImageUrl" defaultValue={settings.ourStoryImageUrl ?? ""} />
            </div>
            <span className="mt-3 block font-mono text-[11px] uppercase tracking-[0.12em] text-mute">Image 2 (front / corner)</span>
            <div className="mt-2">
              <ImageField name="ourStoryImage2Url" defaultValue={settings.ourStoryImage2Url ?? ""} />
            </div>

            {/* All-jerseys funnel tiles */}
            <p className="mt-7 font-mono text-[11px] uppercase tracking-[0.12em] text-ink">All-jerseys tiles (Clubs / Nations)</p>
            <p className="mb-2 mt-1 text-[11px] text-faint">The two image tiles on the /jerseys page. Nations has a built-in default.</p>
            <span className="block font-mono text-[11px] uppercase tracking-[0.12em] text-mute">Clubs tile image</span>
            <div className="mt-2">
              <ImageField name="browseClubsImageUrl" defaultValue={settings.browseClubsImageUrl ?? ""} />
            </div>
            <span className="mt-3 block font-mono text-[11px] uppercase tracking-[0.12em] text-mute">Nations tile image</span>
            <div className="mt-2">
              <ImageField name="browseNationsImageUrl" defaultValue={settings.browseNationsImageUrl ?? ""} />
            </div>

            {/* Collection cards ("Shop by collection") */}
            <p className="mt-7 font-mono text-[11px] uppercase tracking-[0.12em] text-ink">Shop-by-collection cards</p>
            <p className="mb-2 mt-1 text-[11px] text-faint">Cover photo per collection. Empty = a sample product photo is used.</p>
            {[
              { name: "catImgRetro", label: "Retro" },
              { name: "catImgNational", label: "National" },
              { name: "catImgSpecials", label: "Special" },
              { name: "catImgWindbreakers", label: "Windbreakers" },
            ].map((f) => (
              <div key={f.name} className="mt-3">
                <span className="block font-mono text-[11px] uppercase tracking-[0.12em] text-mute">{f.label}</span>
                <div className="mt-2">
                  <ImageField name={f.name} defaultValue={settings[f.name] ?? ""} />
                </div>
              </div>
            ))}

            {/* Footer logo GIF */}
            <p className="mt-7 font-mono text-[11px] uppercase tracking-[0.12em] text-ink">Footer logo (GIF)</p>
            <p className="mb-2 mt-1 text-[11px] text-faint">Replaces the big K0BRA wordmark at the bottom — e.g. a spinning 3D logo GIF.</p>
            <ImageField name="footerLogoGifUrl" defaultValue={settings.footerLogoGifUrl ?? ""} />

            <button
              type="submit"
              className="mt-5 inline-flex h-10 items-center bg-ink px-5 font-mono text-[11px] uppercase tracking-[0.1em] text-on-ink transition-colors hover:opacity-90"
            >
              Save homepage media
            </button>
          </form>
        </Panel>
      </div>

      {/* Automatic 3-for-€120 bundle */}
      <div className="mt-6">
        <Panel title="Promoção 3 por €120">
          <p className="mb-4 max-w-2xl text-[12px] leading-relaxed text-faint">
            Automática, sem código: cada 3 peças no saco ficam a €120 (nome/número +€3 à parte). Não junta com códigos —
            vale o desconto maior.
          </p>
          <form action={updateBundleAction} className="max-w-md">
            <label className="flex items-center gap-2.5">
              <input
                name="bundle3for120"
                type="checkbox"
                defaultChecked={settings.bundle3for120 !== "off"}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              <span className="text-[13px] text-ink">Ligada</span>
            </label>
            <button
              type="submit"
              className="mt-5 inline-flex h-10 items-center bg-ink px-5 font-mono text-[11px] uppercase tracking-[0.1em] text-on-ink transition-colors hover:opacity-90"
            >
              Guardar
            </button>
          </form>
        </Panel>
      </div>

      {/* Price display: compare-at / SALE marks */}
      <div className="mt-6">
        <Panel title="Preços riscados / SALE">
          <p className="mb-4 max-w-2xl text-[12px] leading-relaxed text-faint">
            Desligado (recomendado): a loja mostra só o preço que se paga (€45), sem €80 riscado, &ldquo;SALE&rdquo; nem
            &ldquo;−44%&rdquo;. Um desconto que nunca acaba não é um desconto — e na UE o preço riscado tem de ser o mais
            baixo dos últimos 30 dias. Liga só numa promoção real e temporária. Não muda nenhum preço.
          </p>
          <form action={updatePriceDisplayAction} className="max-w-md">
            <label className="flex items-center gap-2.5">
              <input
                name="showSaleMarks"
                type="checkbox"
                defaultChecked={settings.showSaleMarks === "on"}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              <span className="text-[13px] text-ink">Mostrar preço riscado e SALE</span>
            </label>
            <button
              type="submit"
              className="mt-5 inline-flex h-10 items-center bg-ink px-5 font-mono text-[11px] uppercase tracking-[0.1em] text-on-ink transition-colors hover:opacity-90"
            >
              Guardar
            </button>
          </form>
        </Panel>
      </div>

      {/* Scratch-card popup */}
      <div className="mt-6">
        <Panel
          title="Scratch-card popup"
          right={
            <a href="/api/admin/leads" download className="font-mono text-[11px] uppercase tracking-[0.1em] text-mute hover:text-ink">
              Download emails (CSV) →
            </a>
          }
        >
          <p className="mb-4 max-w-2xl text-[12px] leading-relaxed text-faint">
            New visitors see a card to scratch → the offer → they leave their email (marketing consent is a separate,
            unticked box) → they get the code, with &ldquo;Add to my bag&rdquo;. Everyone gets the same offer — it&rsquo;s
            never presented as luck. Shown once after ~5 s; never on checkout/account. The default code{" "}
            <span className="font-mono text-ink">{DEFAULT_SCRATCH_CODE}</span> (free shipping with 2+ items) is created
            automatically; to offer something else, create the code in Discounts and type it here. While this is on,
            the older &ldquo;Welcome offer popup&rdquo; below stays hidden.
          </p>
          <form action={updateScratchAction} className="max-w-md">
            <label className="flex items-center gap-2.5">
              <input
                name="scratchEnabled"
                type="checkbox"
                defaultChecked={settings.scratchEnabled !== "off"}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              <span className="text-[13px] text-ink">Show the scratch-card popup</span>
            </label>
            <label className="mt-4 block">
              <span className="block font-mono text-[11px] uppercase tracking-[0.12em] text-mute">
                Code it reveals <span className="text-faint">(empty = {DEFAULT_SCRATCH_CODE})</span>
              </span>
              <input
                name="scratchCode"
                defaultValue={settings.scratchCode ?? ""}
                maxLength={40}
                placeholder={DEFAULT_SCRATCH_CODE}
                className="mt-2 h-11 w-full border border-line-strong bg-card px-3 font-mono text-sm uppercase tracking-[0.1em] text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink"
              />
            </label>
            <span className="mt-4 block font-mono text-[11px] uppercase tracking-[0.12em] text-mute">
              Banner image <span className="text-faint">(optional, top of the popup)</span>
            </span>
            <div className="mt-2">
              <ImageField name="scratchImageUrl" defaultValue={settings.scratchImageUrl ?? ""} />
            </div>
            <button
              type="submit"
              className="mt-4 inline-flex h-10 items-center bg-ink px-5 font-mono text-[11px] uppercase tracking-[0.1em] text-on-ink transition-colors hover:opacity-90"
            >
              Save scratch card
            </button>
          </form>

          <div className="mt-8 border-t border-line pt-5">
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute">
              Emails collected: {leads.total} · agreed to marketing: {leads.optedIn}
            </p>
            {leads.rows.length > 0 && (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[520px] text-[13px]">
                  <thead>
                    <tr className="border-b border-line text-left font-mono text-[10px] uppercase tracking-[0.12em] text-faint">
                      <th className="py-2 pr-3 font-normal">Email</th>
                      <th className="py-2 pr-3 font-normal">Marketing</th>
                      <th className="py-2 pr-3 font-normal">Code</th>
                      <th className="py-2 pr-3 font-normal">Country</th>
                      <th className="py-2 font-normal">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {leads.rows.slice(0, 25).map((l) => (
                      <tr key={l.id}>
                        <td className="py-2 pr-3 text-ink">{l.email}</td>
                        <td className="py-2 pr-3 text-mute">{l.marketingOptIn ? "Yes" : "No"}</td>
                        <td className="py-2 pr-3 font-mono text-mute">{l.code ?? "—"}</td>
                        <td className="py-2 pr-3 text-mute">{l.country ?? "—"}</td>
                        <td className="py-2 font-mono text-[11px] text-faint">{new Date(l.createdAt).toISOString().slice(0, 10)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {leads.total > 25 && <p className="mt-2 text-[12px] text-faint">Showing the latest 25 — download the CSV for all.</p>}
              </div>
            )}
          </div>
        </Panel>
      </div>

      {/* Welcome-offer popup */}
      <div className="mt-6">
        <Panel title="Welcome offer popup">
          <p className="mb-4 text-[12px] leading-relaxed text-faint">
            A one-time popup shown to new visitors. It reveals a discount <strong>code</strong> to copy — it does not
            collect email (the store has no email sending), so nothing is implied that can’t be delivered. Leave the
            <strong> title empty</strong> to disable the popup. Use a code you created in the Discounts module.
          </p>
          <form action={updatePromoAction} className="max-w-md">
            <label className="block">
              <span className="block font-mono text-[11px] uppercase tracking-[0.12em] text-mute">
                Title <span className="text-faint">(empty = popup off)</span>
              </span>
              <input
                name="promoPopupTitle"
                defaultValue={settings.promoPopupTitle ?? ""}
                maxLength={60}
                placeholder="e.g. Unlock 10% off"
                className="mt-2 h-11 w-full border border-line-strong bg-card px-3 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink"
              />
            </label>
            <label className="mt-4 block">
              <span className="block font-mono text-[11px] uppercase tracking-[0.12em] text-mute">Subtext</span>
              <textarea
                name="promoPopupText"
                defaultValue={settings.promoPopupText ?? ""}
                maxLength={200}
                rows={2}
                placeholder="Join the drop list for early access to new kits."
                className="mt-2 w-full border border-line-strong bg-card px-3 py-2 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink"
              />
            </label>
            <label className="mt-4 block">
              <span className="block font-mono text-[11px] uppercase tracking-[0.12em] text-mute">
                Discount code <span className="text-faint">(must exist in Discounts)</span>
              </span>
              <input
                name="promoPopupCode"
                defaultValue={settings.promoPopupCode ?? ""}
                maxLength={40}
                placeholder="WELCOME10"
                className="mt-2 h-11 w-full border border-line-strong bg-card px-3 font-mono text-sm uppercase tracking-[0.1em] text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink"
              />
            </label>
            <span className="mt-4 block font-mono text-[11px] uppercase tracking-[0.12em] text-mute">
              Image <span className="text-faint">(optional, shown beside the text)</span>
            </span>
            <div className="mt-2">
              <ImageField name="promoPopupImageUrl" defaultValue={settings.promoPopupImageUrl ?? ""} />
            </div>
            <button
              type="submit"
              className="mt-4 inline-flex h-10 items-center bg-ink px-5 font-mono text-[11px] uppercase tracking-[0.1em] text-on-ink transition-colors hover:opacity-90"
            >
              Save popup
            </button>
          </form>
        </Panel>
      </div>

      <div className="mt-6">
        <Panel
          title="Categories"
          right={
            <Link href="/admin/categories" className="font-mono text-[11px] uppercase tracking-[0.1em] text-mute hover:text-ink">
              Manage →
            </Link>
          }
        >
          <p className="mb-4 text-[12px] leading-relaxed text-faint">
            {categories.length} categories. Create, rename, reorder or remove them in the Categories module.
          </p>
          <ul className="flex flex-wrap gap-2">
            {categories.map((c) => (
              <li
                key={c.id}
                className="border border-line px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.1em] text-ink"
              >
                {c.label}
                {!c.active && <span className="ml-2 text-faint">(hidden)</span>}
              </li>
            ))}
          </ul>
          <Link
            href="/admin/categories"
            className="mt-5 inline-flex h-10 items-center bg-ink px-5 font-mono text-[11px] uppercase tracking-[0.1em] text-on-ink transition-colors hover:opacity-90"
          >
            Manage categories
          </Link>
        </Panel>
      </div>

      <div className="mt-8 border border-dashed border-line-strong bg-cloud p-5">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink">More content editing — planned</p>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-mute">
          Editing banners, featured products, navigation and footer text from here (with a preview before publishing)
          is the next step. Brand lines stay fixed in English per the brand guide.
        </p>
      </div>
    </>
  );
}
