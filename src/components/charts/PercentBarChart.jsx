import { ChartEmpty, svgProps, useChartWidth } from "./shared.jsx";

export default function PercentBarChart({
  labels = [],
  values = [],
  height = 220,
  className,
  ariaLabel,
  emptyText,
}) {
  const [ref, W] = useChartWidth(780);

  if (!labels.length) {
    return (
      <div ref={ref}>
        <ChartEmpty message={emptyText} />
      </div>
    );
  }

  const H = height;
  const pad = { t: 22, r: 12, b: 30, l: 42 };
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const slot = iw / labels.length;
  const barW = Math.max(10, Math.min(56, slot - 14));

  return (
    <div ref={ref}>
      <svg {...svgProps(W, H, ariaLabel)}>
        {[0, 1, 2, 3, 4].map((i) => {
          const v = i * 25;
          const y = pad.t + ih - (v / 100) * ih;
          return (
            <g key={i}>
              <line
                x1={pad.l}
                x2={W - pad.r}
                y1={y}
                y2={y}
                className="ch-grid"
              />
              <text
                x={pad.l - 8}
                y={y + 4}
                className="ch-axis-label"
                textAnchor="end"
              >
                {v + "%"}
              </text>
            </g>
          );
        })}

        {labels.map((lb, i) => {
          const v = Math.max(0, Math.min(100, values[i] || 0));
          const h = (v / 100) * ih;
          const x = pad.l + i * slot + (slot - barW) / 2;
          const y = pad.t + ih - h;
          return (
            <g key={i}>
              <rect
                x={x}
                y={y}
                width={barW}
                height={Math.max(1, h)}
                rx={4}
                className={className || "ch-bar"}
              >
                <title>{`${lb} — ${Math.round(v)}%`}</title>
              </rect>
              <text
                x={x + barW / 2}
                y={y - 6}
                className="ch-value-label"
                textAnchor="middle"
              >
                {Math.round(v)}%
              </text>
              <text
                x={x + barW / 2}
                y={H - 12}
                className="ch-axis-label"
                textAnchor="middle"
              >
                {lb}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
