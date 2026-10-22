import { useTranslations } from "next-intl";

/**
 * Single slim announcement bar at the very top of every page. Copy comes from
 * the translations. Rendered as a server component.
 */
export function AnnouncementBar() {
  const t = useTranslations("announcement");
  return (
    <div className="bg-accent text-ink">
      <p className="mx-auto max-w-[1440px] px-4 py-1.5 text-center font-mono text-[11px] uppercase tracking-[0.14em] sm:text-xs">
        {t("message")}
      </p>
    </div>
  );
}
