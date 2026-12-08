import { ChartEmpty, svgProps, truncate, useChartWidth } from "./shared.jsx";

export default function HBarChart({
  items = [],
  labelWidth,
  max = 100,
  ariaLabel,
  emptyText,
}) {
  const [ref, W] = useChartWidth(780);

  if (!items.length) {
    return (
      <div ref={ref}>
        <ChartEmpty message={emptyText} />
      </div>
    );
  }

  const rowH = 25;
  const padTop = 6;
  const padBottom = 6;
  const labelW = labelWidth || Math.min(165, Math.max(90, W * 0.32));
  const valueW = 58;
  const barX = labelW + 12;
  const barW = Math.max(40, W - barX - valueW);
  const H = padTop + items.length * rowH + padBottom;

  return (
    <div ref={ref}>
      <svg {...svgProps(W, H, ariaLabel)}>
        {items.map((it, i) => {
          const y = padTop + i * rowH;
          const h = rowH - 9;
          const cy = y + h / 2 + 4;
          const w = Math.max(
            2,
            (Math.max(0, Math.min(max, it.value)) / max) * barW,
          );
          return (
            <g key={i}>
              <text
                x={labelW}
                y={cy}
                className="ch-axis-label"
                textAnchor="end"
              >
                {truncate(it.label, Math.floor(labelW / 6.6))}
              </text>
              <rect
                x={barX}
                y={y}
                width={barW}
                height={h}
                rx={h / 2}
                className="ch-bar-track"
              />
              <rect
                x={barX}
                y={y}
                width={w}
                height={h}
                rx={h / 2}
                className={it.className || "ch-bar"}
              >
                <title>{`${it.label} — ${it.display || Math.round(it.value)}`}</title>
              </rect>
              <text x={barX + barW + 8} y={cy} className="ch-value-label">
                {it.display || String(it.value)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
