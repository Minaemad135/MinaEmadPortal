import { useRef, useState } from "react";
import { DOW } from "../../lib/attendance.js";

export default function PlanToolbar({
  group,
  groups,
  onGroupChange,
  yearDraft,
  onYearChange,
  onYearCommit,
  onAddStudent,
  onToggleWeekday,
  specialDay,
  specialTitle,
  onSpecialDayChange,
  onSpecialTitleChange,
  onAddSpecialDay,
  canManageDays,
  canAddStudent,
}) {
  const [studentName, setStudentName] = useState("");
  const studentRef = useRef(null);

  function addStudent() {
    const value = studentName.trim();
    if (!value) return;
    onAddStudent(value);
    setStudentName("");
    studentRef.current?.focus();
  }

  return (
    <div className="panel toolbar">
      <div className="att-controls">
        <label className="control" hidden={!canManageDays}>
          <span>Class / group</span>
          <select
            value={group ? group.id : ""}
            onChange={(e) => onGroupChange(e.target.value)}
          >
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>

        <label className="control" hidden={!canManageDays}>
          <span>Year</span>
          <input
            type="number"
            min="2000"
            max="2100"
            value={yearDraft}
            onChange={(e) => onYearChange(e.target.value)}
            onBlur={onYearCommit}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                onYearCommit();
              }
            }}
          />
        </label>

        <div className="control" hidden={!canAddStudent}>
          <span>Add student</span>
          <div className="inline">
            <input
              ref={studentRef}
              type="text"
              placeholder="Student name"
              autoComplete="off"
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addStudent();
                }
              }}
            />
            <button type="button" className="btn" onClick={addStudent}>
              Add
            </button>
          </div>
        </div>
      </div>

      <div className="att-controls">
        <div className="control" hidden={!canManageDays}>
          <span>Attendance days (select one or more)</span>
          <div className="weekdays">
            {DOW.map((day) => (
              <button
                key={day.value}
                type="button"
                aria-pressed={!!group && group.weekdays.includes(day.value)}
                onClick={() => onToggleWeekday(day.value)}
              >
                {day.label}
              </button>
            ))}
          </div>
        </div>

        <div className="control" hidden={!canManageDays}>
          <span>Add special day</span>
          <div className="inline">
            <input
              type="date"
              value={specialDay}
              onChange={(e) => onSpecialDayChange(e.target.value)}
            />
            <input
              type="text"
              placeholder="Title (optional)"
              autoComplete="off"
              value={specialTitle}
              onChange={(e) => onSpecialTitleChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  onAddSpecialDay();
                }
              }}
            />
            <button type="button" className="btn" onClick={onAddSpecialDay}>
              Add
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
