export function BloomMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <rect width="48" height="48" rx="14" fill="#292622" />
      <g transform="translate(24 24)">
        {[0, 72, 144, 216, 288].map((deg, i) => (
          <ellipse
            key={deg}
            rx="6"
            ry="10"
            cy="-8"
            transform={`rotate(${deg})`}
            fill={["#E8DCEB", "#DCE8D8", "#F4E1D2", "#F0EBCF", "#DDEAF0"][i]}
            opacity="0.95"
          />
        ))}
        <circle r="4.5" fill="#DDF477" />
      </g>
    </svg>
  );
}
