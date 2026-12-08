import {
  ChartEmpty,
  labelIndexes,
  svgProps,
  tickStep,
  useChartWidth,
} from "./shared.jsx";

export default function StackedBarChart({
  labels = [],
  series = [],
  slot = 26,
  height = 240,
  maxLabels = 12,
  ariaLabel,
  emptyText,
}) {
  const [ref, avail] = useChartWidth(780);

  if (!labels.length) {
    return (
      <div ref={ref}>
        <ChartEmpty message={emptyText} />
      </div>
    );
  }

  const pad = { t: 14, r: 10, b: 34, l: 36 };
  const need = labels.length * slot + pad.l + pad.r;
  const W = Math.max(avail, need);
  const H = height;
  const ih = H - pad.t - pad.b;

  const totals = labels.map((_, i) =>
    series.reduce((a, s) => a + (s.values[i] || 0), 0),
  );
  const peak = Math.max(1, ...totals);
  const step = tickStep(peak, 4);
  const top = Math.max(step, Math.ceil(peak / step) * step);

  const ticks = [];
  for (let v = 0; v <= top + 0.001; v += step) ticks.push(v);

  const barW = Math.max(4, Math.min(18, slot - 9));

  const svg = (
    <svg {...svgProps(W, H, ariaLabel)}>
      {ticks.map((v, i) => {
        const y = pad.t + ih - (v / top) * ih;
        return (
          <g key={i}>
            <line x1={pad.l} x2={W - pad.r} y1={y} y2={y} className="ch-grid" />
            <text
              x={pad.l - 8}
              y={y + 4}
              className="ch-axis-label"
              textAnchor="end"
            >
              {Math.round(v)}
            </text>
          </g>
        );
      })}

      {labels.map((lb, i) => {
        const cx = pad.l + i * slot + slot / 2;
        let acc = 0;
        const bars = [];
        series.forEach((s, si) => {
          const v = s.values[i] || 0;
          if (v <= 0) return;
          const h = (v / top) * ih;
          const y = pad.t + ih - ((acc + v) / top) * ih;
          bars.push(
            <rect
              key={si}
              x={cx - barW / 2}
              y={y}
              width={barW}
              height={Math.max(1, h)}
              rx={3}
              className={s.className || "ch-bar"}
            >
              <title>{`${lb} — ${s.name}: ${v}`}</title>
            </rect>,
          );
          acc += v;
        });
        return <g key={i}>{bars}</g>;
      })}

      {labelIndexes(labels.length, maxLabels).map((i) => (
        <text
          key={i}
          x={pad.l + i * slot + slot / 2}
          y={H - 12}
          className="ch-axis-label"
          textAnchor="middle"
        >
          {labels[i]}
        </text>
      ))}
    </svg>
  );

  return (
    <div ref={ref}>
      {need > avail ? <div className="chart-scroll">{svg}</div> : svg}
    </div>
  );
}
