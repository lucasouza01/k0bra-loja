import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { JerseyGraphic } from "./JerseyGraphic";
import { Badge } from "./Badge";
import { formatPrice, type CategoryId, type Jersey } from "@/data/catalog";

/** Category id -> listing slug (cards link to the listing as a placeholder PDP). */
const CAT_SLUG: Record<CategoryId, string> = {
  club: "clubs",
  national: "national-teams",
  retro: "retro",
  training: "training",
};

/**
 * Jersey product card: original jersey graphic on a neutral backdrop, team name,
 * kit label, size run and price, with a subtle hover zoom. Links to the relevant
 * listing (stands in for a future product detail page).
 */
export function JerseyCard({ jersey }: { jersey: Jersey }) {
  const t = useTranslations("product");
  const tkit = useTranslations("kit");

  return (
    <article className="group">
      <Link href={`/${CAT_SLUG[jersey.category]}`} className="block focus-visible:outline-none">
        <div className="relative aspect-[4/5] overflow-hidden border border-line bg-cloud">
          <JerseyGraphic
            colorway={jersey.colorway}
            seed={jersey.id}
            className="h-full w-full p-6 transition-transform duration-500 ease-out group-hover:scale-[1.05]"
          />
          {jersey.isNew && (
            <div className="absolute left-3 top-3">
              <Badge tone="solid">{t("new")}</Badge>
            </div>
          )}
          <div className="absolute right-3 top-3">
            <Badge tone="muted">{tkit(jersey.kit)}</Badge>
          </div>
        </div>

        <div className="flex items-start justify-between gap-3 pt-4">
          <div>
            <h3 className="text-sm font-semibold leading-snug text-ink">{jersey.team}</h3>
            <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.1em] text-faint">
              {t("jersey")} · {jersey.sizes.join(" ")}
            </p>
          </div>
          <span className="shrink-0 font-mono text-sm text-ink">
            {formatPrice(jersey.priceEur)}
          </span>
        </div>
      </Link>
    </article>
  );
}
