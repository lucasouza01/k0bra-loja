import type { Colorway } from "@/data/catalog";

/**
 * Original, parametric football-jersey illustration (no real crests, logos or
 * brands). Colour comes from the product's colorway, which is what gives the
 * otherwise-monochrome store its life. Rendered as inline SVG so it stays crisp
 * at any size and themes with the data. `seed` makes the internal clip ids
 * unique per instance (works in server components — no hooks needed).
 */
export function JerseyGraphic({
  colorway,
  seed,
  className,
}: {
  colorway: Colorway;
  seed: string;
  className?: string;
}) {
  const { primary, secondary, number, numberColor, pattern } = colorway;
  const clip = `jersey-${seed}`;

  const body =
    "M130,66 C118,63 60,74 30,92 L22,150 L74,166 L96,132 L96,330 " +
    "C130,342 190,342 224,330 L224,132 L246,166 L298,150 L290,92 " +
    "C260,74 202,63 190,66 C180,84 140,84 130,66 Z";

  return (
    <svg
      viewBox="0 0 320 400"
      className={className}
      role="img"
      aria-hidden="true"
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <clipPath id={clip}>
          <path d={body} />
        </clipPath>
      </defs>

      {/* Soft contact shadow */}
      <ellipse cx="160" cy="366" rx="96" ry="12" fill="#000" opacity="0.06" />

      {/* Body */}
      <path d={body} fill={primary} />

      {/* Pattern, clipped to the jersey body */}
      <g clipPath={`url(#${clip})`}>
        {pattern === "stripes" &&
          [112, 160, 208].map((x) => (
            <rect key={x} x={x - 11} y="60" width="22" height="285" fill={secondary} />
          ))}
        {pattern === "hoops" &&
          [150, 212, 274].map((y) => (
            <rect key={y} x="80" y={y} width="170" height="24" fill={secondary} />
          ))}
        {pattern === "sash" && (
          <polygon points="96,300 96,232 224,150 224,218" fill={secondary} />
        )}
        {pattern === "halves" && (
          <rect x="160" y="60" width="140" height="290" fill={secondary} />
        )}
      </g>

      {/* Collar + cuffs trim */}
      <path
        d="M130,66 C140,84 180,84 190,66"
        fill="none"
        stroke={secondary}
        strokeWidth="9"
        strokeLinecap="round"
      />
      <path d="M30,92 L22,150 L74,166" fill="none" stroke={secondary} strokeWidth="7" />
      <path d="M290,92 L298,150 L246,166" fill="none" stroke={secondary} strokeWidth="7" />

      {/* Squad number */}
      <text
        x="160"
        y="268"
        textAnchor="middle"
        fontFamily="Archivo, Arial, sans-serif"
        fontWeight="800"
        fontSize="120"
        fill={numberColor}
        opacity="0.92"
      >
        {number}
      </text>
    </svg>
  );
}
