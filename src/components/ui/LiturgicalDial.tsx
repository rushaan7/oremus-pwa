/**
 * Liturgical hour dial — a small gold-leaf astrolabe that marks the current
 * canonical hour. Used on the Today folio and in the desktop rail.
 */
type DialLabels = Record<string, string>;

const SHORT_LABELS: DialLabels = {
  invitatory: "Inv",
  matins: "Mat",
  lauds: "Ld",
  terce: "Tr",
  sext: "Sx",
  none: "No",
  vespers: "Vp",
  compline: "Cp",
};

export function LiturgicalDial({
  hour,
  size = 88,
  className,
}: {
  hour: keyof typeof SHORT_LABELS | string;
  size?: number;
  className?: string;
}) {
  const hours = ["invitatory", "matins", "lauds", "terce", "sext", "none", "vespers", "compline"];
  const index = Math.max(0, hours.indexOf(hour));
  const angle = (index / hours.length) * Math.PI * 2 - Math.PI / 2;
  const handX = 60 + Math.cos(angle) * 30;
  const handY = 60 + Math.sin(angle) * 30;
  const dotX = 60 + Math.cos(angle) * 42;
  const dotY = 60 + Math.sin(angle) * 42;

  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      aria-hidden="true"
      className={`liturgical-dial ${className ?? ""}`}
    >
      <defs>
        <radialGradient id="dial-gilt" cx="50%" cy="36%" r="64%">
          <stop offset="0%" stopColor="var(--gilt)" stopOpacity="0.34" />
          <stop offset="70%" stopColor="var(--gilt)" stopOpacity="0.08" />
          <stop offset="100%" stopColor="var(--gilt)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="60" cy="60" r="52" fill="url(#dial-gilt)" />
      <circle cx="60" cy="60" r="52" fill="none" stroke="var(--gilt)" strokeOpacity="0.42" strokeWidth="0.9" />
      <circle cx="60" cy="60" r="43" fill="none" stroke="var(--gilt)" strokeOpacity="0.22" strokeWidth="0.75" strokeDasharray="1.5 5.5" />
      <circle cx="60" cy="60" r="31" fill="none" stroke="var(--gilt)" strokeOpacity="0.3" strokeWidth="0.75" />

      <g className="liturgical-dial__orbit">
        {hours.map((h, i) => {
          const a = (i / hours.length) * Math.PI * 2 - Math.PI / 2;
          const x = 60 + Math.cos(a) * 43;
          const y = 60 + Math.sin(a) * 43;
          const active = i === index;
          return (
            <circle
              key={h}
              cx={x}
              cy={y}
              r={active ? 2.4 : 1.3}
              fill={active ? "var(--liturgical-active)" : "var(--gilt)"}
              opacity={active ? 1 : 0.5}
            />
          );
        })}
      </g>

      <line x1="60" y1="60" x2={handX} y2={handY} stroke="var(--liturgical-active)" strokeWidth="1.3" strokeLinecap="round" />
      <circle cx={dotX} cy={dotY} r="2.6" fill="var(--liturgical-active)" />
      <circle cx={dotX} cy={dotY} r="6" fill="var(--liturgical-active)" opacity="0.16" className="liturgical-dial__glow" />
      <circle cx="60" cy="60" r="2.4" fill="var(--gilt)" />
      <circle cx="60" cy="60" r="1" fill="var(--bg-page)" />

      <text
        x="60"
        y="80"
        textAnchor="middle"
        fontFamily="var(--font-serif)"
        fontSize="9"
        fontStyle="italic"
        fill="var(--ink-secondary)"
        opacity="0.8"
      >
        {SHORT_LABELS[hour] ?? "Hora"}
      </text>
    </svg>
  );
}
