/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * Map-legend glyphs for "Read the city": each one is a small drawing of the
 * thing as it appears in the 3D city, in the city's own colours. Order
 * matches `city.items` in the dictionaries.
 */

const E = "var(--sw-electric-400)";
const C = "var(--sw-cyan-400)";
const V = "var(--sw-violet-400)";
const A = "var(--sw-amber-400)";
const D = "var(--sw-danger)";
const S = "var(--sw-success)";
const L = "var(--sw-line-strong)";

const glyphs = [
  // Tower
  <g key="tower">
    <path d="M8 34h32" stroke={L} />
    <rect x="18" y="10" width="12" height="24" rx="1" fill={E} fillOpacity=".18" stroke={E} />
    <path d="M21 15h2M25 15h2M21 20h2M25 20h2M21 25h2M25 25h2" stroke={E} strokeOpacity=".8" />
  </g>,
  // Landmark
  <g key="landmark">
    <path d="M8 34h32" stroke={L} />
    <rect
      x="12"
      y="22"
      width="7"
      height="12"
      rx="1"
      fill={E}
      fillOpacity=".12"
      stroke={E}
      strokeOpacity=".6"
    />
    <rect
      x="29"
      y="18"
      width="7"
      height="16"
      rx="1"
      fill={E}
      fillOpacity=".12"
      stroke={E}
      strokeOpacity=".6"
    />
    <path d="M20 34V12l4-6 4 6v22z" fill={A} fillOpacity=".2" stroke={A} />
  </g>,
  // District
  <g key="district">
    <rect
      x="9"
      y="9"
      width="30"
      height="30"
      rx="3"
      fill={V}
      fillOpacity=".08"
      stroke={V}
      strokeDasharray="3 2"
    />
    {[13, 21, 29].flatMap((x) =>
      [13, 21, 29].map((y) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="6" height="6" rx="1" fill={V} fillOpacity=".55" />
      )),
    )}
  </g>,
  // Road
  <g key="road">
    <rect x="8" y="14" width="8" height="8" rx="1" fill={C} fillOpacity=".25" stroke={C} />
    <rect x="32" y="26" width="8" height="8" rx="1" fill={C} fillOpacity=".25" stroke={C} />
    <path d="M16 18h8v12h8" fill="none" stroke={C} strokeWidth="2" />
    <path d="M14 40h20" stroke={D} strokeWidth="2" strokeDasharray="3 3" />
  </g>,
  // Boulevard
  <g key="boulevard">
    <path d="M6 24h36" stroke={A} strokeWidth="6" strokeOpacity=".35" />
    <path d="M6 24h36" stroke={A} strokeWidth="1.5" strokeDasharray="4 3" />
    {[10, 20, 30, 40].map((x) => (
      <circle key={x} cx={x} cy="15" r="1.6" fill={A} />
    ))}
  </g>,
  // Transit hub
  <g key="hub">
    <ellipse cx="24" cy="30" rx="15" ry="5" fill="none" stroke={C} strokeWidth="2" />
    <rect x="19" y="10" width="10" height="20" rx="1" fill={C} fillOpacity=".2" stroke={C} />
    {[8, 40, 14, 34].map((x, i) => (
      <path key={x} d={`M${x} ${i < 2 ? 12 : 6}L22 ${18 + i}`} stroke={C} strokeOpacity=".45" />
    ))}
  </g>,
  // Scaffolding
  <g key="scaffold">
    <path d="M8 36h32" stroke={L} />
    <rect x="16" y="10" width="16" height="26" fill={E} fillOpacity=".12" />
    <path
      d="M14 10v26M34 10v26M14 16h20M14 23h20M14 30h20M14 16l20 7M14 23l20 7"
      stroke={A}
      strokeWidth="1.3"
    />
    <path d="M38 36V6h-10" stroke={A} strokeWidth="1.3" fill="none" />
  </g>,
  // Island
  <g key="island">
    <path d="M6 32c4-3 8 3 12 0s8 3 12 0 8 3 12 0" fill="none" stroke={C} strokeOpacity=".7" />
    <path d="M6 38c4-3 8 3 12 0s8 3 12 0 8 3 12 0" fill="none" stroke={C} strokeOpacity=".4" />
    <ellipse cx="24" cy="24" rx="11" ry="4" fill={S} fillOpacity=".2" stroke={S} />
    <rect x="20" y="12" width="8" height="11" rx="1" fill={D} fillOpacity=".2" stroke={D} />
  </g>,
  // Underground
  <g key="underground">
    <path d="M6 18h36" stroke={L} strokeWidth="1.5" />
    <rect
      x="12"
      y="8"
      width="8"
      height="10"
      rx="1"
      fill={E}
      fillOpacity=".15"
      stroke={E}
      strokeOpacity=".5"
    />
    <rect
      x="28"
      y="6"
      width="8"
      height="12"
      rx="1"
      fill={E}
      fillOpacity=".15"
      stroke={E}
      strokeOpacity=".5"
    />
    <path d="M16 18v10" stroke={S} strokeWidth="3" />
    <path d="M32 18v20" stroke={A} strokeWidth="3" />
  </g>,
  // Rooms & doors
  <g key="rooms">
    <rect x="8" y="10" width="32" height="28" rx="2" fill="none" stroke={V} />
    <path d="M24 10v28M8 24h16" stroke={V} strokeOpacity=".6" />
    <rect x="28" y="26" width="7" height="12" rx="1" fill={V} fillOpacity=".3" stroke={V} />
    <circle cx="33" cy="32" r=".9" fill={V} />
  </g>,
];

export function LegendGlyph({ index, className }) {
  return (
    <svg
      viewBox="0 0 48 48"
      aria-hidden="true"
      fill="none"
      strokeWidth="1.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {glyphs[index]}
    </svg>
  );
}
