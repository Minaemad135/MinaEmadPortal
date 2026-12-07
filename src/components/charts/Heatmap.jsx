import { ChartEmpty } from "./shared.jsx";

export default function Heatmap({ rows = [], cols = [], emptyText }) {
  if (!rows.length || !cols.length) {
    return <ChartEmpty message={emptyText} />;
  }

  return (
    <div className="heatmap-scroll">
      <table className="heatmap">
        <thead>
          <tr>
            <th className="hm-corner">Student</th>
            {cols.map((col, i) => (
              <th key={i}>{col}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, ri) => (
            <tr key={ri}>
              <th title={row.label}>{row.label}</th>
              {row.cells.map((cell, i) => (
                <td
                  key={i}
                  className={`hm-cell hm-${cell || "none"}`}
                  title={`${row.label} — ${cols[i]} — ${
                    cell === "present"
                      ? "Present"
                      : cell === "absent"
                        ? "Absent"
                        : "Not marked (counts as absent)"
                  }`}
                />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
