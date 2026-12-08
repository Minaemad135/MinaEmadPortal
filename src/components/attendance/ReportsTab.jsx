import {
  WEEKDAY_LABELS,
  allColumns,
  analysisDays,
  dayMonth,
  dayStats,
  fullDate,
  groupBounds,
  parseISO,
  studentStats,
  toISO,
} from "../../lib/attendance.js";
import {
  DonutChart,
  HBarChart,
  Heatmap,
  LineChart,
  PercentBarChart,
  StackedBarChart,
} from "../charts/index.js";
import Stat from "../ui/Stat.jsx";

function Badge({ status }) {
  return <span className={`badge badge--${status.key}`}>{status.label}</span>;
}

function Legend({ items }) {
  return (
    <div className="chart-legend">
      {items.map((item, index) => (
        <span className="legend-item" key={index}>
          <span className={`swatch ${item.className}`} />
          <span>{item.label}</span>
        </span>
      ))}
    </div>
  );
}

function MiniBar({ pct, statusKey }) {
  return (
    <div className="mini-bar">
      <span
        style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
        className={`mini-fill mini-fill--${statusKey}`}
      />
    </div>
  );
}

const BANDS = [
  { label: "Excellent (90%+)", key: "excellent" },
  { label: "Good (75-89%)", key: "good" },
  { label: "Warning (50-74%)", key: "warning" },
  { label: "At risk (<50%)", key: "risk" },
  { label: "No data", key: "nodata" },
];

export default function ReportsTab({
  group,
  range,
  onRange,
  onPreset,
  canUseAnalysisRange,
  canViewRisk,
}) {
  if (!group) return null;

  const days = analysisDays(group, range.from, range.to);
  const dayRows = dayStats(group, days);
  const stRows = studentStats(group, days);
  const emptyText = "No attendance days inside this range.";

  const bounds = groupBounds(group);
  const today = toISO(new Date());
  const uptoToday = allColumns(group).filter((iso) => iso <= today).length;
  const from = range.from || bounds.min;
  const to = range.to || bounds.max;
  const summaryParts = [
    `${days.length} attendance day${days.length === 1 ? "" : "s"} analysed`,
    from && to ? `${fullDate(from)} → ${fullDate(to)}` : "no dates selected",
  ];
  if (uptoToday - days.length > 0) {
    summaryParts.push(
      `${uptoToday - days.length} day(s) left out of the range`,
    );
  }
  summaryParts.push("unmarked days count as absent");

  const slots = dayRows.length * group.students.length;
  const totalPresent = stRows.reduce((a, s) => a + s.present, 0);
  const totalAbsent = stRows.reduce((a, s) => a + s.effectiveAbsent, 0);
  const totalUnmarked = stRows.reduce((a, s) => a + s.unmarked, 0);
  const avg = slots ? (totalPresent / slots) * 100 : 0;

  let best = null;
  let worst = null;
  dayRows.forEach((d) => {
    if (!best || d.pct > best.pct) best = d;
    if (!worst || d.pct < worst.pct) worst = d;
  });

  const atRisk = stRows.filter((s) => s.total > 0 && s.pct < 75).length;
  const streaks = stRows.filter((s) => s.currentStreak >= 2).length;

  const ranked = stRows
    .slice()
    .sort(
      (a, b) => b.pct - a.pct || a.student.name.localeCompare(b.student.name),
    );

  const buckets = Array.from({ length: 7 }, () => ({ sum: 0, n: 0 }));
  dayRows.forEach((d) => {
    const weekday = parseISO(d.iso).getDay();
    buckets[weekday].sum += d.pct;
    buckets[weekday].n += 1;
  });
  const weekdayLabels = [];
  const weekdayValues = [];
  buckets.forEach((bucket, i) => {
    if (!bucket.n) return;
    weekdayLabels.push(WEEKDAY_LABELS[i]);
    weekdayValues.push(Math.round((bucket.sum / bucket.n) * 10) / 10);
  });

  const monthBuckets = new Map();
  dayRows.forEach((d) => {
    const m = parseISO(d.iso).getMonth();
    const cur = monthBuckets.get(m) || { sum: 0, n: 0 };
    cur.sum += d.pct;
    cur.n += 1;
    monthBuckets.set(m, cur);
  });
  const monthLabels = [];
  const monthValues = [];
  [...monthBuckets.keys()]
    .sort((a, b) => a - b)
    .forEach((m) => {
      const bucket = monthBuckets.get(m);
      monthLabels.push(
        new Date(2000, m, 1).toLocaleDateString(undefined, { month: "long" }),
      );
      monthValues.push(Math.round((bucket.sum / bucket.n) * 10) / 10);
    });

  const risky = stRows
    .filter((s) => s.total > 0 && (s.pct < 75 || s.currentStreak >= 2))
    .sort((a, b) => a.pct - b.pct || b.currentStreak - a.currentStreak);

  const heatCols = dayRows.slice(-45);
  const heatRows = stRows.slice(0, 40).map((s) => {
    const rec = group.records[s.student.id] || {};
    return {
      label: s.student.name,
      cells: heatCols.map((d) => {
        const r = rec[d.iso];
        return r === "present" ? "present" : r === "absent" ? "absent" : "none";
      }),
    };
  });

  return (
    <>
      <div className="panel report-panel">
        <div className="report-head">
          <div className="report-head-text">
            <h2>Attendance Analysis</h2>
            <p className="subtitle">
              Pick a date range — every chart and table below is calculated from
              it.
            </p>
          </div>
          <div className="range-bar" hidden={!canUseAnalysisRange}>
            <label className="control">
              <span>From</span>
              <input
                type="date"
                aria-label="Range start"
                min={bounds.min || ""}
                max={bounds.max || ""}
                value={range.from || ""}
                onChange={(e) => onRange(e.target.value, range.to || "", "")}
              />
            </label>
            <label className="control">
              <span>To</span>
              <input
                type="date"
                aria-label="Range end"
                min={bounds.min || ""}
                max={bounds.max || ""}
                value={range.to || ""}
                onChange={(e) => onRange(range.from || "", e.target.value, "")}
              />
            </label>
            <div
              className="range-presets"
              role="group"
              aria-label="Quick ranges"
            >
              {[
                ["week", "This week"],
                ["lastweek", "Last week"],
                ["month", "This month"],
                ["last30", "Last 30 days"],
                ["year", "This year"],
                ["all", "All days"],
              ].map(([preset, label]) => (
                <button
                  key={preset}
                  type="button"
                  className={"seg" + (range.preset === preset ? " active" : "")}
                  onClick={() => onPreset(preset)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <p className="range-summary">{summaryParts.join(" · ")}</p>
      </div>

      <div className="ui-stat-grid">
        <Stat
          label="Average attendance"
          value={`${Math.round(avg)}%`}
          note={`${totalPresent} present of ${slots} slots`}
        />
        <Stat
          label="Attendance days"
          value={String(dayRows.length)}
          note="inside the selected range"
        />
        <Stat
          label="Absent"
          value={String(totalAbsent)}
          note={`${totalUnmarked} still unmarked`}
        />
        <Stat
          label="Best day"
          value={best ? `${Math.round(best.pct)}%` : "—"}
          note={
            best
              ? `${dayMonth(best.iso)} · ${best.present}/${best.total}`
              : "no data"
          }
        />
        <Stat
          label="Worst day"
          value={worst ? `${Math.round(worst.pct)}%` : "—"}
          note={
            worst
              ? `${dayMonth(worst.iso)} · ${worst.present}/${worst.total}`
              : "no data"
          }
        />
        <Stat
          label="Students at risk"
          value={String(atRisk)}
          note={`${streaks} with 2+ consecutive absences`}
        />
      </div>

      <div className="reports-grid">
        <div className="report-card report-card--wide">
          <h3>Attendance Trend</h3>
          <p className="card-sub">
            Share of students marked present on every day of the range.
          </p>
          <div className="chart">
            <LineChart
              labels={dayRows.map((d) => dayMonth(d.iso))}
              values={dayRows.map((d) => Math.round(d.pct * 10) / 10)}
              min={0}
              max={100}
              height={260}
              emptyText={emptyText}
              ariaLabel="Attendance trend over the selected range"
            />
          </div>
        </div>

        <div className="report-card">
          <h3>Present vs Absent by Day</h3>
          <p className="card-sub">Unmarked students count as absent.</p>
          <div className="chart">
            <StackedBarChart
              labels={dayRows.map((d) => dayMonth(d.iso))}
              series={[
                {
                  name: "Present",
                  values: dayRows.map((d) => d.present),
                  className: "ch-bar ch-bar--present",
                },
                {
                  name: "Absent",
                  values: dayRows.map((d) => d.effectiveAbsent),
                  className: "ch-bar ch-bar--absent",
                },
              ]}
              emptyText={emptyText}
              ariaLabel="Present and absent counts per day"
            />
          </div>
          <Legend
            items={[
              { label: "Present", className: "swatch--present" },
              { label: "Absent (incl. unmarked)", className: "swatch--absent" },
            ]}
          />
        </div>

        <div className="report-card">
          <h3>Attendance by Weekday</h3>
          <p className="card-sub">
            Average rate for each weekday inside the range.
          </p>
          <div className="chart">
            <PercentBarChart
              labels={weekdayLabels}
              values={weekdayValues}
              className="ch-bar ch-bar--accent"
              emptyText={emptyText}
              ariaLabel="Average attendance by weekday"
            />
          </div>
        </div>

        <div className="report-card">
          <h3>Student Ranking</h3>
          <p className="card-sub">Attendance rate per student, best first.</p>
          <div className="chart">
            <HBarChart
              items={ranked.map((s) => ({
                label: s.student.name,
                value: s.pct,
                display: s.total ? `${Math.round(s.pct)}%` : "—",
                className: `ch-bar ch-bar--${s.status.key}`,
              }))}
              max={100}
              emptyText={
                group.students.length
                  ? "No attendance days inside this range."
                  : "Add students to see the ranking."
              }
              ariaLabel="Attendance rate per student"
            />
          </div>
        </div>

        <div className="report-card">
          <h3>Monthly Trend</h3>
          <p className="card-sub">Average rate month by month.</p>
          <div className="chart">
            <PercentBarChart
              labels={monthLabels}
              values={monthValues}
              className="ch-bar ch-bar--violet"
              emptyText={emptyText}
              ariaLabel="Average attendance per month"
            />
          </div>
        </div>

        <div className="report-card">
          <h3>Performance Distribution</h3>
          <p className="card-sub">
            How students spread across the attendance bands.
          </p>
          <div className="chart">
            <DonutChart
              items={BANDS.map((band) => ({
                label: band.label,
                value: stRows.filter((s) => s.status.key === band.key).length,
                className: `ch-bar ch-bar--${band.key}`,
              }))}
              centerLabel="students"
              emptyText={
                group.students.length
                  ? "No students to distribute yet."
                  : "Add students to see the spread."
              }
              ariaLabel="Distribution of students across attendance bands"
            />
          </div>
          <Legend
            items={BANDS.map((band) => ({
              label: band.label,
              className: `swatch--${band.key}`,
            }))}
          />
        </div>
      </div>

      <div className="reports-grid reports-grid--single">
        <div className="report-card" hidden={!canViewRisk}>
          <h3>Attention Needed</h3>
          <p className="card-sub">
            Below 75% attendance or 2+ consecutive absences.
          </p>
          <div className="report-table-wrap">
            <table className="report-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Code</th>
                  <th>% Present</th>
                  <th>Streak</th>
                  <th>Worst streak</th>
                  <th>Last present</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {risky.map((s) => (
                  <tr key={s.student.id}>
                    <td>{s.student.name}</td>
                    <td className="cell-code">{s.student.code || "—"}</td>
                    <td className="cell-pct">{Math.round(s.pct)}%</td>
                    <td>
                      {s.currentStreak} day{s.currentStreak === 1 ? "" : "s"}
                    </td>
                    <td>
                      {s.longestStreak} day{s.longestStreak === 1 ? "" : "s"}
                    </td>
                    <td>{s.lastPresent ? dayMonth(s.lastPresent) : "never"}</td>
                    <td>
                      <Badge status={s.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="report-empty" hidden={risky.length > 0}>
            Nobody is at risk in this range.
          </p>
        </div>

        <div className="report-card">
          <h3>Student Breakdown</h3>
          <p className="card-sub">Unmarked days count as absent.</p>
          <div className="report-table-wrap">
            <table className="report-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Code</th>
                  <th>Present</th>
                  <th>Absent</th>
                  <th>Unmarked</th>
                  <th>Total</th>
                  <th>% Present</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {ranked.map((s) => (
                  <tr key={s.student.id}>
                    <td>{s.student.name}</td>
                    <td className="cell-code">{s.student.code || "—"}</td>
                    <td>{s.present}</td>
                    <td>{s.absent}</td>
                    <td>{s.unmarked}</td>
                    <td>{s.total}</td>
                    <td className="cell-pct">
                      {s.total ? `${Math.round(s.pct)}%` : "—"}
                      <MiniBar pct={s.pct} statusKey={s.status.key} />
                    </td>
                    <td>
                      <Badge status={s.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="report-card">
          <h3>Daily Attendance</h3>
          <p className="card-sub">
            Every attendance day inside the selected range.
          </p>
          <div className="report-table-wrap">
            <table className="report-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Present</th>
                  <th>Absent</th>
                  <th>Unmarked</th>
                  <th>Total</th>
                  <th>% Present</th>
                </tr>
              </thead>
              <tbody>
                {dayRows.map((d) => (
                  <tr key={d.iso}>
                    <td>{fullDate(d.iso)}</td>
                    <td>{d.present}</td>
                    <td>{d.absent}</td>
                    <td>{d.unmarked}</td>
                    <td>{d.total}</td>
                    <td className="cell-pct">
                      {d.total ? `${Math.round(d.pct)}%` : "—"}
                      <MiniBar pct={d.pct} statusKey="accent" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="reports-grid">
        <div className="report-card report-card--wide">
          <h3>Attendance Heatmap</h3>
          <p className="card-sub">One square per student per day.</p>
          <div className="chart">
            <Heatmap
              rows={heatRows}
              cols={heatCols.map((d) => dayMonth(d.iso))}
              emptyText="No attendance days inside this range."
            />
          </div>
          <Legend
            items={[
              { label: "Present", className: "swatch--present" },
              { label: "Absent", className: "swatch--absent" },
              {
                label: "Not marked (counts as absent)",
                className: "swatch--none",
              },
            ]}
          />
        </div>
      </div>
    </>
  );
}
