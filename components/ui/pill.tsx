import { HTMLAttributes } from "react";
import { Tone, toneColorVar } from "./tone";

export interface PillProps extends Omit<HTMLAttributes<HTMLSpanElement>, "children"> {
  tone: Tone;
  /** Required status word (e.g. CONFIRMED, PENDING, 3/4 confirmed) — a Pill
   *  cannot be rendered color-only (AC 2 / DESIGN.md Do's and Don'ts). */
  label: string;
}

const BASE =
  "inline-flex items-center rounded-[length:var(--radius-full)] px-2.5 py-1 text-eyebrow";

export function Pill({ tone, label, className, style, ...props }: PillProps) {
  const colorVar = toneColorVar(tone);

  return (
    <span
      className={[BASE, className].filter(Boolean).join(" ")}
      style={{
        backgroundColor: `color-mix(in srgb, ${colorVar} 16%, transparent)`,
        color: colorVar,
        ...style,
      }}
      {...props}
    >
      {label}
    </span>
  );
}
