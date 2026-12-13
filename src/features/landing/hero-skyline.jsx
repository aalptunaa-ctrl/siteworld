/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * Static stand-in for the hero city while the 3D engine loads, or when
 * WebGL isn't available. Purely decorative.
 */
const towers = [
  [4, 46, 9],
  [15, 30, 7],
  [24, 58, 8],
  [34, 38, 10],
  [46, 78, 11],
  [59, 44, 8],
  [69, 64, 9],
  [80, 34, 7],
  [89, 52, 8],
];

export function HeroSkyline() {
  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_60%_70%,rgb(61_115_255/0.22),transparent_60%)]" />
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-x-0 bottom-0 h-3/4 w-full opacity-70"
      >
        <defs>
          <linearGradient id="sky-tower" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--sw-electric-500)" stopOpacity="0.55" />
            <stop offset="1" stopColor="var(--sw-night-800)" stopOpacity="0.9" />
          </linearGradient>
        </defs>
        <path d="M0 96 H100" stroke="var(--sw-cyan-400)" strokeOpacity="0.5" strokeWidth="0.3" />
        {towers.map(([x, h, w]) => (
          <rect
            key={x}
            x={x}
            y={96 - h * 0.8}
            width={w * 0.8}
            height={h * 0.8}
            rx="0.6"
            fill="url(#sky-tower)"
          />
        ))}
      </svg>
    </div>
  );
}
