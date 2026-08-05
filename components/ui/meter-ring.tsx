import { Tone, toneColorVar } from "./tone";

export interface MeterRingProps {
  value: number;
  max: number;
  /** Announced fraction (e.g. "3 of 5 confirmations") — the ring never conveys
   *  status by color/shape alone (NFR-8/UX-DR13). */
  ariaLabel: string;
  tone?: Tone;
  size?: number;
}

const STROKE_WIDTH = 8;
const TRACK_OPACITY = 0.18;

export function MeterRing({
  value,
  max,
  ariaLabel,
  tone = "success",
  size = 96,
}: MeterRingProps) {
  const radius = (size - STROKE_WIDTH) / 2;
  const circumference = 2 * Math.PI * radius;
  const fraction = max > 0 ? Math.min(Math.max(value / max, 0), 1) : 0;
  const dashOffset = circumference * (1 - fraction);
  const colorVar = toneColorVar(tone);
  const center = size / 2;

  return (
    <svg role="img" aria-label={ariaLabel} width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <circle
        cx={center}
        cy={center}
        r={radius}
        fill="none"
        stroke={colorVar}
        strokeOpacity={TRACK_OPACITY}
        strokeWidth={STROKE_WIDTH}
      />
      <circle
        cx={center}
        cy={center}
        r={radius}
        fill="none"
        stroke={colorVar}
        strokeWidth={STROKE_WIDTH}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={dashOffset}
        transform={`rotate(-90 ${center} ${center})`}
      />
      <text
        x={center}
        y={center}
        textAnchor="middle"
        dominantBaseline="central"
        className="text-data-lg"
        fill="var(--color-text-primary)"
      >
        {value}/{max}
      </text>
    </svg>
  );
}
