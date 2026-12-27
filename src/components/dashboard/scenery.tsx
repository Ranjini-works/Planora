/** Soft pastel landscape for the Today hero (inspired by image 5). Purely decorative. */
export function Scenery({ className, period }: { className?: string; period: "morning" | "afternoon" | "evening" }) {
  const sky = {
    morning: ["#fbe9dc", "#f3e8f1", "#e5eef4"],
    afternoon: ["#e3eef6", "#eef2f4", "#f6efe6"],
    evening: ["#e8def0", "#f2dfe2", "#f7e6d6"],
  }[period];
  return (
    <svg viewBox="0 0 1200 260" preserveAspectRatio="xMidYMax slice" className={className} aria-hidden>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky[0]} />
          <stop offset="0.55" stopColor={sky[1]} />
          <stop offset="1" stopColor={sky[2]} />
        </linearGradient>
      </defs>
      <rect width="1200" height="260" fill="url(#sky)" />
      <circle cx={period === "evening" ? 980 : 900} cy={period === "evening" ? 150 : 70} r="34" fill={period === "evening" ? "#f4c9a8" : "#fbe3b9"} opacity="0.85" />
      <path d="M0 200 L140 120 L230 170 L360 80 L470 160 L560 110 L700 190 L1200 190 L1200 260 L0 260Z" fill="#d9d3e6" opacity="0.7" />
      <path d="M360 80 L395 102 L380 104 L360 95 L342 106 L330 100Z" fill="#fff" opacity="0.8" />
      <path d="M600 210 L760 100 L880 180 L1000 120 L1200 200 L1200 260 L600 260Z" fill="#cfd9e3" opacity="0.75" />
      <path d="M760 100 L790 122 L772 124 L760 116 L746 126 L736 120Z" fill="#fff" opacity="0.8" />
      <path d="M0 230 Q300 190 600 225 T1200 215 L1200 260 L0 260Z" fill="#cfe0c8" />
      <path d="M0 245 Q350 220 700 245 T1200 240 L1200 260 L0 260Z" fill="#bcd3b5" />
      {[90, 130, 170, 1040, 1080, 1120, 1160].map((x, i) => (
        <path key={x} d={`M${x} ${236 - (i % 2) * 6} l12 -34 l12 34z`} fill="#8fb39a" opacity="0.85" />
      ))}
      <g transform="translate(920 214)">
        <rect width="34" height="22" fill="#c9a28a" rx="2" />
        <path d="M-4 0 L17 -16 L38 0Z" fill="#a9787a" />
        <rect x="13" y="9" width="8" height="13" fill="#f6e1c8" />
      </g>
    </svg>
  );
}
