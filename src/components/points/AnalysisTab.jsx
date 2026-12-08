import { averageText, scoreFor } from "../../lib/points.js";
import Stat from "../ui/Stat.jsx";

const TIERS = [
  { label: "0 pts", test: (score) => score === 0 },
  { label: "1–4 pts", test: (score) => score >= 1 && score <= 4 },
  { label: "5–9 pts", test: (score) => score >= 5 && score <= 9 },
  { label: "10–19 pts", test: (score) => score >= 10 && score <= 19 },
  { label: "20+ pts", test: (score) => score >= 20 },
];

function EmptyCell({ columns, message }) {
  return (
    <tr>
      <td colSpan={columns} className="analysis-empty-cell">
        {message}
      </td>
    </tr>
  );
}

export default function AnalysisTab({
  groups,
  scores,
  analysisGroupId,
  onGroupChange,
}) {
  const selectionGroups =
    analysisGroupId === "all"
      ? groups
      : groups.filter((group) => group.id === analysisGroupId);

  const entries = [];
  selectionGroups.forEach((group) => {
    group.students.forEach((student) => {
      entries.push({
        group,
        student,
        score: scoreFor(scores, group.id, student.id),
      });
    });
  });

  const scope = !groups.length
    ? "No classes available"
    : analysisGroupId === "all"
      ? `${selectionGroups.length} class${selectionGroups.length === 1 ? "" : "es"} · ${entries.length} student${entries.length === 1 ? "" : "s"}`
      : `${selectionGroups[0].name} · ${entries.length} student${entries.length === 1 ? "" : "s"}`;

  const total = entries.reduce((sum, entry) => sum + entry.score, 0);
  const withPoints = entries.filter((entry) => entry.score > 0).length;
  const participation = entries.length
    ? Math.round((withPoints / entries.length) * 100)
    : 0;

  const breakdown = selectionGroups
    .map((group) => {
      const items = group.students.map((student) => ({
        student,
        score: scoreFor(scores, group.id, student.id),
      }));
      const groupTotal = items.reduce((sum, item) => sum + item.score, 0);
      const top = items
        .slice()
        .sort(
          (a, b) =>
            b.score - a.score || a.student.name.localeCompare(b.student.name),
        )[0];
      return {
        group,
        count: items.length,
        total: groupTotal,
        average: items.length ? groupTotal / items.length : 0,
        top,
      };
    })
    .sort(
      (a, b) => b.total - a.total || a.group.name.localeCompare(b.group.name),
    );

  const tierCounts = TIERS.map(
    (tier) => entries.filter((entry) => tier.test(entry.score)).length,
  );
  const tierMax = Math.max(1, ...tierCounts);

  const ranked = entries
    .slice()
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.student.name.localeCompare(b.student.name) ||
        a.group.name.localeCompare(b.group.name),
    );

  return (
    <>
      <div className="points-toolbar analysis-toolbar">
        <div className="points-toolbar-fields">
          <label className="points-field">
            <span>Filter by group</span>
            <select
              aria-label="Filter analysis by group"
              value={analysisGroupId}
              onChange={(e) => onGroupChange(e.target.value)}
            >
              <option value="all">All students</option>
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="analysis-scope">{scope}</p>
      </div>

      <div className="ui-stat-grid" aria-label="All students points analysis">
        <Stat
          label="Students"
          value={String(entries.length)}
          note={analysisGroupId === "all" ? "All classes" : "Selected class"}
        />
        <Stat
          label="Classes"
          value={String(selectionGroups.length)}
          note={
            analysisGroupId === "all" ? "In the analysis" : "Current filter"
          }
        />
        <Stat
          label="With points"
          value={String(withPoints)}
          note={`${participation}% of students`}
        />
        <Stat
          label="Total points"
          value={String(total)}
          note="Across the selection"
          accent
        />
        <Stat
          label="Average"
          value={entries.length ? averageText(total / entries.length) : "0"}
          note="Points per student"
        />
      </div>

      <div className="analysis-grid">
        <div className="analysis-card analysis-card--wide">
          <h3>Class breakdown</h3>
          <p className="analysis-sub">
            Points totals and averages for every class in the current selection.
          </p>
          <div className="analysis-table-wrap">
            <table className="analysis-table">
              <thead>
                <tr>
                  <th>Class</th>
                  <th>Students</th>
                  <th>Total points</th>
                  <th>Average</th>
                  <th>Top student</th>
                </tr>
              </thead>
              <tbody>
                {breakdown.length === 0 && (
                  <EmptyCell
                    columns={5}
                    message="No classes available to analyse yet."
                  />
                )}
                {breakdown.map((row) => (
                  <tr key={row.group.id}>
                    <td className="analysis-class-name">{row.group.name}</td>
                    <td>{row.count}</td>
                    <td className="analysis-strong">{row.total}</td>
                    <td>{averageText(row.average)}</td>
                    <td className="analysis-top-cell">
                      {row.top
                        ? `${row.top.student.name} · ${row.top.score} pts`
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="analysis-card">
          <h3>Points distribution</h3>
          <p className="analysis-sub">
            How students are spread across point bands.
          </p>
          <div className="points-distribution">
            {entries.length === 0 ? (
              <p className="analysis-empty">No students in this selection.</p>
            ) : (
              TIERS.map((tier, index) => {
                const count = tierCounts[index];
                return (
                  <div className="distribution-row" key={tier.label}>
                    <span className="distribution-label">{tier.label}</span>
                    <span className="distribution-track">
                      <span
                        className="distribution-fill"
                        style={{
                          width: `${count ? Math.max(5, (count / tierMax) * 100) : 0}%`,
                        }}
                      />
                    </span>
                    <span className="distribution-count">{count}</span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="analysis-card">
          <h3>Top performers</h3>
          <p className="analysis-sub">
            The highest scores in the current selection.
          </p>
          <ol className="top-performers">
            {entries.length === 0 ? (
              <p className="analysis-empty">No students in this selection.</p>
            ) : !entries.some((entry) => entry.score > 0) ? (
              <p className="analysis-empty">
                Award points to build the top performers list.
              </p>
            ) : (
              ranked.slice(0, 3).map((entry, index) => (
                <li
                  className="top-performer"
                  key={entry.group.id + entry.student.id}
                >
                  <span className="top-rank">{index + 1}</span>
                  <div className="top-info">
                    <span className="top-name">{entry.student.name}</span>
                    <span className="top-group">{entry.group.name}</span>
                  </div>
                  <span className="top-score">{entry.score} pts</span>
                </li>
              ))
            )}
          </ol>
        </div>

        <div className="analysis-card analysis-card--wide">
          <h3>Student leaderboard</h3>
          <p className="analysis-sub">
            Every student in the selection, ranked by points.
          </p>
          <div className="analysis-table-wrap analysis-table-wrap--tall">
            <table className="analysis-table">
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Student</th>
                  <th>Class</th>
                  <th>Code</th>
                  <th>Points</th>
                </tr>
              </thead>
              <tbody>
                {ranked.length === 0 && (
                  <EmptyCell
                    columns={5}
                    message="No students in this selection."
                  />
                )}
                {ranked.map((entry, index) => (
                  <tr key={entry.group.id + entry.student.id}>
                    <td>
                      <span
                        className={
                          "analysis-rank" +
                          (index < 3 ? " analysis-rank--top" : "")
                        }
                      >
                        {index + 1}
                      </span>
                    </td>
                    <td className="analysis-student-name">
                      {entry.student.name}
                    </td>
                    <td>{entry.group.name}</td>
                    <td>{entry.student.code || "—"}</td>
                    <td className="analysis-points">{entry.score} pts</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
