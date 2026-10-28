import { Link } from "@/i18n/navigation";

/** Scrolling conveyor band under the hero (REPRESENT-style). Links to jerseys. */
export function HomeMarquee({ message }: { message: string }) {
  const group = Array.from({ length: 8 }, (_, i) => (
    <span key={i} className="whitespace-nowrap px-8">
      {message}
    </span>
  ));
  return (
    <Link href="/jerseys" className="band marquee block bg-ink text-on-ink">
      <div className="marquee__track py-3 font-mono text-[11px] uppercase tracking-[0.18em]">
        <div className="flex shrink-0">{group}</div>
        <div className="flex shrink-0" aria-hidden>
          {group}
        </div>
      </div>
    </Link>
  );
}
