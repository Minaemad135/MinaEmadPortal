import { useId } from "react";
import {
  ChartEmpty,
  edgeAnchor,
  labelIndexes,
  svgProps,
  useChartWidth,
} from "./shared.jsx";

export default function LineChart({
  values = [],
  labels = [],
  height = 250,
  min: minOpt,
  max: maxOpt,
  maxLabels = 6,
  ariaLabel,
  emptyText,
}) {
  const [ref, W] = useChartWidth(780);
  const gradId = "chGrad" + useId().replace(/[^a-zA-Z0-9_-]/g, "");

  if (!values.length) {
    return (
      <div ref={ref}>
        <ChartEmpty message={emptyText} />
      </div>
    );
  }

  const H = height;
  const pad = { t: 14, r: 14, b: 30, l: 42 };
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const min = minOpt == null ? 0 : minOpt;
  const max = maxOpt == null ? 100 : maxOpt;
  const n = values.length;

  const X = (i) => pad.l + (n === 1 ? iw / 2 : (i / (n - 1)) * iw);
  const Y = (v) => {
    const c = Math.min(max, Math.max(min, v));
    return pad.t + ih - ((c - min) / (max - min || 1)) * ih;
  };

  const pts = values.map((v, i) => [X(i), Y(v)]);
  const d = pts
    .map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(2)} ${p[1].toFixed(2)}`)
    .join(" ");
  const area = `${d} L${pts[n - 1][0].toFixed(2)} ${(pad.t + ih).toFixed(2)} L${pts[0][0].toFixed(2)} ${(pad.t + ih).toFixed(2)} Z`;

  return (
    <div ref={ref}>
      <svg {...svgProps(W, H, ariaLabel)}>
        {[0, 1, 2, 3, 4].map((i) => {
          const v = min + ((max - min) * i) / 4;
          const y = Y(v);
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
                {Math.round(v) + "%"}
              </text>
            </g>
          );
        })}

        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" className="ch-grad-top" />
            <stop offset="100%" className="ch-grad-bottom" />
          </linearGradient>
        </defs>

        <path d={area} fill={`url(#${gradId})`} className="ch-area" />
        <path d={d} className="ch-line" />

        {n <= 70 &&
          pts.map((p, i) => (
            <circle key={i} cx={p[0]} cy={p[1]} r={3.4} className="ch-dot">
              <title>{`${labels[i] || ""} — ${Math.round(values[i])}% present`}</title>
            </circle>
          ))}

        {labelIndexes(n, maxLabels).map((i) => {
          const lb = labels[i] || "";
          return (
            <text
              key={i}
              x={X(i)}
              y={H - 10}
              className="ch-axis-label"
              textAnchor={edgeAnchor(X(i), W, pad, lb)}
            >
              {lb}
            </text>
          );
        })}
      </svg>
    </div>
  );
}
