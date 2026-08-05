export type Tone = "success" | "warning" | "danger" | "neutral";

const TONE_COLOR_VAR: Record<Tone, string> = {
  success: "var(--color-success)",
  warning: "var(--color-warning)",
  danger: "var(--color-danger)",
  neutral: "var(--color-text-secondary)",
};

export function toneColorVar(tone: Tone): string {
  return TONE_COLOR_VAR[tone];
}
