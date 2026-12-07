import { useEffect, useRef, useState } from "react";

export function ChartEmpty({ message }) {
  return <p className="chart-empty">{message || "No data for this range."}</p>;
}

export function truncate(str, max) {
  const s = String(str == null ? "" : str);
  return s.length > max ? s.slice(0, max - 1) + "…" : s;
}

export function labelIndexes(count, max) {
  if (count <= max) return Array.from({ length: count }, (_, i) => i);
  const step = Math.ceil(count / max);
  const out = [];
  for (let i = 0; i < count; i += step) out.push(i);
  if (out[out.length - 1] !== count - 1) out.push(count - 1);
  return out;
}

export function tickStep(range, target) {
  const raw = range / Math.max(1, target);
  const mag = Math.pow(10, Math.floor(Math.log10(raw) || 0));
  const norm = raw / mag;
  const mult = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
  return mult * mag;
}

export function edgeAnchor(x, W, pad, text) {
  const half = (String(text).length * 6) / 2;
  if (x - half < pad.l) return "start";
  if (x + half > W - pad.r) return "end";
  return "middle";
}

export function useChartWidth(fallback) {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const update = () => setWidth(el.clientWidth || 0);
    update();
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(update);
      observer.observe(el);
      return () => observer.disconnect();
    }
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  return [ref, Math.max(280, Math.round(width || fallback))];
}

export function svgProps(W, H, ariaLabel) {
  return {
    viewBox: `0 0 ${W} ${H}`,
    className: "chart-svg",
    role: "img",
    preserveAspectRatio: "xMidYMid meet",
    style: { width: `${W}px`, maxWidth: "none" },
    "aria-label": ariaLabel,
  };
}
