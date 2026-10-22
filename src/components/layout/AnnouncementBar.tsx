import { useTranslations } from "next-intl";

/** Slim charcoal announcement bar at the very top. Copy from translations. */
export function AnnouncementBar() {
  const t = useTranslations("announcement");
  return (
    <div className="bg-ink text-on-ink">
      <p className="mx-auto max-w-[1480px] px-4 py-2 text-center font-mono text-[11px] uppercase tracking-[0.16em]">
        {t("message")}
      </p>
    </div>
  );
}
