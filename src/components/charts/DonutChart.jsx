import { ChartEmpty, svgProps, useChartWidth } from "./shared.jsx";

export default function DonutChart({
  items = [],
  centerLabel = "students",
  ariaLabel,
  emptyText,
}) {
  const [ref, measured] = useChartWidth(780);
  const visible = items.filter((item) => item.value > 0);
  const total = visible.reduce((sum, item) => sum + item.value, 0);

  if (!total) {
    return (
      <div ref={ref}>
        <ChartEmpty message={emptyText} />
      </div>
    );
  }

  const size = Math.min(220, Math.max(170, measured));
  const r = size / 2 - 22;
  const sw = Math.round(size * 0.115);
  const c = size / 2;
  const circ = 2 * Math.PI * r;

  const lengths = visible.map((item) => (item.value / total) * circ);
  const offsets = lengths.map((_, i) =>
    lengths.slice(0, i).reduce((sum, len) => sum + len, 0),
  );

  return (
    <div ref={ref}>
      <div className="chart-donut">
        <svg {...svgProps(size, size, ariaLabel)}>
          {visible.map((item, index) => {
            const len = lengths[index];
            return (
              <circle
                key={index}
                cx={c}
                cy={c}
                r={r}
                fill="none"
                strokeWidth={sw}
                className={item.className || "ch-bar"}
                strokeDasharray={`${len} ${circ - len}`}
                strokeDashoffset={String(-offsets[index])}
                transform={`rotate(-90 ${c} ${c})`}
              >
                <title>{`${item.label}: ${item.value} student(s) — ${Math.round((item.value / total) * 100)}%`}</title>
              </circle>
            );
          })}
          <text x={c} y={c + 2} className="ch-center-value" textAnchor="middle">
            {total}
          </text>
          <text
            x={c}
            y={c + 21}
            className="ch-center-label"
            textAnchor="middle"
          >
            {centerLabel}
          </text>
        </svg>
      </div>
    </div>
  );
}
