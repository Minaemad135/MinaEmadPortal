import { MONTHS } from "../../lib/attendance.js";

const TYPE_LABELS = {
  all: "All days",
  regular: "Attendance",
  special: "Special",
};

export default function FilterBar({
  studentQuery,
  onStudentQuery,
  month,
  onMonth,
  type,
  onType,
  onToday,
  onExport,
  canUseFilters,
}) {
  return (
    <div className="filter-bar" hidden={!canUseFilters}>
      <div className="fb-search">
        <svg
          className="fb-icon"
          viewBox="0 0 24 24"
          width="15"
          height="15"
          aria-hidden="true"
        >
          <path
            fill="currentColor"
            d="M10 2a8 8 0 1 0 4.9 14.32l5.39 5.39 1.42-1.42-5.39-5.39A8 8 0 0 0 10 2Zm0 2a6 6 0 1 1 0 12 6 6 0 0 1 0-12Z"
          />
        </svg>
        <input
          type="text"
          placeholder="Find student by name or code"
          autoComplete="off"
          value={studentQuery}
          onChange={(e) => onStudentQuery(e.target.value)}
        />
      </div>

      <div className="fb-pill">
        <span className="fb-label">Month</span>
        <select
          aria-label="Filter by month"
          value={month}
          onChange={(e) => onMonth(e.target.value)}
        >
          <option value="all">All months</option>
          {MONTHS.map((name, i) => (
            <option key={i} value={String(i)}>
              {name}
            </option>
          ))}
        </select>
      </div>

      <div className="segmented" role="group" aria-label="Show days">
        {Object.keys(TYPE_LABELS).map((key) => (
          <button
            key={key}
            type="button"
            className={"seg" + (type === key ? " active" : "")}
            onClick={() => onType(key)}
          >
            {TYPE_LABELS[key]}
          </button>
        ))}
      </div>

      <div className="fb-actions">
        <button type="button" className="btn ghost" onClick={onToday}>
          Today
        </button>
        <button type="button" className="btn ghost" onClick={onExport}>
          Export CSV
        </button>
      </div>
    </div>
  );
}
