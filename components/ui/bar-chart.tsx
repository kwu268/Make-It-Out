export interface BarChartDatum {
  label: string;
  value: number;
}

export interface BarChartProps {
  data: BarChartDatum[];
}

/** Horizontal, single-accent-hue bars sorted descending by value — no
 *  per-category color prop, per DESIGN.md Do's and Don'ts. */
export function BarChart({ data }: BarChartProps) {
  const sorted = [...data].sort((a, b) => b.value - a.value);
  const max = Math.max(...sorted.map((d) => d.value), 1);

  return (
    <div className="flex flex-col gap-3">
      {sorted.map((d) => (
        <div key={d.label} className="flex items-center gap-3">
          <span data-bar-label className="w-24 shrink-0 text-sm text-text-secondary">
            {d.label}
          </span>
          <div className="flex-1">
            <div
              data-bar-fill
              className="h-2 rounded-[length:var(--radius-sm)]"
              style={{
                backgroundColor: "var(--color-accent)",
                width: `${(d.value / max) * 100}%`,
              }}
            />
          </div>
          <span data-bar-value={d.label} className="text-data">
            ${d.value}
          </span>
        </div>
      ))}
    </div>
  );
}
