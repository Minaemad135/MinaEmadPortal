import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { averageText, scoreFor, studentInitials } from "../../lib/points.js";
import Stat from "../ui/Stat.jsx";
import Skeleton from "../ui/Skeleton.jsx";

function ScoreValue({ score }) {
  const ref = useRef(null);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return undefined;
    }
    const el = ref.current;
    if (!el) return undefined;
    el.classList.remove("is-bump");
    void el.offsetWidth;
    el.classList.add("is-bump");
    const timer = setTimeout(() => el.classList.remove("is-bump"), 320);
    return () => clearTimeout(timer);
  }, [score]);

  return (
    <span ref={ref} className="points-value">
      {score}
    </span>
  );
}

export default function RosterTab({
  groups,
  group,
  scores,
  loading,
  canAward,
  onSelectGroup,
  onRefresh,
  onAdjust,
}) {
  const students = group ? group.students : [];
  const groupId = group ? group.id : "";

  const total = students.reduce(
    (sum, student) => sum + scoreFor(scores, groupId, student.id),
    0,
  );
  const average = students.length ? total / students.length : 0;

  let leader = null;
  let topScore = 0;
  students.forEach((student) => {
    const score = scoreFor(scores, groupId, student.id);
    if (!leader || score > topScore) {
      leader = student;
      topScore = score;
    }
  });

  return (
    <>
      <div className="points-toolbar">
        <div className="points-toolbar-fields">
          <label className="points-field">
            <span>Class / group</span>
            <select
              aria-label="Choose class"
              value={groupId}
              disabled={!groups.length}
              onChange={(e) => onSelectGroup(e.target.value)}
            >
              {groups.length ? (
                groups.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))
              ) : (
                <option value="">No classes available</option>
              )}
            </select>
          </label>
        </div>

        <div className="points-toolbar-actions">
          <span className="points-live">
            <span className="points-live-dot" />
            Live from attendance
          </span>
          <button type="button" className="points-refresh" onClick={onRefresh}>
            Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <Skeleton lines={5} />
      ) : (
        <>
          <div className="ui-stat-grid" aria-label="Points summary">
            <Stat
              label="Students"
              value={String(students.length)}
              note={group ? group.name : "No class selected"}
            />
            <Stat
              label="Total points"
              value={String(total)}
              note="Across this class"
              accent
            />
            <Stat
              label="Average"
              value={students.length ? averageText(average) : "0"}
              note="Points per student"
            />
            <Stat
              label="Top score"
              value={String(leader ? topScore : 0)}
              note={leader ? leader.name : "No leader yet"}
            />
          </div>

          {students.length > 0 && (
            <div className="points-board">
              <div className="points-board-head">
                <div>
                  <h2>Class roster</h2>
                  <p>
                    {group
                      ? `All students in ${group.name}`
                      : "Choose a class to see its roster"}
                  </p>
                </div>
                <span className="points-count">
                  {students.length} student{students.length === 1 ? "" : "s"}
                </span>
              </div>

              <div className="points-list">
                {students.map((student) => {
                  const score = scoreFor(scores, groupId, student.id);
                  return (
                    <article className="points-row" key={student.id}>
                      <div className="points-person">
                        <span className="points-avatar" aria-hidden="true">
                          {studentInitials(student.name)}
                        </span>
                        <div className="points-person-text">
                          <div className="points-name" title={student.name}>
                            {student.name}
                          </div>
                          <div className="points-meta">
                            {student.code
                              ? `Code ${student.code}`
                              : "No student code"}
                          </div>
                        </div>
                      </div>

                      <div className="points-score">
                        <ScoreValue score={score} />
                        <span className="points-unit">pts</span>
                      </div>

                      <div className="points-controls">
                        <button
                          type="button"
                          className="points-btn points-btn--minus"
                          disabled={!canAward || score <= 0}
                          title={
                            score <= 0
                              ? "Points cannot go below 0"
                              : `Remove one point from ${student.name}`
                          }
                          aria-label={`Remove one point from ${student.name}`}
                          onClick={() => onAdjust(student, -1)}
                        >
                          {"\u2212"}
                        </button>
                        <button
                          type="button"
                          className="points-btn points-btn--plus"
                          disabled={!canAward}
                          title={
                            canAward
                              ? `Add one point to ${student.name}`
                              : "You do not have permission to change points"
                          }
                          aria-label={`Add one point to ${student.name}`}
                          onClick={() => onAdjust(student, 1)}
                        >
                          +
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {students.length === 0 && (
            <div className="points-empty">
              <div className="points-empty-mark" aria-hidden="true">
                0
              </div>
              <h2>No students in this class yet</h2>
              <p>
                Add students on the attendance page, then come back here to
                award points.
              </p>
              <Link to="/attendance" className="points-empty-link">
                Open attendance &rarr;
              </Link>
            </div>
          )}
        </>
      )}
    </>
  );
}
