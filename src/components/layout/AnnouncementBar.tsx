import { useTranslations } from "next-intl";

/**
 * Slim charcoal bar at the very top. The copy scrolls as a seamless
 * conveyor-belt marquee (left → right); the track holds two identical groups
 * so it loops without a jump. Each group repeats the message enough times to
 * fill wide screens. Hover pauses; reduced-motion users see it static.
 */
export function AnnouncementBar({ bundle = false }: { bundle?: boolean }) {
  const t = useTranslations("announcement");
  // The 3-for-€120 bundle leads the bar while it is on (Admin → Storefront).
  const message = bundle ? `${t("bundle")} · ${t("message")}` : t("message");
  // One group repeats the message so even a wide group exceeds the viewport;
  // the whole group is then duplicated for the seamless -50% → 0 loop.
  const group = Array.from({ length: 6 }, (_, i) => (
    // Screen readers get the message once; the visual repeats are hidden.
    <span key={i} className="px-8 whitespace-nowrap" aria-hidden={i > 0 || undefined}>
      {message}
    </span>
  ));
  return (
    <div className="band marquee bg-black text-white/70">
      <div className="marquee__track py-2 font-mono text-[10px] uppercase tracking-[0.22em]">
        <div className="flex shrink-0">{group}</div>
        <div className="flex shrink-0" aria-hidden>
          {group}
        </div>
      </div>
    </div>
  );
}
