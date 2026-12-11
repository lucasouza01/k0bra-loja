import { formatPrice } from "@/data/catalog";
import type { DayPoint } from "@/lib/analytics";

/**
 * Area chart of revenue received per day (pure SVG, no client JS, real data). Bars
 * behind it show the order count. Shows an empty state when there's no activity.
 */
export function OrdersChart({ data }: { data: DayPoint[] }) {
  const W = 760;
  const H = 240;
  const padX = 16;
  const padTop = 16;
  const padBottom = 28;
  const innerW = W - padX * 2;
  const innerH = H - padTop - padBottom;

  const maxVal = Math.max(1, ...data.map((d) => d.valueEur));
  const maxOrders = Math.max(1, ...data.map((d) => d.orders));
  const totalOrders = data.reduce((s, d) => s + d.orders, 0);

  const n = data.length;
  const step = innerW / Math.max(1, n - 1);
  const x = (i: number) => padX + i * step;
  const y = (v: number) => padTop + innerH - (v / maxVal) * innerH;

  const linePts = data.map((d, i) => `${x(i)},${y(d.valueEur)}`).join(" ");
  const areaPts = `${padX},${padTop + innerH} ${linePts} ${padX + innerW},${padTop + innerH}`;

  const barW = Math.min(26, (innerW / n) * 0.5);

  if (totalOrders === 0) {
    return (
      <div className="flex h-[240px] flex-col items-center justify-center gap-1 text-center">
        <p className="font-mono text-[12px] uppercase tracking-[0.12em] text-faint">Sem encomendas nos últimos {n} dias</p>
        <p className="text-[12px] text-faint">A receita aparece aqui quando houver encomendas pagas.</p>
      </div>
    );
  }

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-[240px] w-full" preserveAspectRatio="none" role="img" aria-label="Receita recebida por dia">
        <defs>
          <linearGradient id="oc-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.22" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* horizontal gridlines */}
        {[0, 0.5, 1].map((f) => (
          <line
            key={f}
            x1={padX}
            x2={padX + innerW}
            y1={padTop + innerH * f}
            y2={padTop + innerH * f}
            stroke="var(--color-line)"
            strokeWidth={1}
          />
        ))}

        {/* order-count bars (muted, behind the line) */}
        {data.map((d, i) => {
          const h = (d.orders / maxOrders) * innerH;
          return (
            <rect
              key={d.date}
              x={x(i) - barW / 2}
              y={padTop + innerH - h}
              width={barW}
              height={h}
              rx={3}
              fill="var(--accent)"
              opacity={0.12}
            >
              <title>{`${d.label}: ${d.orders} encomenda${d.orders === 1 ? "" : "s"} · ${formatPrice(d.valueEur)}`}</title>
            </rect>
          );
        })}

        {/* value area + line */}
        <polygon points={areaPts} fill="url(#oc-area)" />
        <polyline points={linePts} fill="none" stroke="var(--accent)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {data.map((d, i) => (
          <circle key={d.date} cx={x(i)} cy={y(d.valueEur)} r={2.5} fill="var(--accent)" />
        ))}
      </svg>

      {/* x labels: first, middle, last */}
      <div className="mt-1 flex justify-between px-1 font-mono text-[10px] uppercase tracking-[0.1em] text-faint">
        <span>{data[0]?.label}</span>
        <span>{data[Math.floor(n / 2)]?.label}</span>
        <span>{data[n - 1]?.label}</span>
      </div>
    </div>
  );
}
