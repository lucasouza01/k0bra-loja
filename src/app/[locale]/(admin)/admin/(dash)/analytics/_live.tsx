import type { ReactNode } from "react";
import { formatPrice } from "@/data/catalog";
import type { LiveDashboard } from "@/lib/analytics-events";

/** Approx country centroids [lat, lon] for plotting live dots on the map. */
const CENTROIDS: Record<string, [number, number]> = {
  PT: [39.5, -8], ES: [40, -4], FR: [46, 2], GB: [54, -2], IE: [53, -8], DE: [51, 10],
  IT: [42, 12], NL: [52, 5], BE: [50.6, 4.6], CH: [47, 8], AT: [47.5, 14], SE: [62, 15],
  NO: [62, 10], DK: [56, 10], FI: [64, 26], PL: [52, 19], CZ: [49.8, 15.5], GR: [39, 22],
  RO: [46, 25], HU: [47, 19.5], UA: [49, 32], RU: [61, 100], TR: [39, 35], US: [39, -98],
  CA: [56, -106], MX: [23, -102], BR: [-10, -55], AR: [-38, -63], CL: [-30, -71], CO: [4, -73],
  PE: [-10, -76], AU: [-25, 133], NZ: [-42, 172], JP: [36, 138], CN: [35, 105], KR: [36, 128],
  IN: [21, 78], ID: [-2, 118], SG: [1.3, 103.8], AE: [24, 54], SA: [24, 45], IL: [31, 35],
  ZA: [-29, 24], NG: [9, 8], EG: [26, 30], MA: [32, -6], AO: [-12, 18],
};

const NAMES: Record<string, string> = {
  PT: "Portugal", ES: "Spain", FR: "France", GB: "United Kingdom", US: "United States",
  BR: "Brazil", DE: "Germany", IT: "Italy", NL: "Netherlands", IE: "Ireland", CA: "Canada",
  AU: "Australia", JP: "Japan", AE: "UAE", CH: "Switzerland", BE: "Belgium", "??": "Unknown", "—": "Unknown",
};
const label = (code: string) => NAMES[code] ?? code;

/** Tiny inline sparkline. */
function Sparkline({ data, w = 128, h = 34 }: { data: number[]; w?: number; h?: number }) {
  if (data.every((v) => v === 0)) return <div style={{ height: h }} />;
  const max = Math.max(...data, 1);
  const step = data.length > 1 ? w / (data.length - 1) : w;
  const pts = data.map((v, i) => `${i * step},${h - (v / max) * (h - 4) - 2}`).join(" ");
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="text-[color:var(--accent)]">
      <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

// Rough continent outlines as [lat, lon] polygons — enough to render a
// recognisable dotted world map (no mapping library / image needed).
const CONTINENTS: [number, number][][] = [
  [[71, -156], [69, -120], [60, -95], [50, -58], [45, -65], [40, -74], [30, -81], [25, -97], [20, -90], [22, -105], [30, -115], [40, -124], [48, -125], [55, -130], [60, -140], [66, -150]],
  [[83, -30], [80, -18], [70, -22], [60, -43], [66, -52], [76, -60], [81, -45]],
  [[12, -71], [10, -61], [5, -52], [0, -50], [-8, -35], [-23, -41], [-34, -54], [-52, -69], [-45, -74], [-30, -71], [-15, -76], [-2, -81], [6, -78]],
  [[71, 24], [68, 14], [62, 6], [58, -6], [52, -10], [46, -2], [43, -9], [37, -9], [36, -2], [38, 16], [41, 28], [45, 30], [52, 30], [60, 28], [66, 24], [69, 30]],
  [[37, -6], [35, 10], [33, 23], [31, 32], [16, 40], [11, 51], [0, 43], [-12, 40], [-26, 33], [-34, 20], [-29, 16], [-18, 12], [-6, 9], [4, 6], [5, -4], [10, -16], [15, -17], [21, -17], [30, -10], [35, -8]],
  [[72, 55], [72, 105], [70, 140], [65, 170], [60, 160], [52, 145], [44, 135], [36, 126], [30, 122], [22, 112], [12, 105], [8, 100], [16, 94], [10, 80], [8, 77], [20, 70], [26, 60], [32, 50], [40, 48], [50, 52], [62, 55]],
  [[-11, 131], [-12, 142], [-20, 149], [-28, 153], [-38, 147], [-37, 140], [-33, 129], [-32, 116], [-22, 114], [-14, 122]],
  [[59, -3], [54, -1], [51, -5], [55, -7], [58, -6]],
  [[45, 141], [38, 140], [34, 135], [33, 131], [37, 138], [42, 140]],
  [[-35, 173], [-41, 175], [-46, 168], [-42, 171]],
  [[2, 96], [-2, 104], [-8, 114], [-8, 140], [-2, 135], [0, 118], [5, 120], [6, 106]],
  [[-12, 49], [-16, 50], [-25, 47], [-20, 44], [-14, 48]],
];

function inPoly(lat: number, lon: number, poly: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [yi, xi] = poly[i];
    const [yj, xj] = poly[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// Precomputed land dots (equirectangular, viewBox 360×180). Computed once.
const LAND_DOTS: { x: number; y: number }[] = (() => {
  const dots: { x: number; y: number }[] = [];
  for (let lat = 80; lat >= -56; lat -= 4) {
    for (let lon = -180; lon <= 178; lon += 4) {
      if (CONTINENTS.some((p) => inPoly(lat, lon, p))) dots.push({ x: lon + 180, y: 90 - lat });
    }
  }
  return dots;
})();

/** Equirectangular world panel with pulsing dots at live-visitor countries. */
function WorldMap({ locations }: { locations: { country: string; count: number }[] }) {
  const W = 360;
  const H = 180;
  const plotted = locations
    .map((l) => ({ ...l, c: CENTROIDS[l.country] }))
    .filter((l) => l.c)
    .map((l) => ({ ...l, x: l.c![1] + 180, y: 90 - l.c![0] }));
  const maxC = Math.max(1, ...plotted.map((p) => p.count));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-full w-full" role="img" aria-label="Live visitor locations">
      <rect x="0" y="0" width={W} height={H} rx="10" className="fill-cloud" />
      {/* land (dotted continents) */}
      {LAND_DOTS.map((d, i) => (
        <circle key={i} cx={d.x} cy={d.y} r="0.9" className="fill-faint" opacity="0.55" />
      ))}
      {plotted.map((p) => {
        const r = 2.5 + (p.count / maxC) * 4;
        return (
          <g key={p.country}>
            <circle cx={p.x} cy={p.y} r={r * 2.4} className="fill-[color:var(--accent)]" opacity="0.18">
              <animate attributeName="r" values={`${r};${r * 3};${r}`} dur="2.4s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.25;0;0.25" dur="2.4s" repeatCount="indefinite" />
            </circle>
            <circle cx={p.x} cy={p.y} r={r} className="fill-[color:var(--accent)]" />
          </g>
        );
      })}
    </svg>
  );
}

function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-line bg-card p-4 ${className}`}>{children}</div>;
}
function Metric({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div>
      <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">{k}</p>
      <p className="mt-1.5 text-2xl font-semibold text-ink">{v}</p>
    </div>
  );
}

export function LiveView({ d }: { d: LiveDashboard }) {
  // Build a 24-hour sessions series for the sparkline.
  const hourly = Array.from({ length: 24 }, (_, h) => d.hourly.find((x) => x.hour === h)?.sessions ?? 0);
  const maxLoc = Math.max(1, ...d.byCountry.map((c) => c.sessions));
  const nvrTotal = d.newVsReturning.newC + d.newVsReturning.returning;

  return (
    <div className="mb-10">
      <div className="mb-4 flex items-center gap-2">
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[color:var(--success-fg)] opacity-60" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[color:var(--success-fg)]" />
        </span>
        <h2 className="text-lg font-semibold text-ink">Live View</h2>
        <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">· Just now</span>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        {/* Left: metrics */}
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Card><Metric k="Visitors right now" v={d.visitorsNow} /></Card>
            <Card><Metric k="Total sales (today)" v={formatPrice(d.salesTodayEur)} /></Card>
            <Card>
              <div className="flex items-start justify-between gap-2">
                <Metric k="Sessions (today)" v={d.sessionsToday} />
                <Sparkline data={hourly} />
              </div>
            </Card>
            <Card><Metric k="Orders (today)" v={d.ordersToday} /></Card>
          </div>

          <Card>
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">Customer behavior</p>
            <div className="mt-3 grid grid-cols-3 gap-3">
              <div><p className="text-[11px] text-faint">Active carts</p><p className="mt-1 text-xl font-semibold text-ink">{d.behavior.activeCarts}</p></div>
              <div><p className="text-[11px] text-faint">Checking out</p><p className="mt-1 text-xl font-semibold text-ink">{d.behavior.checkingOut}</p></div>
              <div><p className="text-[11px] text-faint">Purchased</p><p className="mt-1 text-xl font-semibold text-ink">{d.behavior.purchasedToday}</p></div>
            </div>
          </Card>

          <Card>
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">Sessions by location (today)</p>
            {d.byCountry.length === 0 ? (
              <p className="py-6 text-center font-mono text-[11px] uppercase tracking-[0.12em] text-faint">No data yet</p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {d.byCountry.map((c) => (
                  <li key={c.country}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-sm text-ink">{label(c.country)}</span>
                      <span className="font-mono text-[12px] text-mute">{c.sessions}</span>
                    </div>
                    <div className="mt-1 h-1.5 w-full rounded bg-cloud">
                      <div className="h-full rounded bg-[color:var(--accent)]" style={{ width: `${(c.sessions / maxLoc) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">New vs returning (today)</p>
            {nvrTotal === 0 ? (
              <p className="py-4 text-center font-mono text-[11px] uppercase tracking-[0.12em] text-faint">No data yet</p>
            ) : (
              <>
                <div className="mt-3 flex h-3 w-full overflow-hidden rounded bg-cloud">
                  <div className="h-full bg-ink" style={{ width: `${(d.newVsReturning.newC / nvrTotal) * 100}%` }} />
                  <div className="h-full bg-[color:var(--accent)]" style={{ width: `${(d.newVsReturning.returning / nvrTotal) * 100}%` }} />
                </div>
                <div className="mt-2 flex justify-between text-[12px]">
                  <span className="text-ink">New <span className="font-mono text-mute">{d.newVsReturning.newC}</span></span>
                  <span className="text-ink">Returning <span className="font-mono text-mute">{d.newVsReturning.returning}</span></span>
                </div>
              </>
            )}
          </Card>
        </div>

        {/* Right: map + top live locations */}
        <Card className="flex flex-col">
          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">Live locations</p>
          <div className="mt-3 aspect-[2/1] w-full">
            <WorldMap locations={d.liveLocations} />
          </div>
          <div className="mt-4 border-t border-line pt-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">On the site now · {d.visitorsNow}</p>
            {d.liveLocations.length === 0 ? (
              <p className="py-4 text-center font-mono text-[11px] uppercase tracking-[0.12em] text-faint">No one on the site right now</p>
            ) : (
              <ul className="mt-2 space-y-1.5">
                {d.liveLocations.slice(0, 6).map((l) => (
                  <li key={l.country} className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-ink">{label(l.country)}</span>
                    <span className="font-mono text-[12px] text-mute">{l.count}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
