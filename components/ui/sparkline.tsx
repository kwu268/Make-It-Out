export type SparklineState = "fresh" | "stale" | "unavailable";

export interface SparklineProps {
  history: number[];
  current: number;
  /** Discriminated up front so the "unable to refresh" treatment (Story 5.2)
   *  doesn't require a breaking prop change later. */
  state: SparklineState;
  width?: number;
  height?: number;
}

export function Sparkline({ history, current, state, width = 96, height = 32 }: SparklineProps) {
  if (state === "unavailable") {
    return (
      <div className="text-eyebrow text-text-faint" role="status">
        Unable to refresh
      </div>
    );
  }

  const points = [...history, current];
  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;

  const toXY = (index: number, v: number): readonly [number, number] => {
    const x = (index / Math.max(points.length - 1, 1)) * width;
    const y = height - ((v - min) / range) * height;
    return [x, y];
  };

  const historyPoints = history.map((v, i) => toXY(i, v));
  const currentPoint = toXY(points.length - 1, current);
  const lastHistoryPoint = historyPoints[historyPoints.length - 1] ?? currentPoint;

  const historyPath = historyPoints.map(([x, y]) => `${x},${y}`).join(" ");
  const currentPath = `${lastHistoryPoint[0]},${lastHistoryPoint[1]} ${currentPoint[0]},${currentPoint[1]}`;

  const previous = history[history.length - 1] ?? current;
  const delta = current - previous;
  const favorable = delta <= 0;
  const deltaLabel = `${favorable ? "↓" : "↑"} $${Math.abs(delta)}`;

  return (
    <div className={state === "stale" ? "opacity-60" : undefined}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <polyline
          data-sparkline-history
          points={historyPath}
          fill="none"
          stroke="var(--color-text-faint)"
          strokeOpacity={0.6}
          strokeWidth={1.5}
        />
        <polyline
          data-sparkline-current
          points={currentPath}
          fill="none"
          stroke="var(--color-success)"
          strokeWidth={1.5}
        />
        <circle
          data-sparkline-dot
          cx={currentPoint[0]}
          cy={currentPoint[1]}
          r={2.5}
          fill="var(--color-success)"
        />
      </svg>
      <span className={`text-data ${favorable ? "text-success" : "text-danger"}`}>
        {deltaLabel}
      </span>
      {state === "stale" && (
        <span className="text-eyebrow text-text-faint ml-2">STALE</span>
      )}
    </div>
  );
}
